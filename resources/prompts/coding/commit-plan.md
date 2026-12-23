I have uncommitted changes that may do more than one thing. Plan the commits, or tell me if one is enough. If you can see the repository, read the diff. If not, use this:

{{DIFF}}

For each commit give:

- a message: a verb first, under 70 characters, then a blank line and the reason if it isn't obvious
- the files, or the parts of a file, that belong in it
- why it stands on its own

Rules:

- The project must still build after every commit.
- Keep moving or renaming apart from changing behaviour.
- Keep a test in the same commit as the code it tests.
- Point out anything that shouldn't be committed: secrets, debug output, local settings.

Show me the plan and wait. Don't commit until I say yes.
