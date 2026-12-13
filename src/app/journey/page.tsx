import PromptJourney from "@/components/PromptJourney";

export default function JourneyPage() {
  return (
    <div className="space-y-4">
      <section className="glass p-6 space-y-3">
        <p className="text-sm font-bold text-cyan-200">Live demo · every module</p>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">
          📡 Live prompt <span className="rainbow-text">journey</span>: what happens after you press Enter
        </h1>
        <p className="max-w-4xl text-white/80">
          You see one short prompt and one answer. Behind them: a request many times bigger, round trips to the provider,
          tools that search your terminal, files, MCP servers and databases, and a GPU that reads everything again on every
          trip. Press <b>▶ Send the prompt</b> and watch it live — then run the <b>same task optimised</b> and compare the bill.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-black/30 px-3 py-1">1 · Pick a scenario</span>
          <span className="rounded-full bg-black/30 px-3 py-1">2 · ▶ Run ⬜ Unoptimised</span>
          <span className="rounded-full bg-black/30 px-3 py-1">3 · ▶ Run ✨ Optimised</span>
          <span className="rounded-full bg-emerald-500/25 px-3 py-1 font-bold">4 · See how many × cheaper</span>
          <span className="rounded-full bg-rose-500/25 px-3 py-1">💸 red = avoidable spend</span>
          <span className="rounded-full bg-white/10 px-3 py-1">⏭ Next stage = present step by step</span>
          <span className="rounded-full bg-emerald-500/20 px-3 py-1">🔊 Voice-over explains each stage (speakers on)</span>
        </div>
      </section>
      <PromptJourney />
    </div>
  );
}
