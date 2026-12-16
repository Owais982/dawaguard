// Ask AI: short answers from DawaGuard's data, one advice line, emergency help first.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, errKey } from '../lib/api.js';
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
    try {
      const out = await api('/ai/chat', { method: 'POST', body: { lang, messages: next.filter((m) => m.role !== 'error').map(({ role, content }) => ({ role, content })) } });
      if (out.emergency) setEm(true);
      setMsgs([...next, out.text ? { role: 'assistant', content: out.text, tools: out.toolsUsed } : { role: 'error', content: t(errKey({ code: out.error })) }]);
    } catch (e) { setMsgs([...next, { role: 'error', content: t(errKey(e)) }]); }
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
          {msgs.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex'}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${m.role === 'user' ? 'bg-rose text-white rounded-ee-md' : m.role === 'error' ? 'alert alert-bad' : 'bg-plum-50 rounded-es-md'}`}>
                {m.role === 'assistant' ? <AiBody text={m.content} /> : m.content}
                {m.tools?.length > 0 && <div className="mt-2 text-xs muted">{t('checked')}: {m.tools.join(', ')}</div>}
              </div>
            </div>
          ))}
          {busy && <div className="flex"><div className="rounded-2xl bg-plum-50 px-4 py-3 muted">{t('thinking')}</div></div>}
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