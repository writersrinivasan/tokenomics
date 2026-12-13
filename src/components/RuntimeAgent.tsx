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
  { id: "caveman", label: "🦴 Caveman", repo: "JuliusBrussee/caveman", claim: "terse prose · /ultracave ~35% shorter than “be concise”" },
  { id: "ponytail", label: "🎀 Ponytail", repo: "DietrichGebert/ponytail", claim: "only the code needed · −45% tokens" },
];

const ALL_OFF: Tech = { cache: false, autoRoute: false, toon: false, compress: false };
const ALL_ON: Tech = { cache: true, autoRoute: true, toon: true, compress: true };

export default function RuntimeAgent() {
  const k = useKeys();
  const [small, setSmall] = useState("groq:llama-3.1-8b-instant");
  const [strong, setStrong] = useState("groq:llama-3.3-70b-versatile");
  const [tech, setTech] = useState<Tech>(ALL_OFF); // start with Baseline: run 1 is the "before" picture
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
    document.getElementById("step-5")?.scrollIntoView({ behavior: "smooth", block: "start" });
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
  // ── Repo map (step 8) ──
  const nextRepos = reposFor(tech, mode);
  const lastRun = runs[0];
  const lastRepos = lastRun ? reposFor(lastRun.tech, lastRun.mode) : null;
  // What each repo did in the latest run. `applied` only lives for this visit; after a reload notes are generic.
  const notes: Record<string, string> = {};
  if (lastRun) {
    const find = (prefix: string) => applied.find((a) => a.startsWith(prefix));
    notes.tiktoken = report ? `counted ${Number(report.originalPromptTokens ?? 0).toLocaleString()} prompt tokens before sending` : "counted the prompt tokens";
    if (lastRun.tech.cache)
      notes.gptcache = lastRun.cacheHit ? "answered from cache — 0 model tokens!" : "no earlier answer yet — run the same request again for a cache hit";
    if (lastRun.tech.autoRoute) notes.langgraph = find("LangGraph")?.replace("LangGraph routing: ", "sent it to the ") ?? "picked the model";
    if (lastRun.tech.toon) notes.toon = find("TOON")?.replace("TOON: ", "") ?? "converts JSON when the request contains some";
    if (lastRun.tech.compress) {
      const c = find("Compression")?.replace("Compression: ", "") ?? "shortens prompts over the threshold";
      notes.llmlingua = c;
      notes.headroom = c;
    }
    if (lastRun.mode !== "normal") notes[lastRun.mode] = "told the model to keep the answer short";
  }
  const toggleRepo = (id: string) => {
    const key = REPO_SWITCH[id];
    if (key) setTech((t) => ({ ...t, [key]: !t[key] }));
    else if (id === "caveman" || id === "ponytail") setMode((m) => (m === id ? "normal" : id));
  };

  // ── Where is the user in the experiment? Drives the step bar and the "do this next" hint. ──
  const config = isBaseline(tech, mode) ? "baseline" : isOptimised(tech, mode) ? "optimised" : "custom";
  const hasKey = k.connected.length > 0;
  const baselineRun = runs.find((r) => isBaseline(r.tech, r.mode));
  const optimisedRun = runs.find((r) => !isBaseline(r.tech, r.mode));
  const guide: { step: number; text: string } = !hasKey
    ? { step: 1, text: "Paste one API key below (Groq has a free tier) and click Test." }
    : !baselineRun
      ? config === "baseline"
        ? { step: 4, text: "Run 1 — Baseline. Pick the 📦 JSON data sample in step 4 and click Run. All savings are off: this is the “before” picture." }
        : { step: 3, text: "Click ⬜ Baseline in step 3 first, so you have a “before” picture to compare against." }
      : !optimisedRun
        ? config === "baseline"
          ? { step: 3, text: "Run 2 — Optimised. Click ✨ Optimised in step 3, keep the SAME sample, and run again." }
          : { step: 4, text: "Run 2 — Optimised. Keep the same sample and click Run." }
        : { step: 7, text: "Compare the two runs in step 7. Then see which repos did the work (step 8), or try another sample." };
  const doneSteps = new Set<number>([
    ...(hasKey ? [1, 2] : []),
    ...(runs.length ? [3, 4, 5, 6] : []),
    ...(baselineRun && optimisedRun ? [7] : []),
  ]);

  return (
    <div className="space-y-5">
      <StepBar guide={guide} done={doneSteps} />

      <Phase letter="A" title="Set up — once" text="Connect a provider and choose models. You only do this the first time." />

      {/* STEP 1 */}
      <section id="step-1" className={`glass scroll-mt-40 p-5 ${guide.step === 1 ? "ring-2 ring-yellow-300" : ""}`}>
        <Step n={1} title="🔑 Add at least one API key">
          Any one provider works. Add two to mix them — e.g. a cheap Groq model routes, Claude or GPT answers the hard ones.
          Keys stay in this browser and go only with your own requests.
        </Step>
        <div className="mt-4">
          <KeysPanel k={k} />
        </div>
      </section>

      <div>
        {/* STEP 2 */}
        <section id="step-2" className="glass scroll-mt-40 p-5 space-y-3">
          <Step n={2} title="🧠 Pick a small and a strong model">
            The small model does cheap jobs (routing, compressing). The strong model answers hard requests.{" "}
            <b>Not sure? Keep the defaults</b> — they are picked for you when you add a key.
          </Step>
          <ModelPicker k={k} label="🪶 Small model" hint="router · compressor · simple tasks" value={small} onChange={setSmall} />
          <ModelPicker k={k} label="🏋️ Strong model" hint="complex tasks — or every task when Auto routing is off" value={strong} onChange={setStrong} />
          <p className="text-[11px] text-white/50">
            If a model says “(add this provider&apos;s key)”, click <b>Test</b> on that key in step 1 to load its live model list.
          </p>
        </section>

      </div>

      <Phase
        letter="B"
        title="Experiment — run the same request twice"
        text="Run 1 with every saving switched OFF (Baseline). Run 2 with them ON (Optimised). Same request both times, so the only difference is the techniques."
      />

      <div>
        {/* STEP 3 */}
        <section id="step-3" className={`glass scroll-mt-40 p-5 ${guide.step === 3 ? "ring-2 ring-yellow-300" : ""}`}>
          <Step n={3} title="🎛️ Choose: Baseline or Optimised">
            Start with the two big buttons. Later, switch single techniques on and off to see what each one saves on its own.
          </Step>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              onClick={() => { setTech(ALL_OFF); setMode("normal"); }}
              className={`rounded-xl p-3 text-left transition ${config === "baseline" ? "bg-white/25 ring-2 ring-white" : "bg-white/10 hover:bg-white/20"}`}
            >
              <span className="text-base font-black">⬜ Run 1 · Baseline</span>
              <span className="block text-[11px] text-white/70">All savings off. The “before” picture.</span>
              {baselineRun && <span className="block text-[10px] text-emerald-200">✓ done · {baselineRun.tokens.toLocaleString()} tokens</span>}
            </button>
            <button
              onClick={() => { setTech(ALL_ON); setMode("ponytail"); }}
              className={`rounded-xl p-3 text-left transition ${config === "optimised" ? "bg-gradient-to-r from-pink-500 to-orange-400 ring-2 ring-yellow-200" : "bg-gradient-to-r from-pink-500/30 to-orange-400/30 hover:from-pink-500/50"}`}
            >
              <span className="text-base font-black">✨ Run 2 · Optimised</span>
              <span className="block text-[11px] text-white/80">All 4 techniques on + 🎀 Ponytail output.</span>
              {optimisedRun && <span className="block text-[10px] text-emerald-100">✓ done · {optimisedRun.tokens.toLocaleString()} tokens</span>}
            </button>
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-white/60">
            What “Optimised” switches on {config === "custom" && <span className="normal-case text-yellow-200">· you picked your own mix</span>}
          </p>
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
          <p className="mt-2 text-sm font-semibold">Output style <span className="font-normal text-white/50">— how long the answer is</span></p>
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

      {/* STEP 4 */}
      <section id="step-4" className={`glass scroll-mt-40 p-5 ${guide.step === 4 ? "ring-2 ring-yellow-300" : ""}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Step n={4} title="✍️ Send a request to your agent">
            Pick a sample (each one shows off a technique) or type your own. <b>Keep the same one for Run 1 and Run 2.</b>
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
          {busy
            ? "Agent running…"
            : noKeys
              ? "Add a key in step 1 to start"
              : config === "baseline"
                ? "🚀 Run as ⬜ Baseline (savings off)"
                : config === "optimised"
                  ? "🚀 Run as ✨ Optimised (savings on)"
                  : "🚀 Run with your own mix"}
        </button>
        {error && <p className="mt-3 rounded-lg bg-rose-500/20 p-3 text-sm text-rose-200">{error}</p>}
      </section>

      {/* STEP 5 */}
      <section id="step-5" className="glass scroll-mt-40 p-5">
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
        <section id="step-6" className="glass scroll-mt-40 p-5">
          <Step n={6} title="🧾 Read the bill for this request">
            Orange = what you typed. Blue = what was actually sent after the savings. Pink = each model call and its price.
          </Step>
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

      <Phase
        letter="C"
        title="Compare and choose"
        text="See what the savings did, which open-source repo did the work, and which tools fit your own situation."
      />

      {/* STEP 7 */}
      <Comparison runs={runs} onClear={() => saveRuns([])} baseline={baselineRun} optimised={optimisedRun} highlight={guide.step === 7} />

      <RepoMap
        next={nextRepos}
        last={lastRepos}
        lastLabel={lastRun ? `${isBaseline(lastRun.tech, lastRun.mode) ? "⬜ Baseline" : "✨ with savings"} · ${lastRun.label}` : undefined}
        notes={notes}
        canToggle={(id) => id in REPO_SWITCH || id === "caveman" || id === "ponytail"}
        onToggle={toggleRepo}
      />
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
function Comparison({ runs, onClear, baseline, optimised, highlight }: { runs: Run[]; onClear: () => void; baseline?: Run; optimised?: Run; highlight: boolean }) {
  const saved = baseline && optimised && baseline.tokens > 0 ? Math.round((1 - optimised.tokens / baseline.tokens) * 100) : null;
  const rated = runs.filter((r) => r.success != null);
  const wins = rated.filter((r) => r.success);
  const totalTok = runs.reduce((s, r) => s + r.tokens, 0);
  const cacheRate = runs.length ? Math.round((runs.filter((r) => r.cacheHit).length / runs.length) * 100) : 0;
  const mix: Record<string, number> = {};
  for (const r of runs) mix[r.ranModel] = (mix[r.ranModel] ?? 0) + 1;
  return (
    <section id="step-7" className={`glass scroll-mt-40 p-5 ${highlight ? "ring-2 ring-yellow-300" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <Step n={7} title="📈 Compare runs (Module 7)">
          Baseline vs optimised, side by side. Rate answers so you can see tokens per <b>successful</b> task.
        </Step>
        {runs.length > 0 && <button onClick={onClear} className="text-xs text-white/50 underline">reset</button>}
      </div>
      {baseline && optimised ? (
        <div className="mt-3 grid gap-2 text-center sm:grid-cols-3">
          <div className="rounded-xl bg-white/10 p-3">
            <div className="text-[11px] uppercase tracking-wide text-white/60">⬜ Baseline (latest)</div>
            <div className="font-mono text-2xl font-black">{baseline.tokens.toLocaleString()}</div>
            <div className="text-[10px] text-white/50">tokens · {baseline.label}</div>
          </div>
          <div className="rounded-xl bg-gradient-to-r from-pink-500/30 to-orange-400/30 p-3">
            <div className="text-[11px] uppercase tracking-wide text-white/60">✨ With savings (latest)</div>
            <div className="font-mono text-2xl font-black">{optimised.tokens.toLocaleString()}</div>
            <div className="text-[10px] text-white/50">tokens · {optimised.label}</div>
          </div>
          <div className={`rounded-xl p-3 ${saved != null && saved > 0 ? "bg-emerald-500/30" : "bg-rose-500/20"}`}>
            <div className="text-[11px] uppercase tracking-wide text-white/60">Difference</div>
            <div className="font-mono text-2xl font-black text-yellow-200">{saved == null ? "–" : saved > 0 ? `−${saved}%` : `+${-saved}%`}</div>
            <div className="text-[10px] text-white/60">
              {baseline.label !== optimised.label
                ? "⚠️ different samples — rerun both with the same one"
                : saved != null && saved <= 0
                  ? "Savings cost more here — the small-model steps cost more than they saved on this short request"
                  : "same request, fewer tokens"}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-black/30 p-3 text-sm text-white/70">
          {baseline ? "✓ Baseline done. Now run ✨ Optimised with the same sample." : "Do ⬜ Run 1 and ✨ Run 2 first — the before/after headline appears here."}
        </p>
      )}
      <p className="mt-4 text-xs font-bold uppercase tracking-wide text-white/60">All runs</p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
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

const isBaseline = (t: Tech, m: Mode) => !t.cache && !t.autoRoute && !t.toon && !t.compress && m === "normal";
const isOptimised = (t: Tech, m: Mode) => t.cache && t.autoRoute && t.toon && t.compress && m !== "normal";

const BAR_STEPS: { n: number; label: string; phase: string }[] = [
  { n: 1, label: "🔑 Key", phase: "A" },
  { n: 2, label: "🧠 Models", phase: "A" },
  { n: 3, label: "🎛️ Baseline / Optimised", phase: "B" },
  { n: 4, label: "✍️ Request", phase: "B" },
  { n: 5, label: "🕸️ Pipeline", phase: "B" },
  { n: 6, label: "🧾 Bill", phase: "B" },
  { n: 7, label: "📈 Compare", phase: "C" },
  { n: 8, label: "🗺️ Repos", phase: "C" },
  { n: 9, label: "🧭 Advisor", phase: "C" },
];

/** Sticky progress bar: where you are, what is done, and the single next action. */
function StepBar({ guide, done }: { guide: { step: number; text: string }; done: Set<number> }) {
  const go = (n: number) => document.getElementById(`step-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="sticky top-2 z-30 rounded-2xl bg-slate-950/85 p-3 ring-1 ring-white/15 backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-1">
        {BAR_STEPS.map((s, i) => {
          const isDone = done.has(s.n);
          const isNext = guide.step === s.n;
          return (
            <div key={s.n} className="flex items-center gap-1">
              {i > 0 && BAR_STEPS[i - 1].phase !== s.phase && <span className="mx-1 h-5 w-px bg-white/25" />}
              <button
                onClick={() => go(s.n)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  isNext ? "animate-pulse bg-yellow-300 text-black" : isDone ? "bg-emerald-500/30 text-emerald-100" : "bg-white/10 text-white/70 hover:bg-white/20"
                }`}
              >
                {isDone && !isNext ? "✓" : s.n} {s.label}
              </button>
            </div>
          );
        })}
      </div>
      <button onClick={() => go(guide.step)} className="mt-2 block w-full rounded-xl bg-yellow-300/15 px-3 py-2 text-left text-sm ring-1 ring-yellow-300/50 hover:bg-yellow-300/25">
        <b className="text-yellow-200">👉 Do this next (step {guide.step}):</b> {guide.text}
      </button>
    </div>
  );
}

function Phase({ letter, title, text }: { letter: string; title: string; text: string }) {
  return (
    <div className="flex items-center gap-3 pt-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500 text-lg font-black">{letter}</span>
      <div>
        <p className="text-lg font-black">Phase {letter} · {title}</p>
        <p className="text-sm text-white/70">{text}</p>
      </div>
      <span className="ml-2 hidden h-px flex-1 bg-white/20 md:block" />
    </div>
  );
}

// Which step-3 switch each in-app repo belongs to (output styles are handled separately).
const REPO_SWITCH: Record<string, keyof Tech> = {
  gptcache: "cache",
  langgraph: "autoRoute",
  toon: "toon",
  llmlingua: "compress",
  headroom: "compress",
};

function reposFor(t: Tech, m: Mode) {
  return new Set<string>([
    "tiktoken", // the measure node always counts tokens
    ...(t.cache ? ["gptcache"] : []),
    ...(t.autoRoute ? ["langgraph"] : []),
    ...(t.toon ? ["toon"] : []),
    ...(t.compress ? ["llmlingua", "headroom"] : []),
    ...(m !== "normal" ? [m] : []),
  ]);
}
