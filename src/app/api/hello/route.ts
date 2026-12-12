// LAB 2 answer key — the smallest possible LangGraph agent: one node, one Groq call.
// Test it:
//   curl -X POST localhost:3000/api/hello -H "x-groq-key: $GROQ_KEY" \
//        -H "content-type: application/json" -d '{"question":"What is a token?"}'
import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { ChatGroq } from "@langchain/groq";
import type { AIMessage } from "@langchain/core/messages";

const State = Annotation.Root({
  question: Annotation<string>,
  reply: Annotation<string>,
  tokens: Annotation<number>,
});

export async function POST(req: Request) {
  const apiKey = req.headers.get("x-groq-key");
  if (!apiKey) return Response.json({ error: "Missing x-groq-key header" }, { status: 401 });
  const { question } = await req.json();

  const llm = new ChatGroq({ apiKey, model: "llama-3.1-8b-instant" });

  const graph = new StateGraph(State)
    .addNode("ask", async (s: typeof State.State) => {
      const res = (await llm.invoke(s.question)) as AIMessage;
      return { reply: String(res.content), tokens: res.usage_metadata?.total_tokens ?? 0 };
    })
    .addEdge(START, "ask")
    .addEdge("ask", END)
    .compile();

  try {
    const out = await graph.invoke({ question });
    return Response.json({ reply: out.reply, tokens: out.tokens });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message.replace(/gsk_[A-Za-z0-9]+/g, "gsk_***") }, { status: 502 });
  }
}
