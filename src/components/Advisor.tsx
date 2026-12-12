"use client";

import { useEffect, useState } from "react";
import { readNdjson } from "@/lib/ndjson";
import { repoById, SITUATIONS } from "@/lib/repos";
import { defaultSpecs, useKeys } from "@/lib/useKeys";
import { ModelPicker } from "./KeysPanel";
import LaneBadge, { Step } from "./LaneBadge";
import type { Lane } from "@/lib/lanes";

const EXAMPLES = [
  "Our Copilot sessions on a 2-million-line monorepo keep reading dozens of files before every change.",
  "Our support chatbot sends a 300-row customer order table as JSON to GPT on every request.",
  "Users of our internal Q&A agent ask the same 50 HR questions every week.",
  "Every agent turn, our test runner dumps 2,000 lines of output into the context.",
];

export default function Advisor() {
  const k = useKeys();
  const [small, setSmall] = useState("groq:llama-3.1-8b-instant");
  const [strong, setStrong] = useState("groq:llama-3.3-70b-versatile");
  const [situation, setSituation] = useState(EXAMPLES[0]);
  const [lane, setLane] = useState<Lane | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [rec, setRec] = useState("");
  const [report, setReport] = useState<Record<string, number | string> | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connectedKey = k.connected.join(",");
  useEffect(() => {
    if (!k.ready || !k.connected.length) return;
    const d = defaultSpecs(k.connected);
    /* eslint-disable react-hooks/set-state-in-effect -- sync defaults to connected providers */
    setSmall((cur) => (k.connected.some((p) => cur.startsWith(p + ":")) ? cur : d.small));
    setStrong((cur) => (k.connected.some((p) => cur.startsWith(p + ":")) ? cur : d.strong));
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k.ready, connectedKey]);

  async function ask() {
    setBusy(true);
    setLane(null);
    setMatched([]);
    setShortlist([]);
    setRec("");
    setReport(null);
    setSteps([]);
    setError("");
    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...k.headers },
        body: JSON.stringify({ situation, smallModel: small, strongModel: strong }),
      });
      await readNdjson(res, (evt) => {
        if (evt.type !== "node") return;
        const u = (evt.update ?? {}) as Record<string, unknown>;
        setSteps((s) => [...s, String(evt.node)]);
        if (u.lane) setLane(u.lane as Lane);
        if (u.matched) setMatched(u.matched as string[]);
        if (u.shortlist) setShortlist(u.shortlist as string[]);
        if (u.recommendation) setRec(String(u.recommendation));
        if (u.report) setReport(u.report as Record<string, number | string>);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const FLOW = [
    { id: "classify", label: "🏷️ Classify", note: "small model" },
    { id: "shortlist_repos", label: "📋 Shortlist", note: "free, code" },
    { id: "recommend", label: "🎯 Recommend", note: "strong model" },
    { id: "audit", label: "🧮 Audit", note: "free" },
  ];

  return (
    <section id="step-9" className="glass scroll-mt-40 p-5 space-y-4">
      <Step n={9} title="🧭 Tool advisor — which repo fits YOUR situation?">
        Describe a token problem (at build time or at run time). A LangGraph agent routes it to the best-fit open-source tools.
        It uses the keys from step 1.
      </Step>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm font-semibold">A · Describe the situation</p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((e, i) => (
              <button key={i} onClick={() => setSituation(e)} className="rounded-lg bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20">
                Example {i + 1}
              </button>
            ))}
          </div>
          <textarea
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            rows={4}
            className="w-full rounded-xl bg-black/40 p-3 text-sm outline-none ring-1 ring-white/20 focus:ring-pink-400"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <ModelPicker k={k} label="B · Small model (classify)" value={small} onChange={setSmall} />
            <ModelPicker k={k} label="C · Strong model (recommend)" value={strong} onChange={setStrong} />
          </div>
          <button
            onClick={ask}
            disabled={busy || !k.connected.length || !situation.trim()}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-400 via-violet-500 to-pink-500 py-2.5 font-black disabled:opacity-40"
          >
            {busy ? "Routing…" : k.connected.length ? "D · 🧭 Find the right tools" : "Add a key in step 1 first"}
          </button>
          {error && <p className="rounded-lg bg-rose-500/20 p-3 text-sm text-rose-200">{error}</p>}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {FLOW.map((f, i) => (
              <span key={f.id} className="flex items-center gap-1.5">
                <span className={`rounded-lg px-2 py-1 ${steps.includes(f.id) ? "bg-gradient-to-r from-violet-500 to-pink-500 font-bold" : "bg-white/10"}`}>
                  {f.label} <span className="opacity-70">· {f.note}</span>
                </span>
                {i < FLOW.length - 1 && <span className="text-white/40">➜</span>}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold">E · Result</p>
          {lane && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              Which bill: <LaneBadge lane={lane} long />
            </div>
          )}
          {matched.length > 0 && (
            <ul className="space-y-1 text-xs">
              {matched.map((id) => (
                <li key={id} className="rounded-lg bg-black/30 px-3 py-1.5">
                  🏷️ {SITUATIONS.find((s) => s.id === id)?.label}
                </li>
              ))}
            </ul>
          )}
          {shortlist.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {shortlist.map((id) => {
                const r = repoById(id);
                return r ? (
                  <a key={id} href={r.url} target="_blank" rel="noreferrer" className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/20">
                    {r.name} ↗
                  </a>
                ) : null;
              })}
            </div>
          )}
          <div className="min-h-32 whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-sm leading-relaxed">
            {rec || <span className="text-white/40">Recommendations appear here.</span>}
          </div>
          {report && (
            <p className="text-xs text-emerald-200">
              💡 Token lesson: the strong model saw only {shortlist.length} shortlisted repos ({report.sentTokens} tokens) instead of the whole
              catalog ({report.catalogTokens} tokens) — {report.savedByShortlist} tokens saved on this one call. Total spent:{" "}
              {report.tokensSpent} tokens.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
