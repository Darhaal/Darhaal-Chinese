# Darhaal Chinese

[![Live app](https://img.shields.io/badge/live-darhaal--chinese.vercel.app-000?logo=vercel)](https://darhaal-chinese.vercel.app)
[![Release](https://img.shields.io/github/v/release/Darhaal/Darhaal-Chinese?color=c0392b)](https://github.com/Darhaal/Darhaal-Chinese/releases/latest)
[![CI](https://github.com/Darhaal/Darhaal-Chinese/actions/workflows/ci.yml/badge.svg)](https://github.com/Darhaal/Darhaal-Chinese/actions/workflows/ci.yml)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-5b3e82)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Offline](https://img.shields.io/badge/works-offline-2e8b57)

Ten tools for learning Chinese in one web app: a zoomable map of every HSK
word, printable practice sheets, flashcards from any text, pinyin, numbers, a
Chinese name, the zodiac, a focus timer, a daily word game and radicals. No
account, no backend, no tracking. It opens from a file on disk and keeps
working offline.

**Try it: [darhaal-chinese.vercel.app](https://darhaal-chinese.vercel.app)**

![HSK Map: 3,000 characters on islands, one island per HSK level](docs/screenshots/map.png)

## What it does

| Tool | What it does |
|---|---|
| **HSK Map** | 3,000 characters and 11,000 words of HSK 3.0 and 2.0 on one canvas map with three views (Islands, Mandala, Blocks). Mark what you know and watch the map fill with colour. |
| **Practice Sheets** | Pick words, a grid (米字格, 田字格) and stroke-order steps, then print or save a PDF. Handwriting search for characters you cannot type. |
| **Deck Generator** | Paste text or open a TXT, Word, EPUB or subtitle file: new words become cards for Anki, Pleco, Quizlet or CSV, with the sentence they came from. |
| **Pinyin Workbench** | Pinyin over hanzi with tone sandhi, tone marks from numbers, and every syllable with IPA, zhuyin and sound. |
| **Chinese Numbers** | Digits to Chinese and back up to 16 digits, money, percent, 万 and 亿, 大写 for cheques, each rule explained, plus a drill. |
| **Chinese Name** | A real Chinese name that sounds like yours and fits chosen traits, a surname, and a card to share. |
| **Chinese Zodiac** | The sign by the real Chinese New Year date, element, birth hour, lunar birthday, matches and lucky things. |
| **Focus Timer** | A Pomodoro tea cup with generative Chinese-style music and ambient sound. |
| **Word of the Day** | Guess a two-character HSK word in six tries, at three levels. |
| **Radicals** | 245 radicals with names, every HSK character by level, and a guess-the-radical drill. |

Interface in English, Spanish, French, Portuguese, Indonesian, Japanese,
Korean, Thai, Russian and Ukrainian: picked from the browser's language,
English otherwise. Word meanings in English, Russian or both. Light and dark
themes, phone and desktop layouts.

| | |
|---|---|
| ![Home page with all ten tools](docs/screenshots/home.png) | ![HSK 1 framed in the dark theme](docs/screenshots/map-dark.png) |
| ![Practice sheets](docs/screenshots/sheets.png) | ![Chinese zodiac](docs/screenshots/zodiac.png) |

## What is interesting in here

- **A canvas map of 11,000 tiles that stays smooth.** The renderer batches
  tiles by colour, draws the shoreline once into a 1024 px bitmap and freezes
  text size during a gesture. Drawing a glyph at a new font size costs about
  50 times more than at a size already rasterised, so font sizes snap to a
  fixed ladder and new sizes are warmed on a hidden canvas in 5 ms slices
  between frames. Measured in Chrome at 2220×1193 during wheel zoom and pan:
  median frame 7.5 ms, 90th percentile 17 ms.
- **Runs from `file://`.** Browsers refuse ES modules from disk, so Vite emits
  one classic IIFE bundle and the data ships as classic scripts. On a hosted
  site a service worker, generated at build time with the exact file list,
  makes the app installable and offline.
- **A data pipeline, not a hand-made list.** `data-src/build-data.mjs` joins
  the official HSK 3.0 standard, the HSK 2.0 lists, CC-CEDICT, the BKRS
  Russian dictionary and Make Me a Hanzi into compact columnar files. Stroke
  data is split per character and loaded on demand.
- **Text analysis in the browser.** The deck generator segments Chinese text
  by longest dictionary match, keeps each word's source sentence and picks
  spoken senses from context (就行了 is "OK", not "to walk").
- **Translation as data.** UI strings are keyed by their English text and
  translated in one TSV per language; a build step checks that every
  placeholder survives translation.
- **No server at all.** Progress lives in `localStorage` with backup and
  restore to a file. Speech uses the browser's own Chinese voice; the timer
  music is synthesised with the Web Audio API.

## How it is built

| Part | Choice |
|---|---|
| UI | Preact 11, TypeScript (strict), hand-written CSS with light and dark tokens |
| Build | Vite 6, one IIFE bundle (`vite.config.ts`), service worker generated at build time |
| Graphics | Canvas 2D for the map and handwriting, SVG for stroke order |
| Audio | Web Speech API for pronunciation, Web Audio API for music |
| Files | fflate to read Word and EPUB files; Anki, Pleco, Quizlet and CSV export as text |
| Quality | `tsc --noEmit` and ESLint in GitHub Actions on Node 22 |
| Hosting | Any static host; `vercel.json` included |

## Layout

```
src/
  app.tsx              shell: routing, settings, home page
  tools/               one file per tool
    map/               HSK map: layouts, canvas renderer, UI
  lib/                 data loading, pinyin, numbers, zodiac, speech, audio, store
  ui/                  shared components, stroke-order player
  i18n/<lang>.json     generated translations
public/data/           built dictionary, HSK and stroke data (see DATA-LICENSES.md)
data-src/              data and translation build scripts, translation TSVs
docs/screenshots/      images for this README
```

## Running it

Open [darhaal-chinese.vercel.app](https://darhaal-chinese.vercel.app) and,
if you like, install it from the browser menu: after the first visit it works
offline. Or download the [latest release](https://github.com/Darhaal/Darhaal-Chinese/releases/latest),
unzip `darhaal-chinese-1.0.1.zip` and open `index.html`. No server needed.

To develop (Node.js 20 or newer):

```sh
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run lint
npm run build      # static site in dist/
```

The live site is deployed on Vercel from `main` on every push (`vercel.json`
sets the build and cache headers). Any other static host works too: upload
`dist/`.

Rebuilding the data needs the raw sources in `data-src/` (HSK 3.0 CSVs,
`complete.json`, `cedict_ts.u8`, `dabkrs.txt`, Make Me a Hanzi `graphics.txt`
and `dictionary.txt`), then `npm run data`. After editing a translation in
`data-src/i18n/<lang>.tsv`, run `npm run i18n`.

## License

- **Code:** [PolyForm Noncommercial 1.0.0](LICENSE). Free to use, study,
  change and share for any noncommercial purpose: personal study, schools,
  nonprofits, research. Commercial use needs permission.
- **Data:** the dictionary, HSK and stroke data keep their own licenses (MIT,
  CC BY-SA 4.0, Arphic Public License, LGPL). See
  [DATA-LICENSES.md](DATA-LICENSES.md).

## Credits

HSK 3.0 lists from [ivankra/hsk30](https://github.com/ivankra/hsk30), HSK 2.0
from [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary),
English meanings from [CC-CEDICT](https://cc-cedict.org/), Russian meanings
from [BKRS](https://bkrs.info/), stroke order and decomposition from
[Make Me a Hanzi](https://github.com/skishore/makemeahanzi).
