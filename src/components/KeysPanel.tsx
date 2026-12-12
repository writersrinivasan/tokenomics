"use client";

import { useState } from "react";
import { PROVIDERS, PROVIDER_INFO, type Provider } from "@/lib/provider-meta";
import type { useKeys } from "@/lib/useKeys";

type K = ReturnType<typeof useKeys>;

/** Step 1 on every run-time page: bring your own keys for Groq, OpenAI and Anthropic. */
export default function KeysPanel({ k, compact = false }: { k: K; compact?: boolean }) {
  return (
    <div className={`grid gap-3 ${compact ? "" : "md:grid-cols-3"}`}>
      {PROVIDERS.map((p) => (
        <KeyRow key={p} p={p} k={k} />
      ))}
    </div>
  );
}

function KeyRow({ p, k }: { p: Provider; k: K }) {
  const info = PROVIDER_INFO[p];
  const [show, setShow] = useState(false);
  const value = k.keys[p] ?? "";
  const st = k.status[p];
  return (
    <div className="rounded-xl bg-black/30 p-3 ring-1 ring-white/10">
      <div className="flex items-center justify-between">
        <span className={`rounded-full bg-gradient-to-r ${info.color} px-2.5 py-0.5 text-xs font-black text-black`}>
          {info.emoji} {info.label}
        </span>
        <a href={info.keyUrl} target="_blank" rel="noreferrer" className="text-[11px] text-white/60 underline">
          get a key ↗
        </a>
      </div>
      <div className="mt-2 flex gap-1.5">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => k.setKey(p, e.target.value)}
          placeholder={`${info.prefix}...`}
          autoComplete="off"
          className="w-full rounded-lg bg-black/40 px-2.5 py-1.5 text-sm outline-none ring-1 ring-white/20 focus:ring-pink-400"
        />
        <button onClick={() => setShow(!show)} className="rounded-lg bg-white/10 px-2 text-xs" title="Show/hide">
          {show ? "🙈" : "👁️"}
        </button>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        <button
          onClick={() => k.test(p)}
          disabled={!value || st === "checking"}
          className="rounded-md bg-gradient-to-r from-emerald-400 to-cyan-500 px-2.5 py-1 font-bold text-black disabled:opacity-40"
        >
          {st === "checking" ? "Testing…" : "Test"}
        </button>
        {st === "ok" && <span className="text-emerald-300">✓ {k.live[p]?.length ?? 0} models</span>}
        {st === "bad" && <span className="truncate text-rose-300">✗ {k.errors[p]}</span>}
        {st === "idle" && value && <span className="text-white/50">saved in this browser</span>}
        {!value && <span className="text-white/40">optional</span>}
        {value && (
          <button onClick={() => k.setKey(p, "")} className="ml-auto text-white/40 underline">
            forget
          </button>
        )}
      </div>
    </div>
  );
}

/** Grouped model dropdown: "provider:model" values for providers that have a key. */
export function ModelPicker({
  label,
  hint,
  value,
  onChange,
  k,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  k: K;
}) {
  const all = k.specs.flatMap((g) => g.models);
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      {hint && <span className="block text-[11px] text-white/55">{hint}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg bg-black/40 px-3 py-2 text-sm ring-1 ring-white/20"
      >
        {!all.includes(value) && <option value={value}>{value} (add this provider&apos;s key)</option>}
        {k.specs.map((g) => (
          <optgroup key={g.provider} label={`${PROVIDER_INFO[g.provider].emoji} ${PROVIDER_INFO[g.provider].label}`}>
            {g.models.map((m) => (
              <option key={m} value={m}>
                {m.slice(g.provider.length + 1)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
