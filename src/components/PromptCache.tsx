"use client";

import { useState } from "react";
import CopyCode from "./CopyCode";
import { Step } from "./LaneBadge";

// Facts checked on 13 Dec 2026 against platform.claude.com/docs/en/build-with-claude/prompt-caching
// and developers.openai.com/api/docs/guides/prompt-caching. Copilot's internal caching is not documented in this detail.

type Props = {
  tools: number; // built-in tools + MCP tool definitions
  system: number; // Copilot's system prompt
  instructions: number; // AGENTS.md + skill descriptions
  perTurn: number;
  cacheRate: number; // slider in step 3
  cached: number; // from the step-6 bill
  uncached: number;
  rateIn: number;
  rateCached: number;
};

const EVENTS: { id: string; label: string; why: string; breaksAt: number }[] = [
  { id: "mcp", label: "🔌 Turned an MCP server or tool on/off", why: "Tool definitions come first in the prompt. Change them and nothing after them matches.", breaksAt: 0 },
  { id: "model", label: "🔀 Switched model mid-chat", why: "A cache belongs to one model. A new model starts from zero.", breaksAt: 0 },
  { id: "idle", label: "☕ Paused longer than the cache lifetime", why: "Anthropic's default cache lives 5 minutes (reset every time it's used). After that it's gone.", breaksAt: 0 },
  { id: "time", label: "🕒 A date/time or request ID at the top of the system prompt", why: "One changed character early on breaks the match for everything after it. Put changing content last.", breaksAt: 1 },
  { id: "agents", label: "📝 Edited AGENTS.md / instructions mid-session", why: "Instructions sit before the chat history, so the whole history is re-read at full price.", breaksAt: 2 },
  { id: "compact", label: "🗜️ /compact rewrote the history", why: "The summary replaces the old history, so that part is new. Worth it when the chat is huge.", breaksAt: 3 },
];

export default function PromptCache(p: Props) {
  const [on, setOn] = useState<string[]>([]);
  const [readMult, setReadMult] = useState(0.1);
  const [history, setHistory] = useState(20000);

  const blocks = [
    { label: "🔧 Tools + MCP", tokens: p.tools },
    { label: "📜 System prompt", tokens: p.system },
    { label: "📝 Instructions + skills", tokens: p.instructions },
    { label: "💬 Chat history", tokens: history },
    { label: "✍️ New message", tokens: p.perTurn },
  ];
  const breakAt = Math.min(4, ...EVENTS.filter((e) => on.includes(e.id)).map((e) => e.breaksAt));
  const total = blocks.reduce((s, b) => s + b.tokens, 0) || 1;
  const hit = blocks.slice(0, breakAt).reduce((s, b) => s + b.tokens, 0);
  const miss = total - hit;
  const relCost = (hit * readMult + miss) / total;

  const simTotal = p.cached + p.uncached || 1;
  const noCacheCredits = (simTotal * p.rateIn) / 1e6;
  const withCacheCredits = (p.uncached * p.rateIn + p.cached * p.rateCached) / 1e6;

  return (
    <section id="prompt-cache" className="glass scroll-mt-24 p-5 space-y-5">
      <Step n={7} title="♻️ The prompt cache, explained — the biggest discount you're probably already getting (or losing)">
        Every message re-sends the fixed overhead and the whole chat. The prompt cache is why that isn&apos;t as expensive
        as it sounds — as long as you don&apos;t break it.
      </Step>

      {/* WHAT */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl bg-black/30 p-4 text-sm">
          <p className="font-black">🤔 What it is</p>
          <p className="mt-1 text-white/80">
            Before answering, the model has to process every token of your prompt. If the next request <b>starts with exactly
            the same tokens</b>, the provider reuses that work instead of redoing it. Those reused tokens are billed at a big
            discount, and the reply starts sooner.
          </p>
        </div>
        <div className="rounded-2xl bg-black/30 p-4 text-sm">
          <p className="font-black">📚 Think of it as…</p>
          <p className="mt-1 text-white/80">
            A lawyer reviewing a 50-page contract. Tomorrow you send the same 50 pages plus one new page: they only read the
            new page. But change one word on page 2, and they must re-read pages 2 to 51.
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-500/15 p-4 text-sm ring-1 ring-emerald-300/40">
          <p className="font-black">💰 In your setup above</p>
          <p className="mt-1">
            <b className="font-mono text-yellow-200">{Math.round((p.cached / simTotal) * 100)}%</b> of input tokens were cache
            reads ({p.cached.toLocaleString()} of {simTotal.toLocaleString()}).
          </p>
          <p className="mt-1">
            Input cost with cache: <b className="font-mono">{Math.round(withCacheCredits)}</b> credits · without:{" "}
            <b className="font-mono">{Math.round(noCacheCredits)}</b>
          </p>
          <p className="mt-1 text-[11px] text-white/60">Hit rate comes from the “Prompt-cache hit rate” slider in step 3 (C · Advanced).</p>
        </div>
      </div>

      {/* HOW */}
      <div>
        <p className="font-black">⚙️ How it works, message by message</p>
        <div className="mt-2 grid gap-2 md:grid-cols-4">
          {[
            ["1", "Message 1", "Everything is new. The provider processes it and saves the processed start (a cache write — slightly more than normal price on Anthropic)."],
            ["2", "Message 2", "Same tools, same system prompt, same history + one new message. The matching start is a cache READ: 5–10% of the normal input price on Claude."],
            ["3", "The match is strict", "It compares from the very first token. The first difference ends the match; everything after it is full price — even if it's identical."],
            ["4", "It expires", "Unused, the cache disappears (Anthropic: 5 minutes by default, reset on every use). Keep working and it stays warm."],
          ].map(([n, t, d]) => (
            <div key={n} className="rounded-xl bg-black/25 p-3">
              <p className="text-sm font-black">
                <span className="mr-1 rounded-full bg-pink-500/40 px-2">{n}</span>
                {t}
              </p>
              <p className="mt-1 text-xs text-white/75">{d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* SIMULATOR */}
      <div className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/10">
        <p className="font-black">🧪 Try it: what breaks the cache on your next message?</p>
        <p className="text-xs text-white/65">
          The prompt is matched in this order: tools → system → messages. Tick what happened since your last message.
        </p>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {EVENTS.map((e) => (
            <label key={e.id} className={`cursor-pointer rounded-xl p-2.5 text-xs ring-1 ${on.includes(e.id) ? "bg-rose-500/20 ring-rose-300/50" : "bg-black/30 ring-white/10"}`}>
              <span className="flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  className="accent-pink-500"
                  checked={on.includes(e.id)}
                  onChange={(ev) => setOn(ev.target.checked ? [...on, e.id] : on.filter((x) => x !== e.id))}
                />
                {e.label}
              </span>
              <span className="mt-0.5 block pl-6 text-white/60">{e.why}</span>
            </label>
          ))}
        </div>

        <div className="mt-4 flex h-12 overflow-hidden rounded-xl text-[10px] font-bold">
          {blocks.map((b, i) => (
            <div
              key={b.label}
              className={`relative flex items-center justify-center border-r border-black/40 px-1 text-center ${i < breakAt ? "bg-emerald-500/70" : "bg-orange-500/80"}`}
              style={{ width: `${(b.tokens / total) * 100}%` }}
              title={`${b.label}: ${b.tokens.toLocaleString()} tokens`}
            >
              <span className="truncate">{b.label}</span>
              {i === breakAt && <span className="absolute -left-2 top-0 text-base">✂️</span>}
            </div>
          ))}
        </div>
        <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-white/65">
          <span>🟩 cache read (reused)</span>
          <span>🟧 full price (processed again)</span>
          <span>✂️ where the match ends</span>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_1.2fr]">
          <label className="text-xs">
            Chat history so far: <b className="font-mono text-yellow-200">{history.toLocaleString()}</b> tokens
            <input type="range" min={0} max={100000} step={2000} value={history} onChange={(e) => setHistory(Number(e.target.value))} className="w-full accent-pink-500" />
          </label>
          <div className="text-xs">
            Cache-read price:
            <div className="mt-1 flex gap-1">
              {[
                [0.1, "10% (most Claude models)"],
                [0.05, "5% (Opus / Sonnet 5.5)"],
              ].map(([v, l]) => (
                <button key={String(v)} onClick={() => setReadMult(Number(v))} className={`rounded-lg px-2 py-1 ${readMult === v ? "bg-white/25 font-bold" : "bg-white/10"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-black/30 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wide text-white/60">This message costs</p>
            <p className={`font-mono text-3xl font-black ${relCost < 0.4 ? "text-emerald-300" : "text-orange-300"}`}>{Math.round(relCost * 100)}%</p>
            <p className="text-[11px] text-white/60">
              of full price · {hit.toLocaleString()} reused, {miss.toLocaleString()} at full price
            </p>
          </div>
        </div>
      </div>

      {/* RULES */}
      <div className="overflow-x-auto">
        <p className="font-black">📏 The rules (from the provider docs, checked 13 Dec 2026)</p>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-white/60">
            <tr><th className="py-1 pr-4"></th><th className="py-1 pr-4">Anthropic (Claude)</th><th className="py-1">OpenAI</th></tr>
          </thead>
          <tbody>
            {[
              ["Turned on how?", "Opt-in: mark what to cache with cache_control", "Automatic on supported models"],
              ["Reading from cache", "0.1× input price (0.05× on Opus 5.5 / Sonnet 5.5)", "Discounted “up to 95%”, depends on the model"],
              ["Writing to cache", "1.25× input price (5-minute cache) · 2× (1-hour cache)", "Model-dependent"],
              ["How long it lives", "5 minutes by default, reset free on every use · 1 hour option", "Model-dependent (from minutes to hours)"],
              ["Minimum size", "512 tokens on current models (up to 4,096 on older ones)", "1,024 input tokens on recent models"],
              ["Matching", "Prefix, in order: tools → system → messages", "Prefix — keep stable content first"],
              ["See it in the API response", "usage.cache_read_input_tokens · usage.cache_creation_input_tokens", "usage.input_tokens_details.cached_tokens"],
            ].map(([a, b, c]) => (
              <tr key={a} className="border-t border-white/10">
                <td className="py-1.5 pr-4 font-semibold">{a}</td>
                <td className="py-1.5 pr-4">{b}</td>
                <td className="py-1.5">{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-[11px] text-white/50">
          GitHub Copilot caches on your behalf; how exactly isn&apos;t documented at this level. The habits below still
          decide how much of each message can be reused.
        </p>
      </div>

      {/* HABITS */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-sky-500/10 p-4 ring-1 ring-sky-300/30">
          <p className="font-black">🛠️ In Copilot (build-time)</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            <li>✅ <b>Pick the model at the start</b> and keep it for the session.</li>
            <li>✅ <b>Set up MCP servers and tools before</b> you start, not mid-chat.</li>
            <li>✅ <b>Edit AGENTS.md between sessions</b>, not during one.</li>
            <li>✅ <b>Keep a steady rhythm</b> — a long coffee break lets the cache expire.</li>
            <li>✅ <b>Compact on purpose</b>, at a natural break, not every few messages.</li>
            <li>❌ Don&apos;t put dates, build numbers or “today is…” in instruction files.</li>
          </ul>
        </div>
        <div className="rounded-2xl bg-amber-500/10 p-4 ring-1 ring-amber-300/30">
          <p className="font-black">⚙️ In the agents you build (run-time)</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            <li>✅ <b>Stable first, changing last:</b> tools → system prompt → reference docs → history → the new question.</li>
            <li>✅ <b>Never</b> put timestamps, user names or request IDs at the top.</li>
            <li>✅ Keep tool lists and their order identical between calls.</li>
            <li>✅ <b>Check it works:</b> if cache-read tokens stay at 0, something changes at the start.</li>
          </ul>
          <CopyCode
            code={`// Claude: mark the long, stable part as cacheable
const res = await client.messages.create({
  model: "claude-opus-5-5",
  max_tokens: 1024,
  system: [
    { type: "text", text: LONG_STABLE_INSTRUCTIONS,
      cache_control: { type: "ephemeral" } },
  ],
  messages, // history + the new question go last
});
console.log(res.usage.cache_read_input_tokens);     // > 0 on a hit
console.log(res.usage.cache_creation_input_tokens); // written this time`}
          />
        </div>
      </div>
    </section>
  );
}
