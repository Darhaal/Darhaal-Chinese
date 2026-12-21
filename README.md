# Darhaal Chinese

**Chinese without the chaos.** Ten free tools for learning Chinese in one web
app: an HSK map of every word, printable practice sheets, flashcards from any
text, pinyin, numbers, a Chinese name, the zodiac, a focus timer, a daily word
game and radicals. No account, no tracking, works offline.

![Darhaal Chinese icon](public/brand/icon-128.png)

## Tools

| Tool | What it does |
|---|---|
| HSK Map | 3,000 characters and 11,000 words of HSK 3.0 and 2.0 on one map. Mark what you know and watch it fill with colour. |
| Practice Sheets | Pick words, a grid (米字格, 田字格) and stroke-order hints, then print or save as PDF. |
| Deck Generator | Paste text or open a file: new words become cards for Anki, Pleco, Quizlet or CSV. |
| Pinyin Workbench | Pinyin over hanzi with tone sandhi, tone marks from numbers, every syllable with IPA, zhuyin and sound. |
| Chinese Numbers | Digits to Chinese and back, money, percent, 万 and 亿, 大写, every rule explained, plus practice. |
| Chinese Name | A real name that sounds like yours, a surname, and a card to share. |
| Chinese Zodiac | Your sign by the real Chinese New Year date, element, birth hour, matches and lucky things. |
| Focus Timer | A Pomodoro cup of tea with generative Chinese-style music and ambience. |
| Word of the Day | Guess a two-character HSK word in six tries, at three levels. |
| Radicals | 245 radicals with names, every HSK character by level, and a drill. |

Interface languages: English, Russian, Ukrainian, Spanish, French, Portuguese,
Indonesian, Japanese, Korean and Thai. Word meanings in English, Russian or
both. Light and dark themes; phone and desktop layouts.

Progress (known words, settings, stats) is stored only in your browser. Use
**Settings → Save to file** to back it up or move it to another device.

## Use it

- **Online**: open the hosted site and, if you like, install it as an app
  from the browser menu. After the first visit it works offline.
- **From disk**: download the release archive, unzip it and double-click
  `index.html`. No server is needed.

Speech uses the browser's own Chinese voice. Edge and Chrome on Windows,
macOS, Android and iOS have one; some Linux browsers do not.

## Develop

Requires Node.js 20 or newer.

```sh
npm install
npm run dev        # dev server at http://localhost:5173
npm run typecheck
npm run lint
npm run build      # production build in dist/
```

`dist/` is a static site: `dist/index.html` opens from disk, and the same
folder can be served by any static host.

### Data

The prebuilt data is in `public/data/`. To rebuild it, put the raw sources in
`data-src/` (HSK 3.0 CSVs, `complete.json`, `cedict_ts.u8`, `dabkrs.txt`,
Make Me a Hanzi `graphics.txt` and `dictionary.txt`) and run `npm run data`.

### Translations

Interface strings are keyed by their English text. Translations live in
`data-src/i18n/<lang>.tsv` (`id<TAB>text`, ids from `data-src/i18n-keys.tsv`).
After editing a TSV, run `npm run i18n` to rebuild `src/i18n/<lang>.json`.
`node data-src/i18n-extract.mjs` regenerates the key list after UI text
changes; check that the ids still match before rebuilding.

## Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project**, import the repository.
3. Vercel reads `vercel.json`: build command `npm run build`, output `dist`.
   No environment variables are needed.

Any other static host works too: upload the contents of `dist/`.

## License

- **Code**: [PolyForm Noncommercial License 1.0.0](LICENSE). Free to use,
  study, change and share for any noncommercial purpose (personal study,
  schools, nonprofits, research). Commercial use needs separate permission.
- **Data**: the dictionary, HSK and stroke data keep their own licenses
  (MIT, CC BY-SA 4.0, Arphic Public License, LGPL). See
  [DATA-LICENSES.md](DATA-LICENSES.md).

## Credits

HSK 3.0 lists from [ivankra/hsk30](https://github.com/ivankra/hsk30), HSK 2.0
from [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary),
English meanings from [CC-CEDICT](https://cc-cedict.org/), Russian meanings
from [BKRS](https://bkrs.info/), stroke order and decomposition from
[Make Me a Hanzi](https://github.com/skishore/makemeahanzi).
