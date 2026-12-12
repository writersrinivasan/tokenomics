import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDiscounts, formatPrice, priceCart, type PriceDb } from "./cart.ts";

function fakeDb(prices: Record<string, number>): PriceDb {
  return {
    queries: 0,
    async price(id) {
      this.queries++;
      return prices[id];
    },
    async prices(ids) {
      this.queries++;
      return new Map(ids.map((id) => [id, prices[id]]));
    },
  };
}

test("TASK S: formatPrice pads cents", () => {
  assert.equal(formatPrice(1999), "$19.99");
  assert.equal(formatPrice(1905), "$19.05");
  assert.equal(formatPrice(7), "$0.07");
});

test("TASK M: 10% bulk discount at 50+ items (counted by quantity)", () => {
  const cart = { items: [{ productId: "a", quantity: 50 }] };
  assert.equal(applyDiscounts(5000, cart), 4500);
});

test("TASK M: coupon applies after bulk discount", () => {
  const cart = { items: [{ productId: "a", quantity: 60 }], coupon: 0.1 };
  assert.equal(applyDiscounts(10000, cart), 8100);
});

test("TASK L: priceCart uses ONE query for any cart size", async () => {
  const db = fakeDb({ a: 100, b: 250 });
  const cart = {
    items: Array.from({ length: 60 }, (_, i) => ({ productId: i % 2 ? "a" : "b", quantity: 1 })),
  };
  const total = await priceCart(cart, db);
  assert.equal(total, Math.round((30 * 100 + 30 * 250) * 0.9));
  assert.equal(db.queries, 1, `expected 1 query, got ${db.queries}`);
});
