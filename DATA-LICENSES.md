# Data licenses

The code of Darhaal Chinese is under the PolyForm Noncommercial License 1.0.0
(see `LICENSE`). The data files the app ships in `public/data/` are built by
`npm run data` from the sources below and keep the licenses of those sources.

| Data | Source | License |
|---|---|---|
| HSK 3.0 word and character lists (official standard GF0025-2021) | [ivankra/hsk30](https://github.com/ivankra/hsk30) | MIT |
| HSK 2.0 word lists | [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) | MIT |
| English meanings | [CC-CEDICT](https://cc-cedict.org/) | CC BY-SA 4.0 |
| Russian meanings | [BKRS](https://bkrs.info/) dictionary dump | as published by BKRS |
| Stroke order, character decomposition and etymology | [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) | `graphics.txt`: Arphic Public License; `dictionary.txt`: LGPL (see `public/data/MAKEMEAHANZI-COPYING.txt`) |

## What this means

- `public/data/dict.js` and `public/data/hsk.js` contain meanings derived from
  CC-CEDICT. That part is shared under **CC BY-SA 4.0**: you may reuse it,
  also commercially, if you credit CC-CEDICT and share your changes under the
  same license. The noncommercial limit of `LICENSE` applies to the code, not
  to this data.
- `public/data/medians.js` and `public/data/strokes/` come from Make Me a
  Hanzi and stay under the Arphic Public License and the LGPL.
- The MIT-licensed HSK lists keep their copyright notices in
  `data-src/LICENSE`.
