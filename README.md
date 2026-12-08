# La Cajita Kitchen

One-page website for La Cajita Kitchen, Playa El Zonte, El Salvador.

**Hero → Story → Menu ("Pick a board") → Cocomax → Find us**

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
js/main.js            open/closed badge (El Salvador time) and the surfboard menu
img/                  source photos and animated logo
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

## Notes

- Scroll animations use CSS `animation-timeline` (Chrome, Edge, Safari 26+). Browsers without it show every section in its final state.
- `prefers-reduced-motion: reduce` turns all animation off.
- Open items (prices, Cocomax cutout photo, higher-res hero, Story photo treatment, press section) are listed in `docs/SPEC.md`, section 6.
