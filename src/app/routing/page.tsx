import Advisor from "@/components/Advisor";
import { LaneBanner } from "@/components/LaneBadge";
import RuntimeAgent from "@/components/RuntimeAgent";

export default function RoutingPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-3">
        <p className="text-sm font-bold text-amber-200">Modules 2, 6 &amp; 7 · Routing, techniques and measurement</p>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">
          The agent you <span className="rainbow-text">built</span> — and its API bill
        </h1>
        <LaneBanner lane="run">
          this page is the AI agent you ship. Every request below is billed per token to <b>your</b> OpenAI, Anthropic or
          Groq key. Each pipeline step applies one open-source token-saving technique; switch them on and off to see what
          they save.
        </LaneBanner>
        <p className="text-sm text-white/70">
          How Copilot&apos;s <b>Auto</b> model selection relates: it does the same job for your <b>build-time</b> bill — it
          picks the model, not the size of the context.
        </p>
      </section>
      <RuntimeAgent />
      <Advisor />
    </div>
  );
}
