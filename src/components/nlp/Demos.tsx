"use client";

import { useMemo, useState } from "react";
import { encode as toToon } from "@toon-format/toon";
import { Chips, contentLemmas, Saving, TextIn, useEngine } from "./engine";

const TAG_COLOR: Record<string, string> = {
  Noun: "bg-sky-500/35",
  ProperNoun: "bg-cyan-400/45",
  Verb: "bg-pink-500/40",
  Adjective: "bg-amber-400/40",
  Adverb: "bg-violet-500/40",
  Determiner: "bg-white/15",
  Preposition: "bg-white/10",
  Expression: "bg-rose-500/35",
  Value: "bg-emerald-500/40",
  Negative: "bg-red-600/60",
};
const mainTag = (tags: string[]) =>
  ["Negative", "Value", "ProperNoun", "Expression", "Determiner", "Adverb", "Adjective", "Verb", "Preposition", "Noun"].find((t) => tags.includes(t)) ?? "Other";

/* 1 ─ TOKENIZATION */
const LANG_SAMPLES = [
  { id: "en", label: "🇬🇧 English", text: "Hello, my order hasn't arrived yet. Can you check the delivery status?" },
  { id: "ta", label: "தமிழ் Tamil", text: "வணக்கம், என் ஆர்டர் இன்னும் வரவில்லை. டெலிவரி நிலையை சரிபார்க்க முடியுமா?" },
  { id: "hi", label: "हिन्दी Hindi", text: "नमस्ते, मेरा ऑर्डर अभी तक नहीं आया है। क्या आप डिलीवरी की स्थिति देख सकते हैं?" },
  { id: "code", label: "💻 Code", text: "const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);" },
  { id: "hash", label: "🔒 Lockfile line", text: "integrity sha512-BcYH1CVJBO9ZMSHTU/IKxcCcCszD2fhP0pskv9UzNA3m4b3Z8nuCXc+==" },
];
export function TokenizationDemo() {
  const e = useEngine();
  const [id, setId] = useState("en");
  const [text, setText] = useState(LANG_SAMPLES[0].text);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const tokens = e.count(text);
  const en = e.count(LANG_SAMPLES[0].text);
  return (
    <div className="space-y-3">
      <Chips options={LANG_SAMPLES.map((s) => ({ id: s.id, label: s.label }))} value={id} onChange={(v) => { setId(v); setText(LANG_SAMPLES.find((s) => s.id === v)!.text); }} />
      <TextIn value={text} onChange={(v) => { setText(v); setId("custom"); }} rows={2} />
      <div className="rounded-xl bg-black/40 p-3 font-mono text-xs leading-6">
        {e.pieces(text).map((p, i) => (
          <span key={i} className={`rounded-sm px-[1px] ${["bg-pink-500/35", "bg-cyan-500/35", "bg-amber-400/35", "bg-violet-500/40"][i % 4]}`}>{p}</span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-black/40 px-3 py-1">{words} words</span>
        <span className="rounded-full bg-pink-500/30 px-3 py-1 font-bold">{tokens} tokens</span>
        <span className="rounded-full bg-black/40 px-3 py-1">{words ? (tokens / words).toFixed(1) : "–"} tokens per word</span>
        {id !== "en" && en > 0 && <span className="rounded-full bg-amber-500/30 px-3 py-1 font-bold">{(tokens / en).toFixed(1)}× the English version</span>}
      </div>
    </div>
  );
}

/* 2 ─ POS TAGGING → drop low-information words */
export function PosDemo() {
  const e = useEngine();
  const [text, setText] = useState(
    "Hi team, um, I just wanted to quickly say that the really important invoice from last week was not actually paid, so could you please basically check it again today?"
  );
  const terms = e.terms(text);
  const DROP = new Set(["Expression", "Determiner", "Adverb"]);
  const kept = terms.filter((t) => t.tags.includes("Negative") || t.tags.includes("Value") || !t.tags.some((g) => DROP.has(g)));
  const compressed = kept.map((t) => t.text).join(" ");
  return (
    <div className="space-y-3">
      <TextIn value={text} onChange={setText} rows={3} />
      <div className="flex flex-wrap gap-1 text-xs">
        {terms.map((t, i) => {
          const tag = mainTag(t.tags);
          const dropped = !kept.includes(t);
          return (
            <span key={i} className={`rounded px-1.5 py-0.5 ${TAG_COLOR[tag] ?? "bg-white/10"} ${dropped ? "line-through opacity-50" : ""}`} title={t.tags.join(", ")}>
              {t.text} <sub className="text-[8px] opacity-70">{tag}</sub>
            </span>
          );
        })}
      </div>
      <p className="text-[11px] text-white/55">Struck out = filler words (expressions, determiners, adverbs) — but negations like “not” and numbers are always kept.</p>
      <p className="rounded-xl bg-black/30 p-2 font-mono text-xs">{compressed}</p>
      <Saving before={e.count(text)} after={e.count(compressed)} />
    </div>
  );
}

/* 3 ─ DEPENDENCY PARSING (pre-parsed, spaCy-style labels) */
const PARSES = [
  {
    id: "s1",
    label: "Refund approved",
    text: "After the customer called twice about the delay, Sarah from the billing team finally approved the refund for order 4521.",
    rows: [
      ["After", "mark", "called"], ["the", "det", "customer"], ["customer", "nsubj", "called"], ["called", "advcl", "approved"], ["twice", "advmod", "called"],
      ["about", "prep", "called"], ["the", "det", "delay"], ["delay", "pobj", "about"], ["Sarah", "nsubj", "approved"], ["from", "prep", "Sarah"],
      ["the", "det", "team"], ["billing", "compound", "team"], ["team", "pobj", "from"], ["finally", "advmod", "approved"], ["approved", "ROOT", "—"],
      ["the", "det", "refund"], ["refund", "dobj", "approved"], ["for", "prep", "refund"], ["order", "pobj", "for"], ["4521", "nummod", "order"],
    ],
    triple: "Sarah approved refund, order 4521",
  },
  {
    id: "s2",
    label: "Order cancelled",
    text: "The customer from Chennai cancelled the premium order yesterday because delivery was late.",
    rows: [
      ["The", "det", "customer"], ["customer", "nsubj", "cancelled"], ["from", "prep", "customer"], ["Chennai", "pobj", "from"], ["cancelled", "ROOT", "—"],
      ["the", "det", "order"], ["premium", "amod", "order"], ["order", "dobj", "cancelled"], ["yesterday", "npadvmod", "cancelled"], ["because", "mark", "was"],
      ["delivery", "nsubj", "was"], ["was", "advcl", "cancelled"], ["late", "acomp", "was"],
    ],
    triple: "Chennai customer cancelled premium order: late delivery",
  },
];
const DEP_COLOR: Record<string, string> = { nsubj: "bg-sky-500/40", ROOT: "bg-pink-500/50", dobj: "bg-amber-400/40" };
export function DepDemo() {
  const e = useEngine();
  const [id, setId] = useState("s1");
  const p = PARSES.find((x) => x.id === id)!;
  return (
    <div className="space-y-3">
      <Chips options={PARSES.map((x) => ({ id: x.id, label: x.label }))} value={id} onChange={setId} />
      <p className="rounded-xl bg-black/30 p-2 text-sm">{p.text}</p>
      <div className="flex flex-wrap gap-1.5 text-xs">
        {p.rows.map(([w, dep, head], i) => (
          <span key={i} className={`rounded-lg px-2 py-1 text-center ${DEP_COLOR[dep] ?? "bg-white/10"}`}>
            <b>{w}</b>
            <span className="block text-[9px] opacity-80">{dep} → {head}</span>
          </span>
        ))}
      </div>
      <p className="text-[11px] text-white/55">Who did what to what: <span className="rounded bg-sky-500/40 px-1">subject</span> <span className="rounded bg-pink-500/50 px-1">action (root)</span> <span className="rounded bg-amber-400/40 px-1">object</span>. Pre-parsed with spaCy-style labels.</p>
      <p className="rounded-xl bg-emerald-500/15 p-2 font-mono text-xs">Stored fact: {p.triple}</p>
      <Saving before={e.count(p.text)} after={e.count(p.triple)} />
    </div>
  );
}

/* 4 ─ LEMMATIZATION → cache keys */
export function LemmaDemo() {
  const e = useEngine();
  const [a, setA] = useState("How do I get refunds for cancelled orders?");
  const [b, setB] = useState("how to get a refund for a cancelled order");
  const ka = [...new Set(contentLemmas(e, a))].sort().join(" ");
  const kb = [...new Set(contentLemmas(e, b))].sort().join(" ");
  const raw = a.trim().toLowerCase() === b.trim().toLowerCase();
  const hit = ka === kb && ka !== "";
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div><p className="text-xs font-bold">Question A (already answered)</p><TextIn value={a} onChange={setA} rows={2} /></div>
        <div><p className="text-xs font-bold">Question B (new)</p><TextIn value={b} onChange={setB} rows={2} /></div>
      </div>
      <div className="flex flex-wrap gap-1 text-xs">
        {e.terms(a).filter((t) => t.root.toLowerCase() !== t.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")).map((t, i) => (
          <span key={i} className="rounded bg-violet-500/30 px-1.5 py-0.5">{t.text.replace(/[^\p{L}\p{N}]/gu, "")} → <b>{t.root}</b></span>
        ))}
      </div>
      <div className="grid gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-xl bg-black/30 p-2">Cache key A: <code className="text-cyan-200">{ka}</code></div>
        <div className="rounded-xl bg-black/30 p-2">Cache key B: <code className="text-cyan-200">{kb}</code></div>
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div className={`rounded-xl p-3 ${raw ? "bg-emerald-500/25" : "bg-rose-500/20"}`}>Exact-text cache: <b>{raw ? "HIT ✅" : "MISS ❌ → pay for an LLM call"}</b></div>
        <div className={`rounded-xl p-3 ${hit ? "bg-emerald-500/25" : "bg-rose-500/20"}`}>Lemma cache: <b>{hit ? `HIT ✅ → 0 tokens (saves ~${e.count(b) + 150} tokens)` : "MISS ❌"}</b></div>
      </div>
    </div>
  );
}

/* 5 ─ SENTENCE BOUNDARY DETECTION → send only the relevant sentences */
const POLICY =
  "Our returns policy is simple. Items can be returned within 30 days of delivery. Refunds are issued to the original payment method within 5 business days. Electronics must be unopened to qualify for a full refund. Gift cards cannot be refunded. Shipping fees are not refundable unless the item arrived damaged. For damaged items, please upload a photo within 48 hours. Our support team is available Monday to Saturday, 9am to 6pm IST. Premium members get free return pickup from their address.";
export function SbdDemo() {
  const e = useEngine();
  const [doc, setDoc] = useState(POLICY);
  const [q, setQ] = useState("How long does a refund take?");
  const sentences = useMemo(() => (e.nlp ? e.nlp(doc).sentences().out("array") : []), [e, doc]);
  const qset = new Set(contentLemmas(e, q));
  const scored = sentences.map((s, i) => ({ s, i, score: contentLemmas(e, s).filter((w) => qset.has(w)).length }));
  const top = [...scored].sort((x, y) => y.score - x.score).filter((x) => x.score > 0).slice(0, 2).map((x) => x.i);
  const picked = scored.filter((x) => top.includes(x.i)).map((x) => x.s).join(" ");
  return (
    <div className="space-y-3">
      <TextIn value={doc} onChange={setDoc} rows={3} />
      <div className="flex items-center gap-2 text-sm">
        <span className="font-bold">User asks:</span>
        <input value={q} onChange={(ev) => setQ(ev.target.value)} className="flex-1 rounded-lg bg-black/40 px-3 py-1.5 text-sm outline-none ring-1 ring-white/20 focus:ring-pink-400" />
      </div>
      <ol className="space-y-1 text-xs">
        {scored.map((x) => (
          <li key={x.i} className={`rounded-lg px-2 py-1 ${top.includes(x.i) ? "bg-emerald-500/25 ring-1 ring-emerald-300/50" : "bg-white/5 text-white/55"}`}>
            <b className="mr-1">#{x.i + 1}</b>{x.s} {x.score > 0 && <span className="text-emerald-200">· {x.score} matching word(s)</span>}
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-white/55">{sentences.length} sentences found. Green = sent to the LLM. Real systems score with embeddings; this demo matches lemmas.</p>
      <Saving before={e.count(doc + q)} after={e.count(picked + q)} />
    </div>
  );
}

/* 6 ─ NER → structured fields + PII masking */
export function NerDemo() {
  const e = useEngine();
  const [text, setText] = useState(
    "Hi, this is Ravi Kumar from Infosys in Chennai. My order #4521 for $120 hasn't arrived. Please email me at ravi.kumar@example.com or call +91 98400 12345. Thanks, Ravi Kumar"
  );
  const out = useMemo(() => {
    if (!e.nlp) return null;
    const d = e.nlp(text, { infosys: "Organization", flipkart: "Organization", zoho: "Organization" });
    const uniq = (a: string[]) => [...new Set(a.map((x) => x.replace(/[.,!?]$/, "")))];
    return {
      people: uniq(d.people().out("array")),
      orgs: uniq(d.organizations().out("array")),
      places: uniq(d.places().out("array")),
      emails: text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [],
      phones: text.match(/\+?\d[\d\s-]{8,}\d/g) ?? [],
      orders: text.match(/#\d+/g) ?? [],
      money: text.match(/[$₹€£]\s?\d[\d,.]*/g) ?? [],
    };
  }, [e, text]);
  if (!out) return <p className="text-xs text-white/50">Loading NLP…</p>;
  let masked = text;
  const mask = (list: string[], label: string) => list.forEach((v, i) => { masked = masked.split(v).join(`[${label}${list.length > 1 ? "_" + (i + 1) : ""}]`); });
  mask(out.emails, "EMAIL"); mask(out.phones, "PHONE"); mask(out.people, "PERSON");
  const fields = JSON.stringify({ customer: out.people[0], company: out.orgs[0], city: out.places[0], order: out.orders[0], amount: out.money[0], issue: "not arrived" });
  return (
    <div className="space-y-3">
      <TextIn value={text} onChange={setText} rows={3} />
      <div className="flex flex-wrap gap-1.5 text-xs">
        {([["👤 PERSON", out.people, "bg-sky-500/35"], ["🏢 ORG", out.orgs, "bg-violet-500/40"], ["📍 PLACE", out.places, "bg-emerald-500/35"], ["📦 ORDER", out.orders, "bg-amber-400/40"], ["💰 MONEY", out.money, "bg-yellow-400/40"], ["✉️ EMAIL", out.emails, "bg-rose-500/35"], ["📞 PHONE", out.phones, "bg-rose-500/35"]] as const).flatMap(([l, vals, c]) =>
          vals.map((v) => <span key={l + v} className={`rounded px-2 py-0.5 ${c}`}>{l}: <b>{v}</b></span>)
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><p className="text-xs font-bold">🔒 Masked (safe to send)</p><p className="rounded-xl bg-black/30 p-2 font-mono text-[11px]">{masked}</p></div>
        <div><p className="text-xs font-bold">📋 Only the fields (cheapest to send)</p><p className="rounded-xl bg-black/30 p-2 font-mono text-[11px] break-all">{fields}</p></div>
      </div>
      <Saving before={e.count(text)} after={e.count(fields)} />
    </div>
  );
}

/* 7 ─ ENTITY LINKING → one ID per real-world thing */
const KB: { id: string; name: string; aliases: string[] }[] = [
  { id: "Q37156", name: "IBM", aliases: ["International Business Machines", "Big Blue", "IBM"] },
  { id: "Q2283", name: "Microsoft", aliases: ["Microsoft Corporation", "Microsoft", "MSFT"] },
  { id: "Q312", name: "Apple Inc.", aliases: ["Apple Inc.", "the Cupertino company", "AAPL"] },
  { id: "Q1352", name: "Chennai", aliases: ["Chennai", "Madras"] },
];
export function ElDemo() {
  const e = useEngine();
  const [text, setText] = useState(
    "International Business Machines signed the deal. Later, Big Blue's team in Madras met the Microsoft Corporation partners. IBM and MSFT will share the Chennai office."
  );
  const found: { alias: string; id: string; name: string }[] = [];
  let linked = text;
  for (const ent of KB)
    for (const al of ent.aliases) {
      const re = new RegExp(`\\b${al.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
      if (re.test(text)) {
        found.push({ alias: al, id: ent.id, name: ent.name });
        linked = linked.replace(re, ent.name);
      }
    }
  const groups = KB.map((k) => ({ ...k, hits: found.filter((f) => f.id === k.id).map((f) => f.alias) })).filter((g) => g.hits.length);
  return (
    <div className="space-y-3">
      <TextIn value={text} onChange={setText} rows={3} />
      <div className="grid gap-2 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.id} className="rounded-xl bg-black/30 p-2 text-xs">
            <b className="text-yellow-200">{g.name}</b> <code className="text-cyan-200">wikidata:{g.id}</code>
            <p className="mt-1 text-white/70">{g.hits.length} different names → 1 ID: {g.hits.map((h) => `“${h}”`).join(", ")}</p>
          </div>
        ))}
      </div>
      <p className="text-xs"><b>Linked text:</b> <span className="text-white/80">{linked}</span></p>
      <p className="text-[11px] text-white/55">Mini knowledge base for the demo; real systems link to Wikidata or your own customer/product catalogue.</p>
      <Saving before={e.count(text)} after={e.count(linked)} />
    </div>
  );
}

/* 8 ─ SIMILARITY → semantic cache (and its trap) */
const PAIRS = [
  { id: "same", label: "Same meaning", a: "How can I track my parcel?", b: "Where can I track my parcel status?" },
  { id: "trap", label: "⚠️ Trap: opposite meaning", a: "Can I cancel my order?", b: "Can I not cancel my order?" },
  { id: "diff", label: "Different", a: "How can I track my parcel?", b: "Do you sell gift cards?" },
];
export function SimDemo() {
  const e = useEngine();
  const [id, setId] = useState("same");
  const [a, setA] = useState(PAIRS[0].a);
  const [b, setB] = useState(PAIRS[0].b);
  const [th, setTh] = useState(75);
  const keep = (t: string) => e.terms(t).map((x) => x.root.toLowerCase().replace(/[^a-z0-9]/g, "")).filter((w) => w && !["a", "an", "the", "i", "my", "can", "do", "you", "how", "where", "what", "when", "is", "be"].includes(w));
  const va = keep(a), vb = keep(b);
  const vocab = [...new Set([...va, ...vb])];
  const vec = (v: string[]) => vocab.map((w) => v.filter((x) => x === w).length);
  const x = vec(va), y = vec(vb);
  const dot = x.reduce((s, xi, i) => s + xi * y[i], 0);
  const norm = Math.sqrt(x.reduce((s, v) => s + v * v, 0)) * Math.sqrt(y.reduce((s, v) => s + v * v, 0));
  const sim = norm ? Math.round((dot / norm) * 100) : 0;
  const hit = sim >= th;
  return (
    <div className="space-y-3">
      <Chips options={PAIRS.map((p) => ({ id: p.id, label: p.label }))} value={id} onChange={(v) => { setId(v); const p = PAIRS.find((q) => q.id === v)!; setA(p.a); setB(p.b); }} />
      <div className="grid gap-2 sm:grid-cols-2">
        <div><p className="text-xs font-bold">Cached question</p><TextIn value={a} onChange={setA} rows={2} /></div>
        <div><p className="text-xs font-bold">New question</p><TextIn value={b} onChange={setB} rows={2} /></div>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="h-4 rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${sim}%` }} /></div>
        </div>
        <span className="w-16 text-right font-mono text-2xl font-black text-yellow-200">{sim}%</span>
      </div>
      <label className="flex items-center gap-2 text-xs">Reuse the cached answer when similarity ≥ <b>{th}%</b>
        <input type="range" min={40} max={100} value={th} onChange={(ev) => setTh(Number(ev.target.value))} className="flex-1 accent-pink-500" />
      </label>
      <div className={`rounded-xl p-3 text-sm ${hit ? (id === "trap" ? "bg-rose-500/25" : "bg-emerald-500/25") : "bg-white/10"}`}>
        {hit ? (id === "trap" ? "Cache HIT — 0 tokens, but the WRONG answer: “not” flips the meaning. Raise the threshold or add a negation check." : "Cache HIT ✅ — reuse the answer, 0 tokens.") : "Cache MISS — call the LLM."}
      </div>
      <p className="text-[11px] text-white/55">Demo uses word-count vectors over lemmas. Production semantic caches (GPTCache) use embeddings — same idea, better at synonyms, same trap.</p>
    </div>
  );
}

/* 9 ─ TEXT CLASSIFICATION → route + load only the tools you need */
const INTENTS: { id: string; label: string; words: string[]; tools: number }[] = [
  { id: "billing", label: "💳 Billing", words: ["refund", "invoice", "charge", "payment", "bill", "price", "pay"], tools: 4 },
  { id: "delivery", label: "🚚 Delivery", words: ["order", "parcel", "deliver", "delivery", "track", "arrive", "ship", "late"], tools: 3 },
  { id: "account", label: "🔑 Account", words: ["password", "login", "account", "email", "sign", "otp"], tools: 3 },
  { id: "tech", label: "🛠️ Technical", words: ["error", "crash", "bug", "app", "api", "slow", "500"], tools: 6 },
];
const ALL_TOOLS = 16;
const TOOL_TOKENS = 180;
export function ClassifyDemo() {
  const e = useEngine();
  const [text, setText] = useState("My parcel was supposed to arrive on Monday but tracking still says shipped.");
  const lem = contentLemmas(e, text);
  const scores = INTENTS.map((it) => ({ ...it, score: lem.filter((w) => it.words.includes(w)).length }));
  const best = [...scores].sort((a, b) => b.score - a.score)[0];
  const intent = best && best.score > 0 ? best : null;
  const complex = e.count(text) > 60 || /why|explain|compare|design|strategy/i.test(text);
  return (
    <div className="space-y-3">
      <Chips
        options={[
          { id: "a", label: "🚚 Parcel late" },
          { id: "b", label: "💳 Double charge" },
          { id: "c", label: "🔑 Can't log in" },
          { id: "d", label: "🛠️ App crash" },
        ]}
        value="x"
        onChange={(v) =>
          setText(
            ({
              a: "My parcel was supposed to arrive on Monday but tracking still says shipped.",
              b: "I was charged twice for the same invoice, please refund one payment.",
              c: "I forgot my password and the OTP email never comes.",
              d: "The app shows error 500 and crashes when I open my cart.",
            } as Record<string, string>)[v]
          )
        }
      />
      <TextIn value={text} onChange={setText} rows={2} />
      <div className="grid gap-2 sm:grid-cols-4">
        {scores.map((s) => (
          <div key={s.id} className={`rounded-xl p-2 text-center text-xs ${intent?.id === s.id ? "bg-emerald-500/30 ring-1 ring-emerald-300" : "bg-black/30"}`}>
            {s.label}<div className="font-mono text-lg font-black">{s.score}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-black/30 p-3">Route to: <b>{complex ? "🏋️ strong model" : "🪶 small model"}</b> <span className="text-xs text-white/60">({complex ? "long or open-ended" : "short, routine"})</span></div>
        <div className="rounded-xl bg-black/30 p-3">Load tools: <b>{intent ? `${intent.tools} ${intent.label} tools` : `all ${ALL_TOOLS}`}</b> instead of {ALL_TOOLS}</div>
      </div>
      <Saving before={ALL_TOOLS * TOOL_TOKENS} after={(intent ? intent.tools : ALL_TOOLS) * TOOL_TOKENS} label="tool-definition tokens per request" />
      <p className="text-[11px] text-white/55">Demo: keyword rules over lemmas, ~{TOOL_TOKENS} tokens per tool definition (example). In production: a tiny trained classifier or a small LLM — never the big one.</p>
    </div>
  );
}

/* 10 ─ RULE-BASED MATCHING → answer without the LLM */
const RULES: { name: string; test: (t: string, e: ReturnType<typeof useEngine>) => string | null; answer: (m: string) => string }[] = [
  { name: "Password reset", test: (t, e) => (e.nlp?.(t).match("(reset|forgot|change) [my]? password").found ? "password reset" : null), answer: () => "Use “Forgot password” on the login page; the link is valid for 30 minutes." },
  { name: "Order status", test: (t) => t.match(/(?:order\s*)?#?(\d{4,})/i)?.[1] ?? null, answer: (m) => `Order #${m}: looked up in the database → “Out for delivery”.` },
  { name: "Opening hours", test: (t, e) => (e.nlp?.(t).match("(when|what time|hours) * (open|close|support|available)").found ? "hours" : null), answer: () => "Support: Monday–Saturday, 9am–6pm IST." },
];
export function RuleDemo() {
  const e = useEngine();
  const [text, setText] = useState("Where is order 4521?");
  const hit = RULES.map((r) => ({ r, m: r.test(text, e) })).find((x) => x.m);
  const llm = e.count(text) + 900;
  return (
    <div className="space-y-3">
      <Chips
        options={[{ id: "a", label: "Where is order 4521?" }, { id: "b", label: "I forgot my password" }, { id: "c", label: "What time does support open?" }, { id: "d", label: "Which laptop suits a video editor?" }]}
        value="x"
        onChange={(v) => setText(({ a: "Where is order 4521?", b: "I forgot my password", c: "What time does support open?", d: "Which laptop suits a video editor?" } as Record<string, string>)[v])}
      />
      <TextIn value={text} onChange={setText} rows={1} />
      <div className="grid gap-1 text-xs sm:grid-cols-3">
        {RULES.map((r) => (
          <div key={r.name} className={`rounded-lg p-2 ${hit?.r === r ? "bg-emerald-500/30 ring-1 ring-emerald-300" : "bg-black/30 text-white/60"}`}>Rule: {r.name}</div>
        ))}
      </div>
      <div className={`rounded-xl p-3 text-sm ${hit ? "bg-emerald-500/20" : "bg-amber-500/20"}`}>
        {hit ? <>✅ Answered by a rule: <b>{hit.r.answer(hit.m!)}</b></> : <>No rule matched → send to the LLM (system prompt + question ≈ {llm} tokens).</>}
      </div>
      <Saving before={llm} after={hit ? 0 : llm} label="LLM tokens for this message" />
    </div>
  );
}

/* 11 ─ TRAINING → shorter prompts forever */
export function TrainingDemo() {
  const [instr, setInstr] = useState(600);
  const [shots, setShots] = useState(8);
  const [shotTok, setShotTok] = useState(120);
  const [perDay, setPerDay] = useState(50000);
  const [shortPrompt, setShortPrompt] = useState(40);
  const fewShot = instr + shots * shotTok;
  const monthBefore = fewShot * perDay * 30;
  const monthAfter = shortPrompt * perDay * 30;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-2 rounded-xl bg-black/30 p-3">
        <p className="text-sm font-bold">⬜ Prompting a general model</p>
        <S label="Instruction tokens" v={instr} set={setInstr} max={3000} step={50} />
        <S label="Few-shot examples" v={shots} set={setShots} max={30} step={1} />
        <S label="Tokens per example" v={shotTok} set={setShotTok} max={500} step={10} />
        <S label="Requests per day" v={perDay} set={setPerDay} max={200000} step={5000} />
      </div>
      <div className="space-y-2 rounded-xl bg-black/30 p-3">
        <p className="text-sm font-bold">✨ A model trained on your task</p>
        <S label="Prompt tokens (just the input)" v={shortPrompt} set={setShortPrompt} max={500} step={10} />
        <p className="text-xs text-white/65">The instructions and examples are learned into the weights, so you stop sending them with every request. Costs: training data, a training run, and evaluation.</p>
      </div>
      <div className="md:col-span-2">
        <Saving before={monthBefore} after={monthAfter} label="input tokens per month (overhead only)" />
      </div>
    </div>
  );
}

function S({ label, v, set, max, step }: { label: string; v: number; set: (n: number) => void; max: number; step: number }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between"><span>{label}</span><b className="font-mono text-yellow-200">{v.toLocaleString()}</b></span>
      <input type="range" min={0} max={max} step={step} value={v} onChange={(ev) => set(Number(ev.target.value))} className="w-full accent-pink-500" />
    </label>
  );
}

/* 12 ─ SERIALIZATION → the format is part of the bill */
const ORDERS = Array.from({ length: 12 }, (_, i) => ({ id: 1001 + i, customer: ["Asha", "Ravi", "Meena", "John"][i % 4], city: ["Chennai", "Pune", "Delhi", "Mumbai"][i % 4], status: ["shipped", "pending", "delivered"][i % 3], total: 250 + i * 37 }));
export function SerialDemo() {
  const e = useEngine();
  const formats = useMemo(() => {
    const csv = ["id,customer,city,status,total", ...ORDERS.map((o) => `${o.id},${o.customer},${o.city},${o.status},${o.total}`)].join("\n");
    return [
      { name: "JSON (pretty)", text: JSON.stringify({ orders: ORDERS }, null, 2) },
      { name: "JSON (minified)", text: JSON.stringify({ orders: ORDERS }) },
      { name: "TOON", text: toToon({ orders: ORDERS }) },
      { name: "CSV", text: csv },
    ];
  }, []);
  const [show, setShow] = useState("TOON");
  const counts = formats.map((f) => ({ ...f, n: e.count(f.text) }));
  const max = Math.max(...counts.map((c) => c.n), 1);
  return (
    <div className="space-y-3">
      <p className="text-xs text-white/65">The same 12 orders, serialized four ways:</p>
      <div className="space-y-2">
        {counts.map((c) => (
          <button key={c.name} onClick={() => setShow(c.name)} className="block w-full text-left">
            <div className="flex justify-between text-xs"><span className={show === c.name ? "font-black text-yellow-200" : ""}>{c.name}</span><span className="font-mono">{c.n} tokens</span></div>
            <div className="mt-0.5 h-3 rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-pink-500" style={{ width: `${(c.n / max) * 100}%` }} /></div>
          </button>
        ))}
      </div>
      <pre className="max-h-48 overflow-auto rounded-xl bg-black/40 p-3 text-[11px]">{counts.find((c) => c.name === show)?.text}</pre>
      <Saving before={counts[0].n} after={Math.min(...counts.map((c) => c.n))} label="tokens (pretty JSON → smallest format)" />
    </div>
  );
}
