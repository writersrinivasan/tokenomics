// Practice code for the Copilot exercises. It contains THREE deliberate problems.
// Run the tests with:  npm run exercises

export type Item = { productId: string; quantity: number };
export type Cart = { items: Item[]; coupon?: number }; // coupon = fraction, e.g. 0.05
export interface PriceDb {
  /** Returns the price for one product. */
  price(productId: string): Promise<number>;
  /** Returns prices for many products in ONE query. */
  prices(productIds: string[]): Promise<Map<string, number>>;
  /** How many queries have run (used by the tests). */
  queries: number;
}

// TASK S (small): formats cents as a price. Bug: 1999 should be "$19.99".
export function formatPrice(cents: number): string {
  return `$${Math.floor(cents / 100)}.${cents % 100}`;
}

// TASK M (medium): 10% bulk discount for carts with 50+ items in total (JIRA SHOP-482).
// Bug: the discount never applies. Coupon applies after the bulk discount.
export function applyDiscounts(subtotalCents: number, cart: Cart): number {
  const count = cart.items.length;
  let total = subtotalCents;
  if (count > 50) total = total * 0.9;
  if (cart.coupon) total = total * (1 - cart.coupon);
  return Math.round(total);
}

// TASK L (larger): checkout times out for big carts because this runs one query per item (N+1).
// Make it use a single db.prices() call. Do NOT cache prices — they change during sales.
export async function priceCart(cart: Cart, db: PriceDb): Promise<number> {
  let subtotal = 0;
  for (const item of cart.items) {
    const price = await db.price(item.productId);
    subtotal += price * item.quantity;
  }
  return applyDiscounts(subtotal, cart);
}
