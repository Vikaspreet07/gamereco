import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, Plus, Loader2, Bot } from 'lucide-react';
import { api } from '../api';

const QUICK_PROMPTS = [
  'Summarize my vault',
  'What should I play next?',
  "Find Assassin's Creed",
];

export default function AiAssistant({
  theme = 'light',
  isAuthenticated,
  onRequireAuth,
  onQuickAddGame,
}) {
  const isNight = theme === 'night';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome-ai',
      role: 'assistant',
      text: "Hey Gamer! I'm your **gamereco AI Assistant**. Ask me to summarize your vault, suggest what to play next, or search any game with its original photo.",
      suggestions: [],
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const data = await api.aiChat(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          suggestions: data.suggestions || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Sorry, I hit a snag: ${err.message}`,
          suggestions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickAdd(game) {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setAddingId(game.steamAppId || game.title);
    try {
      let details = game;
      if (game.steamAppId) {
        try {
          const res = await api.getGameDetails(game.steamAppId);
          if (res.game) details = res.game;
        } catch {
          // fallback
        }
      }
      const created = await api.createJourney({
        ...details,
        status: 'upcoming',
        hoursPlayed: 0,
        progress: 0,
      });
      onQuickAddGame(created.journey);
      setMessages((prev) => [
        ...prev,
        {
          id: `added-${Date.now()}`,
          role: 'assistant',
          text: `Added **${created.journey.title}** to your Upcoming journeys!`,
          suggestions: [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err.message,
          suggestions: [],
        },
      ]);
    } finally {
      setAddingId(null);
    }
  }

  return (
    <>
      {/* Floating AI Assistant Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`fixed bottom-5 right-5 z-40 px-4 py-3 rounded-full shadow-2xl border flex items-center gap-2 text-xs font-bold transition hover:scale-105 cursor-pointer ${
            isNight
              ? 'bg-[#E5A035] text-[#141414] border-white/20'
              : 'bg-[#141414] text-white border-white/25'
          }`}
        >
          <Sparkles className={`w-4 h-4 ${isNight ? 'text-[#141414]' : 'text-[#E5A035]'}`} />
          <span>AI Assistant</span>
        </button>
      )}

      {/* AI Assistant Panel */}
      {open && (
        <div
          className={`fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[390px] h-[520px] max-h-[80vh] z-50 rounded-[26px] border shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl ${
            isNight
              ? 'bg-[#17171B]/95 border-white/15 text-white'
              : 'bg-[#F2F0EC]/98 border-black/10 text-[#141414]'
          }`}
        >
          {/* Header */}
          <div
            className={`px-4 py-3.5 border-b flex items-center justify-between ${
              isNight ? 'border-white/10 bg-white/5' : 'border-black/8 bg-white/80'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#E5A035] text-[#141414] flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-extrabold tracking-tight">gamereco AI</div>
                <div className={`text-[10px] ${isNight ? 'text-white/55' : 'text-[#141414]/55'}`}>
                  Vault Guide &amp; Game Finder
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                isNight ? 'hover:bg-white/10 text-white/70' : 'hover:bg-black/5 text-[#141414]/70'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#E5A035] text-[#141414] font-semibold rounded-br-sm'
                      : isNight
                      ? 'bg-white/8 text-white/90 rounded-bl-sm'
                      : 'bg-white text-[#141414] border border-black/6 rounded-bl-sm shadow-xs'
                  }`}
                >
                  {msg.text.replace(/\*\*(.*?)\*\*/g, '$1')}
                </div>

                {/* Game Suggestion Cards */}
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="w-full mt-2 space-y-2">
                    {msg.suggestions.map((g) => (
                      <div
                        key={g.steamAppId || g.title}
                        className={`p-2 rounded-2xl border flex items-center gap-2.5 ${
                          isNight
                            ? 'bg-white/5 border-white/10'
                            : 'bg-white border-black/8 shadow-xs'
                        }`}
                      >
                        <img
                          src={g.coverImage}
                          alt={g.title}
                          className="w-16 h-10 rounded-xl object-cover shrink-0 bg-[#141414]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold truncate">{g.title}</div>
                          <div
                            className={`text-[10px] truncate ${
                              isNight ? 'text-white/55' : 'text-[#141414]/55'
                            }`}
                          >
                            {g.genre || 'Game'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(g)}
                          disabled={addingId === (g.steamAppId || g.title)}
                          className="px-2.5 py-1.5 rounded-full bg-[#141414] text-white text-[10px] font-bold flex items-center gap-1 hover:bg-[#2a2a2a] transition cursor-pointer shrink-0"
                        >
                          <Plus className="w-3 h-3 text-[#E5A035]" />
                          <span>{addingId === (g.steamAppId || g.title) ? '...' : 'Add'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs opacity-60">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A035]" />
                <span>Thinking...</span>
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 border transition cursor-pointer ${
                  isNight
                    ? 'bg-white/5 border-white/10 text-white/75 hover:text-white'
                    : 'bg-white border-black/8 text-[#141414]/70 hover:text-[#141414]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className={`p-3 border-t flex items-center gap-2 ${
              isNight ? 'border-white/10 bg-white/5' : 'border-black/8 bg-white/80'
            }`}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI or search a game..."
              className={`flex-1 px-3.5 py-2 rounded-full text-xs border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                isNight
                  ? 'bg-[#0E0E10] border-white/15 text-white placeholder:text-white/40'
                  : 'bg-[#F2F0EC] border-black/10 text-[#141414]'
              }`}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-8 h-8 rounded-full bg-[#E5A035] text-[#141414] flex items-center justify-center hover:brightness-105 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
