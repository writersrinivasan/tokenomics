// A realistic, messy coding-agent session for Module 4. Paste your own instead.
export const LONG_SESSION = `USER: hey, can you help me with the checkout bug? customers with big carts are complaining
AGENT: Sure! Could you tell me more about the problem? What happens exactly?
USER: checkout times out when the cart has more than 50 items. spinner for 30s then error 504
AGENT: Thanks. Let me look at the checkout code. I'll search the repository for "checkout".
AGENT: [tool: search "checkout"] Found 37 matches in 14 files: src/cart/checkout.ts, src/cart/checkout.test.ts, src/cart/price.ts, src/api/routes/checkout.ts, docs/checkout.md, CHANGELOG.md, ... (31 more)
AGENT: [tool: read src/cart/checkout.ts] (212 lines) ... export async function checkout(cart, db) { const total = await priceCart(cart, db); ... }
AGENT: [tool: read src/cart/price.ts] (96 lines) ... for (const item of cart.items) { const row = await db.query("SELECT price FROM products WHERE id = $1", [item.productId]) ... }
AGENT: I see the issue. priceCart runs one SQL query per item. With 50+ items that's 50+ round trips. That's the classic N+1 query problem.
USER: oh nice. can we also look at why the logs are so noisy? there are tons of deprecation warnings
AGENT: [tool: run "npm test"]
  PASS src/cart/total.test.ts (2.184 s)
  PASS src/cart/tax.test.ts (1.902 s)
  console.warn: Deprecated: use priceCartV2 (printed 214 times)
  FAIL src/cart/checkout.test.ts › applies discount for 50+ items — Expected: 4500 Received: 5000
  ... 1,900 more lines of output ...
AGENT: The deprecation warnings come from priceCart being marked deprecated in favour of priceCartV2, but priceCartV2 doesn't exist yet. Separately, there's a failing test: the 10% bulk discount for 50+ items isn't applied.
USER: ok forget the warnings for now, that's a separate ticket. focus on the timeout and the failing test.
AGENT: Got it. Option A: cache prices in memory. Option B: one batched query with WHERE id = ANY($1). Option C: denormalise price into the cart table.
USER: no caching, prices change during sales. and we can't change the schema this sprint.
AGENT: Then option B: a single batched query. I'll write priceCartV2 that does one query for all product ids.
AGENT: [tool: edit src/cart/price.ts] added priceCartV2(cart, db): collects ids, runs SELECT id, price FROM products WHERE id = ANY($1), builds a Map, sums price * quantity.
AGENT: [tool: run "npm test -- src/cart"] PASS total.test.ts, PASS tax.test.ts, FAIL checkout.test.ts › applies discount for 50+ items — Expected 4500 Received 5000
AGENT: The batching works but the discount test still fails. The discount is applied in applyDiscounts() in src/cart/discounts.ts, but checkout.ts calls priceCart (old) not priceCartV2, and never calls applyDiscounts for bulk orders.
USER: wait, should the discount be 10% or 15%? let me check... ok product says 10% for 50+ items, confirmed in JIRA SHOP-482.
AGENT: Great, 10% it is. I tried calling applyDiscounts inside priceCartV2 but that double-applied the coupon discount in tax.test.ts, so I reverted that.
AGENT: [tool: revert src/cart/price.ts partial]
USER: ok cool. it's getting late, I need to stop. thanks!
AGENT: You're welcome! To summarise where we are: priceCartV2 is written and batched, but checkout.ts still uses the old function and the 50+ discount test still fails.`;
