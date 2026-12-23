## Steps

1. Find the last release: the newest tag, or the newest entry in the changelog. Say which one you used.
2. Read the commits since then with `git log`, and open the changes when a message isn't clear.
3. Sort them: new, better, fixed, changed or removed, internal.
4. Look at earlier notes in the project and copy their format.

## Writing them

- Say what people can do now, in plain words, one sentence each.
- Put the most useful first. At most five points. Internal work gets one line or none.
- For a fix, say what was wrong before.
- Put anything that breaks or moves at the top, with what to do about it.

## Check

- Each point matches a real commit.
- Nothing was reverted later in the same release.
- Nothing private is named: customers, security holes that are still open, internal addresses.

Show the notes and the list of commits you left out. Write to the changelog only when asked.
