import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { z } from 'zod';
import { AssistantBlocks } from '@/components/AssistantBlocks';
import type { Source } from '@/components/AssistantBlocks';
import { Icon } from '@/components/Icon';
import { useModal } from '@/hooks/useUI';
import { env } from '@/lib/env';
import { conversationHistory } from '@/lib/conversation';

const STORAGE = 'gullymobiles:conversation-v1';
// Preserve the provider session ID and validated history across the rebrand.
const LEGACY_STORAGE = 'gadget-galli:conversation-v1';
const sourceSchema = z.object({
  id: z.string().regex(/^kn-\d{2}$/), title: z.string(), text: z.string(),
  product_id: z.string().nullable(),
});
const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  blocks: z.array(z.unknown()).optional(),
  sources: z.array(sourceSchema).optional(),
});
const savedSchema = z.object({
  sessionId: z.string().regex(/^[a-f0-9]{32}$/),
  messages: z.array(messageSchema).max(40),
});
type Message = z.infer<typeof messageSchema>;

function newSession(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}

function restore() {
  try {
    const raw = sessionStorage.getItem(STORAGE) ?? sessionStorage.getItem(LEGACY_STORAGE);
    const saved = savedSchema.safeParse(JSON.parse(raw ?? 'null'));
    if (saved.success) return saved.data;
  } catch { /* Unavailable or corrupt storage: start a new conversation. */ }
  return { sessionId: newSession(), messages: [] };
}

// POST requires fetch rather than EventSource. Decode incrementally across byte/frame boundaries.
async function readEvents(response: Response, receive: (event: string, data: unknown) => void) {
  if (!response.ok || !response.body) throw new Error('The assistant is unavailable.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let doneEvent = false;
  try {
    while (true) {
      const chunk = await reader.read();
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      buffer = buffer.replaceAll('\r\n', '\n');
      let separator = buffer.indexOf('\n\n');
      while (separator !== -1) {
        const frame = buffer.slice(0, separator);
        buffer = buffer.slice(separator + 2);
        let name = 'message';
        const data: string[] = [];
        for (const line of frame.split('\n')) {
          if (line.startsWith('event:')) name = line.slice(6).trim();
          else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
        }
        if (data.length) {
          const value: unknown = JSON.parse(data.join('\n'));
          receive(name, value);
          if (name === 'done') doneEvent = true;
        }
        separator = buffer.indexOf('\n\n');
      }
      if (chunk.done) break;
    }
    if (!doneEvent) throw new Error('The assistant stream ended unexpectedly.');
  } finally {
    reader.releaseLock();
  }
}

const object = z.record(z.string(), z.unknown());
const labels: Record<string, string> = {
  thinking: 'Thinking about your question',
  retrying: 'The AI service is busy. Retrying your request…',
  search_products: 'Searching products',
  search_knowledge: 'Checking reviews and policies',
  compare_products: 'Comparing products',
  calculate_emi: 'Calculating EMI',
  check_delivery: 'Checking delivery',
};

export default function Assistant({ initialQuery, onClose }: { initialQuery: string; onClose: () => void }) {
  const [saved] = useState(restore);
  const [sessionId, setSessionId] = useState(saved.sessionId);
  const [messages, setMessages] = useState<Message[]>(saved.messages);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [partial, setPartial] = useState('');
  const [error, setError] = useState('');
  const [limit, setLimit] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [debug, setDebug] = useState<unknown>(null);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [lastQuery, setLastQuery] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const dialog = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  const autoSent = useRef(false);
  const debugEnabled = new URLSearchParams(window.location.search).get('debug') === '1';
  useModal(true, onClose, dialog);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE, JSON.stringify({ sessionId, messages: messages.slice(-40) }));
      sessionStorage.removeItem(LEGACY_STORAGE);
    } catch { /* Private browsing can disable storage. */ }
  }, [sessionId, messages]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, partial, steps]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  useEffect(() => () => { controller.current?.abort(); }, []);

  const send = useCallback(async (raw: string) => {
    const query = raw.trim();
    if (!query || busy) return;
    setLastQuery(query);
    setInput('');
    setError('');
    setLimit('');
    setAnnouncement('');
    setPartial('');
    setSteps([]);
    if (!navigator.onLine) { setError('You are offline. Reconnect and retry.'); return; }
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setMessages((current) => [...current, { role: 'user', content: query }]);
    let answerReceived = false;
    let usage: unknown;
    try {
      const response = await fetch(`${env.apiBaseUrl.replace(/\/$/, '')}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          message: query, session_id: sessionId,
          history: conversationHistory(messages),
        }),
        signal: abort.signal,
      });
      await readEvents(response, (name, rawData) => {
        const parsed = object.safeParse(rawData);
        if (!parsed.success) throw new Error('Invalid assistant event.');
        const data = parsed.data;
        if (name === 'status' && typeof data.step === 'string') {
          setSteps((current) => [...current, labels[data.step as string] ?? 'Working on your request']);
        } else if (name === 'token' && typeof data.text === 'string') {
          setPartial((current) => current + data.text);
        } else if (name === 'blocks' && Array.isArray(data.blocks)) {
          const sourceList = z.array(sourceSchema).safeParse(data.sources);
          const blocks = data.blocks;
          const text = blocks.flatMap((block: unknown) => {
            const value = object.safeParse(block);
            return value.success && value.data.type === 'text' && typeof value.data.content === 'string'
              ? [value.data.content] : [];
          }).join('\n');
          setMessages((current) => [...current, {
            role: 'assistant', content: text, blocks, sources: sourceList.success ? sourceList.data : [],
          }]);
          answerReceived = true;
          setPartial('');
        } else if (name === 'usage') {
          usage = data;
        } else if (name === 'error') {
          setError(data.code === 'service_unavailable'
            ? 'The AI service is still busy. Wait a moment before retrying.'
            : 'Please retry. If the problem continues, contact support.');
        } else if (name === 'done') {
          if (typeof data.limit === 'string') setLimit(data.limit);
          setDebug({ ...data, usage });
          setAnnouncement(data.status === 'error' ? 'Assistant could not complete the answer.'
            : 'Assistant answer complete.');
        }
      });
      if (!answerReceived) throw new Error('No assistant answer.');
    } catch {
      if (abort.signal.aborted) {
        setAnnouncement('Assistant stopped.');
      } else {
        setError(navigator.onLine ? 'Could not reach the assistant. Check the backend and retry.'
          : 'You are offline. Reconnect and retry.');
        setAnnouncement('Assistant could not complete the answer.');
      }
    } finally {
      if (controller.current === abort) controller.current = null;
      setBusy(false);
      setPartial('');
    }
  }, [busy, messages, sessionId]);

  useEffect(() => {
    if (!initialQuery || autoSent.current) return;
    // Deferring avoids a duplicate request during React StrictMode's effect replay.
    const timer = window.setTimeout(() => {
      autoSent.current = true;
      void send(initialQuery);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialQuery, send]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  function clearConversation() {
    controller.current?.abort();
    setMessages([]);
    setSessionId(newSession());
    setError('');
    setLimit('');
    setDebug(null);
    setSelectedSource(null);
    setAnnouncement('Conversation cleared.');
  }

  return <div className="overlay assistant-overlay items-end sm:items-stretch" onClick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <div className="assistant-panel flex h-[min(92dvh,900px)] w-full animate-assistant flex-col overflow-hidden rounded-t-[18px] bg-paper px-[18px] pt-5 pb-[max(18px,env(safe-area-inset-bottom))] text-ink sm:h-dvh sm:w-[min(100%,490px)] sm:animate-drawer sm:rounded-none" role="dialog" aria-modal="true" aria-labelledby="assistant-title"
      ref={dialog} tabIndex={-1}>
      <div className="drawer-heading shrink-0 pb-3.5"><div><p className="section-kicker">YOUR SHOPPING GUIDE</p>
        <h2 id="assistant-title" className="text-[23px]">Ask GullyMobiles AI<span className="accent-dot">.</span></h2></div>
        <button type="button" className="icon-button close-button -mt-1 -mr-2 bg-surface" aria-label="Close assistant"
          onClick={onClose}><Icon name="close" /></button></div>
      <div className="assistant-chat min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5 py-3" role="log" aria-label="Conversation" aria-live="off" ref={log}>
        {messages.length === 0 && !busy && <div className="assistant-welcome grid justify-items-start gap-3 py-6">
          <span className="ask-icon grid size-14 place-items-center text-accent"><Icon name="sparkle" size={24} /></span>
          <h3 className="text-xl font-extrabold">Find your kind of tech.</h3><p className="text-[13px] text-muted">Ask about gadgets, comparisons, offers or delivery.</p>
        </div>}
        {messages.map((message, index) => <div key={index} className={`chat-message mb-4 rounded-card bg-surface p-3.5 text-[13px] leading-relaxed [overflow-wrap:anywhere] chat-${message.role} ${message.role === 'user' ? 'ml-[12%]' : ''}`}>
          <strong className="mb-1.5 block text-xs">{message.role === 'user' ? 'You' : 'GullyMobiles AI'}</strong>
          {message.role === 'user' ? <p>{message.content}</p>
            : <AssistantBlocks blocks={message.blocks ?? [{ type: 'text', content: message.content }]}
              sources={message.sources ?? []}
              onSource={(id) => setSelectedSource(message.sources?.find((source) => source.id === id) ?? null)}
              onProductNavigate={onClose}
              onFollowUp={(value) => { void send(value); }} />}
        </div>)}
        {busy && <div className="assistant-progress p-3 text-xs text-muted" aria-hidden="true">
          <ol className="pl-5">{steps.map((step, index) => <li className="animate-fade py-1" key={index}>{step}</li>)}</ol>
          {partial ? <p>{partial}</p> : <div className="assistant-skeleton mt-3 h-3.5 w-3/4 rounded bg-surface" />}
        </div>}
      </div>
      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
      {selectedSource && <section className="assistant-source max-h-[30%] shrink-0 overflow-auto rounded-card border border-divider bg-white p-3 text-xs" aria-label="Source details">
        <div className="flex items-center justify-between gap-2"><strong>{selectedSource.title}</strong>
          <button className="text-button min-w-11 text-accent" type="button" onClick={() => setSelectedSource(null)}>Close source</button></div>
        <p className="mt-2 leading-relaxed">{selectedSource.text}</p>
      </section>}
      {!online && <p className="assistant-notice">You are offline.</p>}
      {limit && <p className="assistant-notice">{limit === 'session_token_budget'
        ? 'This conversation has reached its token allowance. Clear the conversation to start a new one.'
        : `Limit reached: ${limit}.`}</p>}
      {error && <div className="assistant-notice" role="alert"><p>{error}</p>
        {lastQuery && <button className="text-button min-w-11 text-accent" type="button" onClick={() => { void send(lastQuery); }} disabled={busy}>Retry</button>}</div>}
      {debugEnabled && debug !== null && <details className="assistant-debug max-h-[20%] shrink-0 overflow-auto text-xs"><summary className="min-h-11 cursor-pointer pt-3 font-extrabold">Debug details</summary>
        <pre className="overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{JSON.stringify(debug, null, 2)}</pre></details>}
      <form className="assistant-compose mt-2.5 flex shrink-0 gap-2" onSubmit={submit}>
        <label className="sr-only" htmlFor="assistant-message">Ask a question</label>
        <textarea id="assistant-message" className="min-h-12 min-w-0 flex-1 resize-y rounded-card border border-divider bg-white p-2.5 text-sm" value={input} maxLength={4000} rows={2}
          onChange={(event) => setInput(event.target.value)} placeholder="Ask about a gadget…" />
        {busy ? <button className="button button-dark" type="button" onClick={() => controller.current?.abort()}>Stop</button>
          : <button className="button button-dark" type="submit" disabled={!input.trim()}>Send</button>}
      </form>
      <button className="text-button assistant-clear self-start" type="button" disabled={busy}
        onClick={clearConversation}>Clear conversation</button>
    </div>
  </div>;
}
