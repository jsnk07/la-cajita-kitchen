# La Cajita Kitchen

One-page website for La Cajita Kitchen, Playa El Zonte, El Salvador.

**Intro → Hero → Story → Menu → Cocomax → Find us**

Design: clear shallow water. A white page with faint moving blue light, content on frosted glass, photos in rounded windows. Type: Instrument Serif + Figtree.

Static HTML, CSS and vanilla JS. No build step and no dependencies.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Structure

```
index.html            page markup
css/styles.css        tokens, sections, scroll-driven animation
js/intro.js           entrance: real wave footage, its foam turns into a white page, the logo draws in
video/                intro clip (wave.webm + wave.mp4), see video/README.md
js/water.js           faint caustic light moving across the whole page
js/water-nav.js       liquid-glass nav with a flowing water drop, numbered tide menu
js/liquid.js          WebGL photos that bend, ripple and catch underwater light
js/express-ride.js    a surfer on a wave carries you to the La Cajita Express section
js/main.js            open/closed badge (El Salvador time) and the menu tabs
img/                  source photos and logo.svg (traced from the official logo)
img/webp/             optimized WebP exports used by the page
img/extras/           alternate photos, not used
scripts/optimize-images.py   regenerates img/webp/ (needs Pillow)
docs/SPEC.md          design and implementation spec
```

## Editing content

- **Menu items and prices:** the `MENU` array at the top of `js/main.js`. The default Coffee card is also written into `index.html` so it shows without JavaScript.
- **Cocomax price:** the `[price]` tag in the Cocomax section of `index.html`.
- **Hours:** the badge logic is in `statusText()` in `js/main.js`; the footer text is in `index.html`.
- **Photos:** replace the file in `img/`, add its widths to `WIDTHS` in `scripts/optimize-images.py`, then run `python3 scripts/optimize-images.py`.

## Interaction

- **Intro:** plays `video/wave` once per browser session; skipped if the clip is missing. Add `?intro` to the URL to replay it. Click, tap, scroll or press a key to skip.
- **Liquid photos:** any `<img data-liquid>` is redrawn in WebGL. `data-caustic` sets the strength of the underwater light (default 0.16, same as the hero).
- Everything interactive switches off with `prefers-reduced-motion`; without WebGL the plain photos show.

## La Cajita Express photo

Save the photo as `img/express-surf.jpg` and run `python3 scripts/optimize-images.py`. Until then the section shows a blue panel.

## Palette

Only the logo's blue and white: `--blue #14287e`, `--blue-deep #0b1748`, `--blue-tint #5a6bbd`, `--blue-mist #eef0f9`, `--white`.

## Notes

- Scroll animations use CSS `animation-timeline` (Chrome, Edge, Safari 26+). Browsers without it show every section in its final state.
- `prefers-reduced-motion: reduce` turns all animation off.
- Open items (prices, Cocomax cutout photo, higher-res hero, Story photo treatment, press section) are listed in `docs/SPEC.md`, section 6.
