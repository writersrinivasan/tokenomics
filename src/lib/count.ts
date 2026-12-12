import { Tiktoken } from "js-tiktoken/lite";
import o200k from "js-tiktoken/ranks/o200k_base";

// Server-side token counter (o200k_base). Each provider has its own tokenizer, so treat
// this as a consistent yardstick for before/after comparisons; billed counts come from the API.
let enc: Tiktoken | null = null;
export function countTokens(text: string): number {
  if (!text) return 0;
  enc ??= new Tiktoken(o200k);
  return enc.encode(text).length;
}
