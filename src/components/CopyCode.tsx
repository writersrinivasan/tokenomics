"use client";

import { useState } from "react";

/** A code block with a Copy button — every command in the manuals and labs uses it. */
export default function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="group relative mt-2">
      <pre className="overflow-x-auto rounded-xl bg-black/55 p-3 pr-16 font-mono text-xs leading-relaxed text-emerald-100 ring-1 ring-white/10">
        {code}
      </pre>
      <button
        onClick={() => {
          navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="absolute right-2 top-2 rounded-md bg-white/15 px-2 py-1 text-[10px] font-bold hover:bg-white/25"
      >
        {copied ? "✓ copied" : "Copy"}
      </button>
    </div>
  );
}
