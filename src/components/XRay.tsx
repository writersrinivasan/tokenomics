"use client";

import { useEffect, useMemo, useState } from "react";
import { SAMPLES } from "@/lib/samples";

type Encoder = { encode: (t: string) => number[] };

// Example sizes for teaching. Real numbers differ per tool and version:
// measure yours with `/context` (Copilot CLI) or the Chat Debug view (VS Code).
const MCP_SERVERS = [
  { id: "github", label: "GitHub MCP", tools: 40, perTool: 180 },
  { id: "playwright", label: "Playwright MCP", tools: 22, perTool: 160 },
  { id: "jira", label: "Jira / Atlassian MCP", tools: 25, perTool: 200 },
  { id: "db", label: "Database MCP", tools: 10, perTool: 150 },
  { id: "cloud", label: "Cloud provider MCP", tools: 35, perTool: 220 },
];

export default function XRay() {
  // ── Tokenizer playground ──
  const [enc, setEnc] = useState<Encoder | null>(null);
  const [text, setText] = useState(SAMPLES[0].text);
  useEffect(() => {
    // Load the o200k tokenizer lazily (a few MB) only on this page.
    Promise.all([import("js-tiktoken/lite"), import("js-tiktoken/ranks/o200k_base")]).then(
      ([lite, ranks]) => setEnc(new lite.Tiktoken(ranks.default))
    );
  }, []);
  const ids = useMemo(() => (enc ? enc.encode(text) : []), [enc, text]);
  const ratio = ids.length ? (text.length / ids.length).toFixed(2) : "–";

  const table = useMemo(
    () =>
      enc
        ? SAMPLES.map((s) => {
            const n = enc.encode(s.text).length;
            return { ...s, tokens: n, ratio: s.text.length / n };
          })
        : [],
    [enc]
  );

  // ── Per-turn context builder ──
  const [systemPrompt, setSystemPrompt] = useState(3000);
  const [builtinTools, setBuiltinTools] = useState(4000);
  const [servers, setServers] = useState<string[]>(["github"]);
  const [skills, setSkills] = useState(8);
  const [instructions, setInstructions] = useState(1500);
  const [perTurn, setPerTurn] = useState(2500);
  const [outPerTurn, setOutPerTurn] = useState(600);
  const [turns, setTurns] = useState(30);
  const [ctxWindow, setCtxWindow] = useState(128000);
  const [compactAt, setCompactAt] = useState(80);
  const [summary, setSummary] = useState(3000);
  const [cacheRate, setCacheRate] = useState(80);
  const [rateIn, setRateIn] = useState(300); // AI credits per 1M input tokens (example)
  const [rateCached, setRateCached] = useState(30);
  const [rateOut, setRateOut] = useState(1500);

  const mcpTokens = MCP_SERVERS.filter((s) => servers.includes(s.id)).reduce(
    (sum, s) => sum + s.tools * s.perTool,
    0
  );
  const skillTokens = skills * 100; // descriptions only — full SKILL.md loads when used
  const fixed = systemPrompt + builtinTools + mcpTokens + skillTokens + instructions;

  const sim = useMemo(() => {
    const rows: { turn: number; fixed: number; history: number; compacted: boolean }[] = [];
    let history = 0;
    let totalIn = 0;
    let totalCached = 0;
    let totalOut = 0;
    let compactions = 0;
    for (let t = 1; t <= turns; t++) {
      let compacted = false;
      if (fixed + history + perTurn > (ctxWindow * compactAt) / 100) {
        history = summary;
        compacted = true;
        compactions++;
      }
      const input = fixed + history + perTurn;
      // After turn 1 the unchanged prefix can be served from the prompt cache. A compaction rewrites it.
      const cached = t > 1 && !compacted ? Math.round(((fixed + history) * cacheRate) / 100) : 0;
      totalIn += input - cached;
      totalCached += cached;
      totalOut += outPerTurn;
      rows.push({ turn: t, fixed, history, compacted });
      history += perTurn + outPerTurn;
    }
    const credits = (totalIn * rateIn + totalCached * rateCached + totalOut * rateOut) / 1_000_000;
    return { rows, totalIn, totalCached, totalOut, compactions, credits };
  }, [fixed, perTurn, outPerTurn, turns, ctxWindow, compactAt, summary, cacheRate, rateIn, rateCached, rateOut]);

  const maxBar = Math.max(...sim.rows.map((r) => r.fixed + r.history + perTurn), 1);

  return (
    <div className="space-y-5">
      {/* Tokenizer */}
      <section className="glass p-5">
        <h2 className="text-xl font-bold">Step 1 · 🔬 Tokenizer: why code, logs and lockfiles cost more</h2>
        <p className="text-sm text-white/70">
          Real BPE tokenizer (o200k_base). Other models tokenize differently, but the pattern holds: prose is cheap,
          hashes, logs and minified code are expensive.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s.id} onClick={() => setText(s.text)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">
              {s.label}
            </button>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-xl bg-black/40 p-3 font-mono text-xs outline-none ring-1 ring-white/20 focus:ring-pink-400"
        />
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          <span className="rounded-full bg-black/40 px-3 py-1">{text.length} chars</span>
          <span className="rounded-full bg-pink-500/30 px-3 py-1 font-bold">{enc ? ids.length : "…"} tokens</span>
          <span className="rounded-full bg-black/40 px-3 py-1">{ratio} chars / token</span>
        </div>
        {table.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {table.map((r) => (
              <div key={r.id} className="rounded-xl bg-black/30 p-3 text-center">
                <div className="text-xs">{r.label}</div>
                <div className="font-mono text-lg font-black text-yellow-200">{r.ratio.toFixed(1)}</div>
                <div className="text-[10px] text-white/60">chars/token · {r.tokens} tok</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Context builder */}
      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <section className="glass p-5 space-y-3">
          <h2 className="text-xl font-bold">Step 2 · 🧱 Set up what the agent sends every turn</h2>
          <p className="text-xs text-white/60">
            Example sizes. Measure yours: <code>/context</code> in Copilot CLI, or the context window control and the
            Chat Debug view in VS Code.
          </p>
          <Slider label="System prompt" value={systemPrompt} set={setSystemPrompt} max={10000} step={250} />
          <Slider label="Built-in tool definitions" value={builtinTools} set={setBuiltinTools} max={15000} step={250} />
          <div>
            <p className="text-sm font-semibold">MCP servers (tool definitions go out every turn)</p>
            {MCP_SERVERS.map((s) => (
              <label key={s.id} className="mt-1 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-pink-500"
                  checked={servers.includes(s.id)}
                  onChange={(e) =>
                    setServers(e.target.checked ? [...servers, s.id] : servers.filter((x) => x !== s.id))
                  }
                />
                {s.label} <span className="ml-auto font-mono text-xs text-white/60">{s.tools} tools · ~{(s.tools * s.perTool).toLocaleString()}</span>
              </label>
            ))}
          </div>
          <Slider label="Skills installed (≈100 tokens of description each)" value={skills} set={setSkills} max={60} step={1} />
          <Slider label="Custom instructions / AGENTS.md" value={instructions} set={setInstructions} max={8000} step={100} />
          <Slider label="New tokens per turn (your prompt + files + tool output)" value={perTurn} set={setPerTurn} max={15000} step={100} />
          <Slider label="Output tokens per turn" value={outPerTurn} set={setOutPerTurn} max={4000} step={50} />
          <Slider label="Turns in the session" value={turns} set={setTurns} max={100} step={1} />
          <Slider label="Context window" value={ctxWindow} set={setCtxWindow} max={400000} step={8000} min={32000} />
          <Slider label="Auto-compact at % of window" value={compactAt} set={setCompactAt} max={95} step={5} min={50} suffix="%" />
          <Slider label="Summary size after compaction" value={summary} set={setSummary} max={15000} step={500} />
          <Slider label="Prompt-cache hit rate on unchanged prefix" value={cacheRate} set={setCacheRate} max={100} step={5} suffix="%" />
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">Example rates (AI credits per 1M tokens)</summary>
            <p className="text-xs text-white/60 mt-1">1 AI credit = $0.01. Hover a model in the picker for real rates.</p>
            <Slider label="Input" value={rateIn} set={setRateIn} max={3000} step={10} />
            <Slider label="Cached input" value={rateCached} set={setRateCached} max={1000} step={5} />
            <Slider label="Output" value={rateOut} set={setRateOut} max={10000} step={50} />
          </details>
        </section>

        <section className="glass p-5">
          <h2 className="text-xl font-bold">Step 3 · 📦 Turn 1, before you type anything</h2>
          <StackBar
            parts={[
              { label: "System", value: systemPrompt, color: "bg-violet-500" },
              { label: "Built-in tools", value: builtinTools, color: "bg-indigo-400" },
              { label: "MCP tools", value: mcpTokens, color: "bg-pink-500" },
              { label: "Skills", value: skillTokens, color: "bg-amber-400" },
              { label: "Instructions", value: instructions, color: "bg-cyan-400" },
            ]}
          />
          <p className="mt-2 text-sm">
            <b className="text-yellow-200">{fixed.toLocaleString()}</b> tokens of fixed overhead —{" "}
            {Math.round((fixed / ctxWindow) * 100)}% of the window, re-sent on <b>every</b> turn.
          </p>

          <h2 className="mt-6 text-xl font-bold">Step 4 · 📈 Input per turn across the whole session</h2>
          <div className="mt-3 flex h-48 items-end gap-[2px]">
            {sim.rows.map((r) => {
              const total = r.fixed + r.history + perTurn;
              return (
                <div key={r.turn} className="flex flex-1 flex-col justify-end" title={`Turn ${r.turn}: ${total.toLocaleString()} input tokens${r.compacted ? " (compacted)" : ""}`}>
                  {r.compacted && <div className="mb-0.5 text-center text-[9px]">🗜️</div>}
                  <div className="bg-emerald-400" style={{ height: `${(perTurn / maxBar) * 100}%` }} />
                  <div className="bg-orange-400" style={{ height: `${(r.history / maxBar) * 100}%` }} />
                  <div className="rounded-t-sm bg-violet-500" style={{ height: `${(r.fixed / maxBar) * 100}%` }} />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs">
            <Legend color="bg-violet-500" label="fixed overhead" />
            <Legend color="bg-orange-400" label="history" />
            <Legend color="bg-emerald-400" label="new this turn" />
            <Legend color="" label="🗜️ = auto-compaction" />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5 text-center">
            <Tile label="Uncached input" value={sim.totalIn} />
            <Tile label="Cached input" value={sim.totalCached} />
            <Tile label="Output" value={sim.totalOut} />
            <Tile label="Compactions" value={sim.compactions} />
            <Tile label="AI credits (example)" value={Math.round(sim.credits)} highlight />
          </div>
          <p className="mt-3 text-xs text-white/60">
            Try it: turn off MCP servers you don&apos;t use, shrink AGENTS.md, filter logs (lower “new tokens per turn”),
            or start a new chat with a handoff note instead of a 60-turn session.
          </p>
        </section>
      </div>
    </div>
  );
}

function Slider(props: {
  label: string;
  value: number;
  set: (n: number) => void;
  max: number;
  step: number;
  min?: number;
  suffix?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between gap-2">
        <span>{props.label}</span>
        <span className="font-mono text-yellow-200">
          {props.value.toLocaleString()}
          {props.suffix ?? ""}
        </span>
      </span>
      <input
        type="range"
        min={props.min ?? 0}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.set(Number(e.target.value))}
        className="w-full accent-pink-500"
      />
    </label>
  );
}

function StackBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="mt-3 flex h-8 overflow-hidden rounded-xl">
        {parts.map((p) => (
          <div key={p.label} className={p.color} style={{ width: `${(p.value / total) * 100}%` }} title={`${p.label}: ${p.value}`} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {parts.map((p) => (
          <Legend key={p.label} color={p.color} label={`${p.label} ${p.value.toLocaleString()}`} />
        ))}
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      {color && <span className={`inline-block h-2.5 w-2.5 rounded-sm ${color}`} />}
      {label}
    </span>
  );
}

function Tile({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-2 ${highlight ? "bg-gradient-to-br from-pink-500/40 to-orange-400/40" : "bg-black/30"}`}>
      <div className="font-mono text-lg font-black text-yellow-200">{value.toLocaleString()}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/60">{label}</div>
    </div>
  );
}
