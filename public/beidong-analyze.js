/**
 * 第六章《被动与主动》分析核心（浏览器与 Node 共用，UMD 形式）
 * 浏览器：<script src="./beidong-analyze.js"></script> 后使用 window.BeidongAnalyze
 * Node：const { analyzePassive } = require('./public/beidong-analyze.js')
 *
 * 统计口径（设计方案第 2 节，严格执行）：
 * - 被动指数 = （结构被动句数 + 非人称被动句数）÷ 句子总数 × 100
 * - 英文四类：syntactic（结构被动：be/get + 过去分词）、impersonal（非人称被动：
 *   It is said / well known / generally considered … that …）、notional（意义被动：
 *   主动形式表被动意义，如 sell / winds up / dresses）、active（主动）。
 *   拿不准的句子标为 unknown（待判断），计入分母、不计入分子，课堂上由学生人工判定。
 * - 中文：结构被动（被/让/给/叫/受/遭/蒙/为……所）、处置式（把/将）、通称泛称主语
 *   （人/有人/人们/大家/人家/别人/某人/众所周知……）；中文只做本地对照统计——
 *   中文结构被动指数不提交到班级数据墙（避免与英文被动指数混在同一个平均数里）。
 * - 英文按 . ! ? 切句（先保护 A.D. / U.S. / e.g. / i.e. 等缩写中的句点；不含字母的
 *   碎片不计句）；词数按空格分词，连字符词计 1 词（沿用 fanfu-analyze.js 口径）；
 *   平均句长 = 总词数 ÷ 句子数。
 * - 意义被动的判定是模式判定（教材 7 例的句式），不是语义分析器：其他主动形式表
 *   被动意义的句子，规则可能判为主动，课堂上由学生人工判定。
 * - 中文“被”字须防假阳性：被子、被单等名词不算被动；让/给/叫须后跟动词才算被动
 *   （“叫你猜对了”算，“叫他一声”不算）；将字须防将来时（将在/将会/将要不算处置式）。
 * - 空文本返回全 0；所有数值保留两位小数（round2）。
 *
 * 实测参照（test/ch6.mjs 复核）：教材 81 句例句英文侧——结构被动 63、非人称被动 1、
 * 意义被动 7、主动 10，被动指数 79.01%；中文侧（按组计）——结构被动 13 组、
 * 处置式 9 组、通称泛称 8 组，中文结构被动指数 16.05%。带 by-施事的被动句 21 句
 * （约 33%），无明言施事 43 句（约 67%）；第 73 句 in meters by second 里的 by
 * 不是施事，不计。
 * （以下数值以 test/ch6.mjs 实测为准，写于此备查。）
 */
(function (root, factory) {
var api = factory();
if (typeof module !== 'undefined' && module.exports) {
module.exports = api;
}
root.BeidongAnalyze = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';

/* ---------- 词表 ---------- */

// be 动词与 get（结构被动式的助动词部分）
var BE_FORMS = { am: 1, is: 1, are: 1, was: 1, were: 1, be: 1, been: 1, being: 1 };
var GET_FORMS = { get: 1, gets: 1, got: 1, gotten: 1 };

// 不规则过去分词（be/get 之后出现即判定结构被动）
var PARTICIPLES = {
caught: 1, told: 1, made: 1, run: 1, spoken: 1, done: 1, broken: 1, spent: 1,
shaped: 1, given: 1, taken: 1, known: 1, blown: 1, dealt: 1, paid: 1,
overcome: 1, written: 1, chosen: 1, driven: 1, eaten: 1, fallen: 1,
forgotten: 1, frozen: 1, hidden: 1, ridden: 1, risen: 1, seen: 1, shaken: 1,
stolen: 1, sworn: 1, torn: 1, woken: 1, worn: 1, begun: 1, drunk: 1, sung: 1,
sunk: 1, rung: 1, bound: 1, found: 1, fought: 1, bought: 1, brought: 1,
built: 1, cut: 1, hit: 1, hurt: 1, kept: 1, left: 1, lent: 1, lost: 1,
meant: 1, met: 1, put: 1, read: 1, sent: 1, set: 1, shut: 1, sold: 1,
sat: 1, slept: 1, taught: 1, thought: 1, understood: 1, won: 1,
withdrawn: 1, forbidden: 1, mistaken: 1, proven: 1, shown: 1, grown: 1,
drawn: 1, flown: 1, laid: 1, lain: 1, borne: 1, born: 1, beaten: 1,
bitten: 1, bled: 1, bred: 1, broadcast: 1, burnt: 1, burst: 1, cast: 1,
clung: 1, cost: 1, crept: 1, dug: 1, dreamt: 1, dwelt: 1, fed: 1, felt: 1,
fled: 1, flung: 1, forecast: 1, foretold: 1, ground: 1, hung: 1, heard: 1,
held: 1, hid: 1, knelt: 1, knit: 1, led: 1, leapt: 1, learnt: 1, lit: 1,
misled: 1, mown: 1, overcame: 1, overdone: 1, overtaken: 1, pled: 1,
proved: 1, rang: 1, rid: 1, rode: 1, sank: 1, saw: 1, sought: 1, sewn: 1,
shone: 1, shod: 1, shot: 1, shrunk: 1, slit: 1, smelt: 1, sowed: 1,
sped: 1, spelt: 1, spilled: 1, spun: 1, split: 1, spoilt: 1, spread: 1,
sprung: 1, stood: 1, stuck: 1, stung: 1, struck: 1, striven: 1, strove: 1,
swore: 1, swept: 1, swelled: 1, swung: 1, tore: 1, thrust: 1, trod: 1,
undertook: 1, undid: 1, undone: 1, upheld: 1, upset: 1, woke: 1, wore: 1,
wove: 1, wept: 1, withdrew: 1, withstood: 1, wrung: 1, bent: 1, bet: 1,
bid: 1, bled: 1, bless: 1, blest: 1, clad: 1, dealt: 1, dived: 1, dove: 1,
dwelled: 1, fit: 1, fled: 1, forbad: 1, forbade: 1, forbid: 1, foreseen: 1,
forgave: 1, forgiven: 1, forsook: 1, forsaken: 1, froze: 1, got: 1,
grinned: 1, ground: 1, hanged: 1, hid: 1, input: 1, inset: 1, interwove: 1,
interwoven: 1, inlaid: 1, leaped: 1, lighted: 1, offset: 1, outdid: 1,
outdone: 1, overcame: 1, overheard: 1, overridden: 1, overrode: 1,
overslept: 1, overtook: 1, overthrown: 1, overthrew: 1, partook: 1,
partaken: 1, redone: 1, redid: 1, rewound: 1, rewrote: 1,
rewritten: 1, shook: 1, shone: 1, shrank: 1, slid: 1, slung: 1, slunk: 1,
smitten: 1, smote: 1, snuck: 1, sowed: 1, spat: 1, spoiled: 1, stank: 1,
stuck: 1, stung: 1, strode: 1, stricken: 1, strove: 1, sublet: 1,
throve: 1, thrived: 1, underwent: 1, undergone: 1, undertook: 1,
underwent: 1, undid: 1, unwound: 1, upset: 1, waylaid: 1, wed: 1,
wept: 1, wet: 1, withdrew: 1, withstood: 1, withstand: 1, withstood: 1,
wound: 1, wrecked: 1, wrung: 1
};

// be/get 与过去分词之间允许的副词（deliberately、seriously、well、soon 等）
var MID_ADVERBS = {
well: 1, soon: 1, often: 1, justly: 1, always: 1, never: 1, already: 1,
still: 1, also: 1, even: 1, really: 1, very: 1, quite: 1, fully: 1,
highly: 1, widely: 1, commonly: 1, frequently: 1, generally: 1,
usually: 1, recently: 1, finally: 1, badly: 1, seriously: 1, deliberately: 1
};

// 非人称被动 it is … that … 中的动词
var IMPERSONAL_VERBS = {
said: 1, believed: 1, reported: 1, thought: 1, expected: 1, hoped: 1,
understood: 1, assumed: 1, estimated: 1, known: 1, considered: 1,
rumoured: 1, rumored: 1, felt: 1, supposed: 1, acknowledged: 1
};

// 意义被动：教材 7 例的句式（模式判定，非语义分析）
var NOTIONAL_PATTERNS = [
  /\bsells?\s+like\s+hot\s+cakes\b/i,
  /\bwinds?\s+up\s+(at|in|on|by|near)\b/i,
  /\bwinds?\s+up\s*$/i,
  /\bdress(?:es)?\s+(beautifully|well)\b/i,
  /\bfilled\s+(rapidly|quickly|soon)\b/i,
  /\bwash(?:es)?\s+(very\s+)?well\b/i,
  /\bis\s+printing\s*$/i,
  /\bis\s+working\s+out\s*$/i
];

// 句首从属连词 + 过去分词（When asked … / Though defeated …）：省略式被动
var LEAD_PARTICIPLE = /^\s*(when|while|if|though|although|as|once)\s+([A-Za-z]+)/i;

// 人称代词与人称名词（主动句主语的判定参考）
var PERSON_PRONOUNS = { i: 1, we: 1, you: 1, he: 1, she: 1, they: 1 };
var PERSON_NOUNS = {
man: 1, woman: 1, boy: 1, girl: 1, child: 1, children: 1, baby: 1,
people: 1, person: 1, teacher: 1, student: 1, students: 1, mother: 1,
father: 1, friend: 1, friends: 1, brother: 1, sister: 1, author: 1,
reader: 1, readers: 1, worker: 1, workers: 1, doctor: 1, farmer: 1,
sailor: 1, sailors: 1, journalist: 1, traveler: 1, travelers: 1,
traveller: 1, travellers: 1, visitor: 1, neighbor: 1, neighbour: 1,
king: 1, queen: 1, president: 1, scientist: 1, artist: 1, writer: 1,
poet: 1, soldier: 1, driver: 1, cook: 1, waiter: 1, professor: 1,
classmate: 1, husband: 1, wife: 1, son: 1, daughter: 1, uncle: 1,
aunt: 1, cousin: 1, grandfather: 1, grandmother: 1, guy: 1, lady: 1,
gentleman: 1, gentlemen: 1, everybody: 1, everyone: 1, somebody: 1,
someone: 1, nobody: 1, anybody: 1, anyone: 1, men: 1, women: 1,
boys: 1, girls: 1, teachers: 1, mothers: 1, fathers: 1, brothers: 1,
sisters: 1, authors: 1, doctors: 1, farmers: 1, friends: 1, kids: 1,
kid: 1, mom: 1, dad: 1, sir: 1, madam: 1, lord: 1, master: 1, mistress: 1,
murderer: 1, enemy: 1, pupils: 1, pupils: 1, team: 1, kissinger: 1
};

// 句首连词 / 插入语（剥掉后看真正的主语）
var LEAD_FILLERS = [
'but', 'and', 'so', 'however', 'of course', 'actually', 'in other words',
'for example', 'instead', 'as a result', 'in most cases', 'after all',
'in fact', 'in conclusion', 'on the other hand', 'in addition',
'for instance', 'in short', 'in general', 'generally', 'indeed', 'well',
'now', 'then', 'first', 'second', 'finally', 'meanwhile', 'therefore',
'thus', 'moreover', 'furthermore', 'nevertheless', 'in contrast',
'not only', 'better'
];

// 中文被动标记后的常见动词（让/给/叫须后跟动词才算被动）
var ZH_VERBS = '冲消猜破轧打包围刮杀揭陶弄捕压选评迫骗骂抓关罚开解雇批评表扬录取任命派送交告问查审判伤踢推拉拖拽抢偷欺侮辱笑恨爱尊敬欢迎支持反对接受拒绝邀请接待访问参观学习研究讨论决定宣布公布发表出版发行翻译介绍推荐打做写吃喝穿用看听说明白懂记得忘走跑跳坐站躺睡起醒哭笑笑说喊问答回想念梦骗打杀砍刺烧毁灭破坏损失伤害折磨纠缠困扰感动惊吓吓唬打动吸引迷住陶醉震惊震撼';

// 中文通称 / 泛称主语（句首，或逗号后的主语位置）
var ZH_GENERIC_START = /(^|，)(人人|有人|人们|大家|人家|别人|某人|众所周知|大家知道|有人说)/;

function round2(n) {
return Math.round(n * 100) / 100;
}

function splitSentencesEn(text) {
// 先保护缩写中的句点，再按 . ! ? 切句；不含字母的碎片不计句
var t = text.replace(/\bA\.D\./g, 'AD').replace(/\bU\.S\./g, 'US')
.replace(/\be\.g\./gi, 'eg').replace(/\bi\.e\./gi, 'ie').replace(/\betc\./gi, 'etc');
return t.split(/[.!?]+/).map(function (s) { return s.trim(); })
.filter(function (s) { return /[A-Za-z]/.test(s); });
}

function splitSentencesZh(text) {
return text.split(/[。？！；]+/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function wordsOf(sentence) {
return sentence.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
}

// 去掉句首的引号、括号与空格
function cleanStart(s) {
return s.replace(/^[\s"'“”‘’\(\[\{]+/, '');
}

// 剥掉句首连词 / 插入语（可多层），返回剩余部分
function stripFillers(s) {
var t = cleanStart(s);
var changed = true;
while (changed) {
changed = false;
for (var i = 0; i < LEAD_FILLERS.length; i++) {
var f = LEAD_FILLERS[i];
var re = new RegExp('^' + f.replace(/ /g, '\\s+') + '[,\\s]+', 'i');
if (re.test(t)) {
t = t.replace(re, '');
t = cleanStart(t);
changed = true;
break;
}
}
}
return t;
}

// 是否过去分词：查表，或 -ed / -en 结尾（长度 > 3）
function isParticiple(w) {
var lw = w.toLowerCase();
if (PARTICIPLES[lw]) return true;
if (lw.length > 3 && /ed$/.test(lw)) return true;
if (lw.length > 3 && /en$/.test(lw)) return true;
return false;
}

// 在句中找 be/get + （副词）+ 过去分词；返回被动助动词的位置（词下标），找不到返回 -1
function findPassiveAux(tokens) {
for (var i = 0; i < tokens.length; i++) {
var w = tokens[i].toLowerCase();
if (!BE_FORMS[w] && !GET_FORMS[w]) continue;
var j = i + 1;
// be 与分词之间最多允许一个副词（deliberately / well / soon …）
if (j < tokens.length) {
var mid = tokens[j].toLowerCase();
if ((MID_ADVERBS[mid] || /ly$/.test(mid)) && j + 1 < tokens.length) j++;
}
if (j < tokens.length && isParticiple(tokens[j])) return i;
}
return -1;
}

// 主语提取：被动句取助动词之前的部分（最多 4 词），主动句取句首 1–3 词
function extractSubject(s, auxIdx) {
var t = stripFillers(s);
var tokens = wordsOf(t);
if (!tokens.length) return '';
if (auxIdx >= 0) {
var before = tokens.slice(0, auxIdx);
// 去掉句首的 There / No 等，再取最多 4 词；去掉末尾的情态动词与助动词（must / should / to …）
var start = 0;
if (before.length && /^(there|no)$/i.test(before[0])) start = 1;
var part = before.slice(start);
while (part.length > 1 && /^(is|are|was|were|am|must|should|can|could|will|would|may|might|shall|have|has|had|to|be|been|being|not)$/i.test(part[part.length - 1])) {
part.pop();
}
if (part.length > 4) part = part.slice(part.length - 4);
return part.join(' ');
}
// 主动句：跳过冠词/数量词，取主语名词短语（最多 3 词）
var i = 0;
if (i < tokens.length && /^(the|a|an|my|our|your|his|her|their|this|that|these|those)$/i.test(tokens[i])) i++;
var subj = tokens.slice(0, Math.min(tokens.length, i + 2));
return subj.join(' ');
}

/**
 * 判定一个英文句子的语态。
 * 返回 { type, subject }，type 取值：
 *   syntactic（结构被动）、impersonal（非人称被动）、notional（意义被动）、
 *   active（主动）、unknown（待判断）
 */
function classifyVoiceEn(raw) {
var s = stripFillers(raw).replace(/[.!?]+$/, '');
if (!s) return { type: 'unknown', subject: '' };
var tokens = wordsOf(s);
if (!tokens.length) return { type: 'unknown', subject: '' };
var w0 = tokens[0].toLowerCase();

// 非人称被动：It is said / well known / generally considered … that …
if (w0 === 'it' && tokens.length > 2 && /^(is|was)$/i.test(tokens[1])) {
var k = 2;
if (k < tokens.length && (/ly$/.test(tokens[k].toLowerCase()) || tokens[k].toLowerCase() === 'well')) k++;
if (k < tokens.length && IMPERSONAL_VERBS[tokens[k].toLowerCase()]) {
return { type: 'impersonal', subject: 'It' };
}
}

// 句首从属连词 + 过去分词（When asked …）：省略式被动
var lead = s.match(LEAD_PARTICIPLE);
if (lead && isParticiple(lead[2])) {
return { type: 'syntactic', subject: '(省略主语)' };
}

// 结构被动：be/get + （副词）+ 过去分词
var auxIdx = findPassiveAux(tokens);
if (auxIdx >= 0) {
return { type: 'syntactic', subject: extractSubject(s, auxIdx) };
}

// 意义被动：教材 7 例的句式（模式判定）
for (var p = 0; p < NOTIONAL_PATTERNS.length; p++) {
if (NOTIONAL_PATTERNS[p].test(s)) {
return { type: 'notional', subject: extractSubject(s, -1) };
}
}

// There be 存在句是主动句（There are many ways …）
if (w0 === 'there' && tokens.length > 1 && /^(is|are|was|were)$/i.test(tokens[1])) {
return { type: 'active', subject: 'There' };
}

// 人称代词 / 人称名词主语 → 主动
if (PERSON_PRONOUNS[w0]) {
return { type: 'active', subject: tokens[0] };
}
if (tokens.length > 1 && /^(the|a|an|my|our|your|his|her|their)$/i.test(tokens[0])) {
var noun = tokens[1].toLowerCase();
if (PERSON_NOUNS[noun]) return { type: 'active', subject: tokens.slice(0, 2).join(' ') };
}
// 句首单个词是人称名词（Someone / We …）
if (PERSON_NOUNS[w0]) {
return { type: 'active', subject: tokens[0] };
}
// 其余无被动标记的句子，默认主动（主语取句首短语）；纯碎片标 unknown
var hasVerb = tokens.some(function (t) {
return /^(is|are|was|were|have|has|had|can|could|will|would|should|must|may|might|do|does|did)$/i.test(t) ||
/(ed|ing|s)$/.test(t.toLowerCase());
});
if (!hasVerb && tokens.length <= 2) return { type: 'unknown', subject: tokens.join(' ') };
return { type: 'active', subject: extractSubject(s, -1) };
}

function emptyResultEn() {
return {
lang: 'en',
units: 0,
sentences: 0,
avgLen: 0,
syntactic: 0,
impersonal: 0,
notional: 0,
active: 0,
unknown: 0,
passive: 0,
passiveIndex: 0,
byType: { syntactic: 0, impersonal: 0, notional: 0, active: 0 },
items: []
};
}

// 英文：被动分析
function analyzeEn(text) {
var r = emptyResultEn();
var sentences = splitSentencesEn(text);
if (!sentences.length) return r;
var units = 0;
sentences.forEach(function (sent) {
var ws = wordsOf(sent);
units += ws.length;
var c = classifyVoiceEn(sent);
var item = { text: sent, type: c.type, subject: c.subject };
r.items.push(item);
if (c.type === 'syntactic') { r.syntactic++; r.byType.syntactic++; }
else if (c.type === 'impersonal') { r.impersonal++; r.byType.impersonal++; }
else if (c.type === 'notional') { r.notional++; r.byType.notional++; }
else if (c.type === 'active') { r.active++; r.byType.active++; }
else { r.unknown++; }
});
r.units = units;
r.sentences = sentences.length;
r.avgLen = sentences.length ? round2(units / sentences.length) : 0;
r.passive = r.syntactic + r.impersonal;
r.passiveIndex = sentences.length ? round2((r.passive / sentences.length) * 100) : 0;
return r;
}

/**
 * 判定一个中文句子的被动表达方式。
 * 返回 { type, marker }，type 取值：
 *   structural（结构被动：被/让/给/叫/受/遭/蒙/为……所）、
 *   disposal（处置式：把/将）、generic（通称/泛称主语）、other（其他/意义被动等）、
 *   unknown（待判断）
 * 优先级：structural > disposal > generic > other。
 * 说明：意义被动、当然被动句、无主句无法用规则可靠识别，归入 other，由学生人工判定。
 */
function classifyZh(raw) {
var s = (raw || '').trim();
if (!s) return { type: 'unknown', marker: '' };
// 为……所
if (/为[^，。；！？]{1,6}所/.test(s)) return { type: 'structural', marker: '为……所' };
// 被/遭/受/挨/蒙：强被动标记（排除被子、被单等名词）
var strong = s.match(/([被遭受挨蒙])(?!子|单|套|褥|窝|角|面|里)/);
if (strong) return { type: 'structural', marker: strong[1] };
// 让/给/叫：须后跟动词才算被动
var weak = s.match(/([让给叫])/);
if (weak) {
var idx = s.indexOf(weak[1]);
var after = s.slice(idx + 1, idx + 6);
for (var i = 0; i < after.length; i++) {
if (ZH_VERBS.indexOf(after[i]) !== -1) return { type: 'structural', marker: weak[1] };
}
}
// 处置式：把/将（将须防将来时：将在/将会/将要不算）
if (/把/.test(s)) return { type: 'disposal', marker: '把' };
if (/将(?!在|会|要|是|就|能|可|得|与|和|来)/.test(s)) return { type: 'disposal', marker: '将' };
// 通称 / 泛称主语
if (ZH_GENERIC_START.test(s)) return { type: 'generic', marker: '通称/泛称' };
return { type: 'other', marker: '' };
}

function emptyResultZh() {
return {
lang: 'zh',
units: 0,
sentences: 0,
avgLen: 0,
structural: 0,
disposal: 0,
generic: 0,
structuralIndex: 0,
items: [],
personalStart: 0,
personalRatio: 0
};
}

// 中文：只做本地对照——结构被动、处置式、通称泛称计数 + 人称开头句占比
var ZH_PERSONAL_START = /^(我|我们|你|你们|他|她|它|他们|她们|它们|咱|咱们)/;
function analyzeZh(text) {
var r = emptyResultZh();
var sentences = splitSentencesZh(text);
if (!sentences.length) return r;
var chars = text.match(/[\u4e00-\u9fff]/g) || [];
r.units = chars.length;
r.sentences = sentences.length;
r.avgLen = sentences.length ? round2(chars.length / sentences.length) : 0;
sentences.forEach(function (sent) {
var s = sent.replace(/^\s+/, '');
var c = classifyZh(s);
r.items.push({ text: sent, type: c.type, marker: c.marker });
if (c.type === 'structural') r.structural++;
else if (c.type === 'disposal') r.disposal++;
else if (c.type === 'generic') r.generic++;
if (ZH_PERSONAL_START.test(s)) r.personalStart++;
});
r.structuralIndex = sentences.length ? round2((r.structural / sentences.length) * 100) : 0;
r.personalRatio = sentences.length ? round2((r.personalStart / sentences.length) * 100) : 0;
return r;
}

// 中文按组计：输入例句数组（每组一个 zh 字符串），返回各类型组数
function analyzeZhItems(items) {
var r = { total: items.length, structural: 0, disposal: 0, generic: 0, other: 0, structuralIndex: 0, details: [] };
items.forEach(function (it) {
var c = classifyZh(it.zh || '');
r.details.push({ id: it.id, type: c.type, marker: c.marker });
if (c.type === 'structural') r.structural++;
else if (c.type === 'disposal') r.disposal++;
else if (c.type === 'generic') r.generic++;
else r.other++;
});
r.structuralIndex = r.total ? round2((r.structural / r.total) * 100) : 0;
return r;
}

function analyzePassive(raw, lang) {
var text = (raw || '').replace(/\s+/g, ' ').trim();
if (!text) return lang === 'zh' ? emptyResultZh() : emptyResultEn();
return lang === 'zh' ? analyzeZh(text) : analyzeEn(text);
}

return {
classifyVoiceEn: classifyVoiceEn,
classifyZh: classifyZh,
analyzePassive: analyzePassive,
analyzeZhItems: analyzeZhItems,
splitSentencesEn: splitSentencesEn,
splitSentencesZh: splitSentencesZh
};
});
