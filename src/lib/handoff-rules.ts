// Shared by the server (to check the note) and the page (to show the same checklist live).
export const REQUIRED_SECTIONS = ["Goal", "Current state", "Decisions", "Next step"] as const;
export const MAX_WORDS = 250;
export const MAX_ATTEMPTS = 2;

export type CheckItem = { label: string; ok: boolean; detail?: string };

export function checkNote(note: string): CheckItem[] {
  const lower = note.toLowerCase();
  const words = note.split(/\s+/).filter(Boolean).length;
  return [
    ...REQUIRED_SECTIONS.map((h) => ({ label: `Has a “${h}” section`, ok: lower.includes(`## ${h.toLowerCase()}`) })),
    { label: `Under ${MAX_WORDS} words`, ok: words > 0 && words <= MAX_WORDS, detail: `${words} words` },
  ];
}

/** Split a markdown note into its "## Heading" sections. */
export function splitSections(note: string): { heading: string; body: string }[] {
  const parts = note.split(/^##\s+/m).filter((p) => p.trim());
  return parts.map((p) => {
    const [first, ...rest] = p.split("\n");
    return { heading: first.replace(/[—-].*$/, "").trim(), body: rest.join("\n").trim() };
  });
}
