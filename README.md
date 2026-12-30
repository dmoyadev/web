# dmoya.dev

Mi web personal. El nombre, los botones, las cartas y hasta mi cabeza van colgados de muelles, y casi todo se puede toquetear.

![Portada de la web: «dani» escrito con muelles de colores](public/img/og-es.jpg)

Vue 3, TypeScript, Vite y three.js. Necesita Node 22.

```bash
npm install
npm run dev      # http://localhost:5611
npm run check    # tipos
npm run lint     # estilo del código, con -- --fix lo arregla
npm run build    # la deja en dist/
```

El build funciona en cualquier carpeta. Si va en la raíz de un dominio, `BASE=/ npm run build`.

No hay modelos 3D ni sonidos que descargar. La cabeza, las gatas y los cacharros son SDF que un worker pasa a malla al cargar (`src/three/models`), y los sonidos salen de WebAudio (`src/sound`). Para retocar un modelo sin abrir la web entera está `npm run preview:models`.
