// Live camera: shows the back camera, watches small frames for a steady, sharp, well-lit picture,
// and captures automatically after ~1.2 s of stillness. Only the captured photo is sent; the video never leaves the phone.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/app-state.jsx';
import { shrinkImage } from '../lib/api.js';
import { IconCamera } from './icons.jsx';

const W = 96, H = 72, STEADY_NEEDED = 6, TICK_MS = 200;

/* grey levels of a small frame; motion = mean change from the last frame; sharpness = edge strength */
export function frameStats(rgba, prev) {
  const g = new Float32Array(W * H);
  let sum = 0;
  for (let i = 0; i < W * H; i++) { const v = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]; g[i] = v; sum += v; }
  let motion = 255;
  if (prev) { let d = 0; for (let i = 0; i < g.length; i++) d += Math.abs(g[i] - prev[i]); motion = d / g.length; }
  let lap = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W]; lap += l * l; n++; }
  return { grey: g, brightness: sum / g.length, motion, sharpness: lap / n };
}

export default function LiveCamera({ onCapture, busy, autoPaused, label }) {
  const { t } = useApp();
  const video = useRef(null), small = useRef(null), stream = useRef(null), prev = useRef(null), steady = useRef(0), armed = useRef(true);
  const [state, setState] = useState('idle');   // idle | starting | on | denied | nocam | insecure
  const [hint, setHint] = useState('');
  const [progress, setProgress] = useState(0);

  const stop = useCallback(() => { stream.current?.getTracks().forEach((tr) => tr.stop()); stream.current = null; setState('idle'); setProgress(0); }, []);
  useEffect(() => stop, [stop]);

  async function start() {
    if (!window.isSecureContext) return setState('insecure');
    if (!navigator.mediaDevices?.getUserMedia) return setState('nocam');
    setState('starting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      stream.current = s; video.current.srcObject = s; await video.current.play().catch(() => {});
      prev.current = null; steady.current = 0; armed.current = true; setState('on');
    } catch (e) { setState(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'nocam'); }
  }

  const capture = useCallback(async () => {
    const v = video.current; if (!v?.videoWidth) return;
    armed.current = false; steady.current = 0; setProgress(0);
    onCapture(await shrinkImage(v));
  }, [onCapture]);

  // watch for a steady, sharp, bright enough frame
  useEffect(() => {
    if (state !== 'on') return;
    const ctx = small.current.getContext('2d', { willReadFrequently: true });
    const id = setInterval(() => {
      const v = video.current; if (!v?.videoWidth || busy) return;
      ctx.drawImage(v, 0, 0, W, H);
      const s = frameStats(ctx.getImageData(0, 0, W, H).data, prev.current); prev.current = s.grey;
      if (!armed.current) { if (s.motion > 18) armed.current = true; return; }   // after a capture, wait until the camera moves to a new view
      if (autoPaused) { setProgress(0); return; }
      const ok = s.motion < 6 && s.brightness > 45 && s.brightness < 235 && s.sharpness > 55;
      steady.current = ok ? steady.current + 1 : 0;
      setHint(s.brightness <= 45 ? 'dark' : s.motion >= 6 ? 'moving' : s.sharpness <= 55 ? 'blurry' : '');
      setProgress(Math.min(1, steady.current / STEADY_NEEDED));
      if (steady.current >= STEADY_NEEDED) capture();
    }, TICK_MS);
    return () => clearInterval(id);
  }, [state, busy, autoPaused, capture]);

  const msg = { denied: 'liveDenied', nocam: 'liveNoCam', insecure: 'liveInsecure' }[state];
  return (
    <div className="card p-3 sm:p-4">
      <div className="relative aspect-[4/3] max-h-[max(13rem,calc(100dvh-28rem))] w-full overflow-hidden rounded-xl bg-plum-dark">
        <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover ${state === 'on' ? '' : 'hidden'}`} aria-label={t('liveTitle')} />
        <canvas ref={small} width={W} height={H} className="hidden" />
        {state === 'on' && (
          <>
            <div className="pointer-events-none absolute inset-[12%] rounded-2xl border-4 border-dashed border-sun/90" aria-hidden="true" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-center text-white text-sm font-semibold" aria-live="polite">
              {busy ? t('liveReading') : label || (progress > 0 ? t('liveSteady') : t('liveHint'))}
              <div className="mx-auto mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-white/25"><div className="h-full bg-sun transition-[width]" style={{ width: `${(busy ? 1 : progress) * 100}%` }} /></div>
            </div>
            {busy && <div className="absolute inset-0 grid place-items-center bg-plum-dark/40"><span className="size-12 animate-spin rounded-full border-4 border-sun border-t-transparent" /></div>}
          </>
        )}
        {state !== 'on' && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            <div>
              <IconCamera className="mx-auto size-12 text-sun" />
              {msg ? <p className="mt-3 max-w-sm">{t(msg)}</p> : <p className="mt-3 max-w-sm text-white/85">{t('liveHint')}</p>}
              {!msg && <button className="btn-sun mt-4" onClick={start} disabled={state === 'starting'}>{state === 'starting' ? t('loading') : t('liveStart')}</button>}
            </div>
          </div>
        )}
      </div>
      {state === 'on' && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn flex-1" onClick={capture} disabled={busy}><IconCamera />{t('liveSnap')}</button>
          <button className="btn-ghost" onClick={stop}>{t('liveStop')}</button>
        </div>
      )}
      {state === 'on' && hint && !busy && <p className="sr-only">{hint}</p>}
    </div>
  );
}