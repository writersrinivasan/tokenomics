# Vague vs targeted prompts (Module 3)

Run each pair in a **new chat** with the same model. Write down tokens (Copilot CLI: `/usage`; VS Code: hover the context window control) and whether the fix was right first time.

## Pair 1 — Task S
❌ Vague
> The price formatting looks broken somewhere, can you look into it?

✅ Targeted
> In `exercises/tasks/cart.ts`, `formatPrice(1905)` returns `$19.5` instead of `$19.05`. Fix `formatPrice` only. Proof: `npm run exercises` → test "TASK S" passes.

## Pair 2 — Task M
❌ Vague
> Discounts don't work for big orders. Fix it.

✅ Targeted
> `applyDiscounts` in `exercises/tasks/cart.ts` (lines 20–27) should give 10% off when the **total quantity** is 50 or more (SHOP-482), then apply the coupon. It currently counts line items and uses `> 50`. Fix that function only. Proof: both "TASK M" tests pass.

## Pair 3 — logs
❌ Pasting `exercises/m1-where-tokens-go/test-output.log` (713 lines) into chat.

✅ Filter first, then paste only what matters:
```bash
grep -nE "FAIL|Expected|Received|Tests:" exercises/m1-where-tokens-go/test-output.log
```
or point at a line range: "see `test-output.log` lines 464–474".

## The targeted-prompt checklist
1. **Files** — name them (and line ranges if you know them).
2. **Error** — the exact message or the wrong value vs the expected one.
3. **Proof** — the test or command that shows it's fixed.
4. **Fence** — what not to touch ("this function only", "no new deps").
