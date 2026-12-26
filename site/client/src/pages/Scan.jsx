// Scan: live camera (auto-capture) or photo upload -> AI reads the pack -> DawaGuard's checks.
import { useRef, useState } from 'react';
import { useApp } from '../lib/app-state.jsx';
import { api, errKey, shrinkImage } from '../lib/api.js';
import LiveCamera from '../components/LiveCamera.jsx';
import ScanResult from '../components/ScanResult.jsx';
import { PageHead, Spinner } from '../components/ui.jsx';
import { IconCamera, IconUpload } from '../components/icons.jsx';

const MAX_PHOTOS = 3;

export default function Scan() {
  const { t, lang, config } = useApp();
  const [mode, setMode] = useState('live');          // live | upload
  const [photos, setPhotos] = useState([]);          // data URLs sent with the next scan
  const [stage, setStage] = useState('idle');        // idle | reading | need_batch | refused | no_pack | result
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);      // read waiting for a batch number
  const [error, setError] = useState('');
  const [batchErr, setBatchErr] = useState('');
  const [noPackRun, setNoPackRun] = useState(0);     // auto-captures that found no pack in a row
  const fileRef = useRef(null);

  async function send(list) {
    setStage('reading'); setError('');
    try {
      const out = await api('/ai/scan', { method: 'POST', body: { images: list, lang } });
      if (out.status === 'no_pack') { setNoPackRun((n) => n + 1); setStage('no_pack'); return; }
      setNoPackRun(0);
      if (out.status === 'need_batch') { setPending(out.read); setStage('need_batch'); return; }
      setResult(out); setStage('result'); window.scrollTo({ top: 0 });
    } catch (e) { setError(errKey(e)); setStage(list.length > 1 ? 'need_batch' : 'idle'); }
  }
  /* live capture: the first photo is the front; while a batch is needed, a new capture adds the back */
  const onLive = (img) => { const list = stage === 'need_batch' ? [...photos, img].slice(-MAX_PHOTOS) : [img]; setPhotos(list); send(list); };
  async function onFiles(files) {
    const list = [];
    for (const f of [...files].slice(0, MAX_PHOTOS)) if (f.type.startsWith('image/')) list.push(await shrinkImage(f));
    if (!list.length) return;
    const all = stage === 'need_batch' ? [...photos, ...list].slice(-MAX_PHOTOS) : list;   // back of the pack is added to the front
    setPhotos(all); send(all);
  }
  async function typedBatch(e) {
    e.preventDefault(); const v = new FormData(e.currentTarget).get('batch')?.toString().trim(); if (!v) return;
    setBatchErr('');
    try { const out = await api('/ai/scan/batch', { method: 'POST', body: { read: pending, batch: v } });
      if (out.status === 'batch_error') return setBatchErr(out.error);
      if (out.status === 'refused') { setStage('refused'); return; }
      setResult(out); setStage('result'); window.scrollTo({ top: 0 });
    } catch (e2) { setBatchErr(errKey(e2)); }
  }
  const reset = () => { setStage('idle'); setResult(null); setPending(null); setPhotos([]); setError(''); setBatchErr(''); setNoPackRun(0); };

  if (stage === 'result' && result) return <ScanResult r={result} onUpdate={setResult} onAgain={reset} />;

  return (
    <>
      <PageHead photo="/bg/scan-title.png" title={t('scanHero')} sub={t('scanHeroSub')} />
      {config.ai === 'mock' && <p className="alert alert-info mb-4">{t('testMode')}</p>}
      <div className="mb-4 inline-flex rounded-xl border border-line bg-white p-1" role="tablist">
        {[['live', 'liveTitle', IconCamera], ['upload', 'uploadInstead', IconUpload]].map(([m, k, Ic]) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${mode === m ? 'bg-rose text-white' : 'text-plum'}`}><Ic className="size-4" />{t(k)}</button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <div>
          {mode === 'live' ? (
            <LiveCamera onCapture={onLive} busy={stage === 'reading'} autoPaused={noPackRun >= 3 || stage === 'refused'}
              label={stage === 'need_batch' ? t('addBackHint') : stage === 'no_pack' ? t('liveNoPack') : ''} />
          ) : (
            <div className="card">
              <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed border-rose/40 bg-rose-50 p-8 text-center hover:border-rose">
                <IconUpload className="size-10 text-rose" /><span className="font-bold text-plum-dark">{t('addPhotos')}</span><span className="text-sm muted">{t('photosHint')}</span>
                <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
              </label>
              {stage === 'reading' && <Spinner label={t('reading')} />}
            </div>
          )}
          <p className="mt-3 text-sm muted">{t('photoNote')}</p>
        </div>

        <div className="grid content-start gap-4" aria-live="polite">
          {error && <p className="alert alert-bad" role="alert">{t(error)}</p>}
          {stage === 'no_pack' && <div className="alert alert-warn"><b>{t('noPackTitle')}</b><p>{t('noPackText')}</p></div>}
          {photos.length > 0 && stage !== 'idle' && (
            <div className="flex gap-2">{photos.map((p, i) => <img key={i} src={p} alt={`photo ${i + 1}`} className="h-20 w-20 rounded-lg border border-line object-cover" />)}</div>
          )}
          {stage === 'need_batch' && (
            <div className="card border-warn/40">
              <h2 className="h2">{t('needBatchTitle')}</h2><p>{t('needBatchText')}</p>
              <form className="mt-3" onSubmit={typedBatch}>
                <label htmlFor="batch" className="label">{t('typeBatch')}</label>
                <div className="flex gap-2"><input id="batch" name="batch" className="input num" dir="ltr" placeholder={t('typeBatchPh')} autoComplete="off" maxLength={30} /><button className="btn">{t('checkBatch')}</button></div>
                <p className="mt-2 text-xs muted">{t('batchHint')}</p>
                {batchErr && <p className="mt-2 text-sm font-semibold text-bad" role="alert">⚠ {t(batchErr)}</p>}
              </form>
              <p className="mt-4 text-sm"><b>{t('addBack')}:</b> {t('addBackHint')}</p>
              <p className="mt-1 text-sm">{t('scanMoreSides')}</p>
              {mode === 'upload' && <button className="btn-ghost mt-2" onClick={() => fileRef.current?.click()}><IconUpload className="size-4" />{t('addPhotos')}</button>}
            </div>
          )}
          {stage === 'refused' && (
            <div className="card border-bad/40">
              <h2 className="h2 text-bad">{t('refusedTitle')}</h2><p>{t('refusedText')}</p>
              <h3 className="mt-3 font-bold">{t('whatNow')}</h3>
              <ul className="mt-1 list-disc ps-5 space-y-1"><li>{t('refused1')}</li><li>{t('refused2')}</li><li>{t('refused3')}</li></ul>
              <button className="btn mt-4" onClick={reset}>{t('scanAgain')}</button>
            </div>
          )}
          {stage === 'idle' && (
            <div className="card bg-sun-50 border-sun"><h2 className="h2">{t('liveTitle')}</h2>
              <ol className="list-decimal ps-5 space-y-1 text-sm"><li>{t('liveStart')}</li><li>{t('liveHint')}</li><li>{t('addBackHint')}</li><li>{t('scanMoreSides')}</li></ol></div>
          )}
        </div>
      </div>
    </>
  );
}