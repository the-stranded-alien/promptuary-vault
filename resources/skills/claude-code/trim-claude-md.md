Every line in this file is read in every session, so each one has to earn its place.

## Steps

1. Read the file and everything it imports. Count the lines.
2. Check each line against the project:
   - Does the command still work? Does the file or folder still exist?
   - Would the agent get it wrong without this line? If not, remove it.
   - Is it already in the code, the linter or the README? Remove it, or point to it.
   - Does it matter only for some tasks? Move it to a skill, or to a file in that folder.
   - Must it happen every time? A hook is safer than a sentence.
3. Look for rules that contradict each other. Ask which one is right.

## What to give back

- the new file
- a table of what went and why: works without it, out of date, moved, repeated
- lines you weren't sure about, for the person to decide

Keep the exact words of any safety rule. Don't save over the file until the person agrees.
