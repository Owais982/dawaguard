// Sends the 6-digit sign-up code. With SMTP_* settings (e.g. Gmail + an app password) it sends a real email.
// Without them, on a developer's computer (not production), the code is printed in the server window instead.
import nodemailer from 'nodemailer';

const TEXT = {
  en: { subject: 'Your DawaGuard code: {code}', body: 'Your DawaGuard sign-up code is {code}.\nIt expires in 15 minutes. If you did not ask for it, ignore this email.' },
  ur: { subject: 'دواگارڈ کوڈ: {code}', body: 'آپ کا دواگارڈ سائن اپ کوڈ {code} ہے۔\nیہ 15 منٹ میں ختم ہو جائے گا۔ اگر آپ نے یہ نہیں مانگا تو اس ای میل کو نظر انداز کریں۔' },
  rur: { subject: 'DawaGuard code: {code}', body: 'Aap ka DawaGuard sign up code {code} hai.\nYeh 15 minute mein khatam ho jayega. Agar aap ne yeh nahin manga to is email ko nazar andaz karein.' },
};

const RESET = {
  en: { subject: 'Reset your DawaGuard password: {code}', body: 'Your code to set a new DawaGuard password is {code}.\nIt expires in 15 minutes. If you did not ask for it, ignore this email: your password stays the same.' },
  ur: { subject: 'دواگارڈ پاس ورڈ ری سیٹ کوڈ: {code}', body: 'دواگارڈ کا نیا پاس ورڈ بنانے کے لیے آپ کا کوڈ {code} ہے۔\nیہ 15 منٹ میں ختم ہو جائے گا۔ اگر آپ نے یہ نہیں مانگا تو اس ای میل کو نظر انداز کریں، آپ کا پاس ورڈ وہی رہے گا۔' },
  rur: { subject: 'DawaGuard password reset code: {code}', body: 'DawaGuard ka naya password banane ke liye aap ka code {code} hai.\nYeh 15 minute mein khatam ho jayega. Agar aap ne yeh nahin manga to is email ko nazar andaz karein, aap ka password wohi rahega.' },
};

const WELCOME = {
  en: { subject: 'Welcome to DawaGuard', body: 'Hi {name},\nyour DawaGuard account is ready. You signed up with Google, so next time just choose "Sign in with Google".\nScan medicine packs, check DRAP prices and alerts, and ask about medicines in English, Urdu or Roman Urdu.\nIf this wasn\'t you, reply to this email.' },
  ur: { subject: 'دواگارڈ میں خوش آمدید', body: '{name}،\nآپ کا دواگارڈ اکاؤنٹ تیار ہے۔ آپ نے گوگل سے سائن اپ کیا ہے، اگلی بار "گوگل سے سائن اِن" چنیں۔\nدوا کے پیک اسکین کریں، DRAP کی قیمتیں اور الرٹس دیکھیں، اور ادویات کے بارے میں پوچھیں۔\nاگر یہ آپ نہیں تھے تو اس ای میل کا جواب دیں۔' },
  rur: { subject: 'DawaGuard mein khush aamdeed', body: '{name},\naap ka DawaGuard account tayyar hai. Aap ne Google se sign up kiya hai, agli baar "Google se sign in" chunein.\nDawa ke pack scan karein, DRAP ki qeematein aur alerts dekhein, aur dawaon ke baare mein poochein.\nAgar yeh aap nahin thay to is email ka jawab dein.' },
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createMailer(env = process.env) {
  const production = env.NODE_ENV === 'production';
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    const port = +(env.SMTP_PORT || 465);
    const tx = nodemailer.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } });
    const from = env.MAIL_FROM || `DawaGuard <${env.SMTP_USER}>`;
    const codeMail = (T) => async (to, code, lang = 'en') => {
      const t = T[lang] || T.en; const fill = (s) => s.replaceAll('{code}', code);
      await tx.sendMail({ from, to, subject: fill(t.subject), text: fill(t.body),
        html: `<div style="font-family:sans-serif;font-size:16px"><p>${esc(fill(t.body)).replace(/\n/g, '<br>').replace(code, `<b style="font-size:28px;letter-spacing:4px;color:#86396E">${code}</b>`)}</p></div>` });
    };
    return { kind: 'smtp', sendResetCode: codeMail(RESET), async sendCode(to, code, lang = 'en') {
      const t = TEXT[lang] || TEXT.en; const fill = (s) => s.replaceAll('{code}', code);
      await tx.sendMail({ from, to, subject: fill(t.subject), text: fill(t.body),
        html: `<div style="font-family:sans-serif;font-size:16px"><p>${fill(t.body).replace(/\n/g, '<br>').replace(code, `<b style="font-size:28px;letter-spacing:4px;color:#86396E">${code}</b>`)}</p></div>` });
    }, async sendWelcome(to, name, lang = 'en') {
      const t = WELCOME[lang] || WELCOME.en; const body = t.body.replaceAll('{name}', name || to.split('@')[0]);
      await tx.sendMail({ from, to, subject: t.subject, text: body, html: `<div style="font-family:sans-serif;font-size:16px;line-height:1.6"><h2 style="color:#86396E">${esc(t.subject)}</h2><p>${esc(body).replace(/\n/g, '<br>')}</p></div>` });
    } };
  }
  if (!production) return { kind: 'console', async sendCode(to, code) { console.log(`[mail] No email set up yet. Sign-up code for ${to}: ${code}`); },
    async sendResetCode(to, code) { console.log(`[mail] No email set up yet. Password reset code for ${to}: ${code}`); },
    async sendWelcome(to) { console.log(`[mail] No email set up yet. Welcome email for ${to} not sent.`); } };
  return { kind: 'off', async sendResetCode() { throw Object.assign(new Error('Email sending is not set up (SMTP_*)'), { authCode: 'email_off' }); }, async sendCode() { throw Object.assign(new Error('Email sending is not set up (SMTP_*)'), { authCode: 'email_off' }); },
    async sendWelcome() { /* no email set up: the account still works */ } };
}