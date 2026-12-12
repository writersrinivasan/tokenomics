import { LaneBanner } from "@/components/LaneBadge";
import XRay from "@/components/XRay";

export default function XRayPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6">
        <p className="text-sm font-bold text-pink-200">Modules 1, 3 &amp; 5 · Where the tokens go</p>
        <h1 className="text-3xl font-black">
          <span className="rainbow-text">Context X-ray</span> for coding agents
        </h1>
        <div className="mt-3">
          <LaneBanner lane="build">
            what <b>GitHub Copilot</b> (or any coding agent) spends while you develop. No API key needed: everything on
            this page runs in your browser.
          </LaneBanner>
        </div>
        <p className="mt-3 max-w-3xl text-white/75">
          Every turn, a coding agent re-sends its system prompt, tool definitions, MCP tools, skill descriptions,
          instructions and the whole history. See what that costs, and what happens when you cut it.
        </p>
      </section>
      <XRay />
    </div>
  );
}
