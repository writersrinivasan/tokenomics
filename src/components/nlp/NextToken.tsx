"use client";

import { useState } from "react";
import { useEngine } from "./engine";

// Illustrative probabilities (not from a real model) — the point is the LOOP, not the numbers.
type StepData = { pick: string; options: [string, number][] };
const EXAMPLES: { id: string; label: string; prompt: string; steps: StepData[] }[] = [
  {
    id: "support",
    label: "🎧 Support agent",
    prompt: "Customer: My order hasn't arrived yet.\nAgent:",
    steps: [
      { pick: " I'm", options: [[" I'm", 0.46], [" Sorry", 0.21], [" I", 0.14], [" Thanks", 0.09], [" Let", 0.06]] },
      { pick: " sorry", options: [[" sorry", 0.83], [" so", 0.07], [" really", 0.04], [" checking", 0.03], [" happy", 0.01]] },
      { pick: " to", options: [[" to", 0.71], [" about", 0.18], [" for", 0.06], [" that", 0.03], [",", 0.02]] },
      { pick: " hear", options: [[" hear", 0.88], [" learn", 0.05], [" see", 0.04], [" know", 0.02], [" say", 0.01]] },
      { pick: " that", options: [[" that", 0.79], [" this", 0.11], [" about", 0.06], ["!", 0.02], [".", 0.02]] },
      { pick: ".", options: [[".", 0.58], ["!", 0.21], [",", 0.12], [" —", 0.05], [" your", 0.04]] },
      { pick: " Could", options: [[" Could", 0.31], [" Let", 0.27], [" Can", 0.19], [" I", 0.13], [" Please", 0.1]] },
      { pick: " you", options: [[" you", 0.94], [" I", 0.04], [" we", 0.01], [" your", 0.005], [" the", 0.005]] },
      { pick: " share", options: [[" share", 0.41], [" please", 0.24], [" send", 0.17], [" give", 0.11], [" confirm", 0.07]] },
      { pick: " your", options: [[" your", 0.86], [" the", 0.1], [" an", 0.02], [" me", 0.01], [" order", 0.01]] },
      { pick: " order", options: [[" order", 0.9], [" tracking", 0.05], [" email", 0.03], [" phone", 0.01], [" name", 0.01]] },
      { pick: " number", options: [[" number", 0.81], [" ID", 0.12], [" details", 0.05], [" code", 0.01], ["?", 0.01]] },
      { pick: "?", options: [["?", 0.92], [" so", 0.04], [".", 0.02], [" please", 0.01], [",", 0.01]] },
      { pick: "⏹ end", options: [["⏹ end", 0.67], [" I'll", 0.18], [" Thanks", 0.08], [" We", 0.04], ["\n", 0.03]] },
    ],
  },
  {
    id: "code",
    label: "💻 Coding agent",
    prompt: "// return the sum of a and b\nfunction add(a, b) {",
    steps: [
      { pick: "\n ", options: [["\n ", 0.88], [" return", 0.09], ["\n", 0.02], [" //", 0.005], [" const", 0.005]] },
      { pick: " return", options: [[" return", 0.95], [" const", 0.02], [" if", 0.01], [" let", 0.01], [" //", 0.01]] },
      { pick: " a", options: [[" a", 0.93], [" (", 0.03], [" Number", 0.02], [" b", 0.01], [" parseInt", 0.01]] },
      { pick: " +", options: [[" +", 0.97], [" -", 0.01], [" ||", 0.01], ["+", 0.005], [",", 0.005]] },
      { pick: " b", options: [[" b", 0.98], [" Number", 0.01], [" (", 0.005], [" parseInt", 0.003], [" B", 0.002]] },
      { pick: ";", options: [[";", 0.9], ["\n", 0.08], [";\n", 0.01], [" //", 0.005], [",", 0.005]] },
      { pick: "\n}", options: [["\n}", 0.96], ["\n ", 0.02], ["\n\n", 0.01], [" }", 0.005], ["}", 0.005]] },
      { pick: "⏹ end", options: [["⏹ end", 0.71], ["\n\n", 0.2], ["\n//", 0.05], ["\nfunction", 0.03], ["\nmodule", 0.01]] },
    ],
  },
];

export default function NextToken() {
  const e = useEngine();
  const [exId, setExId] = useState(EXAMPLES[0].id);
  const [k, setK] = useState(0); // tokens generated so far
  const ex = EXAMPLES.find((x) => x.id === exId)!;
  const done = k >= ex.steps.length || ex.steps[k - 1]?.pick === "⏹ end";
  const promptTokens = e.count(ex.prompt);
  const generated = ex.steps.slice(0, k).map((s) => s.pick).filter((p) => p !== "⏹ end");
  const current = ex.steps[k];
  const totalRead = Array.from({ length: k }, (_, i) => promptTokens + i).reduce((a, b) => a + b, 0);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {EXAMPLES.map((x) => (
            <button
              key={x.id}
              onClick={() => { setExId(x.id); setK(0); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${exId === x.id ? "bg-white/25" : "bg-white/10 hover:bg-white/20"}`}
            >
              {x.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-black/40 p-4 font-mono text-sm leading-7 ring-1 ring-white/15">
          {e.pieces(ex.prompt).map((p, i) => (
            <span key={i} className={`rounded-sm px-[1px] ${i % 2 ? "bg-sky-500/30" : "bg-sky-400/15"}`}>
              {p.replace(/\n/g, "↵\n")}
            </span>
          ))}
          {generated.map((p, i) => (
            <span key={`g${i}`} className={`rounded-sm px-[1px] ${i === generated.length - 1 ? "bg-pink-500/70" : "bg-pink-500/30"}`}>
              {p.replace(/\n/g, "↵\n")}
            </span>
          ))}
          {!done && <span className="ml-0.5 inline-block h-4 w-2 animate-pulse bg-yellow-300 align-middle" />}
        </div>
        <p className="text-[11px] text-white/55">
          <span className="rounded bg-sky-500/30 px-1">blue</span> = your prompt (input tokens) ·{" "}
          <span className="rounded bg-pink-500/40 px-1">pink</span> = generated one at a time (output tokens)
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setK((v) => v + 1)}
            disabled={done}
            className="rounded-xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-4 py-2 text-sm font-black disabled:opacity-40"
          >
            🔮 Predict the next token
          </button>
          <button onClick={() => setK(ex.steps.length)} disabled={done} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20 disabled:opacity-40">
            ⏩ Finish
          </button>
          <button onClick={() => setK(0)} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20">
            ↺ Restart
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Input tokens (billed once)" value={promptTokens} />
          <Stat label="Output tokens (1 model pass each)" value={generated.length} hot />
          <Stat label="Tokens read across all passes" value={totalRead} />
        </div>
      </div>

      <div className="rounded-2xl bg-black/30 p-4">
        {current && !done ? (
          <>
            <p className="text-xs font-bold uppercase tracking-wide text-white/60">
              Pass {k + 1}: the model reads all {promptTokens + k} tokens, then scores every token it knows
            </p>
            <div className="mt-3 space-y-2">
              {current.options.map(([tok, p]) => (
                <div key={tok}>
                  <div className="flex justify-between text-xs">
                    <span className={`font-mono ${tok === current.pick ? "font-black text-yellow-200" : ""}`}>
                      “{tok.replace(/\n/g, "↵")}”
                    </span>
                    <span className="font-mono">{Math.round(p * 100)}%</span>
                  </div>
                  <div className="mt-0.5 h-2.5 rounded-full bg-white/10">
                    <div className={`h-full rounded-full ${tok === current.pick ? "bg-gradient-to-r from-pink-500 to-orange-400" : "bg-white/30"}`} style={{ width: `${p * 100}%` }} />
                  </div>
                </div>
              ))}
              <p className="pt-1 text-[11px] text-white/50">…and ~200,000 other tokens with tiny probabilities. Illustrative numbers.</p>
            </div>
          </>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="font-black">{k === 0 ? "Press 🔮 to start" : "⏹ The model predicted “end”."}</p>
            <p className="text-white/75">
              {k === 0
                ? "Each press = one full pass through the model, which produces exactly one token."
                : `It took ${generated.length} passes for ${generated.length} output tokens, re-reading the growing text every time. That's why output tokens cost more than input tokens.`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, hot }: { label: string; value: number; hot?: boolean }) {
  return (
    <div className={`rounded-xl p-2 ${hot ? "bg-pink-500/25" : "bg-black/30"}`}>
      <div className="font-mono text-xl font-black text-yellow-200">{value.toLocaleString()}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/60">{label}</div>
    </div>
  );
}
