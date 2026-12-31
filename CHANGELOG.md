# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.2] - 2026-12-30

### Added

- **Focus** has a living picture behind the timer: a painted valley with a rice
  field. While the timer runs, a family walks along it: the grandfather mows,
  the women gather. On a break he smokes and they drink tea. The Scenery
  switch turns it off.

### Fixed

- The focus timer rings and moves on when another tool is open.
- The end bell is louder and strikes twice.
- Numbers: a tap on the sound button or a quick answer no longer cuts a
  number off and starts it again.
- Meanings for 车上, 姓名 and 不如说.
- The music play button is round.

## [1.0.1] - 2026-12-21

### Fixed

- Clicking a tile on the HSK map opens its card on a fresh visit. Before,
  clicks did nothing until an HSK level was picked or another setting
  changed.

### Added

- The app is live at https://darhaal-chinese.vercel.app, deployed from `main`.
- Link preview image and Open Graph and Twitter tags, canonical URL,
  `robots.txt` and `sitemap.xml` for the hosted site.

## [1.0.0] - 2026-12-21

First public release.

### Added

- **HSK Map**: 3,000 characters and 11,000 words of HSK 3.0 and HSK 2.0 on one
  zoomable map with three views (Islands, Mandala, Blocks), pinyin and tone
  colours on tiles, simplified and traditional script, search, hover cards,
  a detail panel with strokes, radical, parts and etymology, flashcard
  practice and a known-words list.
- **Practice Sheets**: printable sheets with 米字格 / 田字格 grids, stroke-order
  steps, tracing, pinyin strips, paragraph mode, handwriting search and PDF
  export through the browser.
- **Deck Generator**: any Chinese text or file (TXT, Word, EPUB, HTML,
  subtitles) into flashcards for Anki, Pleco, Quizlet or CSV, with filters and
  an in-app study mode.
- **Pinyin Workbench**: pinyin over hanzi with tone sandhi, tone marks from
  numbers, zhuyin and IPA, and a full syllable table with audio.
- **Chinese Numbers**: digits to Chinese and back up to 16 digits, money,
  percent, 大写 for cheques, rule-by-rule breakdown and practice.
- **Chinese Name**: a name from the sound of yours and chosen traits, a
  surname, shareable image cards, polls and class badges.
- **Chinese Zodiac**: sign by the real Chinese New Year date, element, birth
  hour, lunar date, compatibility and lucky things.
- **Focus Timer**: a Pomodoro tea cup with generative Chinese-style music,
  ambient sounds, tasks and statistics.
- **Word of the Day**: guess a two-character HSK word in six tries at three
  levels, with daily and endless modes.
- **Radicals**: 245 radicals with names, every HSK character by level and a
  guess-the-radical drill.
- Interface in English, Russian, Ukrainian, Spanish, French, Portuguese,
  Indonesian, Japanese, Korean and Thai; meanings in English, Russian or both.
- Light and dark themes, phone and desktop layouts, first-visit tutorials.
- Works offline: open `dist/index.html` from disk, or install the hosted site
  as an app (service worker and web manifest).
- Progress stays in the browser, with backup and restore to a file.
- Hover, press and keyboard-focus states on every control; language picker
  with flags; one switch to turn all tutorials off.

[Unreleased]: https://github.com/Darhaal/Darhaal-Chinese/compare/v1.0.2...HEAD
[1.0.2]: https://github.com/Darhaal/Darhaal-Chinese/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/Darhaal/Darhaal-Chinese/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/Darhaal/Darhaal-Chinese/releases/tag/v1.0.0
