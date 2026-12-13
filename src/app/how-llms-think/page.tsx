import HowLLMsThink from "@/components/nlp/HowLLMsThink";
import { LaneBanner } from "@/components/LaneBadge";

export default function HowLLMsThinkPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-4">
        <p className="text-sm font-bold text-cyan-200">Module 1 · Foundations</p>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">
          🧠 How an LLM <span className="rainbow-text">thinks</span> — and why it decides your token bill
        </h1>
        <LaneBanner lane="both">
          everything here applies to both bills: what Copilot spends while you code, and what the agents you ship spend per
          request. No API key needed — all demos run in your browser.
        </LaneBanner>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-black/25 p-4 text-sm">
            <p className="font-black">1 · The goal</p>
            <p className="mt-1 text-white/75">An LLM is trained to do one thing: predict the next token. Watch it happen, one token at a time.</p>
          </div>
          <div className="rounded-2xl bg-black/25 p-4 text-sm">
            <p className="font-black">2 · The bill</p>
            <p className="mt-1 text-white/75">Five facts about that loop explain why tokens cost what they cost — and what to do about it.</p>
          </div>
          <div className="rounded-2xl bg-black/25 p-4 text-sm">
            <p className="font-black">3 · The 12 NLP building blocks</p>
            <p className="mt-1 text-white/75">From tokenization to serialization: what each one is, how an LLM handles it, a real use case, and a live demo with the token saving.</p>
          </div>
        </div>
      </section>
      <HowLLMsThink />
    </div>
  );
}
