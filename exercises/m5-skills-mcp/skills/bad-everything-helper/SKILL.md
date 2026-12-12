---
name: helper
description: Helps with code and other things. Use for anything.
---

# Everything helper (BAD EXAMPLE — Module 5)

Why this is bad:
- The name and description are vague, so the agent can't tell when to use it. It either loads all the time or never.
- It tries to cover everything, so when it does load it brings in instructions you don't need.
- It's long: the whole body loads into context every time the skill is used.

## Instructions
When writing code, follow clean code principles. When writing tests, think about edge cases.
When reviewing code, be kind. When writing docs, be clear. When debugging, read the error first.
When deploying, check the pipeline. When writing SQL, avoid N+1 queries. When writing CSS, use flexbox.
When writing commit messages, use the imperative mood. When naming things, be descriptive.
(...imagine 400 more lines of general advice the model already knows...)
