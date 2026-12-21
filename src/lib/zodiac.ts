// Chinese zodiac: animals, elements, stems/branches, lunar year via Intl's chinese calendar, compatibility.

export type Bi = [string, string]; // [ru, en]
export interface Animal {
  zh: string; py: string; name: Bi; race: number; elem: number; yang: boolean;
  traits: Bi[]; story: Bi; strengths: Bi; watch: Bi; love: Bi; work: Bi; jobs: Bi;
  numbers: number[]; colours: Bi; flowers: Bi; dirs: Bi; idiom: { zh: string; py: string; m: Bi };
}

export const ELEMENTS: { zh: string; py: string; name: Bi; adj: Bi; color: string; text: Bi; nature: Bi }[] = [
  { zh: '木', py: 'mù', name: ['Дерево', 'Wood'], adj: ['Деревянный', 'Wood'], color: '#3f8a4f', nature: ['рост, щедрость, идеализм', 'growth, generosity, idealism'], text: ['Дерево тянется вверх: люди этой стихии добры, любят учиться и вдохновлять других. Им важно расти и видеть смысл.', 'Wood reaches upward: people of this element are kind, love learning and inspire others. They need growth and meaning.'] },
  { zh: '火', py: 'huǒ', name: ['Огонь', 'Fire'], adj: ['Огненный', 'Fire'], color: '#d1493a', nature: ['страсть, смелость, харизма', 'passion, courage, charisma'], text: ['Огонь светит и греет: энергия, азарт, яркие идеи и умение зажечь людей. Важно не сгореть самому.', 'Fire shines and warms: energy, drive, bright ideas and the gift of firing people up. The task is not to burn out.'] },
  { zh: '土', py: 'tǔ', name: ['Земля', 'Earth'], adj: ['Земляной', 'Earth'], color: '#b8892b', nature: ['надёжность, терпение, практичность', 'reliability, patience, practicality'], text: ['Земля держит и кормит: спокойствие, верность и здравый смысл. На таких людей опираются другие.', 'Earth holds and feeds: calm, loyalty and common sense. Others lean on these people.'] },
  { zh: '金', py: 'jīn', name: ['Металл', 'Metal'], adj: ['Металлический', 'Metal'], color: '#7f8794', nature: ['воля, точность, справедливость', 'will, precision, fairness'], text: ['Металл режет и звенит: сила воли, ясные принципы, стремление к качеству. Важно не быть слишком жёстким.', 'Metal cuts and rings: willpower, clear principles and a drive for quality. The risk is being too rigid.'] },
  { zh: '水', py: 'shuǐ', name: ['Вода', 'Water'], adj: ['Водяной', 'Water'], color: '#2b6cb0', nature: ['мудрость, гибкость, интуиция', 'wisdom, flexibility, intuition'], text: ['Вода находит путь: гибкий ум, интуиция, умение понять собеседника. Сила — в мягкости.', 'Water finds a way: a flexible mind, intuition and empathy. Its strength is softness.'] },
];
export const GENERATES = [1, 2, 3, 4, 0]; // wood→fire→earth→metal→water→wood
export const CONTROLS = [2, 3, 4, 0, 1];  // wood→earth, fire→metal, earth→water, metal→wood, water→fire

export const STEMS = '甲乙丙丁戊己庚辛壬癸';
export const STEM_PY = ['jiǎ', 'yǐ', 'bǐng', 'dīng', 'wù', 'jǐ', 'gēng', 'xīn', 'rén', 'guǐ'];
export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
export const BRANCH_PY = ['zǐ', 'chǒu', 'yín', 'mǎo', 'chén', 'sì', 'wǔ', 'wèi', 'shēn', 'yǒu', 'xū', 'hài'];

export const ANIMALS: Animal[] = [
  { zh: '鼠', py: 'shǔ', name: ['Крыса', 'Rat'], race: 1, elem: 4, yang: true, traits: [['находчивая', 'resourceful'], ['обаятельная', 'charming'], ['быстрая', 'quick']],
    story: ['Крыса прокатилась на спине Быка и спрыгнула у самого финиша — так она стала первой в Великой гонке.', 'The Rat rode on the Ox’s back and leapt off right at the finish, winning the Great Race.'],
    strengths: ['Сообразительность, умение найти выход и копить ресурсы, лёгкость в общении.', 'Wit, a knack for finding a way out and saving resources, easy social skills.'],
    watch: ['Может быть слишком расчётливой и беспокойной, распыляться на много дел.', 'Can be too calculating and restless, spreading over too many things.'],
    love: ['Преданная и заботливая, ценит уют и интересного собеседника.', 'Loyal and caring, values comfort and a clever partner.'],
    work: ['Видит возможности раньше других, хороша в переговорах и планировании.', 'Spots chances before others, good at negotiation and planning.'],
    jobs: ['предприниматель, аналитик, писатель, журналист', 'entrepreneur, analyst, writer, journalist'],
    numbers: [2, 3], colours: ['синий, золотой, зелёный', 'blue, gold, green'], flowers: ['лилия, фиалка', 'lily, African violet'], dirs: ['запад, северо-запад, юго-запад', 'west, northwest, southwest'],
    idiom: { zh: '鼠年大吉', py: 'shǔ nián dà jí', m: ['Счастливого года Крысы!', 'A lucky Year of the Rat!'] } },
  { zh: '牛', py: 'niú', name: ['Бык', 'Ox'], race: 2, elem: 2, yang: false, traits: [['трудолюбивый', 'hardworking'], ['надёжный', 'dependable'], ['терпеливый', 'patient']],
    story: ['Бык встал раньше всех и честно переплыл реку, но Крыса на его спине обогнала его на шаг.', 'The Ox rose first and swam the river honestly, but the Rat on his back beat him by a step.'],
    strengths: ['Выносливость, упорство, слово, на которое можно положиться.', 'Stamina, persistence and a word you can rely on.'],
    watch: ['Упрямство и трудность с переменами; держит обиды в себе.', 'Stubbornness and trouble with change; keeps grudges inside.'],
    love: ['Верный партнёр, выражает чувства делами, а не словами.', 'A faithful partner who shows love through deeds, not words.'],
    work: ['Доводит до конца то, что другие бросают; строит надолго.', 'Finishes what others drop and builds for the long run.'],
    jobs: ['инженер, врач, фермер, архитектор', 'engineer, doctor, farmer, architect'],
    numbers: [1, 4], colours: ['белый, жёлтый, зелёный', 'white, yellow, green'], flowers: ['тюльпан, вечнозелёные растения', 'tulip, evergreens'], dirs: ['север, юг', 'north, south'],
    idiom: { zh: '牛气冲天', py: 'niú qì chōng tiān', m: ['Сила быка до небес — неудержимый успех.', 'Ox power to the sky — unstoppable success.'] } },
  { zh: '虎', py: 'hǔ', name: ['Тигр', 'Tiger'], race: 3, elem: 0, yang: true, traits: [['смелый', 'brave'], ['уверенный', 'confident'], ['азартный', 'bold']],
    story: ['Тигр боролся с течением изо всех сил и пришёл третьим — сильным, но уставшим.', 'The Tiger fought the current with all his strength and came third, strong but tired.'],
    strengths: ['Отвага, харизма лидера, готовность защищать слабых.', 'Courage, a leader’s charisma and readiness to protect the weak.'],
    watch: ['Импульсивность и риск ради риска; не любит подчиняться.', 'Impulsiveness and risk for its own sake; dislikes taking orders.'],
    love: ['Страстный и щедрый, нужен партнёр, который даёт свободу.', 'Passionate and generous, needs a partner who gives freedom.'],
    work: ['Берётся за то, чего боятся другие, и ведёт команду за собой.', 'Takes on what others fear and leads the team forward.'],
    jobs: ['руководитель, спортсмен, военный, актёр', 'manager, athlete, officer, actor'],
    numbers: [1, 3, 4], colours: ['синий, серый, оранжевый', 'blue, grey, orange'], flowers: ['цинерария', 'cineraria'], dirs: ['восток, север, юг', 'east, north, south'],
    idiom: { zh: '虎虎生威', py: 'hǔ hǔ shēng wēi', m: ['Полон силы и величия, как тигр.', 'Full of a tiger’s power and might.'] } },
  { zh: '兔', py: 'tù', name: ['Кролик', 'Rabbit'], race: 4, elem: 0, yang: false, traits: [['мягкий', 'gentle'], ['изящный', 'elegant'], ['внимательный', 'thoughtful']],
    story: ['Кролик перепрыгивал по камням и доплыл на бревне — четвёртым, благодаря ловкости.', 'The Rabbit hopped across stones and floated on a log — fourth thanks to his agility.'],
    strengths: ['Такт, вкус, дипломатия; умеет создать уют и мир вокруг.', 'Tact, taste and diplomacy; creates comfort and peace around.'],
    watch: ['Избегает конфликтов даже тогда, когда нужно сказать «нет».', 'Avoids conflict even when a “no” is needed.'],
    love: ['Нежный и романтичный, ценит спокойствие и верность.', 'Tender and romantic, values calm and loyalty.'],
    work: ['Сглаживает острые углы, хорош в деталях и с людьми.', 'Smooths sharp corners, strong with details and people.'],
    jobs: ['дизайнер, дипломат, учитель, психолог', 'designer, diplomat, teacher, psychologist'],
    numbers: [3, 4, 6], colours: ['красный, розовый, фиолетовый', 'red, pink, purple'], flowers: ['жасмин, хоста', 'jasmine, plantain lily'], dirs: ['восток, юг, северо-запад', 'east, south, northwest'],
    idiom: { zh: '动如脱兔', py: 'dòng rú tuō tù', m: ['Быстр, как убегающий кролик.', 'Swift as a fleeing rabbit.'] } },
  { zh: '龙', py: 'lóng', name: ['Дракон', 'Dragon'], race: 5, elem: 2, yang: true, traits: [['яркий', 'magnetic'], ['амбициозный', 'ambitious'], ['великодушный', 'generous']],
    story: ['Дракон мог прилететь первым, но остановился, чтобы послать дождь людям, — и стал пятым.', 'The Dragon could have flown in first but stopped to bring rain to people, and came fifth.'],
    strengths: ['Энергия, вдохновение, вера в большое; умеет вести за собой.', 'Energy, inspiration and faith in big things; a natural leader.'],
    watch: ['Гордость и нетерпение; ждёт от других слишком многого.', 'Pride and impatience; expects too much from others.'],
    love: ['Пылкий и щедрый, ищет партнёра, которым может восхищаться.', 'Ardent and generous, seeks a partner to admire.'],
    work: ['Берётся за масштабные цели и заряжает команду.', 'Takes on big goals and energises the team.'],
    jobs: ['основатель компании, режиссёр, политик, изобретатель', 'founder, director, politician, inventor'],
    numbers: [1, 6, 7], colours: ['золотой, серебряный, серый', 'gold, silver, grey'], flowers: ['дицентра, драконов цветок', 'bleeding-heart, dragon flower'], dirs: ['запад, север, северо-запад', 'west, north, northwest'],
    idiom: { zh: '龙马精神', py: 'lóng mǎ jīng shén', m: ['Бодрость духа дракона и коня.', 'The vigour of a dragon and a horse.'] } },
  { zh: '蛇', py: 'shé', name: ['Змея', 'Snake'], race: 6, elem: 1, yang: false, traits: [['мудрая', 'wise'], ['загадочная', 'mysterious'], ['интуитивная', 'intuitive']],
    story: ['Змея спряталась на копыте Лошади и в последний момент выскользнула вперёд — шестой.', 'The Snake hid on the Horse’s hoof and slipped ahead at the last moment — sixth.'],
    strengths: ['Глубокий ум, интуиция, вкус и умение молчать вовремя.', 'Deep mind, intuition, taste and knowing when to stay silent.'],
    watch: ['Подозрительность и скрытность; долго помнит обиды.', 'Suspicion and secrecy; remembers slights for long.'],
    love: ['Притягательная и верная, ценит глубину, а не шум.', 'Alluring and loyal, values depth over noise.'],
    work: ['Видит суть, хорошо планирует и решает сложные задачи.', 'Sees the core, plans well and solves hard problems.'],
    jobs: ['учёный, юрист, исследователь, стратег', 'scientist, lawyer, researcher, strategist'],
    numbers: [2, 8, 9], colours: ['чёрный, красный, жёлтый', 'black, red, yellow'], flowers: ['орхидея, кактус', 'orchid, cactus'], dirs: ['восток, запад, юго-запад', 'east, west, southwest'],
    idiom: { zh: '画蛇添足', py: 'huà shé tiān zú', m: ['Пририсовать змее ноги — сделать лишнее.', 'Drawing legs on a snake — overdoing it.'] } },
  { zh: '马', py: 'mǎ', name: ['Лошадь', 'Horse'], race: 7, elem: 1, yang: true, traits: [['энергичная', 'energetic'], ['свободолюбивая', 'free-spirited'], ['открытая', 'outgoing']],
    story: ['Лошадь неслась к финишу, но Змея испугала её у самой черты — и Лошадь стала седьмой.', 'The Horse galloped to the finish, but the Snake startled her at the line — seventh.'],
    strengths: ['Энергия, оптимизм, любовь к движению и новым людям.', 'Energy, optimism and love of movement and new people.'],
    watch: ['Нетерпение и непостоянство; трудно сидеть на месте.', 'Impatience and restlessness; hard to sit still.'],
    love: ['Пылкая и честная, нужен партнёр-попутчик, а не сторож.', 'Ardent and honest, needs a fellow traveller, not a guard.'],
    work: ['Быстро учится, любит живые проекты и поездки.', 'Learns fast, loves lively projects and travel.'],
    jobs: ['гид, продажи, журналист, пилот', 'guide, sales, journalist, pilot'],
    numbers: [2, 3, 7], colours: ['жёлтый, зелёный', 'yellow, green'], flowers: ['калла, жасмин', 'calla lily, jasmine'], dirs: ['восток, запад, юг', 'east, west, south'],
    idiom: { zh: '马到成功', py: 'mǎ dào chéng gōng', m: ['Конь прибыл — успех пришёл: удача сразу.', 'The horse arrives, success follows: instant success.'] } },
  { zh: '羊', py: 'yáng', name: ['Коза', 'Goat'], race: 8, elem: 2, yang: false, traits: [['добрая', 'kind'], ['творческая', 'creative'], ['спокойная', 'calm']],
    story: ['Коза, Обезьяна и Петух вместе нашли плот и переплыли реку — Коза пришла восьмой.', 'The Goat, Monkey and Rooster found a raft and crossed together — the Goat came eighth.'],
    strengths: ['Доброта, чувство прекрасного, умение заботиться.', 'Kindness, a sense of beauty and the gift of care.'],
    watch: ['Тревожность и нерешительность; нужна поддержка.', 'Anxiety and indecision; needs support.'],
    love: ['Нежная и преданная, ищет тепло и надёжность.', 'Tender and devoted, seeks warmth and security.'],
    work: ['Сильна в творчестве и работе с людьми в спокойной обстановке.', 'Strong in creative work and with people in a calm setting.'],
    jobs: ['художник, музыкант, садовник, медсестра', 'artist, musician, gardener, nurse'],
    numbers: [2, 7], colours: ['коричневый, красный, фиолетовый', 'brown, red, purple'], flowers: ['гвоздика, примула', 'carnation, primrose'], dirs: ['север', 'north'],
    idiom: { zh: '三阳开泰', py: 'sān yáng kāi tài', m: ['Три солнца открывают благополучие (игра слов 阳/羊).', 'Three suns open prosperity (a pun on 阳 / 羊).'] } },
  { zh: '猴', py: 'hóu', name: ['Обезьяна', 'Monkey'], race: 9, elem: 3, yang: true, traits: [['умная', 'clever'], ['весёлая', 'playful'], ['изобретательная', 'inventive']],
    story: ['Обезьяна расчищала путь на плоту, ловко прыгая по веткам, — и стала девятой.', 'The Monkey cleared the way for the raft, leaping through branches, and came ninth.'],
    strengths: ['Изобретательность, юмор, быстрое решение задач.', 'Inventiveness, humour and fast problem-solving.'],
    watch: ['Хитрость и нетерпение к рутине; легко теряет интерес.', 'Craftiness and impatience with routine; loses interest easily.'],
    love: ['Весёлая и любопытная, ищет партнёра, с которым не скучно.', 'Fun and curious, wants a partner who is never boring.'],
    work: ['Находит нестандартные решения, быстро учит новое.', 'Finds unusual solutions and learns new things fast.'],
    jobs: ['программист, изобретатель, трейдер, актёр', 'programmer, inventor, trader, actor'],
    numbers: [4, 9], colours: ['белый, синий, золотой', 'white, blue, gold'], flowers: ['хризантема, лук-аллиум', 'chrysanthemum, allium'], dirs: ['север, северо-запад, запад', 'north, northwest, west'],
    idiom: { zh: '金猴献瑞', py: 'jīn hóu xiàn ruì', m: ['Золотая обезьяна приносит удачу.', 'The golden monkey brings good fortune.'] } },
  { zh: '鸡', py: 'jī', name: ['Петух', 'Rooster'], race: 10, elem: 3, yang: false, traits: [['честный', 'honest'], ['трудолюбивый', 'diligent'], ['наблюдательный', 'observant']],
    story: ['Петух заметил плот и позвал друзей; на берег он сошёл десятым.', 'The Rooster spotted the raft and called his friends; he stepped ashore tenth.'],
    strengths: ['Точность, честность, смелость говорить правду, организованность.', 'Precision, honesty, courage to speak the truth, organisation.'],
    watch: ['Критичность и прямолинейность; бывает слишком требовательным.', 'Criticism and bluntness; can be too demanding.'],
    love: ['Верный и заботливый, показывает любовь порядком и делами.', 'Loyal and caring, shows love through order and deeds.'],
    work: ['Любит ясные цели, держит качество и сроки.', 'Loves clear goals and keeps quality and deadlines.'],
    jobs: ['бухгалтер, редактор, хирург, менеджер проектов', 'accountant, editor, surgeon, project manager'],
    numbers: [5, 7, 8], colours: ['золотой, коричневый, жёлтый', 'gold, brown, yellow'], flowers: ['гладиолус, целозия', 'gladiolus, cockscomb'], dirs: ['запад, юго-восток, юг', 'west, southeast, south'],
    idiom: { zh: '闻鸡起舞', py: 'wén jī qǐ wǔ', m: ['Услышав петуха, встать и упражняться — усердие.', 'Rise at the rooster’s call to practise — diligence.'] } },
  { zh: '狗', py: 'gǒu', name: ['Собака', 'Dog'], race: 11, elem: 2, yang: true, traits: [['верная', 'loyal'], ['честная', 'honest'], ['справедливая', 'fair']],
    story: ['Собака любила воду и заигралась в реке, поэтому пришла лишь одиннадцатой.', 'The Dog loved water and played in the river too long, so she came only eleventh.'],
    strengths: ['Преданность, чувство справедливости, готовность помочь.', 'Devotion, a sense of justice and readiness to help.'],
    watch: ['Тревожность и пессимизм; трудно доверять новым людям.', 'Worry and pessimism; slow to trust new people.'],
    love: ['Самый верный партнёр, ценит честность больше всего.', 'The most faithful partner, values honesty above all.'],
    work: ['Надёжный член команды, защищает правила и людей.', 'A reliable team member who defends rules and people.'],
    jobs: ['юрист, врач, полицейский, социальный работник', 'lawyer, doctor, police officer, social worker'],
    numbers: [3, 4, 9], colours: ['красный, зелёный, фиолетовый', 'red, green, purple'], flowers: ['роза, орхидея', 'rose, orchid'], dirs: ['восток, юг, северо-восток', 'east, south, northeast'],
    idiom: { zh: '犬马之劳', py: 'quǎn mǎ zhī láo', m: ['Служить верно, как собака и конь.', 'To serve faithfully like a dog and a horse.'] } },
  { zh: '猪', py: 'zhū', name: ['Свинья', 'Pig'], race: 12, elem: 4, yang: false, traits: [['щедрая', 'generous'], ['искренняя', 'sincere'], ['жизнерадостная', 'cheerful']],
    story: ['Свинья проголодалась, поела и вздремнула по дороге — и всё равно добралась, последней.', 'The Pig got hungry, ate and napped on the way — and still made it, last.'],
    strengths: ['Щедрость, доброта, умение радоваться жизни и прощать.', 'Generosity, kindness, joy in life and the ability to forgive.'],
    watch: ['Доверчивость и любовь к удовольствиям; трудно отказывать.', 'Gullibility and love of pleasure; hard to say no.'],
    love: ['Тёплая и искренняя, создаёт дом, куда хочется возвращаться.', 'Warm and sincere, makes a home people want to return to.'],
    work: ['Трудится честно и дружно, хороша в сервисе и заботе.', 'Works honestly and kindly, good in service and care.'],
    jobs: ['повар, врач, ветеринар, организатор праздников', 'chef, doctor, vet, event planner'],
    numbers: [2, 5, 8], colours: ['жёлтый, серый, коричневый, золотой', 'yellow, grey, brown, gold'], flowers: ['гортензия, маргаритка', 'hydrangea, marguerite'], dirs: ['юго-восток, северо-восток', 'southeast, northeast'],
    idiom: { zh: '金猪送福', py: 'jīn zhū sòng fú', m: ['Золотая свинья приносит счастье.', 'The golden pig brings happiness.'] } },
];

export interface YearInfo { year: number; animal: number; stem: number; elem: number; yang: boolean }
export function yearInfo(lunarYear: number): YearInfo {
  const animal = (((lunarYear - 4) % 12) + 12) % 12;
  const stem = (((lunarYear - 4) % 10) + 10) % 10;
  return { year: lunarYear, animal, stem, elem: Math.floor(stem / 2), yang: stem % 2 === 0 };
}

const fmt = (() => { try { return new Intl.DateTimeFormat('en-u-ca-chinese', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }); } catch { return null; } })();
/** Lunar year / month / day for a Gregorian date (UTC). Falls back to Feb 4 boundary without Intl support. */
export function toLunar(d: Date): { year: number; month: number; leap: boolean; day: number } {
  if (fmt) {
    const parts = fmt.formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
    const year = +(get('relatedYear') || get('year'));
    const m = get('month');
    return { year, month: parseInt(m, 10), leap: /bis/.test(m), day: +get('day') };
  }
  const y = d.getUTCFullYear();
  const before = d.getUTCMonth() < 1 || (d.getUTCMonth() === 1 && d.getUTCDate() < 4);
  return { year: before ? y - 1 : y, month: 0, leap: false, day: 0 };
}
/** First day of the lunar year (Chinese New Year) for a Gregorian year. */
export function newYearDate(y: number): Date | null {
  if (!fmt) return null;
  for (let t = Date.UTC(y, 0, 19); t <= Date.UTC(y, 1, 21); t += 864e5) {
    const l = toLunar(new Date(t));
    if (l.year === y && l.month === 1 && l.day === 1 && !l.leap) return new Date(t);
  }
  return null;
}
/** Lunar date → Gregorian (search). */
export function fromLunar(y: number, m: number, day: number): Date | null {
  if (!fmt) return null;
  for (let t = Date.UTC(y, 0, 15); t <= Date.UTC(y + 1, 1, 28); t += 864e5) {
    const l = toLunar(new Date(t));
    if (l.year === y && l.month === m && l.day === day && !l.leap) return new Date(t);
  }
  return null;
}

/** Double-hour (时辰) animal for a birth hour: 23–1 rat, 1–3 ox, … */
export const hourAnimal = (h: number) => Math.floor(((h + 1) % 24) / 2);

const SECRET: Record<number, number> = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };
const HARM: Record<number, number> = { 0: 7, 7: 0, 1: 6, 6: 1, 2: 5, 5: 2, 3: 4, 4: 3, 8: 11, 11: 8, 9: 10, 10: 9 };
export const friendsOf = (a: number) => ({ secret: SECRET[a], allies: [(a + 4) % 12, (a + 8) % 12], clash: (a + 6) % 12, harm: HARM[a] });

export type Rel = 'same' | 'secret' | 'ally' | 'clash' | 'harm' | 'neutral';
export function relation(a: number, b: number): Rel {
  if (a === b) return 'same';
  const f = friendsOf(a);
  if (f.secret === b) return 'secret';
  if (f.allies.includes(b)) return 'ally';
  if (f.clash === b) return 'clash';
  if (f.harm === b) return 'harm';
  return 'neutral';
}
export const REL_SCORE: Record<Rel, number> = { secret: 96, ally: 88, same: 72, neutral: 62, harm: 38, clash: 26 };
export const REL_TEXT: Record<Rel, { zh: string; name: Bi; text: Bi }> = {
  secret: { zh: '六合', name: ['Тайные друзья', 'Secret friends'], text: ['Лучшая пара: дополняют друг друга и понимают без слов.', 'The best match: they complete each other and understand without words.'] },
  ally: { zh: '三合', name: ['Союзники', 'Allies'], text: ['Один «треугольник» гармонии: общие ценности и ритм жизни.', 'The same harmony triangle: shared values and pace of life.'] },
  same: { zh: '同属', name: ['Один знак', 'Same sign'], text: ['Легко понять друг друга, но сильные и слабые стороны тоже общие.', 'Easy to understand each other, but strengths and flaws are shared too.'] },
  neutral: { zh: '平', name: ['Нейтрально', 'Neutral'], text: ['Особых притяжений и конфликтов нет — всё решают сами люди.', 'No special pull or clash — it all depends on the people.'] },
  harm: { zh: '六害', name: ['Скрытое трение', 'Hidden friction'], text: ['Мелкие недопонимания копятся; помогает прямой разговор.', 'Small misunderstandings pile up; honest talk helps.'] },
  clash: { zh: '六冲', name: ['Противоположности', 'Opposites'], text: ['Знаки напротив друг друга в круге: искры и споры, но и сильный рост.', 'Opposite signs on the wheel: sparks and arguments, but strong growth too.'] },
};

/** Relation of a sign to a given year (太岁). */
export function yearFor(animal: number, year: YearInfo): { zh: string; name: Bi; text: Bi; tone: 'good' | 'mid' | 'bad' } {
  const r = relation(animal, year.animal);
  if (r === 'same') return { zh: '本命年', name: ['Ваш год — бэньмин-нянь', 'Your own year — běnmìngnián'], text: ['По традиции год своего знака непростой: носят красное «на удачу» и не спешат с большими решениями.', 'By tradition your own year is tricky: people wear red for luck and avoid rushed big decisions.'], tone: 'mid' };
  if (r === 'clash') return { zh: '冲太岁', name: ['Год-противник', 'A clashing year'], text: ['Ваш знак напротив знака года: перемены, переезды, неожиданности. Хорошо для смелых шагов, если всё взвесить.', 'Your sign is opposite the year: changes, moves, surprises. Good for bold steps if you weigh them.'], tone: 'bad' };
  if (r === 'harm') return { zh: '害太岁', name: ['Год мелких помех', 'A year of small snags'], text: ['Могут мешать мелочи и слухи. Помогают терпение и прямота.', 'Small snags and gossip may get in the way. Patience and directness help.'], tone: 'mid' };
  if (r === 'secret' || r === 'ally') return { zh: '合太岁', name: ['Дружественный год', 'A friendly year'], text: ['Ваш знак в гармонии с годом: удачное время для новых дел и знакомств.', 'Your sign is in harmony with the year: a good time for new projects and people.'], tone: 'good' };
  return { zh: '平年', name: ['Спокойный год', 'A steady year'], text: ['Год без особых влияний: результат зависит от ваших усилий.', 'A year without strong influences: results depend on your effort.'], tone: 'mid' };
}
