// Password field with a show/hide (eye) button.
import { useState } from 'react';

const Eye = ({ off }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{off && <path d="M3 3l18 18" />}
  </svg>
);

export default function PasswordInput({ id, name, value, onChange, autoComplete, t, invalid, describedBy, required = true }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={name} type={show ? 'text' : 'password'} required={required} value={value} onChange={onChange} autoComplete={autoComplete}
        dir="ltr" className={`input pe-12 ${invalid ? 'border-bad focus:border-bad focus:ring-bad/30' : ''}`} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? t('hidePw') : t('showPw')} aria-pressed={show} aria-controls={id}
        className="absolute inset-y-0 end-0 grid w-12 place-items-center rounded-e-xl text-muted hover:text-rose"><Eye off={show} /></button>
    </div>
  );
}