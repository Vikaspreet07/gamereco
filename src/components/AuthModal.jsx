import React, { useState } from 'react';
import { X, Gamepad2, ArrowRight, Sparkles } from 'lucide-react';
import { api, setStoredToken } from '../api';

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        mode === 'signup'
          ? await api.signup(name, email, password)
          : await api.login(email, password);
      setStoredToken(data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError('');
    setLoading(true);
    try {
      const data = await api.login('demo@gamereco.app', 'demo1234');
      setStoredToken(data.token);
      onSuccess(data.user);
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
            <div className="w-6 h-6 rounded-lg bg-[#141414] text-white flex items-center justify-center">
              <Gamepad2 className="w-3.5 h-3.5" />
            </div>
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
          <div className="text-center mb-6">
            <h2 className="text-2xl font-extrabold tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Start your vault'}
              <span className="text-[#E5A035]">.</span>
            </h2>
            <p className="text-sm text-[#141414]/60 mt-1">
              {mode === 'login'
                ? 'Log in to access and record your game journeys.'
                : 'Create an account to save played, playing & upcoming games.'}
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
                placeholder="you@example.com"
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
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full px-4 py-3 rounded-2xl bg-white border border-black/8 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 rounded-full bg-[#141414] hover:bg-[#262626] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? 'Please wait...' : mode === 'login' ? 'Log in to Vault' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-black/10">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2.5 rounded-full bg-[#E5A035]/18 hover:bg-[#E5A035]/28 text-[#9A630E] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Instant Demo Account (demo@gamereco.app)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
