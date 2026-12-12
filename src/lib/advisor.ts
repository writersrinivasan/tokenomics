import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage, type AIMessage } from "@langchain/core/messages";
import { countTokens } from "./count";
import { totalTokens, type Usage } from "./tokens";
import { chatModel, type Keys } from "./providers";
import { REPOS, SITUATIONS, repoById } from "./repos";

// ─────────────────────────────────────────────────────────────
// 🧭 Tool advisor: route a described situation to the best-fit token-optimisation repos.
//   classify (small model) → shortlist (free, code) → recommend (strong model) → audit
// Token lesson built in: the strong model sees only the shortlisted repos, not the whole catalog.
// ─────────────────────────────────────────────────────────────
const AdvisorState = Annotation.Root({
  situation: Annotation<string>,
  smallModel: Annotation<string>,
  strongModel: Annotation<string>,
  lane: Annotation<string>,
  matched: Annotation<string[]>,
  shortlist: Annotation<string[]>,
  recommendation: Annotation<string>,
  usage: Annotation<Usage[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  report: Annotation<Record<string, number | string>>,
});
type State = typeof AdvisorState.State;

const usageOf = (m: AIMessage, node: string, model: string): Usage => ({
  node,
  model,
  input: m.usage_metadata?.input_tokens ?? 0,
  output: m.usage_metadata?.output_tokens ?? 0,
});

const repoLine = (id: string) => {
  const r = repoById(id)!;
  return `- ${r.name} [${r.lane}] — ${r.what} Best for: ${r.bestFor} Not for: ${r.notFor}`;
};

export function buildAdvisorGraph(keys: Keys) {
  // 1) Small model: which situation(s) is this, and which bill?
  const classify = async (s: State) => {
    const menu = SITUATIONS.map((x) => `${x.id} (${x.lane}): ${x.label}`).join("\n");
    const res = (await chatModel(s.smallModel, keys, { deterministic: true }).invoke([
      new SystemMessage(
        `Match the user's situation to 1-3 ids from this list. "build" = tokens a coding agent spends during development; "run" = tokens a deployed AI agent spends on API calls.\n${menu}\nReply with JSON only: {"lane":"build|run|both","ids":["..."]}`
      ),
      new HumanMessage(s.situation.slice(0, 3000)),
    ])) as AIMessage;
    let lane = "both";
    let ids: string[] = [];
    try {
      const j = JSON.parse(res.text.match(/\{[\s\S]*\}/)?.[0] ?? "{}");
      lane = ["build", "run", "both"].includes(j.lane) ? j.lane : "both";
      ids = (Array.isArray(j.ids) ? j.ids : []).filter((id: string) => SITUATIONS.some((x) => x.id === id));
    } catch {
      /* fall through to keyword fallback */
    }
    if (!ids.length) ids = ["measure-build", "measure-run"]; // safe default: measure first
    return { lane, matched: ids, usage: [usageOf(res, "classify", s.smallModel)] };
  };

  // 2) Free: deterministic shortlist from the catalog.
  const shortlist = async (s: State) => {
    const ids = [...new Set(s.matched.flatMap((id) => SITUATIONS.find((x) => x.id === id)?.repos ?? []))];
    return { shortlist: ids.slice(0, 6) };
  };

  // 3) Strong model: pick and explain, from the shortlist only.
  const recommend = async (s: State) => {
    const techniques = s.matched.map((id) => SITUATIONS.find((x) => x.id === id)?.technique).join(" ");
    const res = (await chatModel(s.strongModel, keys).invoke([
      new SystemMessage(
        `You advise engineering teams on token efficiency. Recommend at most 3 tools from the candidates, best first. For each: **name** — why it fits this situation (1 sentence), and the first concrete step. Then one line "Also do:" with a no-tool habit. Say which bill it cuts: 🛠️ build-time (coding agent) or ⚙️ run-time (API calls). Under 180 words. Only use the candidates given.`
      ),
      new HumanMessage(
        `Situation: ${s.situation}\nKey technique: ${techniques}\nCandidates:\n${s.shortlist.map(repoLine).join("\n")}`
      ),
    ])) as AIMessage;
    return { recommendation: res.text, usage: [usageOf(res, "recommend", s.strongModel)] };
  };

  // 4) Free: what did shortlisting save?
  const audit = async (s: State) => {
    const fullCatalog = countTokens(REPOS.map((r) => repoLine(r.id)).join("\n"));
    const sent = countTokens(s.shortlist.map(repoLine).join("\n"));
    return {
      report: {
        lane: s.lane,
        catalogTokens: fullCatalog,
        sentTokens: sent,
        savedByShortlist: fullCatalog - sent,
        tokensSpent: totalTokens(s.usage),
      },
    };
  };

  return new StateGraph(AdvisorState)
    .addNode("classify", classify)
    .addNode("shortlist_repos", shortlist) // node names can't match state fields ("shortlist")
    .addNode("recommend", recommend)
    .addNode("audit", audit)
    .addEdge(START, "classify")
    .addEdge("classify", "shortlist_repos")
    .addEdge("shortlist_repos", "recommend")
    .addEdge("recommend", "audit")
    .addEdge("audit", END)
    .compile();
}
