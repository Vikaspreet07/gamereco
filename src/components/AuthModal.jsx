import React, { useEffect, useRef, useState } from 'react';
import { X, ArrowRight, Eye, EyeOff, MailCheck } from 'lucide-react';
import { GameRecoBrand } from './GameRecoBrand';
import { api, setStoredToken } from '../api';

const inputStyle = 'mt-1.5 w-full px-4 py-3 rounded-2xl border border-black/10 bg-white text-base font-normal outline-none focus:ring-2 focus:ring-[#e5a035]';
const titles = {
  login: 'Welcome back', signup: 'Start your vault', verify: 'Check your inbox',
  forgot: 'Reset password', reset: 'Choose a new password',
};
const actions = {
  login: 'Log in to Vault', signup: 'Send verification code', verify: 'Verify and create account',
  forgot: 'Send reset code', reset: 'Reset password',
};

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const dialog = useRef(null);
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [otp, setOtp] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [now, setNow] = useState(Date.now);
  const [emailStatus, setEmailStatus] = useState(null);
  const [check, setCheck] = useState(0);
  const needsEmail = mode === 'signup' || mode === 'forgot';
  const directSignup = mode === 'signup' && emailStatus?.verificationRequired === false;
  const emailReady = directSignup || emailStatus?.configured === true;
  useEffect(() => {
    if (!needsEmail && mode !== 'login') return;
    let active = true;
    setEmailStatus(null);
    api.emailStatus().then(status => {
      if (active) setEmailStatus(status);
    }).catch(() => { if (active) setEmailStatus({}); });
    return () => { active = false; };
  }, [needsEmail, mode, check]);
  const verifying = mode === 'verify' || mode === 'reset';
  const seconds = Math.max(0, Math.ceil(((challenge?.expiresAt || 0) - now) / 1000));
  const wait = Math.max(0, Math.ceil(((challenge?.resendAt || 0) - now) / 1000));

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);
  useEffect(() => {
    if (verifying && !busy) dialog.current.querySelector('[name=otp]')?.focus();
  }, [verifying, busy]);

  function change(next) {
    setMode(next);
    setError('');
    setNotice('');
    setShowPassword(false);
    setPassword('');
    setOtp('');
    setChallenge(null);
  }

  function received(data, next, resent = false) {
    const start = Date.now();
    setNow(start);
    setMode(next);
    setShowPassword(false);
    if (!resent) setPassword('');
    setOtp('');
    setChallenge({
      id: data.challengeId,
      expiresAt: start + data.expiresIn * 1000,
      resendAt: start + data.resendAfter * 1000,
    });
    setNotice(resent ? 'Use the newest code in your inbox.' : '');
  }

  async function perform(resend = false) {
    if (busy || (needsEmail && !emailReady)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const target = email.trim().toLowerCase();
      if (resend) {
        const data = mode === 'reset' ? await api.requestReset(target) : await api.signupResend(target, challenge.id);
        received(data, mode, true);
      } else if (mode === 'signup') {
        const data = await api.signup(name.trim(), target, password);
        if (data.user) {
          setStoredToken(data.token);
          onSuccess(data.user);
        } else {
          received(data, 'verify');
        }
      } else if (mode === 'forgot') {
        received(await api.requestReset(target), 'reset');
      } else if (mode === 'reset') {
        await api.confirmReset(target, otp, challenge.id, password);
        change('login');
        setNotice('Password changed. Log in with your new password.');
      } else {
        const data = mode === 'verify'
          ? await api.signupVerify(target, otp, challenge.id)
          : await api.login(target, password);
        setStoredToken(data.token);
        onSuccess(data.user);
      }
    } catch (err) {
      if (err.retryAfter && challenge) {
        setChallenge({ ...challenge, resendAt: Date.now() + err.retryAfter * 1000 });
      }
      if (verifying && !resend) setOtp('');
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="auth-title" onCancel={e => busy ? e.preventDefault() : onClose()}
      className="m-auto w-[92vw] max-w-[420px] rounded-[28px] max-h-[94dvh] overflow-y-auto bg-[#f3f2ee] text-[#141414] shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      <div className="relative px-5 sm:px-7 pt-6 pb-7">
        <button type="button" disabled={busy} onClick={onClose} aria-label="Close"
          className="absolute top-4 right-4 rounded-full p-2 bg-white hover:bg-zinc-200"><X size={18}/></button>
        <div className="flex items-center justify-center gap-2 font-extrabold tracking-tight">
          <GameRecoBrand />
        </div>
        {verifying && <div className="grid place-items-center w-14 h-14 rounded-2xl mt-5 mx-auto bg-[#111927] text-[#89f7ff]"><MailCheck size={28}/></div>}
        <h2 id="auth-title" className="mt-4 text-center text-2xl font-extrabold tracking-tight">{titles[mode]}<span className="text-[#c98215]">.</span></h2>
        {verifying ? (
          <p className="text-center mt-2 text-sm text-zinc-600 break-words">
            {mode === 'reset' ? 'If an account exists, a code will arrive at ' : 'Enter the code we sent to '}
            <strong>{email.trim()}</strong>
          </p>
        ) : mode === 'forgot' ? (
          <p className="mt-2 text-sm text-center text-zinc-600">Enter your account email to receive a six-digit code.</p>
        ) : (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#e6e3dc] mt-5">
            {['login','signup'].map(item => (
              <button type="button" key={item} disabled={busy} onClick={() => change(item)}
                aria-pressed={item === mode} className={'py-2 rounded-full text-sm font-bold ' + (item === mode ? 'bg-white shadow-sm' : '')}>
                {item === 'login' ? 'Log in' : 'Sign up'}
              </button>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-800 rounded-xl p-3 bg-red-100">{error}</p>}
        {notice && <p role="status" className="mt-4 text-sm text-emerald-900 rounded-xl p-3 bg-emerald-100">{notice}</p>}
        {needsEmail && !emailReady ? (
          <div className="mt-5 text-center">
            {emailStatus === null ? <p role="status" className="text-sm">Checking availability…</p> : (
              <>
                <div role="status" className="rounded-2xl bg-white px-5 py-5 text-sm">
                  <MailCheck size={26} className="mx-auto mb-3 text-[#84520a]"/>
                  <p className="font-bold">Email verification is temporarily unavailable</p>
                  <p className="mt-2 text-zinc-600">{mode === 'signup'
                    ? 'New accounts require a code sent to your inbox. Please try again later.'
                    : 'We can’t send password reset codes right now. Please try again later.'}</p>
                </div>
                <button type="button" onClick={() => setCheck(n => n + 1)}
                  className="mt-4 w-full rounded-full bg-[#121a28] text-white font-bold text-sm py-3">Try again</button>
              </>
            )}
            <button type="button" onClick={() => change('login')}
              className="mt-4 text-sm underline">Log in to an existing account</button>
          </div>
        ) : (
        <form onSubmit={e => { e.preventDefault(); perform(); }} className="mt-5">
          <fieldset disabled={busy} className="space-y-4 text-xs font-semibold">
            {mode === 'signup' && <label className="block">Player name
              <input required autoComplete="nickname" maxLength={80} value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g. Ezio Auditore" className={inputStyle}/>
            </label>}
            {!verifying && <label className="block">Email address
              <input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="your.real.email@gmail.com" className={inputStyle}/>
            </label>}
            {verifying && <div>
              <label className="block">Verification code
                <input name="otp" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                  value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onPaste={e => { e.preventDefault(); setOtp(e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)); }}
                  placeholder="000000" className={inputStyle + ' text-center text-2xl font-bold tracking-[.35em] tabular-nums'}/>
              </label>
              <div className="flex items-center justify-between gap-2 mt-3">
                <span className="text-zinc-600 tabular-nums">{seconds ? 'Expires in ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : 'Code expired'}</span>
                <button type="button" disabled={wait > 0} className="underline disabled:no-underline disabled:opacity-60"
                  onClick={() => !seconds && mode === 'verify' ? change('signup') : perform(true)}>
                  {!seconds && mode === 'verify' ? 'Start again' : wait ? 'Resend in ' + wait + 's' : 'Resend code'}
                </button>
              </div>
            </div>}
            {['signup','login','reset'].includes(mode) && <div>
              <label htmlFor="auth-pass">{mode === 'reset' ? 'New password' : 'Password'}</label>
              <div className="relative">
                <input id="auth-pass" required minLength={6} maxLength={128} type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password}
                  onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" className={inputStyle + ' pr-12'}/>
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-3 p-2" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>
            </div>}
            {mode === 'login' && emailStatus?.configured !== false && <button type="button" className="underline underline-offset-2" onClick={() => change('forgot')}>Forgot password?</button>}
            <button type="submit" disabled={busy || (verifying && (!seconds || otp.length !== 6))}
              className="w-full py-3.5 bg-[#121a28] rounded-full font-bold text-sm text-white flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? 'Please wait…' : directSignup ? 'Create account' : actions[mode]} <ArrowRight size={16}/>
            </button>
            {(verifying || mode === 'forgot') && <button type="button" className="w-full py-1 underline" onClick={() => change(mode === 'verify' ? 'signup' : 'login')}>
              {mode === 'verify' ? 'Change email' : 'Back to login'}
            </button>}
          </fieldset>
        </form>
        )}
      </div>
    </dialog>
  );
}
