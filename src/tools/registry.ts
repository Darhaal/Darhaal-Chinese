import { L } from '../lib/store';

export type ToolId = 'map' | 'sheets' | 'deck' | 'pinyin' | 'numbers' | 'names' | 'zodiac' | 'focus' | 'daily' | 'radicals';
export type CatId = 'vocab' | 'writing' | 'sound' | 'everyday' | 'tools';

export interface ToolInfo { id: ToolId; glyph: string; color: string; cat: CatId; name: () => string; short: () => string; long: () => string; panel?: boolean }

export const TOOLS: ToolInfo[] = [
  { id: 'map', panel: true, glyph: '图', color: 'linear-gradient(135deg,#2f9e6e,#1f6f62)', cat: 'vocab',
    name: () => L('Карта HSK', 'HSK Map'), short: () => L('Все слова HSK на одной карте', 'Every HSK word on one map'),
    long: () => L('3000 иероглифов и 11 000 слов HSK 3.0 и 2.0 на одной карте. Отмечайте знакомые и смотрите, как карта наполняется цветом.', '3,000 characters and 11,000 words of HSK 3.0 and 2.0 on one map. Mark what you know and watch it fill with colour.') },
  { id: 'sheets', panel: true, glyph: '写', color: 'linear-gradient(135deg,#c23a2b,#8e2a20)', cat: 'writing',
    name: () => L('Прописи', 'Sheets'), short: () => L('Прописи для печати и PDF', 'Printable practice sheets'),
    long: () => L('Слова, сетка, порядок черт. Распечатайте или сохраните в PDF.', 'Pick words, a grid and stroke order, then print or save as PDF.') },
  { id: 'deck', panel: true, glyph: '卡', color: 'linear-gradient(135deg,#5961d1,#3a3f9c)', cat: 'vocab',
    name: () => L('Карточки из текста', 'Deck Generator'), short: () => L('Любой текст — во флешкарты', 'Any Chinese text into flashcards'),
    long: () => L('Вставьте текст или откройте файл: новые слова станут карточками для Anki, Pleco, Quizlet или CSV.', 'Paste text or open a file: new words become cards for Anki, Pleco, Quizlet or CSV.') },
  { id: 'pinyin', glyph: '音', color: 'linear-gradient(135deg,#2b8cc4,#1d5f8c)', cat: 'sound',
    name: () => L('Пиньинь', 'Pinyin Workbench'), short: () => L('Тоны, пиньинь и каждый звук', 'Tones, pinyin and every sound'),
    long: () => L('Пиньинь над иероглифами, знаки тона из цифр, таблица всех слогов с МФА и чжуинь.', 'Pinyin over hanzi, tone marks from numbers, every syllable with IPA and zhuyin.') },
  { id: 'numbers', glyph: '数', color: 'linear-gradient(135deg,#dc6a33,#a8481d)', cat: 'everyday',
    name: () => L('Китайские числа', 'Chinese Numbers'), short: () => L('Из цифр в китайский и обратно', 'Digits to Chinese and back'),
    long: () => L('До 16 цифр, деньги и проценты, 万 и 亿, 大写, объяснение каждого правила и тренировка.', 'Up to 16 digits, money and percent, 万 and 亿, 大写, every rule explained, plus practice.') },
  { id: 'names', glyph: '名', color: 'linear-gradient(135deg,#cc4b85,#93305d)', cat: 'everyday',
    name: () => L('Китайское имя', 'Chinese Name'), short: () => L('Настоящее имя, созвучное вашему', 'A real name that sounds like yours'),
    long: () => L('Имя по звучанию и чертам характера, фамилия по звукам вашей, карточка для сторис.', 'A name from your sound and traits, a surname from yours, a card to share.') },
  { id: 'zodiac', glyph: '肖', color: 'linear-gradient(135deg,#b8892b,#86621a)', cat: 'everyday',
    name: () => L('Китайский зодиак', 'Chinese Zodiac'), short: () => L('Ваш знак по точной дате', 'Your sign by the real date'),
    long: () => L('Животное, стихия, лунный день рождения, совместимость и талисманы — по дате и времени рождения.', 'Animal, element, lunar birthday, matches and lucky things from your birth date and time.') },
  { id: 'focus', glyph: '时', color: 'linear-gradient(135deg,#3f8a8f,#245f63)', cat: 'tools',
    name: () => L('Фокус', 'Focus Timer'), short: () => L('Помодоро с чаем и музыкой', 'Pomodoro with tea and music'),
    long: () => L('Чашка чая пустеет, пока вы работаете, и наполняется в перерыв. Музыка и звуки атмосферы.', 'A cup of tea that empties while you focus and refills on breaks. Music and ambience.') },
  { id: 'daily', glyph: '猜', color: 'linear-gradient(135deg,#9a52c4,#6a338d)', cat: 'vocab',
    name: () => L('Слово дня', 'Word of the Day'), short: () => L('Угадайте слово HSK за 6 попыток', 'Guess the HSK word in 6 tries'),
    long: () => L('Каждый день новое слово для трёх уровней. Подсказки по иероглифу, инициали, финали и тону.', 'A new word every day at three levels. Clues for character, initial, final and tone.') },
  { id: 'radicals', glyph: '部', color: 'linear-gradient(135deg,#7a8a3a,#55621f)', cat: 'writing',
    name: () => L('Ключи', 'Radicals'), short: () => L('Части, из которых строятся иероглифы', 'The building blocks of characters'),
    long: () => L('245 ключей HSK с названиями и всеми иероглифами по уровням, состав иероглифа и тренировка «угадай ключ».', '245 HSK radicals with names and every character by level, plus a guess-the-radical drill.') },
];

export const CATS: { id: CatId; name: () => string }[] = [
  { id: 'vocab', name: () => L('Лексика и HSK', 'Vocabulary & HSK') },
  { id: 'writing', name: () => L('Иероглифы и письмо', 'Characters & writing') },
  { id: 'sound', name: () => L('Пиньинь и звуки', 'Pinyin & sounds') },
  { id: 'everyday', name: () => L('Китай каждый день', 'Everyday China') },
  { id: 'tools', name: () => L('Инструменты', 'Tools') },
];

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
