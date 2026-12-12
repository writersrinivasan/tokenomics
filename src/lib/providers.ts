import { ChatGroq } from "@langchain/groq";
import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

// ─────────────────────────────────────────────────────────────
// BYOK for three providers. The browser sends each key in its own header on every request;
// the server uses it for that request only and never stores or logs it.
// A "model spec" is "provider:model", e.g. "anthropic:claude-haiku-5-5".
// ─────────────────────────────────────────────────────────────
import { PROVIDERS, KEY_HEADER, type Provider, type Keys } from "./provider-meta";
export { PROVIDERS, KEY_HEADER, type Provider, type Keys };

export function keysFromRequest(req: Request): Keys {
  const keys: Keys = {};
  for (const p of PROVIDERS) {
    const v = req.headers.get(KEY_HEADER[p])?.trim();
    if (v) keys[p] = v;
  }
  return keys;
}

export function parseSpec(spec: string): { provider: Provider; model: string } {
  const i = spec.indexOf(":");
  const head = i > 0 ? spec.slice(0, i) : "";
  if ((PROVIDERS as readonly string[]).includes(head)) {
    return { provider: head as Provider, model: spec.slice(i + 1) };
  }
  return { provider: "groq", model: spec }; // bare model names are treated as Groq
}

/** Build a LangChain chat model for a spec, using the matching user key. */
export function chatModel(spec: string, keys: Keys, opts: { deterministic?: boolean } = {}): BaseChatModel {
  const { provider, model } = parseSpec(spec);
  const apiKey = keys[provider];
  if (!apiKey) {
    throw new Error(`No ${provider} API key. Add it in step 1 (🔑 Keys) to use ${model}.`);
  }
  switch (provider) {
    case "groq":
      return new ChatGroq({ apiKey, model, temperature: opts.deterministic ? 0 : 0.3 });
    case "openai":
      // Newer OpenAI reasoning models reject custom temperature, so we leave it at the default.
      return new ChatOpenAI({ apiKey, model });
    case "anthropic":
      // Current Claude models reject custom sampling params; adaptive thinking is on by default.
      return new ChatAnthropic({ apiKey, model, maxTokens: 4096 });
  }
}

/** Which providers a set of specs needs — used for cache keys and error messages. */
export function providersFor(specs: string[]): Provider[] {
  return [...new Set(specs.map((s) => parseSpec(s).provider))];
}
