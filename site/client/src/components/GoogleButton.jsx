// "Sign up / Sign in with Google" (Google Identity Services). Google shows its own button and popup;
// we receive an ID token (credential) and send it to our server, which checks it with Google's keys.
import { useEffect, useRef, useState } from 'react';

let loading = null;
function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!loading) loading = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = ok; s.onerror = () => { loading = null; no(new Error('gis')); }; document.head.appendChild(s);
  });
  return loading;
}

/* Google's "G" logo (official colours) */
export const GoogleG = ({ className = 'size-5' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/* shown while Google sign-in isn't set up yet (no GOOGLE_CLIENT_ID): same look, can't be pressed */
export function GoogleButtonOff({ mode, t }) {
  return (
    <div className="grid gap-1 justify-items-center">
      <button type="button" disabled aria-describedby="g-off" className="flex min-h-11 w-full max-w-[360px] items-center justify-center gap-3 rounded-full border border-line bg-white px-4 font-semibold text-ink/50 cursor-not-allowed">
        <GoogleG className="size-5 opacity-60" />{t(mode === 'signup' ? 'gSignup' : 'gSignin')}
      </button>
      <span id="g-off" className="text-xs muted">{t('gSoon')}</span>
    </div>
  );
}

/* Our own "Sign up / Sign in with Google" button: always the same plain button (never "Sign in as <name>").
   Click -> Google's popup with the account chooser -> Google gives a short-lived access token -> our server
   checks it with Google and creates the account / signs in. */
export default function GoogleButton({ clientId, mode, t, onCredential, onError }) {
  const client = useRef(null);
  const cb = useRef(onCredential); cb.current = onCredential;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadGis().then(() => {
      if (!alive) return;
      client.current = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: 'openid email profile',
        callback: (r) => { if (r?.access_token) cb.current({ accessToken: r.access_token }); else onError?.(); },
        error_callback: (e) => { if (e?.type !== 'popup_closed') onError?.(); },   // closing the popup is not an error
      });
      setReady(true);
    }).catch(() => { if (alive) { setFailed(true); onError?.(); } });
    return () => { alive = false; };
  }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (failed) return null;
  return (
    <div className="flex justify-center">
      <button type="button" disabled={!ready} data-testid="google-button" onClick={() => client.current?.requestAccessToken({ prompt: 'select_account' })}
        className="flex min-h-11 w-full max-w-[360px] items-center justify-center gap-3 rounded-full border border-line bg-white px-4 font-semibold text-ink hover:bg-plum-50 hover:border-plum/30 disabled:opacity-60">
        <GoogleG className="size-5" />{t(mode === 'signup' ? 'gSignup' : 'gSignin')}
      </button>
    </div>
  );
}