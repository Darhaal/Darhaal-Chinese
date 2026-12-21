// Chinese name generator: sound matching (Latin / Cyrillic → pinyin syllables) + meaning (traits) + gender.
import { parseSyllable, unmark } from './pinyin';

export type Gender = 'f' | 'n' | 'm';
export const TRAITS = ['k', 'b', 'w', 'c', 's', 'a', 't', 'g', 'j', 'h', 'f', 'e'] as const;
export type Trait = (typeof TRAITS)[number];
export const TRAIT_NAMES: Record<Trait, [string, string, string]> = {
  k: ['Добрый', 'Kind', '善'], b: ['Смелый', 'Brave', '勇'], w: ['Мудрый', 'Wise', '智'], c: ['Спокойный', 'Calm', '静'],
  s: ['Светлый', 'Bright', '明'], a: ['Творческий', 'Creative', '艺'], t: ['Сильный', 'Strong', '强'], g: ['Нежный', 'Gentle', '柔'],
  j: ['Радостный', 'Joyful', '乐'], h: ['Честный', 'Honest', '诚'], f: ['Свободный', 'Free', '逸'], e: ['Изящный', 'Elegant', '雅'],
};
export const MBTI: Record<string, Trait[]> = {
  INTJ: ['w', 't'], INTP: ['w', 'f'], ENTJ: ['t', 'b'], ENTP: ['a', 'f'], INFJ: ['w', 'k'], INFP: ['g', 'a'], ENFJ: ['k', 's'], ENFP: ['j', 'a'],
  ISTJ: ['h', 'c'], ISFJ: ['k', 'g'], ESTJ: ['t', 'h'], ESFJ: ['k', 'j'], ISTP: ['c', 'b'], ISFP: ['e', 'g'], ESTP: ['b', 'j'], ESFP: ['j', 's'],
};

export interface NameChar { c: string; p: string; g: Gender; t: string; ru: string; en: string; ini: string; fin: string }

// char, pinyin, gender lean, trait tags, RU, EN
const RAW = `安,ān,n,c,покой,peace|爱,ài,f,kg,любовь,love|艾,ài,n,g,полынь-оберег,mugwort|奥,ào,m,w,глубокий,profound|雅,yǎ,f,e,изящная,elegant|亚,yà,n,,Азия,Asia|娅,yà,f,ge,изящество,grace
白,bái,n,h,белый, чистый,pure white|柏,bǎi,m,t,кипарис,cypress|宝,bǎo,n,j,сокровище,treasure|贝,bèi,f,j,драгоценная ракушка,precious shell|蓓,bèi,f,g,бутон,flower bud|彬,bīn,m,e,утончённый,refined|斌,bīn,m,wb,учёный и воин,cultured and martial|冰,bīng,f,c,лёд,ice|博,bó,m,w,эрудиция,erudite|波,bō,n,f,волна,wave|芭,bā,f,a,банановое дерево,plantain|布,bù,n,,ткань,cloth
灿,càn,n,s,сияющий,brilliant|晨,chén,n,s,утро,morning|辰,chén,n,w,светила, время,celestial|诚,chéng,n,h,искренность,sincerity|澄,chéng,n,c,прозрачный,clear|楚,chǔ,n,e,ясный,clear|春,chūn,f,j,весна,spring
丹,dān,f,h,алый,cinnabar|达,dá,m,w,достигать,accomplish|黛,dài,f,e,тушь для бровей,dark beauty|德,dé,m,h,добродетель,virtue|迪,dí,m,w,направлять,guide|蒂,dì,f,e,чашечка цветка,flower base|东,dōng,m,s,восток,east|栋,dòng,m,t,опора дома,pillar|朵,duǒ,f,j,цветок,blossom|多,duō,n,j,много,plenty
恩,ēn,n,k,милость,grace|尔,ěr,n,,так (книжн.),thus
帆,fān,n,b,парус,sail|凡,fán,n,f,скромный,humble|芳,fāng,f,g,аромат,fragrance|菲,fēi,f,e,душистая трава,fragrant grass|飞,fēi,m,f,летать,fly|芬,fēn,f,g,аромат,fragrance|峰,fēng,m,t,вершина,peak|风,fēng,n,f,ветер,wind|枫,fēng,n,a,клён,maple|福,fú,n,j,счастье,blessing|芙,fú,f,e,лотос,lotus|弗,fú,m,,не (книжн.),not
刚,gāng,m,t,твёрдый,firm|高,gāo,m,t,высокий,tall|歌,gē,f,a,песня,song|戈,gē,m,b,древнее копьё,dagger-axe|格,gé,n,h,принцип,principle|谷,gǔ,n,c,долина,valley|光,guāng,n,s,свет,light|国,guó,m,t,страна,nation
哈,hā,n,j,смех,laughter|海,hǎi,n,f,море,sea|涵,hán,n,c,глубина,depth|汉,hàn,m,h,молодец,good man|翰,hàn,m,a,кисть учёного,writing brush|航,háng,m,b,плавание,voyage|浩,hào,m,t,безбрежный,vast|豪,háo,m,b,герой,hero|禾,hé,n,c,колос,grain|和,hé,n,k,гармония,harmony|荷,hé,f,e,лотос,lotus|恒,héng,m,t,постоянство,constancy|亨,hēng,m,j,благополучие,prosperity|红,hóng,f,j,красный,red|宏,hóng,m,w,великий,grand|鸿,hóng,m,f,дикий гусь,swan goose|华,huá,n,e,великолепие,splendor|欢,huān,n,j,радость,joy|辉,huī,m,s,сияние,radiance|慧,huì,f,w,мудрость,wisdom|惠,huì,f,k,доброта,kindness
吉,jí,n,j,удача,luck|佳,jiā,f,e,прекрасная,fine|嘉,jiā,n,j,достойный,excellent|加,jiā,n,t,прибавлять,add|健,jiàn,m,t,здоровье,health|剑,jiàn,m,b,меч,sword|江,jiāng,m,f,река,river|娇,jiāo,f,g,нежная,delicate|杰,jié,m,a,выдающийся,outstanding|洁,jié,f,h,чистая,pure|婕,jié,f,e,изящная,graceful|金,jīn,n,t,золото,gold|锦,jǐn,f,a,парча,brocade|晶,jīng,f,s,кристалл,crystal|静,jìng,f,c,тишина,stillness|菁,jīng,f,a,цветение,lush bloom|景,jǐng,n,s,пейзаж,scenery|娟,juān,f,e,красивая,lovely|君,jūn,m,h,благородный,noble|俊,jùn,m,e,красивый,handsome
卡,kǎ,n,,карта,card|凯,kǎi,m,b,победа,triumph|康,kāng,n,t,здоровье,well-being|可,kě,f,j,милая,lovely|柯,kē,m,t,ветвь,branch|克,kè,m,t,преодолевать,overcome|坤,kūn,m,c,земля,earth
拉,lā,n,,тянуть,pull|莱,lái,n,c,лебеда (поэт.),wild herb|兰,lán,f,e,орхидея,orchid|岚,lán,f,f,горный туман,mountain mist|朗,lǎng,m,s,ясный,bright|乐,lè,n,j,радость,joy|勒,lè,n,,обуздать,rein|雷,léi,m,b,гром,thunder|蕾,lěi,f,g,бутон,bud|磊,lěi,m,h,открытый,open-hearted|黎,lí,n,s,рассвет,dawn|丽,lì,f,e,красота,beauty|莉,lì,f,g,жасмин,jasmine|立,lì,m,t,стоять твёрдо,stand firm|力,lì,m,t,сила,strength|理,lǐ,m,w,разум,reason|莲,lián,f,h,лотос,lotus|良,liáng,m,k,добрый,good|亮,liàng,m,s,светлый,bright|琳,lín,f,e,нефрит,jade|林,lín,n,c,лес,forest|玲,líng,f,a,звон нефрита,tinkling jade|灵,líng,n,a,одухотворённый,spirited|凌,líng,m,b,взмывать,soar|柳,liǔ,f,g,ива,willow|龙,lóng,m,b,дракон,dragon|露,lù,f,g,роса,dew|路,lù,n,f,путь,path|璐,lù,f,e,прекрасный нефрит,fine jade|鲁,lǔ,m,h,простодушный,simple|伦,lún,m,h,порядок,order|罗,luó,n,,сеть,net|洛,luò,n,e,река Ло,Luo river
玛,mǎ,f,e,агат,agate|马,mǎ,m,f,конь,horse|迈,mài,m,b,шагать вперёд,stride|曼,màn,f,e,изящная,graceful|美,měi,f,e,красота,beauty|梅,méi,f,t,слива мэй,plum blossom|蒙,méng,n,w,просвещать,enlighten|米,mǐ,n,j,рис,rice|敏,mǐn,n,w,сообразительный,quick-witted|明,míng,n,s,ясный,bright|铭,míng,m,h,помнить,engrave|墨,mò,n,a,тушь,ink|莫,mò,n,c,не (книжн.),not|默,mò,n,c,молчаливый,silent|木,mù,n,c,дерево,tree|穆,mù,m,c,торжественный,solemn|慕,mù,n,k,восхищаться,admire|姆,mǔ,f,,няня,nanny
娜,nà,f,e,изящная,graceful|纳,nà,m,k,принимать,embrace|南,nán,n,s,юг,south|楠,nán,n,t,дерево наньму,nanmu tree|妮,nī,f,j,девочка,girl|尼,ní,n,,монахиня,nun|宁,níng,n,c,покой,tranquil|诺,nuò,n,h,обещание,promise
欧,ōu,n,,Европа,Europe
帕,pà,f,,платок,kerchief|佩,pèi,f,e,уважать,admire|鹏,péng,m,f,птица Пэн,roc|平,píng,n,c,мир,peace|萍,píng,f,f,ряска (странник),wanderer|普,pǔ,n,k,всеобщий,universal
琪,qí,f,e,нефрит,fine jade|奇,qí,n,a,чудесный,wondrous|启,qǐ,m,w,открывать,open|倩,qiàn,f,e,обаятельная,charming|乔,qiáo,n,t,высокий,tall|琴,qín,f,a,цитра,zither|勤,qín,n,h,усердный,diligent|青,qīng,n,f,лазурный,azure|清,qīng,n,h,чистый,clear|晴,qíng,f,s,ясное небо,clear sky|秋,qiū,n,c,осень,autumn|琼,qióng,f,e,прекрасный нефрит,fine jade
然,rán,n,c,естественный,natural|蓉,róng,f,e,гибискус,hibiscus|荣,róng,n,j,слава,glory|瑞,ruì,n,j,благоприятный,auspicious|睿,ruì,m,w,проницательный,insightful|若,ruò,f,g,словно,as if
萨,sà,n,,бодхисаттва,bodhisattva|赛,sài,m,b,состязание,contest|桑,sāng,n,c,шелковица,mulberry|森,sēn,m,c,лес,forest|瑟,sè,f,a,гусли сэ,zither|莎,shā,f,e,осока,sedge|珊,shān,f,e,коралл,coral|山,shān,m,t,гора,mountain|善,shàn,n,k,добро,goodness|尚,shàng,m,h,почитать,esteem|诗,shī,f,a,стихи,poetry|世,shì,m,w,мир,world|舒,shū,f,c,непринуждённая,relaxed|书,shū,n,w,книга,book|帅,shuài,m,b,статный,dashing|思,sī,n,w,мысль,thought|斯,sī,n,,этот (книжн.),this|丝,sī,f,g,шёлк,silk|松,sōng,m,t,сосна,pine|素,sù,f,h,простота,simplicity|苏,sū,n,j,оживать,revive|索,suǒ,n,w,искать,seek
塔,tǎ,n,t,башня,tower|泰,tài,m,c,мир,serene|坦,tǎn,m,h,открытый,candid|棠,táng,f,e,яблоня,crabapple|汤,tāng,m,,суп,soup|涛,tāo,m,f,волны,billows|陶,táo,n,j,радостный,joyful|特,tè,m,a,особенный,special|提,tí,n,b,поднимать,uplift|天,tiān,n,f,небо,sky|甜,tián,f,j,сладкая,sweet|婷,tíng,f,e,изящная,graceful|庭,tíng,n,c,двор,courtyard|汀,tīng,f,c,отмель,sandbar|彤,tóng,f,s,алый,vermilion|童,tóng,n,j,детство,childlike|图,tú,n,a,замысел,vision|拓,tuò,m,b,осваивать,pioneer|托,tuō,m,k,поддерживать,support
娃,wá,f,j,малышка,baby|万,wàn,m,t,десять тысяч,myriad|婉,wǎn,f,g,мягкая,gentle|威,wēi,m,b,мощь,might|薇,wēi,f,g,роза,rose|维,wéi,n,t,поддерживать,uphold|伟,wěi,m,t,великий,great|卫,wèi,m,b,защищать,guard|温,wēn,n,g,тёплый,warm|文,wén,n,a,культура,culture|雯,wén,f,a,узорные облака,patterned clouds|沃,wò,n,j,плодородный,fertile|武,wǔ,m,b,воинский,martial|舞,wǔ,f,a,танец,dance|悟,wù,n,w,постигать,awaken
西,xī,n,,запад,west|希,xī,n,s,надежда,hope|曦,xī,n,s,утренний свет,sunlight|溪,xī,f,f,ручей,brook|霞,xiá,f,a,заря,rosy clouds|夏,xià,n,s,лето,summer|仙,xiān,f,e,фея,fairy|贤,xián,n,w,мудрый,virtuous|娴,xián,f,c,изящная,refined|翔,xiáng,m,f,парить,soar|祥,xiáng,n,j,благополучие,auspicious|潇,xiāo,m,f,вольный,free-spirited|晓,xiǎo,n,w,рассвет,daybreak|笑,xiào,f,j,улыбка,smile|心,xīn,n,k,сердце,heart|欣,xīn,n,j,радость,joy|新,xīn,n,a,новый,new|馨,xīn,f,g,аромат,fragrance|星,xīng,n,s,звезда,star|兴,xīng,m,j,процветание,prosper|雄,xióng,m,b,могучий,mighty|修,xiū,m,e,совершенствовать,cultivate|旭,xù,m,s,восход,rising sun|轩,xuān,m,f,величавый,lofty|萱,xuān,f,j,лилейник,daylily|雪,xuě,f,h,снег,snow|学,xué,n,w,учение,learning
妍,yán,f,e,красивая,beautiful|岩,yán,m,t,скала,rock|彦,yàn,m,w,талантливый,talented|燕,yàn,f,f,ласточка,swallow|阳,yáng,m,s,солнце,sun|洋,yáng,n,f,океан,ocean|扬,yáng,m,b,возносить,soar|瑶,yáo,f,e,драгоценный нефрит,precious jade|耀,yào,m,s,сиять,shine|叶,yè,n,c,лист,leaf|伊,yī,f,e,она (поэт.),she|依,yī,f,g,опора,reliance|怡,yí,f,j,радостная,cheerful|仪,yí,f,e,осанка,poise|艺,yì,n,a,искусство,art|毅,yì,m,b,стойкость,resolve|逸,yì,n,f,непринуждённый,carefree|义,yì,m,h,справедливость,justice|音,yīn,f,a,звук,sound|吟,yín,f,a,напевать,chant|英,yīng,n,b,героический,heroic|莹,yíng,f,h,кристальный,lustrous|颖,yǐng,f,w,одарённая,gifted|勇,yǒng,m,b,смелость,courage|永,yǒng,n,t,вечный,eternal|优,yōu,n,e,превосходный,excellent|悠,yōu,n,c,неспешный,leisurely|友,yǒu,n,k,друг,friend|尤,yóu,n,a,особенно,especially|宇,yǔ,m,f,вселенная,universe|雨,yǔ,f,c,дождь,rain|羽,yǔ,n,f,перо,feather|语,yǔ,n,w,речь,speech|玉,yù,f,e,нефрит,jade|裕,yù,m,j,изобилие,abundance|元,yuán,m,t,начало,origin|媛,yuán,f,e,красавица,beauty|远,yuǎn,m,f,далёкий,far-reaching|约,yuē,n,h,обещание,pledge|月,yuè,f,c,луна,moon|悦,yuè,f,j,радость,delight|越,yuè,m,b,превосходить,surpass|云,yún,n,f,облако,cloud|韵,yùn,f,a,созвучие,charm
泽,zé,m,k,благо,grace|哲,zhé,m,w,мудрец,sage|真,zhēn,n,h,истинный,true|珍,zhēn,f,e,сокровище,treasure|振,zhèn,m,b,воодушевлять,inspire|正,zhèng,m,h,честный,upright|芝,zhī,f,e,гриб линчжи,lingzhi|知,zhī,n,w,знать,knowing|志,zhì,m,b,стремление,ambition|智,zhì,n,w,ум,wisdom|中,zhōng,m,c,центр,center|忠,zhōng,m,h,верность,loyalty|舟,zhōu,n,f,лодка,boat|珠,zhū,f,e,жемчуг,pearl|卓,zhuó,m,a,выдающийся,eminent|子,zǐ,n,w,мудрец,sage|紫,zǐ,f,e,пурпур,purple|梓,zǐ,n,t,катальпа,catalpa|佐,zuǒ,n,k,помогать,assist`;

function parseRow(row: string): NameChar | null {
  const [c, p, g, t, ...rest] = row.split(',');
  // meanings may contain commas: RU is everything but the last field
  const en = rest.pop() || '';
  const ru = rest.join(',').trim();
  const sy = parseSyllable(unmark(p)[0]);
  if (!sy) return null;
  return { c, p, g: g as Gender, t, ru, en, ini: sy[0], fin: sy[1] };
}
export const CHARS: NameChar[] = RAW.split(/[|\n]/).map((r) => parseRow(r.trim())).filter(Boolean) as NameChar[];

const SURN = '王wáng 李lǐ 张zhāng 刘liú 陈chén 杨yáng 黄huáng 赵zhào 吴wú 周zhōu 徐xú 孙sūn 马mǎ 朱zhū 胡hú 郭guō 何hé 高gāo 林lín 罗luó 郑zhèng 梁liáng 谢xiè 宋sòng 唐táng 许xǔ 韩hán 冯féng 邓dèng 曹cáo 彭péng 曾zēng 肖xiāo 田tián 董dǒng 袁yuán 潘pān 于yú 蒋jiǎng 蔡cài 杜dù 叶yè 程chéng 苏sū 魏wèi 吕lǚ 丁dīng 任rèn 沈shěn 姚yáo 卢lú 姜jiāng 崔cuī 钟zhōng 谭tán 陆lù 汪wāng 范fàn 金jīn 石shí 廖liào 贾jiǎ 夏xià 韦wéi 方fāng 白bái 邹zōu 孟mèng 熊xióng 秦qín 邱qiū 江jiāng 尹yǐn 薛xuē 严yán 段duàn 雷léi 侯hóu 龙lóng 史shǐ 陶táo 黎lí 贺hè 顾gù 毛máo 郝hǎo 龚gōng 邵shào 万wàn 钱qián 武wǔ 戴dài 莫mò 孔kǒng 向xiàng 汤tāng 安ān 柯kē 艾ài 欧ōu 贝bèi 包bāo 柏bǎi 易yì 乌wū 康kāng 尤yóu 鲍bào 卡kǎ 伍wǔ 司sī 普pǔ 齐qí 纪jì 祝zhù 季jì 葛gě 尚shàng 舒shū 霍huò 博bó';
export const SURNAMES: NameChar[] = SURN.split(' ').map((x) => {
  const c = x[0], p = x.slice(1);
  const sy = parseSyllable(unmark(p)[0])!;
  return { c, p, g: 'n' as Gender, t: '', ru: '', en: '', ini: sy[0], fin: sy[1] };
});

// ---------- transliteration ----------
const CYR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'yi', є: 'ye', ґ: 'g' };
export function latin(s: string): string {
  return [...s.toLowerCase()].map((c) => CYR[c] ?? c).join('').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
}

export interface Syl { src: string; cands: [string, string, number][]; weak: boolean }

const VOW = 'aeiouy';
const ONSETS = ['tsch', 'sch', 'tch', 'sh', 'ch', 'zh', 'th', 'ph', 'kh', 'ts', 'tz', 'dz', 'ck', 'gh', 'qu', 'wh'];
const PAIRS: Record<string, string[]> = {
  ai: ['ai'], ay: ['ai'], ei: ['ei', 'ai'], ey: ['ei', 'ai'], au: ['ao'], ao: ['ao'], ou: ['ou', 'u'], ow: ['ou', 'ao'], oo: ['u'], ee: ['i'], ea: ['i', 'ia'],
  ia: ['ia', 'i'], ie: ['ie', 'i'], io: ['iao', 'iu'], iu: ['iu'], ua: ['ua'], uo: ['uo'], ue: ['üe', 'ui'], ui: ['ui'], oi: ['ai', 'uo'], oy: ['ai'], eu: ['ou'], ae: ['ai'], ya: ['ia'], ye: ['ie'], yo: ['iao', 'o'], yu: ['iu', 'ü'],
};
const SINGLE: Record<string, string[]> = { a: ['a'], e: ['ei', 'ai', 'e', 'ie'], i: ['i'], o: ['uo', 'o', 'ao', 'ou'], u: ['u', 'ou'], y: ['i'] };
const NASAL: Record<string, string[]> = { a: ['an', 'ang'], ai: ['an'], e: ['en', 'ian', 'an'], ei: ['en'], ie: ['ian'], i: ['in', 'ing'], o: ['ong', 'uan', 'an'], uo: ['ong'], ao: ['ang'], ou: ['ong'], u: ['un', 'en'], ia: ['ian', 'iang'], ua: ['uan', 'uang'], iu: ['ün'], ü: ['ün'] };
const NG: Record<string, string> = { a: 'ang', e: 'eng', i: 'ing', o: 'ong', u: 'ong', ia: 'iang', ua: 'uang' };

function onsetInitials(on: string, v0: string): string[] {
  const front = v0 === 'i' || v0 === 'e' || v0 === 'y';
  switch (on) {
    case '': return [''];
    case 'b': return ['b', 'p'];
    case 'p': return ['p', 'b'];
    case 'm': return ['m'];
    case 'f': case 'ph': return ['f'];
    case 'v': case 'w': case 'wh': return ['w', 'f'];
    case 'd': return ['d', 't'];
    case 't': case 'th': return ['t', 'd'];
    case 'n': return ['n'];
    case 'l': return ['l'];
    case 'r': return ['l', 'r'];
    case 'g': case 'gh': return front ? ['j', 'g'] : ['g', 'k'];
    case 'k': case 'ck': case 'q': return ['k', 'g'];
    case 'c': return front ? ['s', 'x'] : ['k'];
    case 'kh': case 'h': return ['h'];
    case 's': return v0 === 'i' ? ['x', 's'] : ['s', 'x'];
    case 'sh': case 'sch': return v0 === 'i' ? ['x', 'sh'] : ['sh', 'x'];
    case 'ch': case 'tch': case 'tsch': return front ? ['q', 'ch'] : ['ch', 'q'];
    case 'zh': return ['zh', 'j'];
    case 'j': return ['j', 'zh'];
    case 'ts': case 'tz': return ['c', 'z'];
    case 'z': case 'dz': return ['z', 'c'];
    case 'y': return ['y'];
    case 'qu': return ['k'];
    default: return [on[0]];
  }
}

const DEFAULT_FIN: Record<string, [string, string]> = {
  l: ['', 'er'], r: ['', 'er'], s: ['s', '-i'], z: ['z', '-i'], ts: ['c', '-i'], tz: ['c', '-i'], c: ['k', 'e'], k: ['k', 'e'], ck: ['k', 'e'], q: ['k', 'e'], g: ['g', 'e'], h: ['h', 'e'], kh: ['h', 'e'],
  d: ['d', 'e'], t: ['t', 'e'], th: ['t', 'e'], b: ['b', 'o'], p: ['p', 'u'], m: ['m', 'u'], n: ['n', 'en'], f: ['f', 'u'], ph: ['f', 'u'], v: ['f', 'u'], w: ['', 'u'],
  sh: ['sh', '-i'], sch: ['sh', '-i'], ch: ['q', 'i'], tch: ['q', 'i'], zh: ['zh', '-i'], j: ['j', 'i'], x: ['s', '-i'], dz: ['z', '-i'],
};

/** y/w onsets fold into a medial: ya → ['', 'ia'] etc. */
function withMedial(ini: string, fins: string[]): [string, string][] {
  if (ini === 'y') return fins.map((f) => ['', f.startsWith('i') || f.startsWith('ü') ? f : f === 'e' || f === 'ei' || f === 'ai' ? 'ie' : f === 'u' || f === 'ou' ? 'iu' : f === 'en' ? 'in' : f === 'uo' || f === 'o' ? 'o' : 'i' + f]);
  if (ini === 'w') return fins.map((f) => ['', f.startsWith('u') ? f : f === 'e' || f === 'ei' || f === 'i' ? 'ui' : f === 'en' ? 'un' : f === 'o' || f === 'ao' || f === 'ou' ? 'uo' : 'u' + f]);
  return fins.map((f) => {
    if (/^[jqx]$/.test(ini) && f.startsWith('u')) return [ini, 'ü' + f.slice(1)];
    if (/^(zh|ch|sh|z|c|s|r)$/.test(ini) && f === 'i') return [ini, '-i'];
    return [ini, f];
  });
}

export function nameToSyllables(name: string): Syl[] {
  const s = latin(name);
  const out: Syl[] = [];
  let i = 0;
  while (i < s.length) {
    // onset
    let on = '';
    if (s[i] === 'y' && i + 1 < s.length && VOW.includes(s[i + 1]) && s[i + 1] !== 'y') { on = 'y'; i++; }
    else if (!VOW.includes(s[i])) {
      on = ONSETS.find((o) => s.startsWith(o, i)) || s[i];
      i += on.length;
    }
    if (on === 'h' && i > 1 && VOW.includes(s[i - 2]) && (i >= s.length || !VOW.includes(s[i]))) continue;
    if (on === 'x') { out.push({ src: 'k', cands: [['k', 'e', 1]], weak: true }); on = 's'; }
    // vowels
    let v = '';
    if (i < s.length && VOW.includes(s[i])) {
      v = s[i]; i++;
      if (i < s.length && PAIRS[v + s[i]] && !(i + 1 < s.length && VOW.includes(s[i + 1]) && s[i] !== 'y' && s[i] !== 'u')) { v += s[i]; i++; }
    }
    if (!v) {
      if (!on) { i++; continue; }
      // doubled consonants (nn, ll) collapse into the next syllable's onset
      if (i < s.length && s[i] === on) continue;
      const d = DEFAULT_FIN[on] || [on[0], 'e'];
      // nasal after a vowel already merged as a coda; a lone n/m at the end is weak
      out.push({ src: on, cands: [[d[0], d[1], 1]], weak: true });
      continue;
    }
    // coda
    let coda = '';
    if (i < s.length && (s[i] === 'n' || s[i] === 'm') && (i + 1 >= s.length || !VOW.includes(s[i + 1]))) {
      if (s.startsWith('ng', i) && (i + 2 >= s.length || !VOW.includes(s[i + 2]))) { coda = 'ng'; i += 2; }
      else { coda = 'n'; i++; }
      // nn / mm: the second one starts the next syllable
      if (i < s.length && (s[i] === 'n' || s[i] === 'm') && i + 1 < s.length && VOW.includes(s[i + 1])) { /* next onset */ }
    }
    const v0 = v[0];
    let fins = v.length === 2 ? PAIRS[v] : SINGLE[v];
    if (coda === 'n') fins = [...new Set(fins.flatMap((f) => NASAL[f] || NASAL[v] || NASAL[v[v.length - 1]] || [f + 'n']))];
    if (coda === 'ng') fins = [...new Set(fins.map((f) => NG[f] || NG[v0] || f + 'ng'))];
    const inis = onsetInitials(on, v0);
    const cands: [string, string, number][] = [];
    inis.forEach((ini, a) => withMedial(ini, fins).forEach(([ii, ff], b) => cands.push([ii, ff, 1 - a * 0.15 - b * 0.08])));
    out.push({ src: on + v + coda, cands, weak: false });
    if (coda === 'n' && s[i - 1] === 'm' && i >= s.length) out.push({ src: 'm', cands: [['m', 'u', 1]], weak: true });
  }
  return out;
}

// ---------- scoring ----------
const SIM_I = [['b', 'p'], ['d', 't'], ['g', 'k', 'h'], ['j', 'q', 'x'], ['z', 'c', 's'], ['zh', 'ch', 'sh', 'r'], ['l', 'r', 'n'], ['f', 'h'], ['m', 'n'], ['x', 's', 'sh'], ['j', 'zh', 'g'], ['q', 'ch']];
const SIM_F = [['i', 'ei', 'ie', 'ui', 'ü'], ['e', 'ei', 'ai', 'ie'], ['o', 'uo', 'ou', 'ao'], ['u', 'ou', 'iu', 'ü'], ['an', 'ian', 'en', 'uan'], ['in', 'ing', 'en', 'eng'], ['ong', 'eng', 'ang'], ['ia', 'a', 'ie']];
const core = (f: string) => f.replace(/^[iuü](?=[aeo])/, '').replace(/^-/, '')[0];
function iniScore(a: string, b: string) { if (a === b) return 0.55; if (SIM_I.some((g) => g.includes(a) && g.includes(b))) return 0.32; return 0; }
function finScore(a: string, b: string) {
  if (a === b) return 0.45;
  if (a.replace(/n?g?$/, '') === b.replace(/n?g?$/, '')) return 0.32; // an / ang / a
  if (core(a) === core(b)) return 0.22;
  if (SIM_F.some((g) => g.includes(a) && g.includes(b))) return 0.2;
  return 0;
}
export function soundScore(syl: Syl, c: { ini: string; fin: string }): number {
  let best = 0;
  for (const [i, f, w] of syl.cands) best = Math.max(best, w * (iniScore(i, c.ini) + finScore(f, c.fin)));
  return best;
}

export interface GenOpts { gender: Gender; traits: Trait[]; balance: number; count: 1 | 2 }
export interface Pick { syl: Syl; char: NameChar; sound: number; meaning: number; score: number }

export function rankChars(syl: Syl, o: GenOpts, exclude: string[] = []): Pick[] {
  const ws = o.balance / 100, wm = 1 - ws;
  return CHARS.filter((c) => !exclude.includes(c.c)).map((c) => {
    const sound = soundScore(syl, c);
    const hits = o.traits.filter((t) => c.t.includes(t)).length;
    const meaning = o.traits.length ? Math.min(1, hits / Math.max(1, Math.min(2, o.traits.length)) + (c.t ? 0.15 : 0)) : c.t ? 0.6 : 0;
    const gender = c.g === 'n' || c.g === o.gender || o.gender === 'n' ? 0 : -0.55;
    const score = ws * sound + wm * meaning * 0.9 + gender + (c.t ? 0.04 : -0.08);
    return { syl, char: c, sound, meaning, score };
  }).filter((x) => x.sound >= (o.balance >= 25 ? 0.3 : 0)).sort((a, b) => b.score - a.score);
}

export interface Variant { given: Pick[]; surname: NameChar | null; score: number }

/** Pick the syllables that carry the name: the first strong ones. */
export function keySyllables(syls: Syl[], count: number): Syl[] {
  const strong = syls.filter((s) => !s.weak);
  const list = strong.length ? strong : syls;
  if (count === 1) return list.slice(0, 1);
  if (list.length >= 2) return list.slice(0, 2);
  // one strong syllable: borrow the next weak one (Max → 马克)
  const i = syls.indexOf(list[0]);
  const extra = syls.slice(i + 1).find((x) => x.weak) || syls.slice(0, i).reverse().find((x) => x.weak);
  return extra ? (syls.indexOf(extra) > i ? [list[0], extra] : [extra, list[0]]) : list.slice(0, 1);
}

export function surnameFor(surname: string): NameChar | null {
  const syls = nameToSyllables(surname);
  if (!syls.length) return null;
  const first = syls[0];
  let best: NameChar | null = null, bs = -1;
  SURNAMES.forEach((c, i) => { const sc = soundScore(first, c) - i * 0.0008; if (sc > bs) { bs = sc; best = c; } });
  return best;
}

export function generate(given: string, surname: string, o: GenOpts, n = 8): Variant[] {
  const syls = keySyllables(nameToSyllables(given), o.count);
  if (!syls.length) return [];
  const sur = surname.trim() ? surnameFor(surname) : null;
  const lists = syls.map((s) => rankChars(s, o).slice(0, 7));
  const out: Variant[] = [];
  const sc = (p: Pick) => p.score;
  if (lists.length === 1) lists[0].forEach((p) => out.push({ given: [p], surname: sur, score: sc(p) }));
  else for (const a of lists[0]) for (const b of lists[1]) { if (a.char.c === b.char.c) continue; const gfit = a.char.g === b.char.g || a.char.g === 'n' || b.char.g === 'n' ? 0 : -0.2; out.push({ given: [a, b], surname: sur, score: sc(a) + sc(b) + gfit }); }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, n);
}
