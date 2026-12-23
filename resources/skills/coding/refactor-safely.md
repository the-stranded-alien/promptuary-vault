## Before you start

1. Say what's hard about the code today and what will be easier afterwards. If you can't, don't refactor.
2. Run the tests. If the part you'll change has none, write a few that record what it does now, including the odd cases.
3. Find everything that uses it.

## One step at a time

- Make one kind of change: rename, move, split or remove.
- Run the tests after each step. If they fail, undo the step. Don't fix forward.
- Keep public names, addresses and file formats the same, unless you've agreed to change them.

## Rules

- No new features and no fixes in the same change. If you find a bug, report it.
- Don't add an abstraction for something that's used once.
- Stop when the goal is reached, not when the code is perfect.

## What to give back

What's easier now, the steps in order, the test results, and anything you found but left alone.
