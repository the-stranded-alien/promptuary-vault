## Steps

1. Find the source of truth: a brand file, design tokens, a theme file or a style guide. If there are two, ask which one wins.
2. Search the changed files for:
   - colours, shadows, radii and font sizes written by hand instead of taken from a token
   - icons from a second icon set
   - fonts that aren't in the theme
3. Open the page in light, dark and high contrast, if it has them. Look at it.
4. Read the words. Button labels, tooltips and help text should use the same word for the same thing.

## What to give back

A table: file and line, what's there, what it should be, and why it matters. Put faults that people will see first.

Then name one thing that's right and worth copying.

## Rules

- Don't suggest a new colour or style when a token exists.
- An exception that's explained in a comment isn't a fault.
- If the brand file itself seems wrong, say so separately. Don't fix it in the page.
