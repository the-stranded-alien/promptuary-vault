Adapted from the skill we use for every Promptuary app. A check that fails stops the release until it's fixed and run again.

## 1. Code

Run the project's lint, type check, tests and production build. Use the commands from its own files.

## 2. The real thing

Serve the production build, not the development server, and open it in a browser:

- [ ] It starts, with nothing red in the console.
- [ ] The new feature works from start to finish, and still does after a reload.
- [ ] Data saved by the previous version still opens.
- [ ] Every theme looks right. Look at the screenshots yourself.
- [ ] No sideways scrolling at 320px, 390px and 1280px.
- [ ] An accessibility checker finds nothing.
- [ ] Everything works with only a keyboard.
- [ ] It does something sensible offline, or when a request fails.

## 3. Paperwork

- [ ] The version number has changed.
- [ ] The release notes say what people will notice.
- [ ] Help and labels match the new behaviour.
- [ ] No keys, private files or debug output in the change.

## 4. After it's live

Open the live address in a new window. Check that it's the **new** version, not a cached one, and try the feature once more.

## Report

Say what you ran and the result of each check. Name every check you skipped, and why. Never say “done” while something fails. Commit, push or deploy only when you're asked to.
