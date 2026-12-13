"use client";

import { useEffect, useMemo, useState } from "react";
import { SAMPLES } from "@/lib/samples";
import { Step } from "./LaneBadge";
import PromptCache from "./PromptCache";

type Encoder = { encode: (t: string) => number[]; decode: (ids: number[]) => string };

// Example sizes for teaching. Real numbers differ per tool and version:
// measure yours with `/context` (Copilot CLI) or the Chat Debug view (VS Code).
const MCP_SERVERS = [
  { id: "github", label: "GitHub MCP", tools: 40, perTool: 180 },
  { id: "playwright", label: "Playwright MCP", tools: 22, perTool: 160 },
  { id: "jira", label: "Jira / Atlassian MCP", tools: 25, perTool: 200 },
  { id: "db", label: "Database MCP", tools: 10, perTool: 150 },
  { id: "cloud", label: "Cloud provider MCP", tools: 35, perTool: 220 },
];

type Params = {
  systemPrompt: number;
  builtinTools: number;
  servers: string[];
  skills: number;
  instructions: number;
  perTurn: number;
  outPerTurn: number;
  turns: number;
  ctxWindow: number;
  compactAt: number;
  summary: number;
  cacheRate: number;
  rateIn: number;
  rateCached: number;
  rateOut: number;
};

const TYPICAL: Params = {
  systemPrompt: 3000, builtinTools: 4000, servers: ["github"], skills: 8, instructions: 1500,
  perTurn: 2500, outPerTurn: 600, turns: 30, ctxWindow: 128000, compactAt: 80, summary: 3000,
  cacheRate: 80, rateIn: 300, rateCached: 30, rateOut: 1500,
};

const PRESETS: { id: string; emoji: string; name: string; story: string; p: Params }[] = [
  {
    id: "bloated",
    emoji: "🐘",
    name: "Bloated",
    story: "4 MCP servers “just in case”, 40 skills, a 6,000-token AGENTS.md, raw test logs pasted in, one 60-message chat all day.",
    p: { ...TYPICAL, servers: ["github", "playwright", "jira", "cloud"], skills: 40, instructions: 6000, perTurn: 8000, outPerTurn: 900, turns: 60 },
  },
  { id: "typical", emoji: "😐", name: "Typical", story: "1 MCP server, a few skills, a medium AGENTS.md, a 30-message chat.", p: TYPICAL },
  {
    id: "lean",
    emoji: "🪶",
    name: "Lean",
    story: "Only the MCP server this repo needs, 5 focused skills, a 300-token AGENTS.md, filtered logs, targeted prompts.",
    p: { ...TYPICAL, servers: [], skills: 5, instructions: 300, perTurn: 1200, outPerTurn: 450, turns: 30 },
  },
  {
    id: "handoff",
    emoji: "🤝",
    name: "Lean + handoffs",
    story: "Lean setup, and a fresh chat with a handoff note every 15 messages instead of one long chat.",
    p: { ...TYPICAL, servers: [], skills: 5, instructions: 300, perTurn: 1200, outPerTurn: 450, turns: 15 },
  },
];

function fixedOf(p: Params) {
  const mcp = MCP_SERVERS.filter((s) => p.servers.includes(s.id)).reduce((sum, s) => sum + s.tools * s.perTool, 0);
  const skills = p.skills * 100; // descriptions only — the full SKILL.md loads only when used
  return { mcp, skills, total: p.systemPrompt + p.builtinTools + mcp + skills + p.instructions };
}

/** Simulate a whole chat. `repeat` = how many chats of p.turns make up the same amount of work (handoff preset). */
function simulate(p: Params, repeat = 1) {
  const fixed = fixedOf(p).total;
  const rows: { turn: number; fixed: number; history: number; compacted: boolean }[] = [];
  let history = 0, uncached = 0, cached = 0, out = 0, compactions = 0;
  let sumFixed = 0, sumHistory = 0, sumNew = 0;
  for (let t = 1; t <= p.turns; t++) {
    let compacted = false;
    if (fixed + history + p.perTurn > (p.ctxWindow * p.compactAt) / 100) {
      history = p.summary;
      compacted = true;
      compactions++;
    }
    const input = fixed + history + p.perTurn;
    // After message 1, the unchanged start of the message can come from the prompt cache. A compaction rewrites it.
    const c = t > 1 && !compacted ? Math.round(((fixed + history) * p.cacheRate) / 100) : 0;
    uncached += input - c;
    cached += c;
    out += p.outPerTurn;
    sumFixed += fixed;
    sumHistory += history;
    sumNew += p.perTurn;
    rows.push({ turn: t, fixed, history, compacted });
    history += p.perTurn + p.outPerTurn;
  }
  const credits = ((uncached * p.rateIn + cached * p.rateCached + out * p.rateOut) / 1_000_000) * repeat;
  return {
    rows,
    uncached: uncached * repeat,
    cached: cached * repeat,
    out: out * repeat,
    compactions: compactions * repeat,
    credits,
    shares: { fixed: sumFixed, history: sumHistory, fresh: sumNew },
  };
}

// The handoff preset does the same 30 messages of work as two 15-message chats.
const repeatFor = (id: string) => (id === "handoff" ? 2 : 1);

export default function XRay() {
  // ── Tokenizer ──
  const [enc, setEnc] = useState<Encoder | null>(null);
  const [text, setText] = useState(SAMPLES[0].text);
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  useEffect(() => {
    // Load the tokenizer lazily (a few MB) only on this page.
    Promise.all([import("js-tiktoken/lite"), import("js-tiktoken/ranks/o200k_base")]).then(([lite, ranks]) =>
      setEnc(new lite.Tiktoken(ranks.default))
    );
  }, []);
  const ids = useMemo(() => (enc ? enc.encode(text) : []), [enc, text]);
  const pieces = useMemo(() => (enc ? ids.slice(0, 300).map((id) => enc.decode([id])) : []), [enc, ids]);
  const ratio = ids.length ? text.length / ids.length : 0;
  const table = useMemo(
    () =>
      enc
        ? SAMPLES.map((s) => {
            const n = enc.encode(s.text).length;
            return { ...s, tokens: n, ratio: s.text.length / n };
          }).sort((a, b) => b.ratio - a.ratio)
        : [],
    [enc]
  );
  const logRow = table.find((r) => r.id === "log");
  const filteredRow = table.find((r) => r.id === "filtered");

  // ── Context simulator ──
  const [p, setP] = useState<Params>(TYPICAL);
  const [presetId, setPresetId] = useState("typical");
  const set = <K extends keyof Params>(key: K) => (v: Params[K]) => {
    setP((prev) => ({ ...prev, [key]: v }));
    setPresetId("custom");
  };
  const f = fixedOf(p);
  const sim = useMemo(() => simulate(p, repeatFor(presetId)), [p, presetId]);
  const compareRows = useMemo(
    () => [
      ...PRESETS.map((x) => ({ id: x.id, label: `${x.emoji} ${x.name}`, credits: simulate(x.p, repeatFor(x.id)).credits })),
      ...(presetId === "custom" ? [{ id: "custom", label: "🎛️ Your setup", credits: sim.credits }] : []),
    ],
    [presetId, sim.credits]
  );
  const maxCredits = Math.max(...compareRows.map((r) => r.credits), 0.0001);

  const threshold = (p.ctxWindow * p.compactAt) / 100;
  const maxBar = Math.max(...sim.rows.map((r) => r.fixed + r.history + p.perTurn), 1);
  const scale = Math.max(maxBar, threshold * 1.05);
  const totalShare = sim.shares.fixed + sim.shares.history + sim.shares.fresh || 1;
  const pct = (n: number) => Math.round((n / totalShare) * 100);
  const biggest = (
    [
      { k: "fixed", v: sim.shares.fixed, tip: "Trim the fixed overhead: untick MCP servers you don't use, keep few focused skills, shorten AGENTS.md (Modules 3 & 5)." },
      { k: "history", v: sim.shares.history, tip: "Shorten the chat: /compact at a natural break, or start a new chat with a handoff note (Module 4)." },
      { k: "fresh", v: sim.shares.fresh, tip: "Send less per message: name files and line ranges, filter logs with grep/tail, don't paste lockfiles (Module 3)." },
    ] as const
  ).reduce((a, b) => (b.v > a.v ? b : a));

  return (
    <div className="space-y-5">
      {/* ── STEP 1: TOKENS ── */}
      <section className="glass p-5">
        <Step n={1} title="🔬 What is a token? See your text the way the AI sees it">
          AI models don&apos;t read letters or words — they read <b>tokens</b>: chunks of text. You pay per token. Pick a
          sample (or paste your own) and look at where the chunks break.
        </Step>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              onClick={() => { setText(s.text); setSampleId(s.id); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${sampleId === s.id ? "bg-white/25" : "bg-white/10 hover:bg-white/20"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold text-white/70">Your text</p>
            <textarea
              value={text}
              onChange={(e) => { setText(e.target.value); setSampleId("custom"); }}
              rows={9}
              className="mt-1 w-full rounded-xl bg-black/40 p-3 font-mono text-xs outline-none ring-1 ring-white/20 focus:ring-pink-400"
            />
          </div>
          <div>
            <p className="text-xs font-bold text-white/70">
              The same text, split into tokens <span className="font-normal text-white/50">(each coloured block = 1 token)</span>
            </p>
            <div className="mt-1 h-[13.5rem] overflow-auto rounded-xl bg-black/40 p-3 font-mono text-xs leading-6 ring-1 ring-white/20">
              {!enc && <span className="text-white/40">Loading tokenizer…</span>}
              {pieces.map((piece, i) => (
                <span key={i} className={`rounded-sm px-[1px] ${TOKEN_COLORS[i % TOKEN_COLORS.length]}`}>
                  {piece.replace(/\n/g, "↵\n")}
                </span>
              ))}
              {ids.length > 300 && <span className="text-white/40"> … +{ids.length - 300} more tokens</span>}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <span className="rounded-full bg-black/40 px-3 py-1">{text.length.toLocaleString()} characters</span>
          <span className="rounded-full bg-pink-500/30 px-3 py-1 font-bold">{enc ? ids.length.toLocaleString() : "…"} tokens</span>
          <span className="rounded-full bg-black/40 px-3 py-1">
            {ratio ? ratio.toFixed(1) : "–"} characters per token{" "}
            <span className="text-white/50">(higher = cheaper)</span>
          </span>
        </div>

        {table.length > 0 && (
          <>
            <p className="mt-5 text-sm font-bold">Cheapest → most expensive, per character</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {table.map((r, i) => (
                <div key={r.id} className={`rounded-xl p-3 text-center ${i < 2 ? "bg-emerald-500/15" : i > 3 ? "bg-rose-500/15" : "bg-black/30"}`}>
                  <div className="text-xs">{r.label}</div>
                  <div className="font-mono text-lg font-black text-yellow-200">{r.ratio.toFixed(1)}</div>
                  <div className="text-[10px] text-white/60">chars per token · {r.tokens} tokens</div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-emerald-500/10 p-3 text-sm ring-1 ring-emerald-300/30">
              <b>💡 What this means for you:</b> English is cheap — about one token per word. Hashes, lockfiles, logs and
              minified code are chopped into tiny pieces, so they cost roughly <b>twice as much per character</b>.
              {logRow && filteredRow && (
                <>
                  {" "}And filtering wins big: the test log is <b>{logRow.tokens} tokens</b>; the two lines that matter are{" "}
                  <b>{filteredRow.tokens}</b>.
                </>
              )}{" "}
              <span className="text-white/70">In Copilot: don&apos;t paste lockfiles or raw logs — filter first (grep, tail) and point at line ranges.</span>
            </div>
          </>
        )}
      </section>

      {/* ── STEP 2: PRESETS ── */}
      <section className="glass p-5">
        <Step n={2} title="📦 Pick a setup to X-ray">
          Every message you send to Copilot is a parcel. You think it holds one sticky note (“fix this test”). It also holds
          Copilot&apos;s rulebook, the catalogue of every tool, your house rules, a skills menu and a copy of the whole chat so
          far — and postage is charged by weight. Start with a preset, then fine-tune in step 3.
        </Step>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PRESETS.map((x) => (
            <button
              key={x.id}
              onClick={() => { setP(x.p); setPresetId(x.id); }}
              className={`rounded-2xl p-4 text-left transition ${presetId === x.id ? "bg-gradient-to-br from-pink-500/50 to-orange-400/40 ring-2 ring-yellow-200" : "bg-black/30 ring-1 ring-white/10 hover:bg-white/10"}`}
            >
              <div className="text-3xl">{x.emoji}</div>
              <div className="mt-1 font-black">{x.name}</div>
              <p className="mt-1 text-xs text-white/75">{x.story}</p>
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm font-bold">Estimated AI credits for each setup, exactly as described on its card</p>
        <div className="mt-2 space-y-2">
          {compareRows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 text-sm">
              <span className={`w-40 shrink-0 ${r.id === presetId ? "font-black text-yellow-200" : ""}`}>{r.label}</span>
              <div className="h-4 flex-1 rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${r.id === "bloated" ? "from-rose-400 to-red-500" : r.id === "typical" || r.id === "custom" ? "from-amber-300 to-orange-500" : "from-emerald-400 to-cyan-500"}`}
                  style={{ width: `${Math.max(2, (r.credits / maxCredits) * 100)}%` }}
                />
              </div>
              <span className="w-28 shrink-0 text-right font-mono">{Math.round(r.credits).toLocaleString()} credits</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-white/50">
          Example sizes and rates (1 AI credit = $0.01). The point is the <b>ratio</b> between setups, not the exact numbers.
        </p>
      </section>

      {/* ── STEP 3 + 4 ── */}
      <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
        <section className="glass p-5 space-y-4">
          <Step n={3} title="🎛️ Fine-tune what goes in the parcel">
            Every slider is one thing the agent sends. The tag says who controls it.
          </Step>

          <Group title="A · Fixed overhead" note="Sent with EVERY message, the same each time.">
            <Layer name="System prompt" who="Copilot" what="Copilot's own built-in instructions. You can't change it." >
              <Slider value={p.systemPrompt} set={set("systemPrompt")} max={10000} step={250} />
            </Layer>
            <Layer name="Built-in tools" who="Copilot + you" what="Descriptions of tools like ‘read file’ and ‘run terminal’. Untick unused ones in Configure Tools.">
              <Slider value={p.builtinTools} set={set("builtinTools")} max={15000} step={250} />
            </Layer>
            <Layer name="MCP servers" who="You" what="Each server adds its WHOLE tool catalogue to every message, used or not.">
              <div className="space-y-1">
                {MCP_SERVERS.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      className="accent-pink-500"
                      checked={p.servers.includes(s.id)}
                      onChange={(e) => set("servers")(e.target.checked ? [...p.servers, s.id] : p.servers.filter((x) => x !== s.id))}
                    />
                    {s.label}
                    <span className="ml-auto font-mono text-white/60">{s.tools} tools · ~{(s.tools * s.perTool).toLocaleString()}</span>
                  </label>
                ))}
              </div>
            </Layer>
            <Layer name={`Skills installed: ${p.skills}`} who="You" what="Only each skill's short description (~100 tokens) goes every message; the full skill loads when used.">
              <Slider value={p.skills} set={set("skills")} max={60} step={1} suffix=" skills" />
            </Layer>
            <Layer name="Instructions (AGENTS.md)" who="You" what="Your house rules file. Every line is paid for on every message — keep it short.">
              <Slider value={p.instructions} set={set("instructions")} max={8000} step={100} />
            </Layer>
          </Group>

          <Group title="B · Grows as you chat" note="New content each message, and it all piles up as history.">
            <Layer name="New per message" who="You" what="Your prompt + files the agent reads + tool output (test logs!).">
              <Slider value={p.perTurn} set={set("perTurn")} max={15000} step={100} />
            </Layer>
            <Layer name="AI's reply per message" who="Model + you" what="Output tokens. Usually the most expensive kind per token.">
              <Slider value={p.outPerTurn} set={set("outPerTurn")} max={4000} step={50} />
            </Layer>
            <Layer name={`Messages in this chat: ${p.turns}`} who="You" what="Longer chats carry more history on every message.">
              <Slider value={p.turns} set={set("turns")} max={100} step={1} min={1} suffix=" msgs" />
            </Layer>
          </Group>

          <details className="rounded-xl bg-black/25 p-3 text-sm">
            <summary className="cursor-pointer font-bold">C · Advanced: window, compaction, caching, rates</summary>
            <div className="mt-3 space-y-3">
              <Layer name="Context window" who="Model" what="The most the model can hold at once.">
                <Slider value={p.ctxWindow} set={set("ctxWindow")} max={400000} step={8000} min={32000} />
              </Layer>
              <Layer name="Auto-compact at" who="Copilot" what="When the chat fills to this %, Copilot summarises it (CLI: about 80%).">
                <Slider value={p.compactAt} set={set("compactAt")} max={95} step={5} min={50} suffix="%" />
              </Layer>
              <Layer name="Summary size after compaction" who="Copilot" what="What the history shrinks to.">
                <Slider value={p.summary} set={set("summary")} max={15000} step={500} />
              </Layer>
              <Layer name="Prompt-cache hit rate" who="Provider" what="Share of each message re-used from the prompt cache at a big discount. Explained in step 7 below.">
                <Slider value={p.cacheRate} set={set("cacheRate")} max={100} step={5} suffix="%" />
              </Layer>
              <p className="text-[11px] text-white/55">Example rates in AI credits per 1M tokens (1 credit = $0.01). Hover a model in Copilot&apos;s picker for real rates.</p>
              <Layer name="Input rate" who="Plan" what=""><Slider value={p.rateIn} set={set("rateIn")} max={3000} step={10} /></Layer>
              <Layer name="Cached input rate" who="Plan" what=""><Slider value={p.rateCached} set={set("rateCached")} max={1000} step={5} /></Layer>
              <Layer name="Output rate" who="Plan" what=""><Slider value={p.rateOut} set={set("rateOut")} max={10000} step={50} /></Layer>
            </div>
          </details>
        </section>

        <div className="space-y-5">
          <section className="glass p-5">
            <Step n={4} title="📭 Message 1 — before you type a single word">
              This is what the agent sends with your very first message, on top of whatever you type.
            </Step>
            <StackBar
              parts={[
                { label: "System prompt", value: p.systemPrompt, color: "bg-violet-500" },
                { label: "Built-in tools", value: p.builtinTools, color: "bg-indigo-400" },
                { label: "MCP tools", value: f.mcp, color: "bg-pink-500" },
                { label: "Skills", value: f.skills, color: "bg-amber-400" },
                { label: "Instructions", value: p.instructions, color: "bg-cyan-400" },
              ]}
            />
            <p className="mt-3 text-sm">
              <b className="text-2xl text-yellow-200">{f.total.toLocaleString()}</b> tokens of fixed overhead —{" "}
              <b>{Math.round((f.total / p.ctxWindow) * 100)}%</b> of the context window is gone before you start, and it is
              re-sent with <b>every</b> message.
            </p>
            {f.mcp > p.instructions && f.mcp > 2000 && (
              <p className="mt-2 rounded-lg bg-pink-500/15 p-2 text-xs">
                👉 Your biggest slice you control is <b>MCP tools ({f.mcp.toLocaleString()})</b>. Untick servers this project doesn&apos;t use.
              </p>
            )}
          </section>

          <section className="glass p-5">
            <Step n={5} title={`📈 The whole chat: ${p.turns} messages`}>
              Each bar is one message you send. Its height is how many tokens go with it.
            </Step>
            <div className="relative mt-4 h-52">
              {threshold <= scale && (
                <div className="absolute inset-x-0 z-10 border-t-2 border-dashed border-rose-300/80" style={{ bottom: `${(threshold / scale) * 100}%` }}>
                  <span className="absolute -top-5 right-0 rounded bg-rose-500/30 px-1.5 text-[10px]">
                    auto-compaction line ({p.compactAt}% of window)
                  </span>
                </div>
              )}
              <div className="flex h-full items-end gap-[2px]">
                {sim.rows.map((r) => {
                  const total = r.fixed + r.history + p.perTurn;
                  return (
                    <div key={r.turn} className="flex flex-1 flex-col justify-end" title={`Message ${r.turn}: ${total.toLocaleString()} tokens${r.compacted ? " (Copilot just compacted)" : ""}`}>
                      {r.compacted && <div className="mb-0.5 text-center text-[9px]">🗜️</div>}
                      <div className="bg-emerald-400" style={{ height: `${(p.perTurn / scale) * 100}%` }} />
                      <div className="bg-orange-400" style={{ height: `${(r.history / scale) * 100}%` }} />
                      <div className="rounded-t-sm bg-violet-500" style={{ height: `${(r.fixed / scale) * 100}%` }} />
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-white/50">
              <span>message 1</span>
              <span>message {p.turns}</span>
            </div>
            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <Explain color="bg-violet-500" title="Purple — fixed overhead" text="Same every message (step 4). Flat." />
              <Explain color="bg-orange-400" title="Orange — history" text="Every earlier message, re-sent. Grows with each message." />
              <Explain color="bg-emerald-400" title="Green — new this message" text="Your prompt, files read, tool output." />
              <Explain color="" title="🗜️ — auto-compaction" text="The chat hit the red line, so Copilot summarised the history. Bars drop — but details can be lost." />
            </div>
          </section>

          <section className="glass p-5">
            <Step n={6} title="🧾 The bill for this chat — and where it comes from" />
            <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
              <Tile label="Full-price input" value={sim.uncached} hint="Sent and paid at the normal rate" />
              <Tile label="Cached input" value={sim.cached} hint="Unchanged start of each message — big discount" />
              <Tile label="AI output" value={sim.out} hint="The replies — priciest per token" />
              <Tile label="Compactions" value={sim.compactions} hint="Times Copilot summarised (lossy)" />
              <Tile label="AI credits" value={Math.round(sim.credits)} hint="Example rates · 1 credit = $0.01" highlight />
            </div>
            <p className="mt-4 text-sm font-bold">Where the input tokens come from</p>
            <div className="mt-2 flex h-6 overflow-hidden rounded-lg text-[10px] font-bold">
              <div className="flex items-center justify-center bg-violet-500" style={{ width: `${pct(sim.shares.fixed)}%` }}>{pct(sim.shares.fixed)}%</div>
              <div className="flex items-center justify-center bg-orange-400 text-black" style={{ width: `${pct(sim.shares.history)}%` }}>{pct(sim.shares.history)}%</div>
              <div className="flex items-center justify-center bg-emerald-400 text-black" style={{ width: `${pct(sim.shares.fresh)}%` }}>{pct(sim.shares.fresh)}%</div>
            </div>
            <div className="mt-1 flex gap-4 text-[10px] text-white/60">
              <span>🟪 fixed overhead</span>
              <span>🟧 history</span>
              <span>🟩 new content</span>
            </div>
            <div className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm ring-1 ring-emerald-300/30">
              <b>🎯 Your biggest lever right now:</b> {biggest.tip}
            </div>
          </section>
        </div>
      </div>

      {/* ── STEP 7: PROMPT CACHE ── */}
      <PromptCache
        tools={p.builtinTools + f.mcp}
        system={p.systemPrompt}
        instructions={p.instructions + f.skills}
        perTurn={p.perTurn}
        cacheRate={p.cacheRate}
        cached={sim.cached}
        uncached={sim.uncached}
        rateIn={p.rateIn}
        rateCached={p.rateCached}
      />

      {/* ── STEP 8: REAL COPILOT ── */}
      <section className="glass p-5">
        <Step n={8} title="🩻 Now X-ray your real Copilot">
          This page uses example sizes. Here is how to see the real numbers, and how they map to the slices above.
        </Step>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-black/30 p-4 text-sm">
            <p className="font-bold">⌨️ Copilot CLI</p>
            <ol className="mt-2 space-y-1.5">
              <li><code className="rounded bg-black/50 px-1">/context</code> — token use by category, right now</li>
              <li><code className="rounded bg-black/50 px-1">/usage</code> — AI credits and tokens per model for this session</li>
              <li><code className="rounded bg-black/50 px-1">/env</code> — which instructions, MCP servers and skills are loaded</li>
            </ol>
            <p className="mt-2 text-xs text-white/60">Tip: run <code>/context</code> in a fresh session before typing anything — that&apos;s step 4 for real.</p>
          </div>
          <div className="rounded-xl bg-black/30 p-4 text-sm">
            <p className="font-bold">💻 VS Code</p>
            <ol className="mt-2 space-y-1.5">
              <li>Hover the <b>context window control</b> in the chat input — tokens used and a breakdown</li>
              <li>Command palette → <b>Developer: Show Chat Debug View</b> — the full system prompt, tools and context that were sent</li>
              <li>Chat → <b>Configure Tools</b> — untick tools and MCP servers you don&apos;t need</li>
            </ol>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-white/60">
              <tr><th className="py-1 pr-4">Slice on this page</th><th className="py-1 pr-4">Copilot CLI /context row</th><th className="py-1">How to shrink it</th></tr>
            </thead>
            <tbody>
              {[
                ["🟪 System prompt", "System Prompt", "You can't — that's why the rest matters"],
                ["🟪 Built-in tools", "System Tools", "Configure Tools (VS Code); keep agents' tool lists narrow"],
                ["🟪 MCP tools", "MCP Tools", "Enable only the servers this project uses"],
                ["🟪 Instructions", "Custom Instructions", "Short AGENTS.md / copilot-instructions.md"],
                ["🟪 Skills", "(listed by /env)", "Few skills with sharp descriptions"],
                ["🟧 History + 🟩 new", "Messages", "Targeted prompts, filtered output, /compact, handoff + new chat"],
              ].map(([a, b, c]) => (
                <tr key={a} className="border-t border-white/10">
                  <td className="py-1.5 pr-4">{a}</td>
                  <td className="py-1.5 pr-4 font-mono">{b}</td>
                  <td className="py-1.5">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const TOKEN_COLORS = ["bg-pink-500/35", "bg-cyan-500/35", "bg-amber-400/35", "bg-violet-500/40", "bg-emerald-500/35"];

function Group({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-black/25 p-3">
      <p className="font-black">{title}</p>
      <p className="text-[11px] text-white/55">{note}</p>
      <div className="mt-2 space-y-3">{children}</div>
    </div>
  );
}

function Layer({ name, who, what, children }: { name: string; who: string; what: string; children: React.ReactNode }) {
  const you = who.includes("You") || who.includes("you");
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">{name}</span>
        <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${you ? "bg-emerald-500/25 text-emerald-100" : "bg-white/10 text-white/60"}`}>
          {you ? "✋ " : ""}{who}
        </span>
      </div>
      {what && <p className="text-[11px] text-white/55">{what}</p>}
      {children}
    </div>
  );
}

function Slider(props: { value: number; set: (n: number) => void; max: number; step: number; min?: number; suffix?: string }) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={props.min ?? 0}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.set(Number(e.target.value))}
        className="w-full accent-pink-500"
      />
      <span className="w-24 shrink-0 text-right font-mono text-xs text-yellow-200">
        {props.value.toLocaleString()}
        {props.suffix ?? ""}
      </span>
    </div>
  );
}

function StackBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="mt-3 flex h-9 overflow-hidden rounded-xl">
        {parts.map((p) => (
          <div key={p.label} className={p.color} style={{ width: `${(p.value / total) * 100}%` }} title={`${p.label}: ${p.value}`} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {parts.map((p) => (
          <span key={p.label} className="flex items-center gap-1">
            <span className={`inline-block h-2.5 w-2.5 rounded-sm ${p.color}`} />
            {p.label} {p.value.toLocaleString()}
          </span>
        ))}
      </div>
    </div>
  );
}

function Explain({ color, title, text }: { color: string; title: string; text: string }) {
  return (
    <div className="flex gap-2 rounded-lg bg-black/25 p-2">
      {color && <span className={`mt-0.5 inline-block h-3 w-3 shrink-0 rounded-sm ${color}`} />}
      <div>
        <b>{title}</b>
        <p className="text-white/65">{text}</p>
      </div>
    </div>
  );
}

function Tile({ label, value, hint, highlight }: { label: string; value: number; hint: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-2 ${highlight ? "bg-gradient-to-br from-pink-500/40 to-orange-400/40" : "bg-black/30"}`}>
      <div className="font-mono text-lg font-black text-yellow-200">{value.toLocaleString()}</div>
      <div className="text-[10px] font-bold uppercase tracking-wide text-white/70">{label}</div>
      <div className="mt-0.5 text-[10px] text-white/50">{hint}</div>
    </div>
  );
}
