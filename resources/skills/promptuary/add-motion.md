## First decide if it should move

Movement should explain something: where a thing came from, what was saved, what changed. If you can't say what it explains, don't add it. Something people do a hundred times a day should hardly move at all.

## Then choose

| What | How | How long |
|---|---|---|
| Hover, focus, press | a CSS transition | 120 to 200 ms |
| A menu or dialog opening | fade with a small rise or scale | up to 200 ms |
| A list appearing | the same fade, 40 ms apart, first six items only | up to 320 ms |
| A page's one big moment | your choice, once | up to 900 ms |

Leaving is faster than arriving.

## Rules

- Animate only `transform` and `opacity`.
- With `prefers-reduced-motion`, show the final state at once.
- Never make someone wait for an animation before they can click.
- Content is visible without JavaScript. Animate from hidden to shown, not the other way.
- Entrances run once, not on every update.
- Stop loops that are off the screen, and clean up when the component goes away.

## Check

Click quickly, twice, in the middle of it. Turn on reduced motion. Try it on a slow phone, or with the processor slowed down in the browser's tools.
