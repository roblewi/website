# roblewi.com

my personal website. [roblewi.com](https://roblewi.com)

plain html, css, and javascript. hosted on github pages.

## running locally

```sh
npm run serve
```

open [localhost:8080](http://localhost:8080). no build step required.

## backgrounds

the backgrounds are a collection of things i thought would be interesting to visualize. mostly math, a few games, some poetry, and an infinitely scrolling crossword.

most use canvas 2d. some use webgl.

- `js/glitch.js` ~ rendering and background switching
- `js/scenes.js` ~ several of the original backgrounds
- `js/scenes/` ~ individual scenes
- `js/scenes/registry.js` ~ scene metadata and lazy loading
- `js/picker.js` ~ background selection
- `js/sound.js` ~ audio

the math on the split-flap display is pre-rendered with mathjax using `scripts/build-tex.cjs`.

you can also link directly to a background, e.g. [roblewi.com/?bg=penrose](https://roblewi.com/?bg=penrose).

## crucible

a browser-based crossword player supporting .puz, .ipuz, and .jpz files. lives in `crucible/`.

[open crucible](https://roblewi.com/crucible/) · [solve my crossword](https://roblewi.com/crucible/?p=puzzles/integral.ipuz)

## tests

```sh
npm ci
npx playwright install chromium
npm test
```

includes browser tests and mathematical correctness tests for several of the simulations.

on windows, run this in powershell from the repository root before `npm test` so the simulation tests can find the scene files.

```powershell
$env:SIM_ROOT = (Get-Location).Path
```

## other

- `worker/` ~ cloudflare worker for the visitor map and analytics
- `papers/` ~ academic writing and math problems
- `scripts/` ~ development utilities

## credits

- chess pieces by Colin M. L. Burnett (BSD license)
- city data from [GeoNames](https://www.geonames.org/) via `all-the-cities`, filtered to places with at least 10,000 people ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))
- coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain)
- crucible fonts: IBM Plex Mono and Newsreader (SIL Open Font License 1.1)
- english word list for flap (`data/words.txt`) from [12dicts](http://wordlist.aspell.net/12dicts/) by Alan Beale (public domain), with words removed using the [List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))
- definitions for those words (`data/defs/`) from [WordNet 3.1](https://wordnet.princeton.edu/), Princeton University (WordNet license, in `data/defs/LICENSE`)
- glyph outlines from DejaVu and Noto (see `scripts/build-glyphs.cjs`)
