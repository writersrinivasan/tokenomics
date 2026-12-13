import { LaneBanner } from "@/components/LaneBadge";
import XRay from "@/components/XRay";

const WORDS = [
  { term: "Token", def: "A chunk of text, often a word or part of one. AI usage is counted and billed in tokens." },
  { term: "Message (turn)", def: "One thing you send to Copilot and its reply." },
  { term: "Context window", def: "The most the model can read at once. Everything sent in one message must fit." },
  { term: "Fixed overhead", def: "What Copilot sends with every message before your words: its rules, tool lists, your AGENTS.md." },
  { term: "History", def: "The whole chat so far. The model has no memory, so it is re-sent every message." },
  { term: "Compaction", def: "Copilot replacing a long history with a summary. Saves tokens, can lose details." },
  { term: "Prompt cache", def: "If a message starts exactly like the last one, the provider re-uses that part at 5–10% of the price. Step 7 explains it." },
  { term: "AI credits", def: "How Copilot bills usage. 1 credit = $0.01; the cost depends on the model and tokens." },
];

export default function XRayPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-4">
        <p className="text-sm font-bold text-pink-200">Modules 1, 3 &amp; 5 · Where the tokens go</p>
        <h1 className="text-3xl font-black">
          <span className="rainbow-text">Context X-ray</span>: see what Copilot really sends
        </h1>
        <LaneBanner lane="build">
          what <b>GitHub Copilot</b> (or any coding agent) spends while you develop. No API key needed — this page runs
          entirely in your browser.
        </LaneBanner>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-black/25 p-4">
            <h2 className="font-black">🩻 Why “X-ray”?</h2>
            <p className="mt-1 text-sm text-white/80">
              You see what you type. You don&apos;t see what Copilot wraps around it before it reaches the AI model — and
              that hidden part is usually <b>most of the bill</b>. This page makes it visible.
            </p>
          </div>
          <div className="rounded-2xl bg-black/25 p-4">
            <h2 className="font-black">❓ Four questions this page answers</h2>
            <ol className="mt-1 space-y-1 text-sm text-white/80">
              <li><b>1.</b> Why do code, logs and lockfiles cost more than plain English? <span className="text-white/50">(step 1)</span></li>
              <li><b>2.</b> What does Copilot send before I&apos;ve typed anything? <span className="text-white/50">(steps 2–4)</span></li>
              <li><b>3.</b> How does a long chat grow, what does it cost, and what should I cut first? <span className="text-white/50">(steps 5–6)</span></li>
              <li><b>4.</b> Why is re-sending everything not as expensive as it sounds — and what silently breaks that? <span className="text-white/50">(step 7: prompt cache)</span></li>
            </ol>
          </div>
        </div>

        <details className="rounded-2xl bg-black/25 p-4">
          <summary className="cursor-pointer font-black">📖 8 words you&apos;ll see on this page (click to open)</summary>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {WORDS.map((w) => (
              <div key={w.term} className="rounded-xl bg-white/5 p-3">
                <dt className="text-sm font-bold text-yellow-200">{w.term}</dt>
                <dd className="mt-0.5 text-xs text-white/75">{w.def}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>
      <XRay />
    </div>
  );
}
