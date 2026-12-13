"use client";

import { createContext, useContext, useEffect, useState } from "react";

// Loads two things lazily, only on the "How LLMs think" page:
//  - js-tiktoken o200k (the tokenizer family GPT-4o-class models use) for exact token counts
//  - compromise, a small MIT-licensed NLP library, for real POS tags, lemmas, sentences, entities and matching.
// Everything runs in the browser: no API key, no tokens spent.

type Term = { text: string; normal: string; root: string; tags: string[]; pre: string; post: string };
type Doc = {
  compute: (what: string) => Doc;
  json: (opts?: unknown) => { text: string; terms: { text: string; normal: string; root?: string; tags: string[]; pre: string; post: string }[] }[];
  sentences: () => Doc;
  people: () => Doc;
  places: () => Doc;
  organizations: () => Doc;
  match: (pattern: string) => Doc;
  out: (fmt: string) => string[];
  found: boolean;
};
type Nlp = (text: string, lexicon?: Record<string, string>) => Doc;

export type Engine = {
  ready: boolean;
  count: (text: string) => number;
  pieces: (text: string, max?: number) => string[];
  nlp: Nlp | null;
  terms: (text: string) => Term[];
};

// A few names compromise doesn't know, so the NER demo recognises them.
export const LEXICON: Record<string, string> = {
  infosys: "Organization",
  zoho: "Organization",
  "acme corp": "Organization",
  swiggy: "Organization",
  flipkart: "Organization",
};

const Ctx = createContext<Engine>({ ready: false, count: () => 0, pieces: () => [], nlp: null, terms: () => [] });
export const useEngine = () => useContext(Ctx);

export function EngineProvider({ children }: { children: React.ReactNode }) {
  const [enc, setEnc] = useState<{ encode: (t: string) => number[]; decode: (ids: number[]) => string } | null>(null);
  const [nlp, setNlp] = useState<Nlp | null>(null);

  useEffect(() => {
    Promise.all([import("js-tiktoken/lite"), import("js-tiktoken/ranks/o200k_base")]).then(([lite, ranks]) =>
      setEnc(new lite.Tiktoken(ranks.default))
    );
    import("compromise").then((m) => setNlp(() => m.default as unknown as Nlp));
  }, []);

  const engine: Engine = {
    ready: !!enc && !!nlp,
    count: (t) => (enc ? enc.encode(t).length : 0),
    pieces: (t, max = 400) => (enc ? enc.encode(t).slice(0, max).map((id) => enc.decode([id])) : []),
    nlp,
    terms: (t) => {
      if (!nlp) return [];
      const d = nlp(t, LEXICON);
      d.compute("root");
      return d
        .json({ terms: { normal: true, root: true } })
        .flatMap((s) => s.terms)
        .map((x) => ({ text: x.text, normal: x.normal, root: x.root || x.normal, tags: x.tags, pre: x.pre, post: x.post }));
    },
  };
  return <Ctx.Provider value={engine}>{children}</Ctx.Provider>;
}

/** "1,264 → 415 tokens (−67%)" */
export function Saving({ before, after, label = "tokens" }: { before: number; after: number; label?: string }) {
  const pct = before > 0 ? Math.round((1 - after / before) * 100) : 0;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-black/30 p-3 text-sm">
      <span className="font-mono text-lg font-black">{before.toLocaleString()}</span>
      <span className="text-white/50">→</span>
      <span className="font-mono text-lg font-black text-yellow-200">{after.toLocaleString()}</span>
      <span className="text-white/70">{label}</span>
      <span className={`ml-auto rounded-full px-2.5 py-0.5 font-mono font-black ${pct > 0 ? "bg-emerald-500/30 text-emerald-100" : "bg-white/10"}`}>
        {pct > 0 ? `−${pct}%` : pct < 0 ? `+${-pct}%` : "0%"}
      </span>
    </div>
  );
}

export function TextIn({ value, onChange, rows = 4 }: { value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={rows}
      className="w-full rounded-xl bg-black/40 p-3 font-mono text-xs outline-none ring-1 ring-white/20 focus:ring-pink-400"
    />
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${value === o.id ? "bg-white/25" : "bg-white/10 hover:bg-white/20"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const STOP = new Set(
  "a an the to of for in on at by with from and or but is are was were be been being am do does did i you he she it we they me my your our their this that these those how what can could would should will just please hi hello".split(" ")
);

/** Content lemmas: lower-case roots without stop-words or punctuation. */
export function contentLemmas(e: Engine, text: string) {
  return e
    .terms(text)
    .map((t) => t.root.toLowerCase().replace(/[^a-z0-9#]/g, ""))
    .filter((w) => w && !STOP.has(w));
}
