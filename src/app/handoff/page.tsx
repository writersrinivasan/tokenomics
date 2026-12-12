import Handoff from "@/components/Handoff";
import { LaneBanner } from "@/components/LaneBadge";

export default function HandoffPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6">
        <p className="text-sm font-bold text-cyan-200">Module 4 · Context compaction and session handoffs</p>
        <h1 className="text-3xl font-black">
          Don&apos;t drag a 60-turn session around. <span className="rainbow-text">Hand it off.</span>
        </h1>
        <div className="mt-3">
          <LaneBanner lane="build">
            this technique cuts what your <b>coding agent</b> spends during development. The note is written by a small
            run-time agent on your API key (a few hundred tokens, paid once), so every later turn in the new chat is
            much cheaper.
          </LaneBanner>
        </div>
        <p className="mt-3 max-w-3xl text-white/75">
          Automatic compaction is convenient but lossy, and it can start in the middle of a task. A handoff note is
          compaction you control: goal, current state, decisions, next step — then a fresh chat.
        </p>
      </section>
      <Handoff />
    </div>
  );
}
