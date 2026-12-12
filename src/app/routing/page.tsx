import Advisor from "@/components/Advisor";
import { LaneBanner } from "@/components/LaneBadge";
import RuntimeAgent from "@/components/RuntimeAgent";

const PHASES = [
  { letter: "A", title: "Set up", steps: "Steps 1–2", time: "2 min", text: "Paste one API key. Keep the default models." },
  { letter: "B", title: "Experiment", steps: "Steps 3–6", time: "5 min", text: "Run the same request twice: ⬜ Baseline (savings off), then ✨ Optimised (savings on)." },
  { letter: "C", title: "Compare & choose", steps: "Steps 7–9", time: "5 min", text: "See the before/after, which repos did the work, and which tools fit your situation." },
];

export default function RoutingPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-4">
        <p className="text-sm font-bold text-amber-200">Modules 2, 6 &amp; 7 · Routing, techniques and measurement</p>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">
          The agent you <span className="rainbow-text">built</span> — and its API bill
        </h1>
        <LaneBanner lane="run">
          this page is an AI agent you ship to users. Every request is billed per token to <b>your</b> OpenAI, Anthropic or
          Groq key. It is <b>not</b> Copilot — X-ray and Handoff cover Copilot&apos;s bill.
        </LaneBanner>

        <div className="rounded-2xl bg-black/25 p-4">
          <h2 className="font-black">🎯 What you&apos;ll do here, in one sentence</h2>
          <p className="mt-1 text-white/85">
            Send the <b>same request</b> to the agent <b>twice</b> — once plain, once with token-saving tricks from
            open-source repos switched on — and <b>compare the bill</b>.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {PHASES.map((p, i) => (
            <div key={p.letter} className="relative rounded-2xl bg-black/25 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500 font-black">{p.letter}</span>
                <div>
                  <p className="font-black">{p.title}</p>
                  <p className="text-[11px] text-white/55">{p.steps} · ~{p.time}</p>
                </div>
              </div>
              <p className="mt-2 text-sm text-white/80">{p.text}</p>
              {i < PHASES.length - 1 && <span className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 text-2xl md:block">➜</span>}
            </div>
          ))}
        </div>

        <p className="text-sm text-white/70">
          🧭 The yellow bar below stays on screen and always tells you <b>the one thing to do next</b>. Click any step in it
          to jump there.
        </p>
        <details className="text-sm text-white/65">
          <summary className="cursor-pointer">How does this relate to Copilot&apos;s “Auto” model?</summary>
          <p className="mt-1">
            Same idea, other bill: Copilot&apos;s Auto picks a model for your <b>build-time</b> work. Here a small model picks
            the model for your <b>run-time</b> agent (step 3 → Auto routing). Either way, routing picks the model — not the
            size of the context.
          </p>
        </details>
      </section>
      <RuntimeAgent />
      <Advisor />
    </div>
  );
}
