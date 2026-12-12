"use client";

import { useEffect, useMemo, useState } from "react";
import { readNdjson } from "@/lib/ndjson";
import { costUSD, fmtUSD } from "@/lib/pricing";
import { specLabel } from "@/lib/provider-meta";
import { RUN_SAMPLES } from "@/lib/run-samples";
import { estimateTokens, type Usage } from "@/lib/tokens";
import { defaultSpecs, useKeys } from "@/lib/useKeys";
import KeysPanel, { ModelPicker } from "./KeysPanel";
import { Step } from "./LaneBadge";
import RepoMap from "./RepoMap";
import { repoById } from "@/lib/repos";

type Mode = "normal" | "caveman" | "ponytail";
type Tech = { cache: boolean; autoRoute: boolean; toon: boolean; compress: boolean };
type NodeName = "cache_check" | "router" | "measure" | "toon" | "compress" | "respond" | "audit";
type Run = {
  id: number;
  label: string;
  tech: Tech;
  mode: Mode;
  ranModel: string;
  tokens: number;
  cost: number | null;
  cacheHit: boolean;
  success: boolean | null;
};

const NODES: { id: NodeName; label: string; emoji: string; repo: string; cost: string; color: string }[] = [
  { id: "cache_check", label: "Cache", emoji: "🗄️", repo: "GPTCache", cost: "free", color: "from-emerald-400 to-teal-500" },
  { id: "router", label: "Route", emoji: "🔀", repo: "LangGraph routing", cost: "small LLM", color: "from-lime-300 to-emerald-500" },
  { id: "measure", label: "Measure", emoji: "📏", repo: "tiktoken", cost: "free", color: "from-amber-300 to-orange-500" },
  { id: "toon", label: "TOON", emoji: "🧾", repo: "toon-format", cost: "free", color: "from-yellow-300 to-amber-500" },
  { id: "compress", label: "Compress", emoji: "🗜️", repo: "LLMLingua · Headroom", cost: "small LLM", color: "from-cyan-400 to-blue-500" },
  { id: "respond", label: "Respond", emoji: "🧠", repo: "Caveman · Ponytail", cost: "chosen LLM", color: "from-pink-500 to-fuchsia-600" },
  { id: "audit", label: "Audit", emoji: "🧮", repo: "ccusage-style", cost: "free", color: "from-violet-400 to-indigo-500" },
];

// repos: what runs in this app. alsoSee: other repos with the same idea (see the repo map).
const TECH_CARDS: { key: keyof Tech; emoji: string; title: string; repos: string[]; alsoSee: string[]; what: string }[] = [
  { key: "cache", emoji: "🗄️", title: "Cache answers", repos: ["gptcache"], alsoSee: [], what: "Same request again → 0 tokens." },
  { key: "autoRoute", emoji: "🔀", title: "Auto routing", repos: ["langgraph"], alsoSee: [], what: "Small model decides: simple → small, complex → strong." },
  { key: "toon", emoji: "🧾", title: "JSON → TOON", repos: ["toon"], alsoSee: ["headroom"], what: "Re-encode JSON data compactly. Free, no LLM." },
  { key: "compress", emoji: "🗜️", title: "Compress long prompts", repos: ["llmlingua", "headroom"], alsoSee: ["rtk"], what: "Small model shortens prompts over the threshold." },
];

const MODES: { id: Mode; label: string; repo: string; claim: string }[] = [
  { id: "normal", label: "😐 Normal", repo: "baseline", claim: "no output limits" },
  { id: "caveman", label: "🦴 Caveman", repo: "JuliusBrussee/caveman", claim: "terse prose · ~65–75% fewer output tokens" },
  { id: "ponytail", label: "🎀 Ponytail", repo: "DietrichGebert/ponytail", claim: "only the code needed · −45% tokens" },
];

const ALL_OFF: Tech = { cache: false, autoRoute: false, toon: false, compress: false };
const ALL_ON: Tech = { cache: true, autoRoute: true, toon: true, compress: true };

export default function RuntimeAgent() {
  const k = useKeys();
  const [small, setSmall] = useState("groq:llama-3.1-8b-instant");
  const [strong, setStrong] = useState("groq:llama-3.3-70b-versatile");
  const [tech, setTech] = useState<Tech>(ALL_ON);
  const [mode, setMode] = useState<Mode>("normal");
  const [threshold, setThreshold] = useState(80);
  const [question, setQuestion] = useState(RUN_SAMPLES[0].text);
  const [sampleId, setSampleId] = useState(RUN_SAMPLES[0].id);

  const [visited, setVisited] = useState<NodeName[]>([]);
  const [active, setActive] = useState<NodeName | null>(null);
  const [answer, setAnswer] = useState("");
  const [workingPrompt, setWorkingPrompt] = useState("");
  const [usage, setUsage] = useState<Usage[]>([]);
  const [applied, setApplied] = useState<string[]>([]);
  const [report, setReport] = useState<Record<string, number | string | boolean> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState<Run[]>([]);

  // When keys load, default the models to the first connected provider.
  const connectedKey = k.connected.join(",");
  useEffect(() => {
    if (!k.ready || !k.connected.length) return;
    const d = defaultSpecs(k.connected);
    /* eslint-disable react-hooks/set-state-in-effect -- sync defaults to the providers the user connected */
    setSmall((cur) => (k.connected.some((p) => cur.startsWith(p + ":")) ? cur : d.small));
    setStrong((cur) => (k.connected.some((p) => cur.startsWith(p + ":")) ? cur : d.strong));
    setRuns(JSON.parse(localStorage.getItem("tokenomics-runs") ?? "[]"));
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k.ready, connectedKey]);

  function saveRuns(next: Run[]) {
    setRuns(next);
    localStorage.setItem("tokenomics-runs", JSON.stringify(next));
  }

  async function run() {
    setBusy(true);
    setVisited([]);
    setActive("cache_check");
    setAnswer("");
    setWorkingPrompt("");
    setUsage([]);
    setApplied([]);
    setReport(null);
    setError("");
    const all: Usage[] = [];
    let final: Record<string, number | string | boolean> | null = null;
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...k.headers },
        body: JSON.stringify({ question, mode, smallModel: small, strongModel: strong, threshold, techniques: tech }),
      });
      await readNdjson(res, (evt) => {
        if (evt.type !== "node") return;
        const node = evt.node as NodeName;
        const u = (evt.update ?? {}) as Record<string, unknown>;
        setVisited((v) => [...v, node]);
        setActive(next(node, u));
        if (u.workingPrompt) setWorkingPrompt(String(u.workingPrompt));
        if (u.answer) setAnswer(String(u.answer));
        if (u.applied) setApplied((a) => [...a, ...(u.applied as string[])]);
        if (u.usage) {
          all.push(...(u.usage as Usage[]));
          setUsage([...all]);
        }
        if (u.report) {
          final = u.report as Record<string, number | string | boolean>;
          setReport(final);
        }
      });
      if (final) {
        const r = final as Record<string, number | string | boolean>;
        const cost = all.reduce<number | null>((sum, x) => {
          const c = costUSD(x.model, x.input, x.output);
          return sum == null || c == null ? null : sum + c;
        }, 0);
        saveRuns(
          [
            {
              id: Date.now(),
              label: RUN_SAMPLES.find((s) => s.id === sampleId)?.label ?? "✏️ Custom",
              tech,
              mode,
              ranModel: String(r.ranModel),
              tokens: Number(r.tokensSpent),
              cost,
              cacheHit: Boolean(r.cacheHit),
              success: null,
            },
            ...runs,
          ].slice(0, 30)
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setActive(null);
      setBusy(false);
    }
  }

  function rate(success: boolean) {
    const [latest, ...rest] = runs;
    if (latest) saveRuns([{ ...latest, success }, ...rest]);
  }

  const liveTokens = useMemo(() => estimateTokens(question), [question]);
  const spent = usage.reduce((s, u) => s + u.input + u.output, 0);
  const spentUSD = usage.reduce<number | null>((sum, x) => {
    const c = costUSD(x.model, x.input, x.output);
    return sum == null || c == null ? null : sum + c;
  }, 0);
  const noKeys = k.ready && k.connected.length === 0;
  // Repos whose idea runs in the next request, for the repo map.
  const activeRepos = new Set<string>([
    "tiktoken", // the measure node always counts tokens
    ...(tech.cache ? ["gptcache"] : []),
    ...(tech.autoRoute ? ["langgraph"] : []),
    ...(tech.toon ? ["toon"] : []),
    ...(tech.compress ? ["llmlingua", "headroom"] : []),
    ...(mode !== "normal" ? [mode] : []),
  ]);

  return (
    <div className="space-y-5">
      {/* STEP 1 */}
      <section className="glass p-5">
        <Step n={1} title="🔑 Add at least one API key">
          Any one provider works. Add two to mix them — e.g. a cheap Groq model routes, Claude or GPT answers the hard ones.
          Keys stay in this browser and go only with your own requests.
        </Step>
        <div className="mt-4">
          <KeysPanel k={k} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* STEP 2 */}
        <section className="glass p-5 space-y-3">
          <Step n={2} title="🧠 Pick a small and a strong model">
            The small model does cheap jobs (routing, compressing). The strong model answers hard requests.
          </Step>
          <ModelPicker k={k} label="🪶 Small model" hint="router · compressor · simple tasks" value={small} onChange={setSmall} />
          <ModelPicker k={k} label="🏋️ Strong model" hint="complex tasks — or every task when Auto routing is off" value={strong} onChange={setStrong} />
          <p className="text-[11px] text-white/50">Click “Test” on a key to load that provider&apos;s live model list.</p>
        </section>

        {/* STEP 3 */}
        <section className="glass p-5">
          <Step n={3} title="🎛️ Switch token-saving techniques on or off">
            Each one comes from an open-source project. Run once with everything off, once with everything on, and compare.
          </Step>
          <div className="mt-3 flex gap-2">
            <button onClick={() => { setTech(ALL_OFF); setMode("normal"); }} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20">
              ⬜ Baseline (all off)
            </button>
            <button onClick={() => { setTech(ALL_ON); setMode("ponytail"); }} className="rounded-lg bg-gradient-to-r from-pink-500 to-orange-400 px-3 py-1.5 text-xs font-bold">
              ✨ Optimised (all on)
            </button>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {TECH_CARDS.map((c) => (
              <label key={c.key} className={`cursor-pointer rounded-xl p-3 ring-1 transition ${tech[c.key] ? "bg-emerald-500/15 ring-emerald-300/50" : "bg-black/25 ring-white/10"}`}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={tech[c.key]} onChange={(e) => setTech({ ...tech, [c.key]: e.target.checked })} className="accent-emerald-400" />
                  <span className="text-sm font-bold">{c.emoji} {c.title}</span>
                </div>
                <p className="mt-1 text-[11px] text-white/65">{c.what}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                  <span className="text-white/50">runs:</span>
                  {c.repos.map((id) => <RepoLink key={id} id={id} />)}
                  {c.alsoSee.length > 0 && <span className="ml-1 text-white/50">same idea:</span>}
                  {c.alsoSee.map((id) => <RepoLink key={id} id={id} muted />)}
                </p>
              </label>
            ))}
          </div>
          <div className="mt-3">
            <p className="text-sm font-semibold">Compress prompts over <span className="text-yellow-300">{threshold}</span> tokens</p>
            <input type="range" min={20} max={600} step={10} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full accent-pink-500" />
          </div>
          <p className="mt-2 text-sm font-semibold">Output style</p>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {MODES.map((m) => (
              <button key={m.id} onClick={() => setMode(m.id)} className={`rounded-lg px-2 py-2 text-xs font-bold ${mode === m.id ? "bg-gradient-to-r from-pink-500 to-orange-400" : "bg-white/10"}`}>
                {m.label}
                <span className="block text-[9px] font-normal opacity-80">{m.repo}</span>
                <span className="block text-[9px] font-normal text-yellow-100/80">{m.claim}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <RepoMap active={activeRepos} />

      {/* STEP 4 */}
      <section className="glass p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Step n={4} title="✍️ Send a request to your agent">
            Pick a sample — each one shows off a technique — or type your own.
          </Step>
          <span className="rounded-full bg-black/40 px-3 py-1 font-mono text-xs">~{liveTokens.toLocaleString()} tokens</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {RUN_SAMPLES.map((s) => (
            <button
              key={s.id}
              onClick={() => { setQuestion(s.text); setSampleId(s.id); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${sampleId === s.id ? "bg-white/25" : "bg-white/10 hover:bg-white/20"}`}
            >
              {s.label} <span className="text-white/50">· {s.shows}</span>
            </button>
          ))}
        </div>
        <textarea
          value={question}
          onChange={(e) => { setQuestion(e.target.value); setSampleId("custom"); }}
          rows={5}
          className="mt-3 w-full rounded-xl bg-black/40 p-3 font-mono text-xs outline-none ring-1 ring-white/20 focus:ring-pink-400"
        />
        <button
          onClick={run}
          disabled={busy || noKeys || !question.trim()}
          className="mt-3 w-full rounded-xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 py-3 text-lg font-black shadow-lg shadow-pink-500/30 transition hover:scale-[1.01] disabled:opacity-40"
        >
          {busy ? "Agent running…" : noKeys ? "Add a key in step 1 to start" : "🚀 Run the agent"}
        </button>
        {error && <p className="mt-3 rounded-lg bg-rose-500/20 p-3 text-sm text-rose-200">{error}</p>}
      </section>

      {/* STEP 5 */}
      <section className="glass p-5">
        <Step n={5} title="🕸️ Watch the LangGraph pipeline">
          Each box is a node. Lit = ran. Dimmed = skipped by a conditional edge — skipped nodes cost nothing.
        </Step>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {NODES.map((n, i) => {
            const done = visited.includes(n.id);
            const isActive = active === n.id;
            const skipped = !busy && visited.length > 0 && !done;
            return (
              <div key={n.id} className="flex items-center gap-2">
                <div className={`min-w-28 rounded-2xl px-3 py-2.5 text-center transition ${done || isActive ? `bg-gradient-to-br ${n.color}` : "bg-white/10"} ${isActive ? "node-active" : ""} ${skipped ? "opacity-30" : ""}`}>
                  <div className="text-2xl">{n.emoji}</div>
                  <div className="text-sm font-bold">{n.label}</div>
                  <div className="text-[10px] font-semibold opacity-90">{n.repo}</div>
                  <div className="text-[9px] opacity-75">{n.cost}</div>
                </div>
                {i < NODES.length - 1 && <span className="text-white/40">➜</span>}
              </div>
            );
          })}
        </div>
        {applied.length > 0 && (
          <ul className="mt-4 grid gap-1 text-xs sm:grid-cols-2">
            {applied.map((a, i) => (
              <li key={i} className="rounded-lg bg-emerald-500/15 px-3 py-1.5">✅ {a}</li>
            ))}
          </ul>
        )}
      </section>

      {/* STEP 6 */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="glass p-5">
          <Step n={6} title="🧾 Read the bill for this request" />
          <div className="mt-3 space-y-3">
            <Bar label="Original prompt" value={Number(report?.originalPromptTokens ?? liveTokens)} max={Math.max(liveTokens, spent, 1)} color="from-amber-300 to-orange-500" />
            <Bar label="Prompt actually sent" value={Number(report?.finalPromptTokens ?? estimateTokens(workingPrompt || question))} max={Math.max(liveTokens, spent, 1)} color="from-cyan-400 to-blue-500" />
            {usage.map((u, i) => (
              <Bar
                key={i}
                label={`${u.node} · ${specLabel(u.model)} — in ${u.input} / out ${u.output} · ${fmtUSD(costUSD(u.model, u.input, u.output))}`}
                value={u.input + u.output}
                max={Math.max(liveTokens, spent, 1)}
                color="from-pink-500 to-fuchsia-600"
              />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-black/30 p-3">
              <div className="text-[11px] uppercase tracking-wide text-white/60">Tokens billed</div>
              <div className="font-mono text-3xl font-black text-yellow-300">{spent.toLocaleString()}</div>
            </div>
            <div className="rounded-xl bg-black/30 p-3">
              <div className="text-[11px] uppercase tracking-wide text-white/60">Cost (list price)</div>
              <div className="font-mono text-3xl font-black text-yellow-300">{report ? fmtUSD(spentUSD) : "–"}</div>
            </div>
          </div>
          {report && (
            <p className="mt-2 text-xs text-lime-200">
              Model that answered: <b>{specLabel(String(report.ranModel))}</b> — {String(report.routeReason)}
            </p>
          )}
          <p className="mt-1 text-[10px] text-white/45">
            Token counts come from each provider&apos;s API. Prices are list prices; Groq/OpenAI figures are examples.
          </p>
        </section>

        <section className="glass p-5">
          <h2 className="text-lg font-bold">✨ Answer</h2>
          {workingPrompt && workingPrompt !== question && (
            <details className="mt-2 rounded-lg bg-cyan-500/15 p-2 text-xs text-cyan-100">
              <summary className="cursor-pointer font-bold">What the model actually received (after TOON / compression)</summary>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap">{workingPrompt}</pre>
            </details>
          )}
          {report && runs[0] && runs[0].success == null && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              Did it do the job?
              <button onClick={() => rate(true)} className="rounded bg-emerald-500/30 px-2 py-1">👍 yes</button>
              <button onClick={() => rate(false)} className="rounded bg-rose-500/30 px-2 py-1">👎 no</button>
            </div>
          )}
          <div className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-sm leading-relaxed text-white/90">
            {answer || <span className="text-white/40">The answer appears here.</span>}
          </div>
        </section>
      </div>

      {/* STEP 7 */}
      <Comparison runs={runs} onClear={() => saveRuns([])} />
    </div>
  );
}

function next(node: NodeName, u: Record<string, unknown>): NodeName | null {
  if (node === "cache_check") return u.cacheHit ? "audit" : "router";
  if (node === "router") return "measure";
  if (node === "compress") return "respond";
  if (node === "respond") return "audit";
  return null;
}

function techIcons(t: Tech, mode: Mode) {
  const on = [t.cache && "🗄️", t.autoRoute && "🔀", t.toon && "🧾", t.compress && "🗜️", mode === "caveman" && "🦴", mode === "ponytail" && "🎀"].filter(Boolean);
  return on.length ? on.join(" ") : "⬜ baseline";
}

// MODULE 7 — compare runs: tokens, cost, model mix, cache hits and cost per SUCCESSFUL task.
function Comparison({ runs, onClear }: { runs: Run[]; onClear: () => void }) {
  const rated = runs.filter((r) => r.success != null);
  const wins = rated.filter((r) => r.success);
  const totalTok = runs.reduce((s, r) => s + r.tokens, 0);
  const cacheRate = runs.length ? Math.round((runs.filter((r) => r.cacheHit).length / runs.length) * 100) : 0;
  const mix: Record<string, number> = {};
  for (const r of runs) mix[r.ranModel] = (mix[r.ranModel] ?? 0) + 1;
  return (
    <section className="glass p-5">
      <div className="flex items-start justify-between gap-2">
        <Step n={7} title="📈 Compare runs (Module 7)">
          Baseline vs optimised, side by side. Rate answers so you can see tokens per <b>successful</b> task.
        </Step>
        {runs.length > 0 && <button onClick={onClear} className="text-xs text-white/50 underline">reset</button>}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <Stat label="Runs" value={runs.length} />
        <Stat label="Cache hits" value={`${cacheRate}%`} />
        <Stat label="Success" value={rated.length ? `${wins.length}/${rated.length}` : "–"} />
        <Stat label="Tokens / success" value={wins.length ? Math.round(totalTok / wins.length).toLocaleString() : "–"} />
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-white/60">
            <tr>
              <th className="py-1 pr-3">Request</th>
              <th className="py-1 pr-3">Techniques</th>
              <th className="py-1 pr-3">Model that answered</th>
              <th className="py-1 pr-3 text-right">Tokens</th>
              <th className="py-1 pr-3 text-right">Cost</th>
              <th className="py-1">Did it work?</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 && (
              <tr><td colSpan={6} className="py-3 text-white/40">No runs yet — try the same sample with “Baseline” and then “Optimised”.</td></tr>
            )}
            {runs.map((r) => (
              <tr key={r.id} className="border-t border-white/10">
                <td className="py-1.5 pr-3">{r.label}</td>
                <td className="py-1.5 pr-3">{techIcons(r.tech, r.mode)}</td>
                <td className="py-1.5 pr-3">{r.cacheHit ? "🗄️ cache" : specLabel(r.ranModel)}</td>
                <td className="py-1.5 pr-3 text-right font-mono text-yellow-200">{r.tokens.toLocaleString()}</td>
                <td className="py-1.5 pr-3 text-right font-mono">{fmtUSD(r.cost)}</td>
                <td className="py-1.5">{r.success == null ? "–" : r.success ? "👍" : "👎"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {Object.keys(mix).length > 0 && (
        <p className="mt-3 text-xs text-white/70">
          Model mix: {Object.entries(mix).map(([m, n]) => `${m === "cache" ? "🗄️ cache" : specLabel(m)} ×${n}`).join(" · ")}
        </p>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-black/30 p-2">
      <div className="font-mono text-xl font-black text-yellow-200">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/60">{label}</div>
    </div>
  );
}

function Bar(props: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(100, Math.round((props.value / props.max) * 100));
  return (
    <div>
      <div className="flex justify-between gap-2 text-xs">
        <span className="truncate text-white/80">{props.label}</span>
        <span className="font-mono">{props.value.toLocaleString()}</span>
      </div>
      <div className="mt-1 h-2.5 rounded-full bg-white/10">
        <div className={`h-full rounded-full bg-gradient-to-r ${props.color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function RepoLink({ id, muted }: { id: string; muted?: boolean }) {
  const r = repoById(id);
  if (!r) return null;
  return (
    <a
      href={r.url}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={`${r.what}\n\n${r.claim}`}
      className={`rounded px-1.5 py-0.5 font-semibold underline-offset-2 hover:underline ${muted ? "bg-sky-500/15 text-sky-100" : "bg-yellow-300/15 text-yellow-200"}`}
    >
      {r.name}
    </a>
  );
}
