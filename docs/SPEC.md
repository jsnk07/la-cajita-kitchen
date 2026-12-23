# La Cajita Kitchen · Sitio web (Hero A cinematic)

Spec de implementación del diseño final aprobado: **concepto 3 de la ronda 4 (fusión) + Hero A cinematográfico**, con los ajustes de las rondas 6–8.
Referencia de diseño: desktop 1440 y móvil 390, mismo código responsive.

Una sola página (one-pager), en inglés, con 5 bloques: **Hero → Story → Menu ("Pick a board") → Cocomax → Footer ("Find us")**.

---

## 1. Assets (carpeta `img/`)

| Archivo | Dónde va | Tamaño | Notas |
|---|---|---|---|
| `hero-ola-surfers.jpg` | Hero, foto a pantalla completa | 1120×1090 | `object-position: 50% 60%`. Conviene conseguir una versión de mayor resolución (≥2400 px) para desktop |
| `story-terraza-techo-palma.jpg` | Mosaico Story, tile grande (t-a) | 952×1269 | Caption: "Lunch under the palm roof" |
| `story-sunset-palmeras.jpg` | Mosaico Story, tile superior derecho (t-b) | 1000×1333 | Caption: "Sunset, every night" |
| `story-brindis-cocomax.jpg` | Sin uso por ahora | 1600×900 | Brindis con tres Cocomax en la terraza |
| `footer-terraza-atardecer.jpg` | Footer, foto de fondo a todo ancho | 1600×1200 | Con overlay navy |
| `logo-animado.svg` | Header (68 px) y footer (150 px) | SVG | Incluye la animación (sol que se llena, palmera que se mece, olas). Usa `currentColor` para el trazo |
| `extras/sunset-playa-zonte.jpg`, `extras/sunset-sol-rojo.jpg` | No se usan en la versión final | | Fotos alternas que se probaron para el hero/story |
| `cocomax-poster.jpg` (+ `-900`) | Ya no se usa: la reemplazó `cocomax-pool.mp4` | 1422×2048 | Póster "Taste the freedom", sin el usuario de X de la esquina |
| `cocomax-pool.mp4` (+ `-900`, `.jpg`) | Fondo animado de la sección Cocomax: agua, humo del volcán, palmeras y hélice en movimiento; la bebida queda intacta | 1440×1440, 8 s en bucle | Hecho sobre la imagen "Taste the freedom" del volcán. El `.jpg` es el póster y lo que se ve con movimiento reducido |
| `hero/shore-*.webp`, `hero/bed-*.webp` | Hero: la playa de día, al atardecer y de noche, según la hora real de El Zonte. Para verlas: `?sky=day`, `?sky=gold`, `?sky=night` | 3536 y 3264 px | El agua se dibuja en vivo encima (`js/shore.js`) |
| `og-logo.jpg` | Miniatura al compartir el enlace (og:image / twitter:image) | 1200×630 | Logo azul (trazo engrosado) en disco blanco sobre el océano del hero, render a resolución completa |

Recomendación de build: exportar a WebP/AVIF con `srcset` (p. ej. 640/1024/1600/2400) y `loading="lazy"` en todo menos el hero (`fetchpriority="high"`).

---

## 2. Tokens

```css
:root {
  --cream: #f6eedb;
  --navy: #15264d;     /* texto principal, overlays */
  --mustard: #f2b632;  /* sol, disco Cocomax, subrayado nav */
  --coral: #ea6a3c;    /* domo Cocomax, hover de links */
  --coral-ink: #b8461d;/* botones (contraste AA sobre crema) */
  --sea: #17807c;
  --paper: #ffffff;    /* fondo de la página sobre el hero */
  --focus: #ea6a3c;

  --display: "Gloock", serif;          /* titulares */
  --body: "Figtree", sans-serif;       /* 400/500/600 */
  --hero: min(100svh, 880px);
}
```

Google Fonts: `family=Gloock&family=Figtree:wght@400;500;600&display=swap`

Tipografía:
- Body 18px / 1.55, color navy.
- `h1, h2, h3, .state`: Gloock 400, `letter-spacing: -.02em`, `line-height: .96`.
- `h1`: `clamp(54px, 8vw, 124px)` · `h2`: `clamp(46px, 6.4vw, 100px)`.
- Contenedor `.in`: `max-width: 1280px; padding: 0 48px` (22px en móvil).

Breakpoints: `64rem` (tablet) y `45rem` (móvil).

Botones: pill (`border-radius: 999px`), alto 52px (48px mín. en touch), fondo `--coral-ink`, texto crema, 600. Hover: `rotate(-3deg) scale(1.06)` con easing elástico `cubic-bezier(.3,1.7,.5,1)`.

Focus visible: `outline: 3px solid var(--focus); outline-offset: 4px`.

`prefers-reduced-motion: reduce` → apagar todas las animaciones y transiciones.

---

## 3. Secciones

### 3.1 Hero (cinematográfico)
- `header.hero`: `position: sticky; top: 0; height: var(--hero)`. La página siguiente sube encima con un arco.
- Fondo en vivo (`js/shore.js`): la bocana de El Zonte vista desde el mar, con cerros, palmeras, La Cajita a la derecha en su terraza de madera (segundo piso, techo de palma, sombrillas azules), el muro de piedra y los locales de la playa a la izquierda, el río que baja entre piedras y arena negra hasta las olas. La ola de entrada (`js/ocean.js`) lleva a esa vista. La foto queda como respaldo sin WebGL.
- Foto a pantalla completa (`object-fit: cover`). Overlay: radial navy en los bordes + gradiente navy de abajo (90%) hacia arriba.
- **Barra** (absoluta, arriba): logo animado 68px a la izquierda; nav a la derecha: `Menu`, `Cocomax`, `Find us` (en móvil solo "Find us"). Hover de nav: subrayado mostaza que crece de izquierda a derecha.
- **Copy** (abajo, grid 8fr/3fr):
  - H1: "La Cajita Kitchen" (aparece letra por letra con efecto pop).
  - Sub: "Where the river meets the ocean in El Zonte, El Salvador"
  - CTA: botón navy "Get directions" → `#find`; link "Pick a board, pick lunch" → `#menu`.
  - Badge de estado (derecha, pill coral, ligeramente rotado con wobble): dinámico, hora de El Salvador (UTC-6):
    - Mar–Dom 11:00–21:00 → "Open now, until 9pm"
    - Mar–Dom antes de 11 → "Opens today at 11am"
    - Domingo después de las 9pm → "Back Tuesday at 11am"
    - Otros (lunes / noche) → "Back tomorrow at 11am"
- Cue "Scroll" centrado abajo con línea que gotea (oculto en móvil).
- Animaciones de carga: foto `settle` (scale 1.14→1, brillo .55→1, 2.6s); barra baja; textos suben escalonados (.1/.45/.6/.8/.9s).
- Animaciones de scroll (`animation-timeline: scroll()`): la foto hace zoom a 1.22 en los primeros 900px; el bloque de texto sube 130px y se desvanece en los primeros 640px.

### 3.2 Story
- Contenedor `.page.over`: fondo blanco, `border-radius: 50% 50% 0 0 / 110px 110px 0 0; margin-top: -110px` (arco que cubre el hero). 50px en móvil.
- Fila superior (7fr/4fr):
  - Statement grande (`.state`, Gloock `clamp(32px,4.2vw,62px)`): "A French family kitchen under a palm roof, with the wave breaking out front." Se **rellena de tinta navy** de izquierda a derecha con el scroll (texto base navy al 16%).
  - Párrafo: "Come in salty and sit down. Crepes, smash burgers and coconut coffee, with your feet still wet."
- Mosaico (grid de 12 col, gap 20px):
  - t-a: col 1–9, 2 filas, 740px de alto (560 tablet / 430 móvil, ancho completo).
  - t-b: col 9–13, 420px. t-c: col 9–13, 300px. En móvil t-b y t-c van lado a lado (250px).
- **Tratamiento de foto (ronda 8):** sin bordes redondeados ni formas recortadas; las fotos se funden con la página con máscara:
  ```css
  mask-image: linear-gradient(to bottom, transparent 0, #000 12%, #000 50%, transparent 94%),
              linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
  mask-composite: intersect;
  ```
  Captions en Gloock navy sobre la parte desvanecida. Parallax sutil en la imagen (±6%), entrada con fade + subida 40px, hover `scale 1.05`.
- ⚠️ Nota: NOJ dijo que este fade "no se ve bonito" y quiere explorar otra dirección (editorial de revista, polaroid/recorte o foto full-bleed). Queda abierto.

### 3.3 Menu — "Pick a board"
- H2 "Pick a board" + "Five in the quiver, one for each part of the menu."
- **Abanico de 5 tablas de surf** (botones), estilo de línea: contorno navy 2.5px, larguero central del color de la tabla, quilla abajo, nombre en vertical (Gloock 30px).
  - Rotaciones: −20°, −10°, 0°, 10°, 20° (tablet ±15/±7, móvil ±14/±7). Cada tabla flota (bob ±4px, duraciones distintas).
  - Colores: Crepes = coral, Burgers = mustard, Coffee = navy, Bowls = sea, Sunset = coral.
  - Hover: sube 16px. Activa (`aria-pressed=true`): sube 56px (30 en móvil), se rellena de su color, texto crema (navy sobre mustard).
  - Scroll: el abanico entra desde abajo escalado (.76→1) y las tablas se abren desde 0° a su ángulo.
  - Tamaño: 140×420px desktop, 110×380 tablet, 74×240 móvil.
- **Card del menú** (debajo, `aria-live="polite"`): título de la categoría + línea de acento del color + lista nombre/precio; los ítems entran escalonados al cambiar de tabla. Por defecto activa: **Coffee**.
- Contenido actual (precios pendientes salvo Sunset):
  - **Crepes:** Complete · Goat · Banana Nutella
  - **Burgers:** Smash burger · Smashed potatoes · Breakfast burrito
  - **Coffee:** Cocomax · Iced volcano coffee · Oat or almond milk · Tea, black or green
  - **Bowls:** La Cajita açaí bowl · Sunset smoothie · Make your own smoothie
  - **Sunset:** Aperol spritz $8 · Negroni $8 · Margarita classic $8 · French wine by the glass $6 · Zero proof, ask Vladi $5
- Nota al pie: "A 10% gratuity is added to all bills. Burgers can sell out at the lunch peak."

### 3.4 Cocomax
- Sección a todo ancho, alto `clamp(620px, 57vw, 820px)` (740px móvil), `margin-top: 250px`.
- Coreografía (toda ligada al scroll, se conserva tal cual):
  1. **Domo coral** sube y se aplana: radio 340px → 90px, `translateY(180px)` → 0.
  2. **Disco mostaza** con anillos crema (`repeating-radial-gradient`) sube girando desde abajo (`translateY(64%) scale(.7) rotate(-50deg)` → 0).
  3. **"Cocomax"** gigante (Gloock, `min(21vw, 300px)`) letra por letra: cada letra sube y rota 14°→0, escalonadas.
  4. **Recorte** (`cocomax-recorte.png`) sube 380px al centro, `height: 121%` de la sección, drop-shadow navy.
  5. **"Cocomax" outline** (solo trazo crema 2px) abajo, por encima de la foto, deslizándose ±6% en X.
  6. **Tags** rotados: crema −6° "Double espresso, coconut water, coconut flesh." / navy +5° "[price] at the bar. Ask for it by name." Hover: se enderezan y crecen.
- Accesibilidad: el h2 lleva `aria-label="Cocomax"` y las letras sueltas `aria-hidden`.

### 3.5 Footer — "Find us" (cinematográfico)
- Foto a todo ancho con parallax, overlay navy (94% → 50% → 92%), sube sobre Cocomax con arco (150px, 70px móvil). `min-height: min(100svh, 920px)`, texto crema centrado.
- H2 "Open until nine".
- 3 columnas (1 en móvil): **Where** Playa El Zonte, La Libertad · **Open** Tuesday to Sunday, 11am to 9pm · **Sunset happy hour** 5 to 6pm.
- Acciones: botón "Open in Maps" (`https://www.google.com/maps/search/?api=1&query=La+Cajita+Kitchen+El+Zonte`) + link "@LaCajitaKitchen on X" (`https://x.com/LaCajitaKitchen`).
- Nota: "Family owned, French inspired, and open to all company. In December 2025 the press reported La Cajita as the first restaurant in El Salvador to hold bitcoin on its balance sheet."
- Logo animado 150px + "La Cajita Kitchen, El Salvador. Closed Mondays."

---

## 4. Animación: reglas generales
- Reveal genérico `.rv`: fade + subida 50px con `animation-timeline: view()`, rango `entry 0%–100%`.
- Todas las animaciones de scroll van dentro de `@supports (animation-timeline: view())` y `prefers-reduced-motion: no-preference`; sin soporte el contenido se ve en su estado final.
- Hover en links: coral (mostaza sobre fondos oscuros).

## 5. Decisiones ya tomadas (no reabrir)
- Dirección: concepto 3 ronda 4 + Hero A cinematográfico. Refinar, no reinventar.
- Sin sección "Bitcoin on the beach". Reservas: sin copy de WhatsApp.
- Menú = tablas de surf en estilo de línea (no las tablas de colores rellenas originales).
- Sin esquinas redondeadas / arcos / círculos en las fotos de Story.

## 6. Pendientes
- [ ] Precio del Cocomax (tag `[price]`) y precios de Crepes, Burgers, Coffee, Bowls.
- [ ] Hero en mayor resolución.
- [ ] Nueva dirección para el tratamiento de fotos de Story (reemplazar el fade).
- [ ] Sección "In the press" con los recortes de periódico reales (se habló, no está en el board actual).
- [ ] Confirmar métodos de pago (Bitcoin/Lightning) y horario de happy hour.

## 7. Implementación
- `index.html`: estructura de la página.
- `css/styles.css`: tokens, secciones y animaciones (incluye los ajustes de la ronda 8).
- `js/main.js`: badge de horario (hora de El Salvador) y lógica del menú de tablas.
- `img/webp/`: versiones WebP generadas con `scripts/optimize-images.py` a partir de las fotos de `img/`.
