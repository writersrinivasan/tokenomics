import { encode } from "@toon-format/toon";

// Find JSON inside a prompt and re-encode it as TOON (Token-Oriented Object Notation).
// Returns null when there is no JSON worth converting.
export function toonify(text: string): { text: string; blocks: number } | null {
  let blocks = 0;

  // 1) ```json fenced blocks
  let out = text.replace(/```json\s*\n([\s\S]*?)```/g, (whole, body: string) => {
    try {
      const enc = encode(JSON.parse(body));
      if (enc.length >= body.length) return whole;
      blocks++;
      return "```toon\n" + enc + "\n```";
    } catch {
      return whole;
    }
  });

  // 2) one bare JSON object/array in the prompt (from the first { or [ to the last } or ])
  if (blocks === 0) {
    const starts = [out.indexOf("{"), out.indexOf("[")].filter((i) => i >= 0);
    const end = Math.max(out.lastIndexOf("}"), out.lastIndexOf("]"));
    if (starts.length && end > Math.min(...starts)) {
      const start = Math.min(...starts);
      const body = out.slice(start, end + 1);
      try {
        const enc = encode(JSON.parse(body));
        if (enc.length < body.length) {
          out = out.slice(0, start) + "\n```toon\n" + enc + "\n```\n" + out.slice(end + 1);
          blocks++;
        }
      } catch {
        /* not JSON */
      }
    }
  }
  return blocks ? { text: out, blocks } : null;
}
