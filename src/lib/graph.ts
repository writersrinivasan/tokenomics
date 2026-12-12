import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage, type AIMessage } from "@langchain/core/messages";
import { createHash } from "node:crypto";
import { countTokens } from "./count";
import { normalise, totalTokens, type Usage } from "./tokens";
import { chatModel, type Keys } from "./providers";
import { toonify } from "./toonify";

// ─────────────────────────────────────────────────────────────
// ⚙️ RUN-TIME agent: the tokens this agent spends are YOUR API bill (OpenAI, Anthropic, Groq).
// Each node applies one token-saving technique, named after the open-source project it comes from.
// Every technique can be switched off, so you can show the difference live.
//
//   START → cache_check ─(hit)──────────────────────────────────────────────► audit → END
//                       └(miss)→ router → measure ─┬→ toon ─┬→ compress ─┐
//                                                  │        └────────────┼→ respond → audit
//                                                  └─────────────────────┘
// ─────────────────────────────────────────────────────────────
export type Mode = "normal" | "caveman" | "ponytail";
export type Techniques = { cache: boolean; autoRoute: boolean; toon: boolean; compress: boolean };

const AgentState = Annotation.Root({
  // inputs
  question: Annotation<string>,
  mode: Annotation<Mode>,
  smallModel: Annotation<string>, // "provider:model" — router + compressor + SIMPLE tasks
  strongModel: Annotation<string>, // "provider:model" — COMPLEX tasks (or every task when Auto is off)
  threshold: Annotation<number>,
  techniques: Annotation<Techniques>,
  // working values
  promptTokens: Annotation<number>,
  workingPrompt: Annotation<string>,
  toonSaved: Annotation<number>,
  compressed: Annotation<boolean>,
  cacheHit: Annotation<boolean>,
  ranModel: Annotation<string>,
  routeReason: Annotation<string>,
  answer: Annotation<string>,
  applied: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  usage: Annotation<Usage[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  report: Annotation<Record<string, number | string | boolean>>,
});
type State = typeof AgentState.State;

// In-memory answer cache (the GPTCache idea), keyed per set of API keys so users never share answers.
const cache = new Map<string, string>();

const STYLE: Record<Mode, string> = {
  normal: "You are a helpful assistant. Answer clearly.",
  caveman:
    "Answer like caveman. Drop articles, filler, pleasantries. Short words. Keep all facts, numbers, code exact. Bullet points ok.",
  ponytail:
    "You are the laziest senior engineer in the room. Give the smallest answer that fully solves the task. No preamble, no recap, no alternatives unless asked. Never drop correctness, security or error handling.",
};

function readUsage(msg: AIMessage, node: string, model: string): Usage {
  return {
    node,
    model,
    input: msg.usage_metadata?.input_tokens ?? 0,
    output: msg.usage_metadata?.output_tokens ?? 0,
  };
}

export function buildGraph(keys: Keys) {
  const keyHash = createHash("sha256").update(JSON.stringify(keys)).digest("hex");
  const cacheKey = (s: State) =>
    createHash("sha256")
      .update([keyHash, s.smallModel, s.strongModel, s.techniques.autoRoute, s.mode, normalise(s.question)].join("|"))
      .digest("hex");

  // 🗄️ GPTCache idea — free. A hit skips every LLM call.
  const cacheCheck = async (s: State) => {
    if (!s.techniques.cache) return { cacheHit: false };
    const hit = cache.get(cacheKey(s));
    return hit ? { cacheHit: true, answer: hit, applied: ["GPTCache: answered from cache"] } : { cacheHit: false };
  };

  // 🔀 LangGraph routing — a small model labels the task; we pick the model.
  // Routing picks the MODEL. It does not shrink the CONTEXT.
  const router = async (s: State) => {
    if (!s.techniques.autoRoute) return { ranModel: s.strongModel, routeReason: "Auto routing off → strong model" };
    const res = (await chatModel(s.smallModel, keys, { deterministic: true }).invoke([
      new SystemMessage(
        "Classify the task. Reply with one word: SIMPLE (lookup, rename, one-line fix, short explanation) or COMPLEX (design, multi-step reasoning, debugging across files, long code)."
      ),
      new HumanMessage(s.question.slice(0, 2000)),
    ])) as AIMessage;
    const complex = /COMPLEX/i.test(res.text);
    return {
      ranModel: complex ? s.strongModel : s.smallModel,
      routeReason: complex ? "router said COMPLEX → strong model" : "router said SIMPLE → small model",
      applied: [`LangGraph routing: ${complex ? "COMPLEX → strong" : "SIMPLE → small"} model`],
      usage: [readUsage(res, "router", s.smallModel)],
    };
  };

  // 📏 tiktoken idea — free. Count before you send.
  const measure = async (s: State) => ({
    promptTokens: countTokens(s.question),
    workingPrompt: s.question,
    compressed: false,
    toonSaved: 0,
  });

  // 🧾 TOON — free. Re-encode JSON in the prompt as TOON.
  const toon = async (s: State) => {
    const r = toonify(s.workingPrompt);
    if (!r) return { applied: ["TOON: no convertible JSON found"] };
    const saved = countTokens(s.workingPrompt) - countTokens(r.text);
    return {
      workingPrompt: r.text,
      toonSaved: saved,
      applied: [`TOON: ${r.blocks} JSON block(s) → TOON, ${saved} tokens saved`],
    };
  };

  // 🗜️ LLMLingua / Headroom idea — a cheap model shrinks long prompts.
  const compress = async (s: State) => {
    const res = (await chatModel(s.smallModel, keys, { deterministic: true }).invoke([
      new SystemMessage(
        "Rewrite the user's text as the shortest possible prompt that keeps every fact, number, name, constraint, data row and the actual question. Output only the rewritten prompt."
      ),
      new HumanMessage(s.workingPrompt),
    ])) as AIMessage;
    const shorter = res.text.trim();
    const before = countTokens(s.workingPrompt);
    const after = countTokens(shorter);
    const better = after < before;
    return {
      workingPrompt: better ? shorter : s.workingPrompt,
      compressed: better,
      applied: [better ? `Compression: ${before} → ${after} prompt tokens` : "Compression: no gain, kept original"],
      usage: [readUsage(res, "compress", s.smallModel)],
    };
  };

  // 🧠 Answer — output style from Caveman / Ponytail.
  const respond = async (s: State) => {
    const res = (await chatModel(s.ranModel, keys).invoke([
      new SystemMessage(STYLE[s.mode]),
      new HumanMessage(s.workingPrompt),
    ])) as AIMessage;
    const text = res.text;
    if (s.techniques.cache) cache.set(cacheKey(s), text);
    return {
      answer: text,
      applied: s.mode === "normal" ? [] : [`${s.mode === "caveman" ? "Caveman" : "Ponytail"}: short output style`],
      usage: [readUsage(res, "respond", s.ranModel)],
    };
  };

  // 🧾 Audit — free. ccusage-style accounting for this one request.
  const audit = async (s: State) => ({
    report: {
      cacheHit: s.cacheHit,
      compressed: !!s.compressed,
      toonSaved: s.toonSaved ?? 0,
      originalPromptTokens: s.promptTokens ?? countTokens(s.question),
      finalPromptTokens: countTokens(s.workingPrompt ?? s.question),
      tokensSpent: totalTokens(s.usage),
      llmCalls: s.usage.length,
      ranModel: s.ranModel ?? "cache",
      routeReason: s.routeReason ?? "answered from cache",
    },
  });

  // Conditional edges: skipped nodes cost nothing.
  const afterCache = (s: State) => (s.cacheHit ? "audit" : "router");
  const wantsCompress = (s: State) => s.techniques.compress && countTokens(s.workingPrompt) > s.threshold;
  const afterMeasure = (s: State) =>
    s.techniques.toon && /[{[]/.test(s.workingPrompt) ? "toon" : wantsCompress(s) ? "compress" : "respond";
  const afterToon = (s: State) => (wantsCompress(s) ? "compress" : "respond");

  return new StateGraph(AgentState)
    .addNode("cache_check", cacheCheck)
    .addNode("router", router)
    .addNode("measure", measure)
    .addNode("toon", toon)
    .addNode("compress", compress)
    .addNode("respond", respond) // a node can't share a name with a state field ("answer")
    .addNode("audit", audit)
    .addEdge(START, "cache_check")
    .addConditionalEdges("cache_check", afterCache, ["router", "audit"])
    .addEdge("router", "measure")
    .addConditionalEdges("measure", afterMeasure, ["toon", "compress", "respond"])
    .addConditionalEdges("toon", afterToon, ["compress", "respond"])
    .addEdge("compress", "respond")
    .addEdge("respond", "audit")
    .addEdge("audit", END)
    .compile();
}
