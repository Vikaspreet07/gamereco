import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, Plus, Loader2, Bot, LayoutGrid, Check } from 'lucide-react';
import { api } from '../api';

const TOPICS = [
  ['Vault', 'Summarize my vault', 'What am I playing?', 'Show completed games', 'My backlog', 'Most played games', 'My average rating'],
  ['Rank', 'My next rank', 'How do I earn XP?', 'My aura', 'Show all ranks', 'How do I reach SSS?'],
  ['Activity', 'My last session', 'Show my notes', 'My reviews', 'What should I finish next?', 'How do I add a game?'],
  ['Discover', 'What should I play next?', 'Recommend an RPG', 'Witcher play order', 'Show sagas', 'Find Portal 2'],
];
const SHORTCUTS = [['Next rank', 'My next rank'], ['Play next', 'What should I play next?'], ['Stats', 'Summarize my vault']];

function RichText({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2,-2)}</strong> : part
  );
}

export default function AiAssistant({
  theme = 'light',
  isAuthenticated,
  journeys = [],
  onRequireAuth,
  onQuickAddGame,
}) {
  const isNight = theme === 'night';
  const [open, setOpen] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [contextId, setContextId] = useState(null);
  const inputRef = useRef(null);
  const hasGame = game => journeys.some(j =>
    (game.steamAppId && Number(game.steamAppId) === Number(j.steamAppId)) ||
    game.title.toLowerCase() === j.title.toLowerCase()
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome-ai',
      role: 'assistant',
      text: "Ask about your **rank**, pick a game or find where you left off. Try a question below or open **Topics** for more ideas.",
      suggestions: [],
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true });
  }, [open]);

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || loading || addingId !== null) return;
    setTopicsOpen(false);

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const data = await api.aiChat(trimmed, contextId);
      setContextId(data.contextId || null);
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
    if (addingId !== null || hasGame(game)) return;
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
      setContextId(created.journey.id);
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
        <section aria-label="GameReco assistant" onKeyDown={e => {
          if (e.key === 'Escape') topicsOpen ? setTopicsOpen(false) : setOpen(false);
        }}
          className={`fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[408px] h-[570px] max-h-[88dvh] z-50 rounded-[26px] border shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl ${
            isNight
              ? 'bg-[#17171B]/95 border-white/15 text-white'
              : 'bg-[#F2F0EC] border-black/10 text-[#141414]'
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
                  {isAuthenticated ? 'Your vault · Game finder' : 'Demo vault · Log in for your stats'}
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                isNight ? 'hover:bg-white/10 text-white/70' : 'hover:bg-black/5 text-[#141414]/70'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div role="log" aria-label="Conversation" ref={scrollRef} hidden={topicsOpen} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[94%] [overflow-wrap:anywhere] px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#E5A035] text-[#141414] font-semibold rounded-br-sm'
                      : isNight
                      ? 'bg-white/8 text-white/90 rounded-bl-sm'
                      : 'bg-white text-[#141414] border border-black/6 rounded-bl-sm shadow-xs'
                  }`}
                >
                  {msg.role === 'assistant' ? <RichText text={msg.text}/> : msg.text}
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
                        {hasGame(g) || (g.inVault && !isAuthenticated) ? (
                          <span className="flex items-center gap-1 shrink-0 text-[11px] font-bold"><Check size={14}/> In vault</span>
                        ) : <button
                          type="button"
                          onClick={() => handleQuickAdd(g)}
                          disabled={addingId !== null || loading}
                          className="px-2.5 py-1.5 rounded-full bg-[#141414] text-white text-[10px] font-bold flex items-center gap-1 hover:bg-[#2a2a2a] transition cursor-pointer shrink-0"
                        >
                          <Plus className="w-3 h-3 text-[#E5A035]" />
                          <span>{addingId === (g.steamAppId || g.title) ? '...' : 'Add'}</span>
                        </button>}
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

          {topicsOpen && (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
              {TOPICS.map(([label, ...items]) => (
                <div key={label} className="mt-4">
                  <h3 className="text-xs font-extrabold mb-2">{label}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map(text => (
                      <button key={text} type="button" disabled={loading || addingId !== null}
                        onClick={() => sendMessage(text)}
                        className={`rounded-xl text-xs px-3 py-2 text-left border cursor-pointer hover:border-[#E5A035] ${isNight ? 'bg-white/5 border-white/15' : 'border-black/10 bg-white'}`}>
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2 pt-1">
            <button type="button" className="flex items-center gap-1 bg-[#E5A035] text-[#141414] font-bold rounded-full px-2.5 py-1.5 text-[11px] cursor-pointer"
              aria-expanded={topicsOpen} onClick={() => setTopicsOpen(!topicsOpen)}>
              <LayoutGrid size={13}/>{topicsOpen ? 'Back to chat' : 'Topics'}
            </button>
            {!topicsOpen && SHORTCUTS.map(([label, text]) => (
              <button key={label} type="button" disabled={loading || addingId !== null}
                onClick={() => sendMessage(text)}
                className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-full border cursor-pointer hover:border-[#E5A035] ${isNight ? 'border-white/15 bg-white/5' : 'border-black/10 bg-white'}`}>
                {label}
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
              ref={inputRef}
              aria-label="Ask about your games"
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or type Find + title"
              className={`min-w-0 flex-1 px-3.5 py-2 rounded-full text-xs border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                isNight
                  ? 'bg-[#0E0E10] border-white/15 text-white placeholder:text-white/40'
                  : 'bg-[#F2F0EC] border-black/10 text-[#141414]'
              }`}
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={loading || addingId !== null || !input.trim()}
              className="w-8 h-8 rounded-full bg-[#E5A035] text-[#141414] flex items-center justify-center hover:brightness-105 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
