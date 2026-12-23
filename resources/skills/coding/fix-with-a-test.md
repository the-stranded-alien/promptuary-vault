## Steps

1. **Repeat it.** Run the steps from the report. If you can't make it happen, say what you tried and ask for what's missing.
2. **Find the cause.** Follow the wrong value back to where it first goes wrong. Explain it in one sentence before you fix it.
3. **Write a test that fails** for that reason. Run it and see it fail.
4. **Fix the cause** with the smallest change.
5. **Run that test, then all of them.**
6. **Look for the same mistake elsewhere.** Report it. Don't fix it without asking.

## Rules

- Don't change a test to make it pass, unless the test itself is wrong. Say so if it is.
- Don't hide the error with an empty `catch`, a retry or a longer wait.
- No tidying in the same change.
- If a second attempt fails, stop and go back to step 2. The cause is probably something else.

## What to give back

The cause, the fix, the test, and the result of the test run.
