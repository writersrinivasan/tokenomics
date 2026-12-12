// List prices in USD per 1M tokens [input, output]. Anthropic prices are from Anthropic's model table
// (Nov 2026). Groq and OpenAI figures are examples — check each provider's pricing page before quoting.
export const PRICES: Record<string, [number, number]> = {
  "anthropic:claude-haiku-5-5": [0.1, 0.5],
  "anthropic:claude-sonnet-5-5": [2, 10],
  "anthropic:claude-opus-5-5": [4, 20],
  "anthropic:claude-fable-5-2": [8, 40],
  "groq:llama-3.1-8b-instant": [0.05, 0.08],
  "groq:llama-3.3-70b-versatile": [0.59, 0.79],
  "openai:gpt-5-mini": [0.25, 2],
  "openai:gpt-5": [1.25, 10],
};

/** Cost in USD, or null when we don't have a price for this model. */
export function costUSD(spec: string, input: number, output: number): number | null {
  const key = spec.includes(":") ? spec : `groq:${spec}`;
  const p = PRICES[key];
  if (!p) return null;
  return (input * p[0] + output * p[1]) / 1_000_000;
}

export function fmtUSD(n: number | null): string {
  if (n == null) return "price n/a";
  if (n === 0) return "$0";
  if (n < 0.0001) return "<$0.0001";
  return `$${n.toFixed(4)}`;
}
