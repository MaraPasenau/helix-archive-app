# Helix archive

A 3D helix gallery you can ship as a plain static site. Cards spiral around a central axis
in front of a starfield. Scroll, drag, swipe or use the arrow keys to travel along the helix,
click a card to open its details panel, and follow the cyan network lines to related entries.

No build step. Three.js loads from a pinned CDN through an import map, fonts from Google Fonts,
everything else is in this folder.

## Run it locally

Any static file server works. With Node installed:

```bash
npm run dev
```

Then open http://localhost:5173. Opening `index.html` directly from disk will not work,
because the browser blocks the `fetch` of `data/items.json` from a `file://` page.

## Put your own content in

Edit `data/items.json`. Each entry looks like this:

```json
{
  "id": "kessar-drift",
  "title": "Kessar Drift",
  "subtitle": "Asteroid belt",
  "sector": "Outer reach",
  "color": "#ffb347",
  "art": "rings",
  "image": "assets/kessar.jpg",
  "description": "One or two sentences shown in the details panel.",
  "tags": ["mining", "navigation"],
  "links": ["varnhold-yards", "tessel-relay"],
  "url": "https://example.com/more"
}
```

- `id` is used in links and in the URL hash (`#kessar-drift` opens that card). Lowercase, no spaces.
- `image` is optional. Put files in `assets/` at a 16:10 ratio (for example 1600 × 1000). Without an image, a card is drawn procedurally from `color` and `art`.
- `art` is one of `rings`, `grid`, `nebula`, `rays`, `planet`.
- `links` lists other entries' ids. Each pair becomes a line in the network and a button in the panel.
- `url` is optional. When set, the panel shows an "Open source record" button.

Rename the app by changing the `<title>` and the `#archive-title` heading in `index.html`.
Colours and fonts live in the `:root` block at the top of `styles.css`.

## Release it

**GitHub Pages.** Push this folder to a repository on the `main` branch. The workflow in
`.github/workflows/pages.yml` publishes it. In the repository settings, under Pages, set
Source to "GitHub Actions" once. Your site appears at `https://<user>.github.io/<repo>/`.

**Netlify or Vercel.** Drag the folder onto the Netlify dashboard, or import the repository
in either tool with no build command and `.` as the publish directory.

**Your own server.** Copy every file except `node_modules` and `test` to the web root.

## Fonts and licences

Michroma and Libre Franklin are served from Google Fonts under the SIL Open Font License.
Three.js is MIT licensed. The sample entries in `data/items.json` are original placeholder
text; replace them with your own.
