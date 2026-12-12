# AGENTS.md (BLOATED — the "before" example for Module 3)

Welcome to our project! This document describes everything you need to know about how we work.
We are a team of passionate engineers who care deeply about quality, craftsmanship and delivering value to our customers.

## History of the project
The project started in 2019 as a small prototype built during a hackathon. Over the years it grew into
the platform it is today. We migrated from JavaScript to TypeScript in 2021, from Express to Next.js in
2023, and from Jest to the Node test runner in 2025. Before that we briefly tried Mocha but it did not work out.

## Our values
- Customer obsession
- Ownership
- Bias for action
- Kindness and respect in code review
- Always leave the campsite cleaner than you found it

## Coding style
Please write clean code. Clean code is code that is easy to read and easy to change. Use meaningful names.
Functions should do one thing. Avoid deep nesting. Prefer composition over inheritance. Follow SOLID.
Follow DRY but don't over-abstract. Follow KISS. Follow YAGNI. Write comments when needed but not too many.
Use TypeScript. Use strict mode. Use ESLint. Use Prettier. Use 2 spaces. Use semicolons. Use double quotes.
Use const by default. Use let only when needed. Never use var. Use async/await instead of .then().
Use early returns. Avoid magic numbers. Avoid any. Prefer unknown over any. Prefer interfaces for public APIs.

## Testing
Tests are very important to us. Every change should have tests. We use the Node test runner.
Tests live next to the code. Run them with npm run exercises for the exercises and npm test for the app.
Please make sure all tests pass before finishing. Please also think about edge cases. Please also consider
performance. Please also consider security. Please also consider accessibility. Please also consider i18n.

## Full API reference (copied from the wiki)
priceCart(cart, db) — returns the total price in cents for a cart, applying discounts.
applyDiscounts(subtotal, cart) — applies the bulk discount and the coupon.
formatPrice(cents) — formats cents as a dollar string.
(...imagine 300 more lines of API reference, release notes and onboarding links here...)

## Frequently asked questions
Q: Where is the staging environment? A: See the wiki.
Q: Who do I ask about payments? A: The payments team channel.
Q: Can I use a new library? A: Ask in architecture review first.
