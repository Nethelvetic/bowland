'use client';

import { useEffect, useRef, useState } from 'react';

type Role = 'user' | 'assistant';
type ChatMessage = { id: string; role: Role; content: string; ts: number };

const WEBHOOK_URL =
  'https://n8n.nethelvetic.ch/webhook-test/dcaf730b-8867-4ad3-b833-add31536ec24';

const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36));

export default function Page() {
  const listRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const [conversationId] = useState(() => uid());
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: uid(),
      role: 'assistant',
      content:
        "Bonjour ! Je suis votre assistant. Dites-moi ce dont vous avez besoin (projet, budget, délais…).",
      ts: Date.now(),
    },
  ]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  function sanitize(x: unknown) {
    const d = document.createElement('div');
    d.textContent = String(x ?? '');
    return d.textContent || '';
  }

  async function sendMessage(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    console.log('[UI] send', { text }); // garde les logs
    setInput('');
    setMessages((m) => [...m, { id: uid(), role: 'user', content: text, ts: Date.now() }]);
    setSending(true);
    setTyping(true);

    try {
      // Front-end ONLY: appel direct au webhook n8n
      const payload = {
        conversationId,
        name: name || undefined,
        email: email || undefined,
        message: text,
        history: messages.slice(-12).map(({ role, content }) => ({ role, content })),
        meta: { source: 'next-frontend-only', ts: new Date().toISOString() },
      };

      const res = await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let reply = 'Merci ! Votre message a bien été transmis.';
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json().catch(() => ({} as any));
          reply =
            (typeof data === 'string' && data) ||
            (data.reply ?? data.message) ||
            JSON.stringify(data);
        } else {
          reply = await res.text();
        }
      } else {
        reply = `Oups, le serveur a répondu ${res.status}.`;
      }

      setMessages((m) => [
        ...m,
        { id: uid(), role: 'assistant', content: sanitize(reply), ts: Date.now() },
      ]);
    } catch (err) {
      console.error('[UI] webhook error', err); // garde les logs
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: 'assistant',
          content:
            "Oups, impossible de joindre le service pour le moment. Réessayez dans un instant.",
          ts: Date.now(),
        },
      ]);
    } finally {
      setTyping(false);
      setSending(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[radial-gradient(1200px_800px_at_75%_-100px,#cfe6ff_0%,transparent_60%)] from-white to-slate-50 p-6">
      <section className="mx-auto w-full max-w-3xl">
        {/* Carte chat — seule colonne */}
        <article className="grid min-h-[620px] grid-rows-[auto,auto,1fr,auto] gap-3 rounded-[34px] bg-gradient-to-b from-[#4b3bd8] to-[#2e237f] p-4 text-indigo-50 shadow-xl">
          {/* header */}
          <header className="flex items-center justify-between px-1">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 shadow-md" />
              <div>
                <h2 className="m-0 text-base font-semibold">Assistant</h2>
                <small className="text-indigo-200/80">En ligne – réponse rapide</small>
              </div>
            </div>
            <small className="text-indigo-200/80">Prototype front-end</small>
          </header>

          {/* barre identité */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2">
              <span className="i">👤</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Votre nom"
                autoComplete="name"
                className="w-full bg-transparent text-white placeholder-indigo-100/70 outline-none"
              />
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2">
              <span className="i">✉️</span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (facultatif)"
                autoComplete="email"
                inputMode="email"
                className="w-full bg-transparent text-white placeholder-indigo-100/70 outline-none"
              />
            </label>
          </div>

          {/* zone messages */}
          <div
            ref={listRef}
            className="min-h-0 overflow-auto rounded-2xl border border-white/15 bg-[#1f195e]/40 p-3"
            aria-live="polite"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`mb-3 flex max-w-[92%] items-end gap-2 ${m.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div className="grid h-8 w-8 place-items-center rounded-full border border-white/25 bg-white/15 text-xs">
                  {m.role === 'user' ? 'Vous' : 'AI'}
                </div>
                <div
                  className={`whitespace-pre-wrap rounded-xl border border-white/20 px-3 py-2 shadow
                  ${m.role === 'user' ? 'bg-white text-slate-900' : 'bg-[#4a39d6] text-indigo-50'}`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {typing && (
              <div className="mb-3 flex max-w-[92%] items-end gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-full border border-white/25 bg-white/15 text-xs">
                  AI
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-3 py-1 text-xs text-indigo-100/90">
                  <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-white/80 [animation-delay:-.2s]" />
                  <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-white/80" />
                  <span className="inline-block h-1.5 w-1.5 animate-bounce rounded-full bg-white/80 [animation-delay:.2s]" />
                  saisit…
                </div>
              </div>
            )}
          </div>

          {/* composer */}
          <form
            id="composer"
            onSubmit={sendMessage}
            className="grid grid-cols-[1fr_auto] items-center gap-3 pt-1"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Écrivez votre message… (Entrée pour envoyer)"
              className="min-h-[52px] max-h-[140px] w-full resize-y rounded-xl border border-white/25 bg-white/10 px-3 py-3 text-white placeholder-indigo-200/70 outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="min-w-[120px] rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 font-bold text-white shadow-lg disabled:opacity-50"
            >
              {sending ? 'Envoi…' : 'Envoyer'}
            </button>
          </form>

          <p className="text-right text-xs text-indigo-200/80">
            Front-end uniquement • POST vers n8n
          </p>
        </article>
      </section>
    </main>
  );
}
