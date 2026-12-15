// Page frame: header (logo, language, emergency), desktop nav, phone bottom nav, footer.
import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { AccountPage } from '../pages/Account.jsx';
import { Spinner } from './ui.jsx';
import { useApp } from '../lib/app-state.jsx';
import { IconSearch, IconScan, IconTag, IconChat, IconPin, IconUser, IconAlert, IconBook, IconPhone } from './icons.jsx';

const NAV = [
  ['/', 'tabSearch', IconSearch, true], ['/scan', 'tabScan', IconScan, true], ['/prices', 'tabPrice', IconTag, false], ['/ask', 'tabAsk', IconChat, true],
  ['/pharmacies', 'tabPharm', IconPin, true], ['/alerts', 'tabAlerts', IconAlert, false], ['/guides', 'tabGuides', IconBook, false],
];

export function EmergencyDialog({ open, onClose }) {
  const { t } = useApp(); const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal?.(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(92vw,420px)] rounded-2xl p-0 backdrop:bg-plum-dark/60" aria-labelledby="em-title">
      <div className="p-6">
        <h2 id="em-title" className="text-xl font-extrabold text-bad">{t('emTitle')}</h2>
        <p className="mt-2">{t('emText')}</p>
        <div className="mt-4 grid gap-2">
          {[['Rescue', '1122'], ['Edhi', '115']].map(([n, num]) => (
            <a key={num} href={`tel:${num}`} className="flex items-center justify-between rounded-xl bg-bad px-4 py-3 text-white font-bold"><span>{n}</span><span className="num text-2xl">{num}</span></a>
          ))}
        </div>
        <p className="mt-3 text-sm muted">{t('emNote')}</p>
        <button className="btn-ghost mt-4 w-full" onClick={onClose}>{t('close')}</button>
      </div>
    </dialog>
  );
}

/* round badge with the first letter of the name (or email) */
export function Avatar({ user, className = 'size-8 text-sm' }) {
  const ch = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();
  return <span className={`grid place-items-center rounded-full bg-sun font-extrabold text-plum-dark ${className}`} aria-hidden="true">{ch}</span>;
}

// each section's picture, shown behind the whole page (files in client/public/bg)
const PAGE_BG = { '': 'home.png', medicine: 'home.png', reference: 'home.png', scan: 'scan.png', prices: 'prices.png', ask: 'ask.png',
  pharmacies: 'pharmacies.png', alerts: 'alerts.png', guides: 'guides.png', account: 'account.png', profile: 'profile.png' };

export default function Layout() {
  const { t, lang, setLang, user, config, configLoaded } = useApp();
  const gated = config.requireLogin && user === null;          // signed out: only the sign-up / sign-in page
  const waiting = !configLoaded || (config.requireLogin && user === undefined);
  const open = !gated && !waiting;
  const [em, setEm] = useState(false);
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const link = ({ isActive }) => `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-white/15 text-sun' : 'text-white/85 hover:text-white'}`;
  return (
    <div className="min-h-dvh flex flex-col">
      <div className="page-bg" aria-hidden="true" style={{ backgroundImage: `url(/bg/${gated ? 'account.png' : PAGE_BG[loc.pathname.split('/')[1]] || 'home.png'})` }} />
      <header className="sticky top-0 z-30 bg-plum text-white shadow">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-extrabold text-lg" aria-label="DawaGuard home">
            <img src="/favicon.svg" alt="" className="size-8" /> <span className="hidden min-[380px]:inline font-sans">DawaGuard</span>
          </Link>
          {open && <nav className="hidden lg:flex items-center gap-0.5 ms-3" aria-label="Main">
            {NAV.map(([to, k, Ic]) => <NavLink key={to} to={to} end={to === '/'} className={link}><Ic className="size-4" />{t(k)}</NavLink>)}
          </nav>}
          <div className="ms-auto flex items-center gap-2">
            <label className="sr-only" htmlFor="lang">{t('language')}</label>
            <select id="lang" value={lang} onChange={(e) => setLang(e.target.value)} className="w-24 rounded-lg bg-white/10 px-1.5 py-1.5 text-sm font-semibold text-white [&>option]:text-ink">
              <option value="en">English</option><option value="ur">اردو</option><option value="rur">Roman Urdu</option>
            </select>
            {open && (user
              ? <NavLink to="/profile" title={`${t('tabProfile')}: ${user.name || user.email}`} aria-label={t('tabProfile')} className="hidden lg:block rounded-full ring-2 ring-white/30 hover:ring-sun"><Avatar user={user} /></NavLink>
              : <NavLink to="/account" className="hidden lg:flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold"><IconUser className="size-4" />{t('login')}</NavLink>)}
            <button onClick={() => setEm(true)} aria-label={t('emergency')} className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sun px-2.5 py-1.5 text-sm font-bold text-plum-dark"><IconPhone className="size-4" /><span className="hidden sm:inline">{t('emergency')}</span></button>
          </div>
        </div>
      </header>
      <main className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-6 lg:pb-12 ${open ? 'pb-28' : 'pb-12'}`}>{waiting ? <Spinner label={t('loading')} /> : gated ? <AccountPage gate /> : <Outlet />}</main>
      <footer className="hidden lg:block border-t border-line bg-white py-6 text-center text-sm muted">{t('disclaimer')}</footer>
      {open && <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
        {NAV.filter((n) => n[3]).slice(0, 4).map(([to, k, Ic]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-rose' : 'text-muted'}`}><Ic className="size-6" />{t(k)}</NavLink>
        ))}
        <NavLink to={user ? '/profile' : '/account'} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-rose' : 'text-muted'}`}>
          {user ? <Avatar user={user} className="size-6 text-xs" /> : <IconUser className="size-6" />}{user ? t('tabProfile') : t('login')}</NavLink>
      </nav>}
      <EmergencyDialog open={em} onClose={() => setEm(false)} />
    </div>
  );
}