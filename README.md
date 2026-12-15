# Rob Lewison: personal site (glitch edition)

Static site, no build step. Four pages: `index.html`, `about.html`, `projects.html`, `contact.html`, plus `404.html` (GitHub Pages serves it for missing paths, so its links are absolute).

## Run it
    node scripts/serve.mjs 8080      # then open http://127.0.0.1:8080/

## Tests
    npm test      # node --test tests/*.test.mjs, needs playwright (npm install)
Browser tests in `tests/`: every page at seven widths, every public scene, keyboard, reduced motion, no WebGL, blocked storage, malformed saved data, fast switching, deep links and favorites, explore, achievements, nested 404 paths, and crucible's puzzle switching and saving. Each starts its own server (`scripts/serve.mjs`, which serves clean URLs and `404.html` the way GitHub Pages does).

## Screenshots
    $env:PLAYWRIGHT_BROWSERS_PATH = ".\.pw-browsers"; node scripts/screenshots.mjs
Writes to `..\screenshots` (desktop 1440x900, mobile 390x844, plus reduced-motion versions).
Playwright and its Chromium are installed inside this folder only (`node_modules`, `.pw-browsers`, both git-ignored).

## The effect (`js/glitch.js`)
All WebGL, no GIFs or video. A small buffer (about a third of screen resolution, 640 px wide at most) runs three passes per frame:
1. **Datamosh**: 16 px blocks keep the previous frame shifted by their own motion vector, and only a few refresh from the source image. A full "keyframe" lands every ~7 s, then smears again. Mouse and scroll movement push the smear.
2. **Pixel sort**: a real odd-even transposition sort on luminance, run on the GPU in selected columns and only in bright intervals. It sorts a little each frame, so streaks melt over time.
3. **Thermal pass**: luminance mapped to an ironbow palette, plus chromatic split, line tearing, scanlines and grain.

The "bg:" button in the header cycles the background, starting from flap (the default): thermal (WebGL, `js/glitch.js`, with a camera readout; click to change its palette), then 1-0 (a famous game, a different one each time), galton, attractor, flow (`js/flow.js`) and life. Flap and a few other 2D scenes are in `js/scenes.js` (plus `js/flow.js` and `js/scenes/attractor.js`), which every page loads. The rest are one file each in `js/scenes/`, listed in `js/scenes/registry.js` with their picker group and hint, and fetched only when first shown: a page downloads the scene it draws and nothing else, and the picker shows thumbnails (`img/bg/<name>.webp`) without loading scenes. To add a scene: its file sets `window.RLScenes[name]`, then add a line to the registry and a thumbnail; to change one, bump its `?v=` in the registry. Each scene sets its own palette; the site's accent colour (`--hot`) follows whichever background is showing (`accent` on the scene). A scene can also offer one control (`action`), shown bottom right, out of the header: galton's drop button, tonnetz's sound switch. The choice is saved in localStorage (`glitch-bg`). Keys: `b` next background, `shift+b` (or shift-click the button) previous, `m` motion on/off, `?` lists them; typing a background's name jumps to it (`js/eggs.js`).

The math on the flap board is typeset once with MathJax at build time into `js/scenes/tex.js` (`scripts/build-tex.cjs`, run where `mathjax-full` is installed), so the site loads no TeX library. It arrives after the page has loaded; until then the board shows words.

Each page draws its own source image (words from the `data-glitch` attribute on `<body>`).

## Readability, accessibility and performance
- Text always sits on near-opaque panels; the background is dimmed to 62%.
- `prefers-reduced-motion: reduce` renders a single still glitched frame and turns off the heading flicker. The "motion" button in the header lets anyone switch it either way (saved in localStorage).
- 30 fps cap, paused when the tab is hidden, low-power WebGL context. Without WebGL only thermal is lost; the 2D scenes carry on (a CSS gradient shows only if neither works).
- System fonts only, no external requests.
- Print stylesheet: black on white, no background or header buttons, external links printed after the text.

## Sharing and search
Each page has its own description, canonical URL and Open Graph tags. `img/og.png` (1200x630) is the link preview: the home panel over flap. `robots.txt` and `sitemap.xml` are at the root; the home page carries a small schema.org Person block.

## TODO(Rob)
Search the HTML for `TODO(Rob)`: home one-liner, project links/details, email decision, and confirming the résumé-derived facts on the About page.
