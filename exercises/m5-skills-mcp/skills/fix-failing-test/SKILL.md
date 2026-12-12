---
name: fix-failing-test
description: Fix one failing Node test runner test in this repo. Use when the user names a failing test or pastes a "not ok"/"✖" line from npm run exercises.
---

# Fix a failing test

1. Run only the failing test: `node --test --test-name-pattern "<test name>" "exercises/tasks/*.test.ts"`.
2. Read only the function under test (use a line range), not the whole file.
3. Change the smallest amount of code that makes the test pass. Don't edit the test.
4. Re-run the single test, then `npm run exercises` once.
5. Reply with: the cause in one line, the diff, and the passing test output (last 5 lines only).
