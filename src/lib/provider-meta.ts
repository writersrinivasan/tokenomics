// Client-safe provider metadata (no SDK imports here, so it can ship to the browser).
export const PROVIDERS = ["groq", "openai", "anthropic"] as const;
export type Provider = (typeof PROVIDERS)[number];
export type Keys = Partial<Record<Provider, string>>;

export const KEY_HEADER: Record<Provider, string> = {
  groq: "x-groq-key",
  openai: "x-openai-key",
  anthropic: "x-anthropic-key",
};

export const PROVIDER_INFO: Record<
  Provider,
  { label: string; emoji: string; keyUrl: string; prefix: string; color: string; small: string; strong: string; defaults: string[] }
> = {
  groq: {
    label: "Groq",
    emoji: "⚡",
    keyUrl: "https://console.groq.com/keys",
    prefix: "gsk_",
    color: "from-orange-400 to-rose-500",
    small: "llama-3.1-8b-instant",
    strong: "llama-3.3-70b-versatile",
    defaults: ["llama-3.1-8b-instant", "llama-3.3-70b-versatile"],
  },
  openai: {
    label: "OpenAI",
    emoji: "🟢",
    keyUrl: "https://platform.openai.com/api-keys",
    prefix: "sk-",
    color: "from-emerald-400 to-teal-600",
    small: "gpt-5-mini",
    strong: "gpt-5",
    defaults: ["gpt-5-mini", "gpt-5"],
  },
  anthropic: {
    label: "Anthropic",
    emoji: "✳️",
    keyUrl: "https://platform.claude.com/settings/keys",
    prefix: "sk-ant-",
    color: "from-amber-300 to-orange-600",
    small: "claude-haiku-5-5",
    strong: "claude-opus-5-5",
    defaults: ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"],
  },
};

export const specLabel = (spec: string) => {
  const [p, ...rest] = spec.split(":");
  const info = PROVIDER_INFO[p as Provider];
  return info ? `${info.emoji} ${rest.join(":")}` : spec;
};
