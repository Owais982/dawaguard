// Illustrations for the glass design (inline SVG, graphite + emerald). Decorative: hidden from screen readers.
import { useId } from 'react';

const uid = (id) => id.replace(/:/g, '');

/* shield with a capsule: the DawaGuard logo */
export function Logo({ className = 'h-20 w-auto' }) {
  const u = uid(useId());
  return (
    <svg viewBox="0 0 80 88" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`a${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6EE7B7" /><stop offset=".5" stopColor="#10B981" /><stop offset="1" stopColor="#065F46" /></linearGradient>
        <linearGradient id={`b${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#D1FAE5" /></linearGradient>
      </defs>
      <path d="M40 2c10 8 22 12 34 12a4 4 0 0 1 4 4v24c0 24-16 38-36 45a6 6 0 0 1-4 0C18 80 2 66 2 42V18a4 4 0 0 1 4-4C18 14 30 10 40 2z" fill={`url(#b${u})`} />
      <path d="M40 9c9 6 19 10 30 10v23c0 20-13 32-30 38C23 74 10 62 10 42V19c11 0 21-4 30-10z" fill={`url(#a${u})`} />
      <g transform="translate(40 44) rotate(-45)"><rect x="-20" y="-9" width="40" height="18" rx="9" fill="#fff" /><path d="M0-9h11a9 9 0 0 1 0 18H0z" fill="#34D399" /></g>
    </svg>
  );
}

/* big shield with a tick and an orbit ring (home hero) */
export function HeroShield({ className = 'h-52 w-auto' }) {
  const u = uid(useId());
  return (
    <svg viewBox="0 0 300 220" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`s${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#34D399" /><stop offset=".5" stopColor="#059669" /><stop offset="1" stopColor="#0F172A" /></linearGradient>
        <linearGradient id={`e${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ECFDF5" /><stop offset="1" stopColor="#6EE7B7" /></linearGradient>
        <linearGradient id={`r${u}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2DD4BF" /><stop offset=".5" stopColor="#34D399" stopOpacity=".9" /><stop offset="1" stopColor="#A7F3D0" /></linearGradient>
        <radialGradient id={`g${u}`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#6EE7B7" stopOpacity=".45" /><stop offset="1" stopColor="#6EE7B7" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="150" cy="110" rx="140" ry="100" fill={`url(#g${u})`} />
      <ellipse cx="150" cy="132" rx="118" ry="34" fill="none" stroke={`url(#r${u})`} strokeWidth="7" transform="rotate(-14 150 132)" opacity=".85" />
      <path d="M150 12c22 16 46 25 70 25a6 6 0 0 1 6 6v50c0 50-33 78-72 92a10 10 0 0 1-8 0c-39-14-72-42-72-92V43a6 6 0 0 1 6-6c24 0 48-9 70-25z" fill={`url(#e${u})`} />
      <path d="M150 24c19 13 40 21 61 22v46c0 42-28 66-61 79-33-13-61-37-61-79V46c21-1 42-9 61-22z" fill={`url(#s${u})`} />
      <path d="M150 24c19 13 40 21 61 22v20c-30 4-70 20-122 60V46c21-1 42-9 61-22z" fill="#fff" opacity=".12" />
      <path d="M118 98l22 22 44-48" fill="none" stroke="#fff" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 132a118 34 0 0 0 236 0" fill="none" stroke={`url(#r${u})`} strokeWidth="7" transform="rotate(-14 150 132)" />
      <circle cx="262" cy="40" r="5" fill="#6EE7B7" /><circle cx="40" cy="70" r="4" fill="#A7F3D0" />
    </svg>
  );
}

/* tipped-over bottle with pills (bottom of the sidebar) */
export function PillSpill({ className = 'w-full' }) {
  const u = uid(useId());
  const pills = [[120, 128, 13], [146, 136, 12], [170, 128, 13], [196, 140, 11], [134, 148, 11], [160, 150, 12], [186, 156, 10], [212, 150, 10], [108, 146, 10]];
  return (
    <svg viewBox="0 0 230 170" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`b${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6EE7B7" /><stop offset=".5" stopColor="#059669" /><stop offset="1" stopColor="#064E3B" /></linearGradient>
        <radialGradient id={`p${u}`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".7" stopColor="#E5E7EB" /><stop offset="1" stopColor="#9CA3AF" /></radialGradient>
      </defs>
      <ellipse cx="120" cy="150" rx="110" ry="14" fill="#020617" opacity=".35" />
      <g transform="translate(70 92) rotate(-62)"><rect x="-40" y="-34" width="80" height="78" rx="18" fill={`url(#b${u})`} /><rect x="-32" y="-46" width="64" height="16" rx="5" fill="#E5E7EB" /><rect x="-36" y="-34" width="10" height="70" rx="5" fill="#fff" opacity=".25" /></g>
      {pills.map(([x, y, r]) => <g key={`${x}-${y}`}><ellipse cx={x} cy={y} rx={r} ry={r * 0.62} fill={`url(#p${u})`} /><path d={`M${x - r * 0.6} ${y}h${r * 1.2}`} stroke="#D1D5DB" strokeWidth="1.6" /></g>)}
    </svg>
  );
}

/* two capsules for the result banner */
export function Capsules({ className = '' }) {
  const u = uid(useId());
  return (
    <svg viewBox="0 0 160 90" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`c${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A7F3D0" /><stop offset=".5" stopColor="#0D9488" /><stop offset="1" stopColor="#134E4A" /></linearGradient>
        <linearGradient id={`w${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#CBD5E1" /></linearGradient>
      </defs>
      <g transform="translate(96 40) rotate(-30)"><rect x="-44" y="-16" width="88" height="32" rx="16" fill={`url(#w${u})`} /><path d="M0-16h28a16 16 0 0 1 0 32H0z" fill={`url(#c${u})`} /><rect x="-36" y="-11" width="60" height="5" rx="2.5" fill="#fff" opacity=".7" /></g>
      <g transform="translate(46 70) rotate(12)"><rect x="-30" y="-11" width="60" height="22" rx="11" fill={`url(#w${u})`} /><path d="M0-11h19a11 11 0 0 1 0 22H0z" fill={`url(#c${u})`} /></g>
      <ellipse cx="138" cy="78" rx="12" ry="7" fill={`url(#w${u})`} /><ellipse cx="116" cy="82" rx="10" ry="6" fill={`url(#w${u})`} />
    </svg>
  );
}

/* Faisal Mosque and Minar-e-Pakistan at dusk */
export function Skyline({ className = 'absolute inset-0 size-full' }) {
  const u = uid(useId());
  return (
    <svg viewBox="0 0 300 140" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`k${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0B1120" /><stop offset=".55" stopColor="#1E293B" /><stop offset="1" stopColor="#065F46" /></linearGradient>
        <linearGradient id={`m${u}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A7F3D0" stopOpacity=".95" /><stop offset="1" stopColor="#34D399" stopOpacity=".85" /></linearGradient>
      </defs>
      <rect width="300" height="140" fill={`url(#k${u})`} />
      <circle cx="250" cy="30" r="40" fill="#6EE7B7" opacity=".14" /><ellipse cx="80" cy="20" rx="60" ry="14" fill="#fff" opacity=".06" />
      <path d="M0 120c40-8 80-6 120 0s80 8 120 0 60-6 60-6v26H0z" fill="#064E3B" opacity=".75" />
      <g fill={`url(#m${u})`}>
        <path d="M168 118l22-34 22 34z" /><rect x="160" y="88" width="3" height="30" /><rect x="216" y="88" width="3" height="30" /><path d="M159.5 88l2-7 2 7zM215.5 88l2-7 2 7z" /><rect x="150" y="116" width="80" height="4" />
        <path d="M262 10l3 10h-6z" /><rect x="259" y="20" width="6" height="8" /><path d="M258 28h8l2 6h-12z" /><path d="M257 34h10l3 34h-16z" /><path d="M252 66h20l2 8h-24z" /><path d="M253 74h18l4 26h-26z" /><path d="M242 98h40l6 14h-52z" /><path d="M232 110h60v8h-60z" />
      </g>
      <path d="M226 52h10l4-8 5 16 4-8h10" fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}