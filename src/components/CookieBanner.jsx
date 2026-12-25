import React, { useState, useEffect } from 'react';
import { Cookie, X } from 'lucide-react';

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name, value, days = 180) {
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export default function CookieBanner({ theme = 'light' }) {
  const [visible, setVisible] = useState(false);
  const isNight = theme === 'night';

  useEffect(() => {
    const consent = getCookie('gamereco_cookie_consent');
    if (!consent) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  function handleChoice(choice) {
    setCookie('gamereco_cookie_consent', choice);
    setVisible(false);
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-40 pointer-events-auto">
      <div
        className={`rounded-2xl p-4 border shadow-2xl backdrop-blur-xl flex flex-col gap-3 ${
          isNight
            ? 'bg-[#17171B]/95 border-white/15 text-white'
            : 'bg-white/95 border-black/10 text-[#141414]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E5A035]/20 text-[#E5A035] flex items-center justify-center shrink-0">
              <Cookie className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-tight">Cookies &amp; Session</div>
              <p
                className={`text-[11px] leading-snug mt-0.5 ${
                  isNight ? 'text-white/65' : 'text-[#141414]/65'
                }`}
              >
                gamereco uses essential cookies to keep you signed in and remember your Light/Night theme.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleChoice('essential')}
            className="opacity-50 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss cookie notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleChoice('essential')}
            className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
              isNight
                ? 'border-white/15 text-white/75 hover:text-white'
                : 'border-black/10 text-[#141414]/70 hover:text-[#141414]'
            }`}
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => handleChoice('all')}
            className="px-4 py-1.5 rounded-full bg-[#E5A035] text-[#141414] text-[11px] font-bold hover:brightness-105 transition cursor-pointer"
          >
            Accept Cookies
          </button>
        </div>
      </div>
    </div>
  );
}
