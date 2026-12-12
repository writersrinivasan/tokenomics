// LAB 1 — Token basics.
// A token is roughly 4 characters of English text. This is an *estimate*:
// the real count comes back from Groq in `usage_metadata` after each call.
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

// Normalise a prompt so trivial differences (spaces, case) still hit the cache.
export function normalise(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export type Usage = {
  node: string;
  model: string;
  input: number;
  output: number;
};

export function totalTokens(usage: Usage[]): number {
  return usage.reduce((sum, u) => sum + u.input + u.output, 0);
}
