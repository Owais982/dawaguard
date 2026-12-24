// Page frame: one sticky see-through ("mirror glass") navbar on top: logo, page links, search, language,
// emergency, alerts, profile. Phones and small tablets: the links open from the menu button as a glass panel.
import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Landing, LandingBg, AuthDialog } from './Landing.jsx';
import { Spinner } from './ui.jsx';
import { useApp } from '../lib/app-state.jsx';
import { api } from '../lib/api.js';
import { Logo } from './art.jsx';
import { IconSearch, IconScan, IconTag, IconUser, IconBook, IconPhone, IconHome, IconStore, IconScale, IconSpark, IconBell, IconMenu, IconDown, IconGlobe, IconPulse, IconX, IconLogout } from './icons.jsx';

// [path, label, icon, also in the phone bottom bar]
const NAV = [
  ['/', 'tabHome', IconHome, true], ['/scan', 'tabScan', IconScan, true], ['/pharmacies', 'tabPharm', IconStore, false], ['/guides', 'tabGuides', IconBook, false],
  ['/prices', 'qPrice', IconScale, true], ['/ask', 'tabAsk', IconSpark, true], ['/alerts', 'tabAlerts', IconBell, false], ['/profile', 'tabProfile', IconUser, false],
];
const NEW_DAYS = 14;
const TALL = '(max-width: 1023px) and (orientation: portrait)';   // screens that get the tall home picture
// if the tall picture is missing, drop it so the browser falls back to the wide one (never a broken-picture icon)
const useWide = (e) => { const pic = e.currentTarget.parentElement; if (pic?.querySelector('source')) pic.querySelectorAll('source').forEach((x) => x.remove()); };   // alerts this recent count as new (red badge)

export function EmergencyDialog({ open, onClose }) {
  const { t } = useApp(); const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal?.(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(92vw,420px)] rounded-3xl p-0 backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm" aria-labelledby="em-title">
      <div className="p-6">
        <h2 id="em-title" className="text-xl font-extrabold text-bad">{t('emTitle')}</h2>
        <p className="mt-2">{t('emText')}</p>
        <div className="mt-4 grid gap-2">
          {[['Rescue', '1122'], ['Edhi', '115']].map(([n, num]) => (
            <a key={num} href={`tel:${num}`} className="flex items-center justify-between rounded-2xl bg-gradient-to-b from-rose-600 to-rose-700 px-4 py-3 font-bold text-white"><span>{n}</span><span className="num text-2xl">{num}</span></a>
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
  return <span className={`grid place-items-center rounded-full bg-gradient-to-b from-slate-700 to-slate-950 font-bold text-white ring-2 ring-white/80 ${className}`} aria-hidden="true">{ch}</span>;
}

// each section's picture, shown blurred behind the whole page (files in client/public/bg)
const PAGE_BG = { '': 'home.png', medicine: 'home.png', reference: 'home.png', scan: 'scan.png', prices: 'prices.png', ask: 'ask.png',
  pharmacies: 'pharmacies.png', alerts: 'alerts.png', guides: 'guides.png', account: 'account.png', profile: 'profile.png' };

function LangSelect({ className = '', id = 'lang' }) {
  const { t, lang, setLang } = useApp();
  return (
    <label className={`glass-strong relative flex h-11 shrink-0 items-center gap-1.5 !rounded-full ps-3 pe-2 text-sm font-semibold text-ink ${className}`}>
      <IconGlobe className="hidden size-4 text-emerald-700 sm:block" /><span className="sr-only">{t('language')}</span>
      <select id={id} value={lang} onChange={(e) => setLang(e.target.value)} className="w-14 cursor-pointer appearance-none bg-transparent pe-4 outline-none">
        <option value="en">EN</option><option value="ur">اردو</option><option value="rur">Roman</option>
      </select>
      <IconDown className="pointer-events-none absolute end-2.5 size-4 text-slate-500" />
    </label>
  );
}

/* name + avatar in the top bar: opens a small menu on hover (mouse) or on click / Enter (touch, keyboard) */
function ProfileMenu({ user }) {
  const { t, setUser } = useApp(); const nav = useNavigate();
  const [open, setOpen] = useState(false); const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const signOut = async () => { setOpen(false); await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {}); setUser(null); nav('/'); };
  const name = user.name || user.email.split('@')[0];
  const item = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-[15px] font-semibold transition';
  return (
    <div ref={box} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" className="flex items-center gap-2 rounded-full xl:bg-white/80 xl:pe-3" aria-haspopup="menu" aria-expanded={open} aria-label={`${t('tabProfile')}: ${name}`} onClick={() => setOpen((o) => !o)}>
        <Avatar user={user} className="size-11 text-lg" />
        <span className="hidden max-w-28 truncate text-base font-bold text-ink xl:inline">{name}</span>
        <IconDown className={`hidden size-4 text-ink transition-transform xl:block ${open ? 'rotate-180' : ''}`} />
      </button>
      {/* pt-2 bridges the gap so the menu stays open while the mouse moves down to it */}
      <div className={`absolute end-0 top-full z-40 pt-2 transition duration-150 ${open ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-1 opacity-0'}`}>
        <div role="menu" aria-label={t('tabProfile')} className="glass-strong w-64 !rounded-2xl p-2">
          <div className="flex items-center gap-3 border-b border-slate-200/80 px-3 pb-3 pt-2">
            <Avatar user={user} className="size-10 text-base" />
            <div className="min-w-0"><p className="truncate font-bold text-ink">{name}</p><p className="truncate text-sm text-slate-600" dir="ltr">{user.email}</p></div>
          </div>
          <div className="pt-2">
            <Link role="menuitem" to="/profile" onClick={() => setOpen(false)} className={`${item} text-ink hover:bg-emerald-50 focus-visible:bg-emerald-50`}><IconUser className="size-5 text-emerald-700" />{t('tabProfile')}</Link>
            <button role="menuitem" type="button" onClick={signOut} className={`${item} text-rose-700 hover:bg-rose-50 focus-visible:bg-rose-50`}><IconLogout className="size-5" />{t('logout')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* page links in the navbar (computers) */
const TOP = NAV.filter(([to]) => to !== '/alerts' && to !== '/profile').map(([to, k, Ic]) => [to, to === '/prices' ? 'tabPrice' : k, Ic]);
function NavLinks() {
  const { t } = useApp();
  // every link sits on the same white chip, so it reads the same on light pages and on the home picture
  const item = ({ isActive }) => `relative flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[15px] font-semibold transition xl:px-3.5 ${isActive
    ? 'bg-slate-900 text-white shadow-[0_6px_16px_-6px_rgba(15,23,42,.7)]'
    : 'bg-white/80 text-slate-800 hover:bg-white hover:text-ink'}`;
  return (
    <nav className="hidden min-w-0 items-center gap-1 lg:flex" aria-label="Main">
      {TOP.map(([to, k, Ic]) => (
        <NavLink key={to} to={to} end={to === '/'} className={item}><Ic className="hidden size-[18px] min-[1440px]:block" />{t(k)}</NavLink>
      ))}
    </nav>
  );
}

/* phones and small tablets: every page in a glass panel under the navbar */
function MobileMenu({ newAlerts, user, onClose }) {
  const { t, setUser } = useApp(); const nav = useNavigate();
  const item = ({ isActive }) => `flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[15px] font-semibold transition ${isActive ? 'bg-slate-900 text-white' : 'text-ink hover:bg-white/80'}`;
  const signOut = async () => { onClose(); await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {}); setUser(null); nav('/'); };
  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t('menu')}>
      <button className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" aria-label={t('close')} onClick={onClose} />
      <div className="glass-strong absolute inset-x-3 top-[4.75rem] max-h-[calc(100dvh-6rem)] overflow-y-auto !rounded-3xl p-3 shadow-2xl">
        <nav className="grid grid-cols-2 gap-1" aria-label="Main">
          {NAV.map(([to, k, Ic]) => (
            <NavLink key={to} to={to} end={to === '/'} className={item} onClick={onClose}>
              <Ic className="size-5 shrink-0" /><span className="min-w-0 flex-1 truncate">{t(k)}</span>
              {to === '/alerts' && newAlerts > 0 && <span className="grid size-6 place-items-center rounded-full bg-rose-500 text-xs font-bold text-white">{newAlerts}</span>}
            </NavLink>
          ))}
        </nav>
        {user && <div className="mt-2 flex items-center gap-3 border-t border-slate-200/80 px-2 pt-3">
          <Avatar user={user} className="size-10 text-base" />
          <div className="min-w-0 flex-1"><p className="truncate font-bold text-ink">{user.name || user.email.split('@')[0]}</p><p className="truncate text-sm text-slate-600" dir="ltr">{user.email}</p></div>
          <button type="button" onClick={signOut} className="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-rose-700 hover:bg-rose-50"><IconLogout className="size-5" />{t('logout')}</button>
        </div>}
      </div>
    </div>
  );
}

export default function Layout() {
  const { t, user, config, configLoaded } = useApp();
  const gated = config.requireLogin && user === null;          // signed out: only the sign-up / sign-in page
  const waiting = !configLoaded || (config.requireLogin && user === undefined);
  const open = !gated && !waiting;
  const [em, setEm] = useState(false);
  const [menu, setMenu] = useState(false);
  const [newAlerts, setNewAlerts] = useState(0);
  const [q, setQ] = useState('');
  const [find, setFind] = useState(false); const findRef = useRef(null);         // search box, opens from the search button
  useEffect(() => { if (find) findRef.current?.focus(); }, [find]);
  const loc = useLocation(); const nav = useNavigate();
  const [auth, setAuth] = useState(null);                        // signed out: 'signup' | 'signin' box open
  useEffect(() => { if (gated && loc.pathname === '/account') setAuth((a) => a || 'signup'); if (!gated) setAuth(null); }, [gated, loc.pathname]);
  useEffect(() => { window.scrollTo(0, 0); setMenu(false); setFind(false); }, [loc.pathname]);
  useEffect(() => { if (!menu) return; const k = (e) => e.key === 'Escape' && setMenu(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [menu]);
  useEffect(() => {
    if (!open) return;
    api('/alerts').then((a) => { const since = Date.now() - NEW_DAYS * 864e5; setNewAlerts(a.items.filter((x) => Date.parse(x.date) >= since).length); }).catch(() => {});
  }, [open]);
  const bg = gated ? 'account.png' : PAGE_BG[loc.pathname.split('/')[1]] || 'home.png';
  // Home (not searching): the hero picture fills the screen behind the top bar
  const hero = open && loc.pathname === '/' && !new URLSearchParams(loc.search).get('q');
  const search = (e) => { e.preventDefault(); if (q.trim()) { nav('/?q=' + encodeURIComponent(q.trim())); setQ(''); setFind(false); } };

  return (
    <div className={`min-h-dvh overflow-x-clip ${gated ? 'flex flex-col' : ''}`}>
      {hero ? (
        // Phones and upright tablets: the mobile picture (DawaGuard-mobile.png, 1:2 portrait) fills the screen, centred,
        // kept to its top so the logo sits under the menu bar. Phones lose only a few % at each side.
        // Wide screens (3:2 or wider, most computers): the wide picture (DawaGuard-BG2.jpg) fills the whole screen, edge to edge.
        // In-between shapes (square-ish windows): the wide picture whole, with a blurred copy filling the rest. The frame is exactly the screen, so nothing sticks out.
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0b3d2e]" aria-hidden="true">
          <div className="absolute inset-0 overflow-hidden">
            <picture><source media={TALL} srcSet="/images/DawaGuard-mobile.png" />
              <img src="/images/DawaGuard-BG2.jpg" alt="" decoding="async" onError={useWide} className="absolute inset-0 size-full scale-125 object-cover blur-2xl brightness-90 saturate-125" /></picture>
            <picture><source media={TALL} srcSet="/images/DawaGuard-mobile.png" />
              <img src="/images/DawaGuard-BG2.jpg" alt="" fetchPriority="high" decoding="async" onError={useWide} className="absolute inset-0 size-full object-contain [@media(min-aspect-ratio:3/2)]:object-cover [@media(max-width:1023px)_and_(orientation:portrait)]:object-cover [@media(max-width:1023px)_and_(orientation:portrait)]:object-[50%_0%]" /></picture>
          </div>
        </div>
      ) : gated ? <LandingBg /> : <>
        <div className="page-bg-frame" aria-hidden="true"><div className="page-bg" style={{ backgroundImage: `url(/bg/${bg})` }} /></div>
        <div className="page-veil" aria-hidden="true" />
      </>}

      {open && menu && <MobileMenu newAlerts={newAlerts} user={user} onClose={() => setMenu(false)} />}

      <div className={gated ? 'flex flex-1 flex-col' : ''}>
        {/* sticky mirror-glass navbar: no colour of its own, the page shows through it (blurred) */}
        <header className="sticky top-0 z-50 shrink-0 px-2 pt-2 sm:px-4 sm:pt-3 lg:px-6">
          <div className="relative mx-auto flex h-16 max-w-[1600px] items-center gap-1.5 rounded-[1.4rem] border border-white/40 bg-transparent px-2 shadow-[0_10px_30px_-14px_rgba(15,23,42,.3),inset_0_1px_0_rgba(255,255,255,.45)] backdrop-blur-md min-[400px]:gap-2 sm:px-3 lg:gap-3">
            {open && <button className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/70 text-emerald-800 lg:hidden" aria-label={t('menu')} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>{menu ? <IconX /> : <IconMenu />}</button>}
            <Link to="/" className={`flex h-11 min-w-0 shrink-0 items-center gap-2 rounded-full ps-1 text-lg font-extrabold ${gated ? 'text-white' : 'text-ink sm:bg-white/80 sm:pe-4 lg:bg-transparent lg:pe-0 xl:bg-white/80 xl:pe-4'}`} aria-label="DawaGuard home"><Logo className="h-9 w-auto" /><span className={open ? 'hidden sm:inline lg:hidden xl:inline' : 'hidden sm:inline'}>Dawa<span className="text-emerald-600">Guard</span></span></Link>
            {open && <NavLinks />}
            <div className="ms-auto flex shrink-0 items-center gap-1.5 min-[400px]:gap-2">
              {open && <>
                <form role="search" onSubmit={search} className={`focus-within:ring-2 focus-within:ring-emerald-500/40 ${find ? 'flex' : 'hidden'} absolute inset-x-2 top-[calc(100%+.5rem)] h-14 items-center gap-3 rounded-full border border-white/60 bg-white/90 ps-5 pe-1.5 shadow-xl backdrop-blur-xl lg:start-auto lg:w-[34rem]`}>
                  <IconSearch className="size-5 shrink-0 text-slate-500" />
                  <label htmlFor="top-q" className="sr-only">{t('topSearchPh')}</label>
                  <input id="top-q" ref={findRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setFind(false)} className="min-w-0 flex-1 bg-transparent text-[15px] !outline-none !shadow-none !ring-0 !border-0 placeholder:text-slate-500" placeholder={t('topSearchPh')} autoComplete="off" />
                  <button className="btn !h-11 !rounded-full !px-5">{t('tabSearch')}</button>
                </form>
                <button type="button" className="grid size-11 place-items-center rounded-full bg-white/70 text-slate-800" aria-label={t('tabSearch')} aria-expanded={find} onClick={() => setFind((f) => !f)}><IconSearch className="size-5" /></button>
              </>}
              <LangSelect />
              <button onClick={() => setEm(true)} aria-label={t('emergency')} className="flex h-11 items-center gap-1.5 rounded-full bg-gradient-to-b from-rose-500 to-rose-600 px-3 text-sm font-bold text-white shadow-[0_6px_16px_-4px_rgba(225,29,72,.6)] min-[400px]:px-4"><IconPhone className="size-4" />1122</button>
              {open && <NavLink to="/alerts" className="relative hidden size-11 place-items-center rounded-full bg-white/70 text-slate-800 min-[400px]:grid" aria-label={newAlerts ? t('alertsBadge', { n: newAlerts }) : t('tabAlerts')}>
                <IconBell className="size-5" />{newAlerts > 0 && <span className="absolute -end-1 -top-1 grid size-5 place-items-center rounded-full bg-rose-500 text-[11px] font-bold text-white ring-2 ring-white">{newAlerts}</span>}</NavLink>}
              {open && user && <div className="hidden sm:block"><ProfileMenu user={user} /></div>}
              {gated && <>
                <button type="button" onClick={() => setAuth('signin')} className="h-11 rounded-full bg-white/70 px-3 text-sm font-bold text-ink hover:bg-white min-[400px]:px-4">{t('signinTab')}</button>
                <button type="button" onClick={() => setAuth('signup')} className="btn hidden h-11 !rounded-full !px-5 sm:inline-flex">{t('signupTab')}</button>
              </>}
            </div>
          </div>
        </header>

        <main className={`mx-auto w-full px-4 pt-4 sm:px-6 lg:px-8 lg:pb-10 ${open ? 'max-w-[1600px] pb-12' : gated ? 'flex max-w-[1400px] flex-1 flex-col !pb-2' : 'max-w-xl pb-12'}`}>
          {waiting ? <Spinner label={t('loading')} /> : gated ? <Landing onAuth={setAuth} /> : <Outlet />}
          <p className={hero ? 'fixed inset-x-0 bottom-3 z-10 mx-auto w-fit max-w-[92%] rounded-2xl bg-slate-950/55 px-3 py-1.5 text-center text-xs font-medium text-white backdrop-blur-sm' : gated ? 'mt-2 text-center text-xs text-white/70' : 'mt-10 text-center text-xs text-slate-600'}>{t('disclaimer')}</p>
        </main>
      </div>

      <EmergencyDialog open={em} onClose={() => setEm(false)} />
      {gated && <AuthDialog mode={auth} onClose={() => { setAuth(null); if (loc.pathname === '/account') nav('/', { replace: true }); }} />}
    </div>
  );
}