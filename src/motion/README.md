# motion

How everything moves. There's one spring (`spring.ts`), with the same settings for the whole site (`feel.ts`), and one `requestAnimationFrame` (`frame.ts`).

`calm.ts` tells if things should move less. Every new animation has to check it.
