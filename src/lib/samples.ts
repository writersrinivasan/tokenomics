// MODULE 1 — Same idea, very different token bills. Paste these into the tokenizer.
export const SAMPLES: { id: string; label: string; text: string }[] = [
  {
    id: "prose",
    label: "📝 English prose",
    text: `The checkout service times out when the cart has more than fifty items. Users see a spinner for thirty seconds and then an error. We think the price lookup runs once per item instead of once per cart. Please find the slow query and propose a fix with a test.`,
  },
  {
    id: "code",
    label: "🧩 TypeScript",
    text: `export async function priceCart(cart: Cart, db: Db): Promise<number> {
  let total = 0;
  for (const item of cart.items) {
    const row = await db.query("SELECT price FROM products WHERE id = $1", [item.productId]);
    total += row.price * item.quantity;
  }
  return Math.round(total * 100) / 100;
}`,
  },
  {
    id: "lock",
    label: "🔒 package-lock.json",
    text: `"node_modules/@babel/code-frame": {
      "version": "7.24.7",
      "resolved": "https://registry.npmjs.org/@babel/code-frame/-/code-frame-7.24.7.tgz",
      "integrity": "sha512-BcYH1CVJBO9tvyIZ2jVeXgSIMvGZ2FDRvDdOIVQyuklNKSsx+eppDEBq/g47Ayw+RGNFQ8n8ARu7CMvM7yS4Ow==",
      "dev": true,
      "dependencies": { "@babel/highlight": "^7.24.7", "picocolors": "^1.0.0" },
      "engines": { "node": ">=6.9.0" }
    },
    "node_modules/@babel/compat-data": {
      "version": "7.25.2",
      "resolved": "https://registry.npmjs.org/@babel/compat-data/-/compat-data-7.25.2.tgz",
      "integrity": "sha512-bYcppcpKBvX4znYaPEeFau03bp89ShqNMLs+rmdptMw+heSZh9+z84d2YG+K7cYLbWwzdjtDoW/uqZmPjulClQ==",
      "dev": true,
      "engines": { "node": ">=6.9.0" }
    },`,
  },
  {
    id: "log",
    label: "🪵 Test log",
    text: `2026-12-12T09:14:02.118Z INFO  [jest-worker-3] PASS src/cart/total.test.ts (2.184 s)
2026-12-12T09:14:02.341Z INFO  [jest-worker-1] PASS src/cart/tax.test.ts (1.902 s)
2026-12-12T09:14:03.007Z WARN  [jest-worker-2] console.warn: Deprecated: use priceCartV2
2026-12-12T09:14:03.552Z ERROR [jest-worker-2] FAIL src/cart/checkout.test.ts
  ● checkout › applies discount for 50+ items
    expect(received).toBe(expected) // Object.is equality
    Expected: 4500
    Received: 5000
      at Object.<anonymous> (src/cart/checkout.test.ts:42:27)
      at Promise.then.completed (node_modules/jest-circus/build/utils.js:298:28)
      at new Promise (<anonymous>)
      at callAsyncCircusFn (node_modules/jest-circus/build/utils.js:231:10)
      at _callCircusTest (node_modules/jest-circus/build/run.js:316:40)
2026-12-12T09:14:03.901Z INFO  [jest-worker-4] PASS src/cart/shipping.test.ts (1.311 s)`,
  },
  {
    id: "filtered",
    label: "✂️ Same log, filtered",
    text: `FAIL src/cart/checkout.test.ts › applies discount for 50+ items
Expected 4500, received 5000 (src/cart/checkout.test.ts:42)`,
  },
  {
    id: "minified",
    label: "🗜️ Minified JS",
    text: `!function(e,t){"object"==typeof exports&&"undefined"!=typeof module?module.exports=t():"function"==typeof define&&define.amd?define(t):(e="undefined"!=typeof globalThis?globalThis:e||self).dayjs=t()}(this,function(){"use strict";var e=1e3,t=6e4,n=36e5,r="millisecond",i="second",s="minute",u="hour",a="day",o="week",c="month",f="quarter",h="year",d="date",l="Invalid Date"`,
  },
];
