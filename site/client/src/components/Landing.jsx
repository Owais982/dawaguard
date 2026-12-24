// Signed-out start page: the DRAP building photo, the headline, a search bar and four badges.
// Clicking the search bar (or Sign up / Sign in in the top bar) opens the sign-up / sign-in box.
import { useEffect, useRef } from 'react';
import { AccountPage } from '../pages/Account.jsx';
import { useApp } from '../lib/app-state.jsx';
import { IconBarcode, IconSearch, IconShield, IconSpark, IconHeart, IconFlag, IconX } from './icons.jsx';

// The photo, darkened on the left (computers) or top (phones) so the white text stays readable.
// Wide screens: signup.png; phones and upright tablets: signup-mobile.png.
export function LandingBg() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B1120]" aria-hidden="true">
      {/* phones and upright tablets: the tall picture (signup-mobile.png); if it's missing, the wide one */}
      <picture>
        <source media="(max-width: 1023px) and (orientation: portrait)" srcSet="/images/signup-mobile.png" />
        <img src="/images/signup.png" alt="" fetchPriority="high" decoding="async" onError={(e) => e.currentTarget.parentElement?.querySelectorAll('source').forEach((x) => x.remove())}
          className="absolute inset-0 size-full object-cover object-[72%_50%] [@media(max-width:1023px)_and_(orientation:portrait)]:object-center" />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B1120]/85 via-[#0B1120]/60 to-[#0B1120]/80 md:bg-gradient-to-r md:from-[#0B1120]/90 md:via-[#0B1120]/55 md:to-[#0B1120]/5" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0B1120]/80 to-transparent" />
    </div>
  );
}

export function Landing({ onAuth }) {
  const { t } = useApp();
  const badges = [[IconShield, 'lpB1'], [IconSpark, 'lpB2'], [IconHeart, 'lpB3'], [IconFlag, 'lpB4']];
  return (
    <section className="flex flex-1 flex-col justify-between gap-6 text-white [@media(max-height:680px)]:gap-4" aria-labelledby="lp-title">
      <div className="max-w-2xl pt-[3vh] lg:pt-[7vh]">
        <h1 id="lp-title" className="text-5xl font-extrabold tracking-tight drop-shadow sm:text-6xl lg:text-7xl [@media(max-height:820px)]:lg:text-6xl [@media(max-height:680px)]:text-4xl [@media(max-height:680px)]:sm:text-5xl">Dawa<span className="text-emerald-400">Guard</span></h1>
        <p className="mt-3 text-3xl font-extrabold leading-tight drop-shadow sm:text-4xl lg:text-5xl [@media(max-height:820px)]:lg:text-4xl [@media(max-height:680px)]:mt-2 [@media(max-height:680px)]:text-2xl [@media(max-height:680px)]:sm:text-3xl">{t('lpA')}<br />{t('lpB')} <span className="text-emerald-400">{t('lpC')}</span></p>
        <p className="mt-5 max-w-xl text-base text-white/85 sm:text-lg [@media(max-height:820px)]:mt-3 [@media(max-height:680px)]:text-sm [@media(max-height:680px)]:sm:text-base">{t('lpSub')}</p>
        <button type="button" onClick={() => onAuth('signup')} aria-describedby="lp-note"
          className="mt-7 [@media(max-height:820px)]:mt-5 [@media(max-height:680px)]:mt-4 flex h-14 w-full max-w-xl items-center gap-2 rounded-full bg-white ps-2 pe-1.5 text-start shadow-2xl ring-emerald-400/60 transition hover:ring-4 focus-visible:ring-4 focus-visible:outline-none sm:h-16">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700 sm:size-12"><IconBarcode className="size-5 sm:size-6" /></span>
          <span className="min-w-0 flex-1 truncate text-[15px] text-slate-500 sm:text-base">{t('lpSearchPh')}</span>
          <span className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#0B1120] px-4 font-bold text-white sm:h-12 sm:px-6"><IconSearch className="size-5" /><span className="hidden min-[360px]:inline">{t('lpCheck')}</span></span>
        </button>
        <p id="lp-note" className="mt-3 text-sm text-white/75">{t('lpSearchNote')}</p>
      </div>

      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/15 bg-white/10 backdrop-blur-md lg:grid-cols-4">
        {badges.map(([Icon, k]) => (
          <li key={k} className="flex items-center gap-3 bg-slate-950/35 px-4 py-4 sm:px-6 sm:py-5 [@media(max-height:820px)]:sm:py-3.5 [@media(max-height:680px)]:py-2.5 [@media(max-height:680px)]:sm:py-2.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/30"><Icon className="size-6" /></span>
            <span className="text-sm font-semibold leading-snug sm:text-base">{t(k)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The sign-up / sign-in box over the page.
export function AuthDialog({ mode, next, onClose }) {
  const { t } = useApp(); const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (mode && !d.open) d.showModal?.(); if (!mode && d.open) d.close(); }, [mode]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="auth-title"
      className="m-auto max-h-[94dvh] w-[min(94vw,30rem)] overflow-y-auto rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-slate-950/65 backdrop:backdrop-blur-sm">
      {mode && <div className="relative p-5 sm:p-7">
        <button type="button" onClick={onClose} className="absolute end-3 top-3 grid size-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100" aria-label={t('close')}><IconX className="size-5" /></button>
        <p className="mb-3 pe-10 text-sm text-slate-600">{t('lpJoin')}</p>
        <AccountPage key={mode} gate modal start={mode} next={next} />
      </div>}
    </dialog>
  );
}