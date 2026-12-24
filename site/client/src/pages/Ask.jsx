// Ask AI: short answers from DawaGuard's data, one advice line, emergency help first.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { apiStream, errKey } from '../lib/api.js';
import { PageHead } from '../components/ui.jsx';
import { EmergencyDialog } from '../components/Layout.jsx';

const ADVICE_RE = /^\s*(advice|mashwara|مشورہ)\s*[:：]\s*/i;
const EXAMPLES = ['Is Nuberol Forte fake or real?', 'Risek ki qeemat kya hai?', 'I forgot my BP tablet this morning', 'Panadol aur Brufen saath le sakte hain?'];

function AiBody({ text }) {
  const { t } = useApp();
  const lines = String(text || '').split('\n'); const i = lines.findIndex((l) => ADVICE_RE.test(l));
  const main = (i >= 0 ? lines.slice(0, i) : lines).join('\n').trim(); const advice = i >= 0 ? lines.slice(i).join(' ').replace(ADVICE_RE, '').trim() : '';
  return (<><p className="whitespace-pre-line">{main}</p>{advice && <div className="mt-3 rounded-xl bg-sun-50 border border-sun p-3"><b className="text-plum-dark">💡 {t('adviceLbl')}</b> {advice}</div>}</>);
}

export default function Ask() {
  const { t, lang } = useApp();
  const [sp] = useSearchParams();
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState(sp.get('q') || '');
  const [busy, setBusy] = useState(false);
  const [em, setEm] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  async function send(text) {
    text = text.trim(); if (!text || busy) return;
    const next = [...msgs, { role: 'user', content: text }]; setMsgs(next); setInput(''); setBusy(true);
    // the answer streams in: show each piece as it arrives
    let shown = '', ended = false;
    const show = (m) => setMsgs([...next, m]);
    try {
      await apiStream('/ai/chat', { stream: true, lang, messages: next.filter((m) => m.role !== 'error').map(({ role, content }) => ({ role, content })) }, (ev) => {
        if (ev.t === 'delta') { shown += ev.text; show({ role: 'assistant', content: shown, live: true }); }
        else if (ev.t === 'reset') { shown = ''; show({ role: 'assistant', content: '', live: true }); }
        else if (ev.t === 'done') { ended = true; if (ev.emergency) setEm(true);
          show(ev.text ? { role: 'assistant', content: ev.text, tools: ev.toolsUsed } : { role: 'error', content: t(errKey({ code: 'ai_failed' })) }); }
        else if (ev.t === 'error') { ended = true; if (ev.emergency) setEm(true); show({ role: 'error', content: t(errKey({ code: ev.error })) }); }
      });
      if (!ended) show({ role: 'error', content: t(errKey({ code: 'network' })) });
    } catch (e) { show({ role: 'error', content: t(errKey(e)) }); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHead photo="/bg/ask-title.png" title={t('askHero')} sub={t('askHeroSub')} />
      <div className="card flex min-h-[60vh] flex-col p-0">
        <div className="flex-1 space-y-4 p-4 sm:p-6" aria-live="polite">
          {!msgs.length && (
            <div className="grid gap-2 sm:grid-cols-2">{EXAMPLES.map((x) => <button key={x} className="rounded-xl border border-line bg-plum-50 p-3 text-start hover:border-rose" onClick={() => send(x)}>{x}</button>)}</div>
          )}
          {msgs.filter((m) => !(m.live && !m.content)).map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex'}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${m.role === 'user' ? 'bg-rose text-white rounded-ee-md' : m.role === 'error' ? 'alert alert-bad' : 'bg-plum-50 rounded-es-md'}`}>
                {m.role === 'assistant' ? (m.live ? <p className="whitespace-pre-line">{m.content}<span className="ms-0.5 inline-block h-4 w-1.5 animate-pulse bg-emerald-600 align-middle" aria-hidden="true" /></p> : <AiBody text={m.content} />) : m.content}
                {m.tools?.length > 0 && <div className="mt-2 text-xs muted">{t('checked')}: {m.tools.join(', ')}</div>}
              </div>
            </div>
          ))}
          {busy && !(msgs[msgs.length - 1]?.role === 'assistant' && msgs[msgs.length - 1]?.content) && msgs[msgs.length - 1]?.role !== 'error' && (
            <div className="flex"><div className="flex items-center gap-2 rounded-2xl bg-plum-50 px-4 py-3 muted" role="status">
              <span className="flex gap-1" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className="size-2 animate-bounce rounded-full bg-emerald-500" style={{ animationDelay: `${i * 150}ms` }} />)}</span>{t('thinking')}</div></div>)}
          <div ref={end} />
        </div>
        <form className="sticky bottom-16 lg:bottom-0 flex gap-2 border-t border-line bg-white p-3 rounded-b-2xl" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <label htmlFor="ask" className="sr-only">{t('askPh')}</label>
          <input id="ask" className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('askPh')} autoComplete="off" maxLength={2000} />
          <button className="btn" disabled={busy || !input.trim()}>{t('send')}</button>
        </form>
      </div>
      <p className="mt-3 text-sm muted lg:hidden">{t('disclaimer')}</p>
      <EmergencyDialog open={em} onClose={() => setEm(false)} />
    </>
  );
}