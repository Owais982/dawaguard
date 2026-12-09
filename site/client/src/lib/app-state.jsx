// App-wide state: language (en / ur / rur), signed-in user, server config.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18N } from '../i18n.js';
import { api } from './api.js';

const Ctx = createContext(null);
const readLang = () => { try { const l = localStorage.getItem('dg-lang'); return ['en', 'ur', 'rur'].includes(l) ? l : 'en'; } catch { return 'en'; } };

export function AppProvider({ children }) {
  const [lang, setLangState] = useState(readLang);
  const [user, setUser] = useState(undefined);       // undefined = still checking
  const [config, setConfig] = useState(null);           // null = still loading

  const setLang = useCallback((l) => { setLangState(l); try { localStorage.setItem('dg-lang', l); } catch { /* private mode */ } }, []);
  useEffect(() => { document.documentElement.lang = lang === 'ur' ? 'ur' : 'en'; document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'; }, [lang]);
  const refreshUser = useCallback(() => api('/auth/me').then((d) => setUser(d.user)).catch(() => setTimeout(() => api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null)), 1500)), []);
  // site settings first (are accounts on? is sign-in required?), then who is signed in.
  // If the server isn't up yet (it may still be starting), keep retrying: never open the tool by guessing.
  useEffect(() => {
    let alive = true, tries = 0;
    const load = () => api('/config').then((c) => { if (!alive) return; setConfig(c); refreshUser(); })
      .catch(() => { if (alive) setTimeout(load, Math.min(5000, 800 + 400 * tries++)); });
    load();
    return () => { alive = false; };
  }, [refreshUser]);
  useEffect(() => { const out = () => setUser(null); window.addEventListener('dg:signed-out', out); return () => window.removeEventListener('dg:signed-out', out); }, []);

  const t = useCallback((k, vars) => {
    let s = I18N[lang][k] ?? I18N.en[k] ?? k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, b);
    return s;
  }, [lang]);
  const cfg = config || { mapsKey: null, ai: null, accounts: false };
  const value = useMemo(() => ({ lang, setLang, t, user, setUser, refreshUser, config: cfg, configLoaded: !!config }), [lang, setLang, t, user, refreshUser, cfg, config]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useApp = () => useContext(Ctx);