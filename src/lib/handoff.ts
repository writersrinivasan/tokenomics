import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { chatModel, type Keys } from "./providers";
import { HumanMessage, SystemMessage, type AIMessage } from "@langchain/core/messages";
import { estimateTokens, totalTokens, type Usage } from "./tokens";

// ─────────────────────────────────────────────────────────────
// 🛠️ BUILD-TIME technique (Module 4), demonstrated by a small run-time agent.
// Turn a long coding-agent session into a handoff note
// you can paste into a NEW chat: goal, current state, decisions, next step.
// MODULE 6 — It is also a *bounded* agent loop: draft → check → (redraft at most MAX_ATTEMPTS).
// ─────────────────────────────────────────────────────────────
const REQUIRED = ["## Goal", "## Current state", "## Decisions", "## Next step"];
const MAX_WORDS = 250;
const MAX_ATTEMPTS = 2;

const HandoffState = Annotation.Root({
  transcript: Annotation<string>,
  model: Annotation<string>,
  transcriptTokens: Annotation<number>,
  note: Annotation<string>,
  attempts: Annotation<number>,
  problems: Annotation<string[]>,
  usage: Annotation<Usage[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  report: Annotation<Record<string, number | string | boolean>>,
});
type State = typeof HandoffState.State;

const SYSTEM = `You write handoff notes so a developer can continue a coding-agent session in a brand-new chat.
Use exactly these markdown headings, in this order:
## Goal — one sentence: what "done" means.
## Current state — what works, what is failing (exact error, file and test names).
## Decisions — choices already made and why, so the next session does not re-litigate them.
## Next step — the single next action, naming the file and the test that proves it.
Optionally add "## Files" with paths and line ranges only.
Rules: under ${MAX_WORDS} words. Keep exact names, numbers, commands and error messages. No code blocks longer than 5 lines. Drop chit-chat, dead ends and anything already resolved.`;

export function buildHandoffGraph(keys: Keys) {
  const measure = async (s: State) => ({
    transcriptTokens: estimateTokens(s.transcript),
    attempts: 0,
    problems: [],
  });

  const draft = async (s: State) => {
    const llm = chatModel(s.model, keys, { deterministic: true });
    const fix = s.problems.length
      ? `\n\nYour previous draft had problems: ${s.problems.join("; ")}. Fix them.\n\nPrevious draft:\n${s.note}`
      : "";
    const res = (await llm.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Session transcript:\n\n${s.transcript}${fix}`),
    ])) as AIMessage;
    return {
      note: res.text.trim(),
      attempts: s.attempts + 1,
      usage: [
        {
          node: `draft #${s.attempts + 1}`,
          model: s.model,
          input: res.usage_metadata?.input_tokens ?? 0,
          output: res.usage_metadata?.output_tokens ?? 0,
        },
      ],
    };
  };

  // Free, deterministic check — no LLM needed to verify structure.
  const check = async (s: State) => {
    const problems: string[] = [];
    for (const h of REQUIRED) if (!s.note.toLowerCase().includes(h.toLowerCase())) problems.push(`missing "${h}"`);
    const words = s.note.split(/\s+/).filter(Boolean).length;
    if (words > MAX_WORDS) problems.push(`${words} words, limit is ${MAX_WORDS}`);
    return { problems };
  };

  const audit = async (s: State) => {
    const noteTokens = estimateTokens(s.note);
    return {
      report: {
        transcriptTokens: s.transcriptTokens,
        noteTokens,
        ratio: noteTokens ? Math.round(s.transcriptTokens / noteTokens) : 0,
        attempts: s.attempts,
        passedCheck: s.problems.length === 0,
        tokensSpent: totalTokens(s.usage),
      },
    };
  };

  // The loop is bounded: stop when the note passes OR we have tried MAX_ATTEMPTS times.
  const afterCheck = (s: State) => (s.problems.length === 0 || s.attempts >= MAX_ATTEMPTS ? "audit" : "draft");

  return new StateGraph(HandoffState)
    .addNode("measure", measure)
    .addNode("draft", draft)
    .addNode("check", check)
    .addNode("audit", audit)
    .addEdge(START, "measure")
    .addEdge("measure", "draft")
    .addEdge("draft", "check")
    .addConditionalEdges("check", afterCheck, ["draft", "audit"])
    .addEdge("audit", END)
    .compile();
}
