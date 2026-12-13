"use client";

import Link from "next/link";
import { Step } from "../LaneBadge";
import { ClassifyDemo, DepDemo, ElDemo, LemmaDemo, NerDemo, PosDemo, RuleDemo, SbdDemo, SerialDemo, SimDemo, TokenizationDemo, TrainingDemo } from "./Demos";
import { EngineProvider, useEngine } from "./engine";
import NextToken from "./NextToken";

const PIPELINE = [
  { e: "✍️", t: "Text", d: "“Agent: I'm sorry…”" },
  { e: "✂️", t: "Tokens", d: "pieces: “Agent” “:” “ I'm” …" },
  { e: "🔢", t: "Token IDs", d: "each piece becomes a number (its ID)" },
  { e: "🧠", t: "Read everything", d: "every layer looks at ALL tokens so far (attention)" },
  { e: "📊", t: "Score every token", d: "a probability for each of ~200,000 tokens" },
  { e: "🎯", t: "Pick one, append, repeat", d: "until it predicts “end”" },
];

const RULES = [
  { e: "🐢", t: "Every output token = one full pass", d: "That's why output costs more per token than input (e.g. Claude Opus 5.5: $4 in, $20 out per 1M).", lever: "Ask for short answers · Caveman, Ponytail, max-token limits" },
  { e: "👀", t: "Every pass reads the whole context", d: "More context = more compute, more cost, and less attention for the part that matters.", lever: "Send less · filter logs · name files and line ranges" },
  { e: "🧽", t: "No memory between requests", d: "The model forgets everything after a reply. Chat “memory” = re-sending the whole history.", lever: "Handoffs, /compact, short sessions" },
  { e: "♻️", t: "Same start → reusable work", d: "If a request starts exactly like the last one, the provider can reuse that computation (prompt caching).", lever: "Stable content first, changing content last" },
  { e: "✂️", t: "It reads tokens, not words", d: "The tokenizer decides the price: code, logs, hashes and non-English text cost more tokens.", lever: "Compact formats (TOON) · don't paste lockfiles" },
];

type Feature = {
  n: number;
  name: string;
  def: string;
  llm: string;
  useCase: { title: string; story: string };
  where: { label: string; href: string };
  Demo: () => React.ReactElement;
};

const FEATURES: Feature[] = [
  {
    n: 1, name: "Tokenization", def: "Segmenting text into words, punctuation marks etc.",
    llm: "Step zero for every LLM: it never sees letters or words, only token IDs. The tokenizer is fixed, and it was built mostly from English text and common code.",
    useCase: { title: "Multilingual support bot", story: "A bank's support bot answers in English, Tamil and Hindi. The same complaint costs several times more tokens in Tamil, so the token budget, the price and the rate limits all depend on the language. Fix: measure per language, keep the system prompt short and in English, and set per-language budgets." },
    where: { label: "🔬 X-ray tokenizer", href: "/xray" }, Demo: TokenizationDemo,
  },
  {
    n: 2, name: "Part-of-speech (POS) tagging", def: "Assigning word types to tokens, like verb or noun.",
    llm: "LLMs learn grammar implicitly — to predict the next word they must “know” a verb is coming. They don't output tags unless asked.",
    useCase: { title: "Shrink chatty customer emails before the LLM", story: "An insurance claims desk gets long, polite emails. A free local POS pass drops fillers (“um”, “just”, “really”, “basically”) but keeps nouns, verbs, numbers and every “not”. The LLM gets the same facts for fewer tokens. LLMLingua does this with a small model." },
    where: { label: "🧪 Long-prompts lab", href: "/usecases/long-prompts" }, Demo: PosDemo,
  },
  {
    n: 3, name: "Dependency parsing", def: "Assigning syntactic dependency labels, describing the relations between individual tokens, like subject or object.",
    llm: "Attention heads learn who-did-what-to-whom relations internally — that's how a model knows who “she” is three sentences later.",
    useCase: { title: "Agent memory as facts, not paragraphs", story: "A CRM agent stores what happened on each account. Instead of saving whole conversation paragraphs (re-sent every session), it parses them into subject–action–object facts: (Sarah) approved (refund 4521). Smaller memory, faster lookup — the same idea Graphify uses for code." },
    where: { label: "📘 Graphify manual", href: "/manuals/graphify" }, Demo: DepDemo,
  },
  {
    n: 4, name: "Lemmatization", def: "Assigning the base forms of words. For example, the lemma of “was” is “be”, and the lemma of “rats” is “rat”.",
    llm: "The model sees “refund”, “refunds” and “refunded” as different tokens but learns they're related. Your cache doesn't — unless you normalise.",
    useCase: { title: "Higher cache hit rate on an FAQ bot", story: "An e-commerce FAQ bot caches answers. “How do I get refunds for cancelled orders?” and “how to get a refund for a cancelled order” miss an exact-text cache. Lemmatised cache keys make them the same question → the second costs 0 tokens." },
    where: { label: "🧪 Repeat-questions lab", href: "/usecases/repeat-questions" }, Demo: LemmaDemo,
  },
  {
    n: 5, name: "Sentence boundary detection (SBD)", def: "Finding and segmenting individual sentences.",
    llm: "LLMs handle sentences naturally, but you pay for every sentence you send — relevant or not.",
    useCase: { title: "Send 2 sentences, not the whole policy", story: "A returns assistant has a 9-sentence policy. For “How long does a refund take?”, split into sentences and send only the matching ones (RAG at sentence level). Long manuals, contracts and transcripts shrink the most." },
    where: { label: "🧪 Long-prompts lab", href: "/usecases/long-prompts" }, Demo: SbdDemo,
  },
  {
    n: 6, name: "Named entity recognition (NER)", def: "Labelling named “real-world” objects, like persons, companies or locations.",
    llm: "LLMs are good at NER, but running a big model just to find names and order numbers is expensive. A small local NER model does it for free.",
    useCase: { title: "Ticket triage + PII masking", story: "A helpdesk extracts customer, company, city, order and amount locally, masks email and phone (compliance), and sends the LLM only the fields it needs. Smaller prompt, no personal data leaves your network." },
    where: { label: "🧪 JSON-payloads lab", href: "/usecases/json-payloads" }, Demo: NerDemo,
  },
  {
    n: 7, name: "Entity linking (EL)", def: "Disambiguating textual entities to unique identifiers in a knowledge base.",
    llm: "The model knows “Big Blue” is IBM from training — but your memory store and cache don't, so they keep duplicate entries.",
    useCase: { title: "One memory entry per customer", story: "A sales agent's notes mention “IBM”, “Big Blue” and “International Business Machines”. Linking all three to one ID merges three memory entries into one, shortens references and lets the cache recognise repeat questions about the same company." },
    where: { label: "📘 Memory setup manual", href: "/manuals/memory-setup" }, Demo: ElDemo,
  },
  {
    n: 8, name: "Similarity", def: "Comparing words, text spans and documents and how similar they are to each other.",
    llm: "Inside the model, meaning is a vector; similar meanings sit close together. Embedding models expose those vectors cheaply.",
    useCase: { title: "Semantic cache — and its trap", story: "A travel bot reuses answers for similar questions (“track my parcel” ≈ “where is my parcel status”): 0 tokens per hit. But “Can I cancel?” vs “Can I not cancel?” look similar and mean the opposite. Tune the threshold and test negations." },
    where: { label: "📘 GPTCache manual", href: "/manuals/gptcache" }, Demo: SimDemo,
  },
  {
    n: 9, name: "Text classification", def: "Assigning categories or labels to a whole document, or parts of a document.",
    llm: "Classification is next-token prediction with a short answer (“billing”). A small model — or a trained classifier — does it for a fraction of the cost.",
    useCase: { title: "Route + load only the tools you need", story: "A support agent has 16 tools. A cheap classifier labels the ticket “delivery” → only the 3 delivery tools are sent, and simple tickets go to the small model. Fewer tool tokens on every request, and the big model only for hard cases." },
    where: { label: "⚙️ Run-time agent · Auto routing", href: "/routing" }, Demo: ClassifyDemo,
  },
  {
    n: 10, name: "Rule-based matching", def: "Finding sequences of tokens based on their texts and linguistic annotations, similar to regular expressions.",
    llm: "Not needed when the pattern is predictable. The cheapest LLM call is the one you don't make.",
    useCase: { title: "Answer 30% of chats with 0 tokens", story: "“Where is order 4521?”, “I forgot my password”, “When are you open?” — predictable and frequent. Rules answer them from your database. Only the open-ended questions reach the LLM. Same idea as grep before pasting logs." },
    where: { label: "🧪 Noisy-output lab", href: "/usecases/noisy-output" }, Demo: RuleDemo,
  },
  {
    n: 11, name: "Training", def: "Updating and improving a statistical model's predictions.",
    llm: "Pre-training taught the model to predict the next token on huge text. Fine-tuning teaches it YOUR task, so you can stop explaining the task in every prompt.",
    useCase: { title: "50,000 classifications a day", story: "An instruction block plus 8 examples is sent with every request. A model fine-tuned on those examples needs only the input. The saved tokens repeat on every call; the training cost is paid once. (LLMLingua-2 itself is a small model trained to compress prompts.)" },
    where: { label: "📘 LLMLingua manual", href: "/manuals/llmlingua" }, Demo: TrainingDemo,
  },
  {
    n: 12, name: "Serialization", def: "Saving objects to files or byte strings.",
    llm: "Whatever you serialize into the prompt is tokenized and billed — braces, quotes and repeated field names included. Saving results to disk (cache, notes) also means you don't recompute them.",
    useCase: { title: "Same data, cheaper format", story: "An analytics agent sends order tables to the model. Pretty JSON → minified JSON → TOON → CSV: same data, fewer tokens. And serialize your work too: a cached answer or a handoff note on disk is never paid for twice." },
    where: { label: "🧪 JSON-payloads lab", href: "/usecases/json-payloads" }, Demo: SerialDemo,
  },
];

export default function HowLLMsThink() {
  return (
    <EngineProvider>
      <Inner />
    </EngineProvider>
  );
}

function Inner() {
  const e = useEngine();
  return (
    <div className="space-y-5">
      {/* PART 1 */}
      <section className="glass p-5 space-y-4">
        <Step n={1} title="🔮 The one job of an LLM: predict the next token">
          An LLM does one thing: given the tokens so far, it scores every token it knows and picks the next one. Then it
          does it again, and again. Writing a whole answer is just that loop.
        </Step>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {PIPELINE.map((p, i) => (
            <div key={p.t} className="relative rounded-2xl bg-black/30 p-3 text-center">
              <div className="text-2xl">{p.e}</div>
              <p className="text-sm font-black">{i + 1}. {p.t}</p>
              <p className="mt-1 text-[11px] text-white/65">{p.d}</p>
              {i < PIPELINE.length - 1 && <span className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 lg:block">➜</span>}
            </div>
          ))}
        </div>
        {!e.ready && <p className="text-xs text-white/50">Loading the tokenizer and NLP library in your browser…</p>}
        <NextToken />
      </section>

      {/* PART 2 */}
      <section className="glass p-5 space-y-4">
        <Step n={2} title="💰 What next-token prediction means for your bill">
          Five facts about how an LLM works, and the token-saving habit each one leads to.
        </Step>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {RULES.map((r) => (
            <div key={r.t} className="flex flex-col rounded-2xl bg-black/30 p-4">
              <div className="text-2xl">{r.e}</div>
              <p className="mt-1 font-black">{r.t}</p>
              <p className="mt-1 text-xs text-white/75">{r.d}</p>
              <p className="mt-auto pt-3 text-xs font-semibold text-emerald-200">→ {r.lever}</p>
            </div>
          ))}
        </div>
      </section>

      {/* BRIDGE */}
      <section className="glass p-5 space-y-3">
        <Step n={3} title="🧩 Classic NLP vs an LLM — and the tokenomics trick">
          Classic NLP libraries (like spaCy) run 12 separate, explicit steps. An LLM was never taught them one by one: it
          picked all of them up implicitly, because it needed them to predict the next word well.
        </Step>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-black/30 p-4 text-sm"><p className="font-black">🔧 Classic NLP step</p><p className="mt-1 text-white/75">Runs on your machine in milliseconds. Costs $0 in tokens. Does one narrow job.</p></div>
          <div className="rounded-2xl bg-black/30 p-4 text-sm"><p className="font-black">🧠 LLM call</p><p className="mt-1 text-white/75">Does everything, understands nuance. Billed per token, slower.</p></div>
          <div className="rounded-2xl bg-emerald-500/15 p-4 text-sm ring-1 ring-emerald-300/40"><p className="font-black">💡 The trick</p><p className="mt-1">Do the cheap NLP step <b>before</b> the LLM (to send less) or <b>instead</b> of it (when a rule is enough). Below: all 12, each with a real use case and a live demo.</p></div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FEATURES.map((f) => (
            <a key={f.n} href={`#nlp-${f.n}`} className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20">{f.n}. {f.name}</a>
          ))}
        </div>
      </section>

      {/* 12 FEATURES */}
      {FEATURES.map((f) => (
        <section key={f.n} id={`nlp-${f.n}`} className="glass scroll-mt-24 p-5">
          <div className="flex flex-wrap items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-violet-500 text-lg font-black">{f.n}</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-black">{f.name}</h2>
              <p className="text-sm text-white/75">{f.def}</p>
            </div>
            <Link href={f.where.href} className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold hover:bg-white/20">Go deeper: {f.where.label} →</Link>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[340px_1fr]">
            <div className="space-y-3">
              <div className="rounded-2xl bg-black/30 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-cyan-200">🧠 How the LLM handles it</p>
                <p className="mt-1 text-sm">{f.llm}</p>
              </div>
              <div className="rounded-2xl bg-emerald-500/15 p-3 ring-1 ring-emerald-300/30">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-200">💰 Real use case: {f.useCase.title}</p>
                <p className="mt-1 text-sm">{f.useCase.story}</p>
              </div>
            </div>
            <div className="rounded-2xl bg-black/20 p-3 ring-1 ring-white/10">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-pink-200">▶ Try it — runs in your browser, 0 tokens spent</p>
              {e.ready ? <f.Demo /> : <p className="text-xs text-white/50">Loading…</p>}
            </div>
          </div>
        </section>
      ))}

      <p className="text-center text-[11px] text-white/45">
        Demos use js-tiktoken (o200k) for token counts and the MIT-licensed compromise library for tags, lemmas, sentences,
        entities and matching. Next-token probabilities and the dependency parses are illustrative.
      </p>
    </div>
  );
}
