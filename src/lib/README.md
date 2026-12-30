# lib

Supporting code that isn't a component, a 3D scene or a movement. If several places use it and it doesn't fit in any other folder, it goes here.

- `cards`: what a card needs, like the barcode, the glow or turning it into a picture
- `loading`: when each thing loads and wakes up, so the site doesn't choke when it opens
- `play`: the state of the games, like the secrets, the lynx view or what the mascot says
- `routing`: the routes, and going from the home page to a project without a reload

On their own: the drawing of a spring in SVG (`coil.ts`), the logo (`mark.ts`) and the email (`email.ts`).
