# AGENTS.md

- TypeScript strict, Node 24. No new dependencies without asking.
- Test: `npm run exercises` (exercises) · `npm run lint && npm run build` (app).
- Money is integer cents. Never use floats for stored prices.
- Prices change during sales: never cache prices.
- Before a change touching 3+ files, write a short plan and wait for approval.
- API details: read the source, not this file.
