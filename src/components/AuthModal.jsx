import React, { useState } from 'react';
import { X, ArrowRight, MailCheck, ArrowLeft, RotateCw } from 'lucide-react';
import { api, setStoredToken } from '../api';

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await api.signup(name, email, password);
        if (res.otpRequired) {
          setEmail(res.email || email);
          setInfoMessage(res.message || 'Enter the 6-digit OTP sent to your email.');
          setPreviewUrl(res.previewUrl || '');
          setStep('otp');
        } else if (res.token) {
          setStoredToken(res.token);
          onSuccess(res.user);
        }
      } else {
        const data = await api.login(email, password);
        setStoredToken(data.token);
        onSuccess(data.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.signupVerify(email, otp);
      setStoredToken(data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await api.signupResend(email);
      setInfoMessage(res.message || 'A new 6-digit OTP has been sent to your email.');
      if (res.previewUrl) setPreviewUrl(res.previewUrl);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
      <div className="relative w-full max-w-md rounded-[28px] bg-[#F2F0EC] text-[#141414] shadow-2xl border border-white/80 overflow-hidden">
        {/* Top Notch Accent */}
        <div className="flex justify-center">
          <div className="bg-white px-6 py-2 rounded-b-2xl shadow-sm flex items-center gap-2">
            <img
              src="/logo.png"
              alt="gamereco logo"
              className="w-6 h-6 rounded-lg object-cover bg-[#0F1C2E]"
            />
            <span className="text-xs font-bold tracking-tight">gamereco</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-[#141414]/70 hover:text-[#141414] transition cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-7 pt-5 pb-7">
          {step === 'otp' ? (
            <>
              <div className="text-center mb-6">
                <div className="w-11 h-11 rounded-2xl bg-[#141414] text-[#E5A035] flex items-center justify-center mx-auto mb-3">
                  <MailCheck className="w-5 h-5" />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight">
                  Verify your email<span className="text-[#E5A035]">.</span>
                </h2>
                <p className="text-sm text-[#141414]/60 mt-1">
                  Enter the 6-digit OTP sent to <b>{email}</b>
                </p>
              </div>

              {infoMessage && (
                <div className="mb-4 px-4 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 text-xs font-medium space-y-1.5">
                  <div>{infoMessage}</div>
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block font-bold underline text-[#141414] hover:text-[#E5A035]"
                    >
                      Open OTP Email Preview →
                    </a>
                  )}
                </div>
              )}

              {error && (
                <div className="mb-4 px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5 ml-1">
                    6-Digit OTP Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    autoFocus
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full px-4 py-3.5 rounded-2xl bg-white border border-black/10 text-center text-lg font-extrabold tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full py-3.5 rounded-full bg-[#141414] hover:bg-[#262626] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <span>{loading ? 'Verifying...' : 'Verify & Activate Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-4 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setError('');
                    setOtp('');
                  }}
                  className="text-[#141414]/70 hover:text-[#141414] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change email</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="text-[#9A630E] hover:text-[#141414] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Resend OTP</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-center mb-6">
                <h2 className="text-2xl font-extrabold tracking-tight">
                  {mode === 'login' ? 'Welcome back' : 'Start your vault'}
                  <span className="text-[#E5A035]">.</span>
                </h2>
                <p className="text-sm text-[#141414]/60 mt-1">
                  {mode === 'login'
                    ? 'Log in with your verified email & password.'
                    : 'Create a real account — we will send a 6-digit OTP to your email.'}
                </p>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#E5E1D8] mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    mode === 'login' ? 'bg-white text-[#141414] shadow-sm' : 'text-[#141414]/65 hover:text-[#141414]'
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className={`py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    mode === 'signup' ? 'bg-white text-[#141414] shadow-sm' : 'text-[#141414]/65 hover:text-[#141414]'
                  }`}
                >
                  Sign up
                </button>
              </div>

              {error && (
                <div className="mb-4 px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5 ml-1">
                      Player Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Ezio Auditore"
                      className="w-full px-4 py-3 rounded-2xl bg-white border border-black/8 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5 ml-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.real.email@gmail.com"
                    className="w-full px-4 py-3 rounded-2xl bg-white border border-black/8 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5 ml-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full px-4 py-3 rounded-2xl bg-white border border-black/8 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3.5 rounded-full bg-[#141414] hover:bg-[#262626] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? 'Sending...'
                      : mode === 'login'
                      ? 'Log in to Vault'
                      : 'Send Email OTP'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
