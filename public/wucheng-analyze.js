/**
 * 第五章《物称与人称》分析核心（浏览器与 Node 共用，UMD 形式）
 * 浏览器：<script src="./wucheng-analyze.js"></script> 后使用 window.WuchengAnalyze
 * Node：const { analyzeImpersonal } = require('./public/wucheng-analyze.js')
 *
 * 统计口径（设计方案第 2 节，严格执行；为民 2026-11-27 定：被动句不加）：
 * - 物称指数 = 非人称主语句数 ÷ 句子总数 × 100
 * - 非人称主语四类：① 抽象名词主语；② 无生命事物主语；③ it 作主语；
 *   ④ there be 句式。被动句不单独计入（主语是物称名词时按其名词类别计入）。
 * - 英文按 . ! ? 切句；词数按空格分词，连字符词计 1 词（沿用 fanfu-analyze.js 口径）；
 *   平均句长 = 总词数 ÷ 句数。
 * - 判定方法：基于句首主语的规则判定（词表 + 句式），不是句法分析器，
 *   是“近似口径”：主语拿不准的句子标为 unknown（待判断），计入分母、不计入分子，
 *   课堂上由学生人工判定。这一点要在页面上写明。
 * - 中文：物称分析主要针对英文；中文只做本地对照统计——数以人称代词开头的句子，
 *   给出“人称主语开头句占比”，不提交到班级数据墙（避免与英文物称指数混在同一个
 *   平均数里）。
 * - 空文本返回全 0；所有数值保留两位小数（round2）。
 *
 * 实测参照（test/ch5.mjs 复核）：教材 18 句例句全是物称句，物称指数 100%
 * （第一类 14 句、第二类 it 3 句、第三类 there be 1 句）；人称叙事示例 5 句全是
 * 人称句，物称指数 0%。
 */
(function (root, factory) {
var api = factory();
if (typeof module !== 'undefined' && module.exports) {
module.exports = api;
}
root.WuchengAnalyze = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';

/* ---------- 词表 ---------- */

// 抽象名词（第一类物称主语的核心）
var ABSTRACT_NOUNS = {
idea: 1, peace: 1, silence: 1, sight: 1, sound: 1, name: 1, sleep: 1,
time: 1, year: 1, month: 1, day: 1, morning: 1, night: 1, evening: 1,
dusk: 1, dawn: 1, investigation: 1, mastery: 1, dignity: 1, conscience: 1,
ignorance: 1, pressure: 1, sorrow: 1, regret: 1, excitement: 1, happiness: 1,
love: 1, fear: 1, hope: 1, joy: 1, anger: 1, surprise: 1, experience: 1,
lesson: 1, brain: 1, mind: 1, thought: 1, thoughts: 1, creativity: 1,
distance: 1, difference: 1, flexibility: 1, renaissance: 1, contrast: 1,
contrasts: 1, pattern: 1, response: 1, movement: 1, travel: 1, culture: 1,
language: 1, history: 1, result: 1, conclusion: 1, fact: 1, truth: 1,
death: 1, life: 1, birth: 1, health: 1, wealth: 1, power: 1, freedom: 1,
justice: 1, beauty: 1, nature: 1, art: 1, music: 1, science: 1,
knowledge: 1, wisdom: 1, memory: 1, dream: 1, fate: 1, luck: 1,
chance: 1, reason: 1, cause: 1, effect: 1, purpose: 1, meaning: 1,
problem: 1, question: 1, answer: 1, solution: 1, change: 1, development: 1,
progress: 1, future: 1, past: 1, present: 1, success: 1, failure: 1,
victory: 1, defeat: 1, war: 1, age: 1, era: 1, moment: 1, hour: 1,
minute: 1, week: 1, season: 1, spring: 1, summer: 1, autumn: 1, winter: 1,
words: 1, word: 1, sentence: 1, story: 1, book: 1,
data: 1, claim: 1, claims: 1, evidence: 1, research: 1, study: 1, studies: 1,
paper: 1, papers: 1, report: 1, reports: 1, theory: 1, theories: 1,
method: 1, methods: 1, approach: 1, approaches: 1, system: 1, systems: 1,
process: 1, processes: 1, situation: 1, condition: 1, society: 1,
economy: 1, government: 1, technology: 1, translation: 1,
example: 1, examples: 1, point: 1, points: 1, way: 1, role: 1,
level: 1, rate: 1, use: 1, need: 1, work: 1, information: 1,
case: 1, cases: 1, view: 1, views: 1, opinion: 1, opinions: 1,
thing: 1, things: 1, part: 1, side: 1, policy: 1, policies: 1,
plan: 1, plans: 1, project: 1, projects: 1, program: 1, programs: 1,
programme: 1, programmes: 1, course: 1, class: 1
};

// 无生命的具体事物名词（第二类物称主语：无生命事物）
var INANIMATE_NOUNS = {
city: 1, house: 1, car: 1, taxi: 1, flight: 1, tree: 1, stone: 1,
door: 1, window: 1, table: 1, phone: 1, computer: 1, river: 1,
mountain: 1, sea: 1, sun: 1, moon: 1, rain: 1, wind: 1, snow: 1,
flower: 1, road: 1, bridge: 1, ship: 1, boat: 1, train: 1, plane: 1,
school: 1, hospital: 1, hotel: 1, shop: 1, market: 1, village: 1,
island: 1, country: 1, cup: 1, coffee: 1, suitcase: 1, airport: 1,
terminal: 1, gate: 1, luggage: 1, paris: 1, london: 1, beijing: 1,
wall: 1, street: 1, park: 1, library: 1, museum: 1, theatre: 1,
theater: 1, garden: 1, forest: 1, desert: 1, ocean: 1, lake: 1,
star: 1, earth: 1, sky: 1, cloud: 1, fire: 1, water: 1, food: 1,
machine: 1, machines: 1, engine: 1, engines: 1, device: 1, devices: 1,
tool: 1, tools: 1, robot: 1, robots: 1, screen: 1, keyboard: 1
};

// 人称名词（人称主语）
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
kid: 1, mom: 1, dad: 1, sir: 1, madam: 1, lady: 1, lord: 1
};

// 星期与月份（作主语时是时间名词，属抽象类）
var TIME_WORDS = {
monday: 1, tuesday: 1, wednesday: 1, thursday: 1, friday: 1, saturday: 1,
sunday: 1, january: 1, february: 1, march: 1, april: 1, may: 1, june: 1,
july: 1, august: 1, september: 1, october: 1, november: 1, december: 1
};

// 冠词后可跳过的形容词（A strange peace / A new dignity / The big tree）
var SKIP_ADJ = {
strange: 1, big: 1, little: 1, new: 1, total: 1, dead: 1, large: 1,
small: 1, great: 1, good: 1, bad: 1, beautiful: 1, wonderful: 1,
terrible: 1, important: 1, main: 1, first: 1, last: 1, next: 1,
whole: 1, entire: 1, mere: 1, simple: 1, basic: 1, general: 1,
special: 1, common: 1, normal: 1, usual: 1, real: 1, true: 1,
certain: 1, different: 1, same: 1, other: 1, another: 1, few: 1,
many: 1, much: 1, more: 1, most: 1, own: 1, very: 1, old: 1,
young: 1, long: 1, short: 1, high: 1, low: 1, strong: 1, weak: 1,
rich: 1, poor: 1, happy: 1, sad: 1, dark: 1, bright: 1, deep: 1,
heavy: 1, light: 1, hot: 1, cold: 1, warm: 1, cool: 1, sweet: 1,
bitter: 1, silent: 1, quiet: 1, loud: 1, tiny: 1, huge: 1, vast: 1,
empty: 1, full: 1, free: 1, busy: 1, easy: 1, hard: 1, difficult: 1
};

// 句首数量词（Most travel / Most people）：跳过后看后面的名词
var QUANTIFIERS = { most: 1, many: 1, few: 1, some: 1, all: 1, every: 1, each: 1, no: 1 };

// 祈使句常用动词（主语是省略的 you，属人称）
var IMPERATIVE_VERBS = {
take: 1, let: 1, see: 1, consider: 1, suppose: 1, imagine: 1, look: 1,
listen: 1, note: 1, remember: 1, think: 1, compare: 1, read: 1, try: 1,
use: 1, put: 1, give: 1, tell: 1, ask: 1, say: 1, speak: 1, write: 1,
keep: 1, make: 1, do: 1, be: 1, have: 1, get: 1, go: 1, come: 1
};

// 句首连词 / 插入语（剥掉后看真正的主语）
var LEAD_FILLERS = [
'but', 'and', 'so', 'however', 'of course', 'actually', 'in other words',
'for example', 'instead', 'as a result', 'in most cases', 'after all',
'in fact', 'in conclusion', 'on the other hand', 'in addition',
'for instance', 'in short', 'in general', 'generally', 'indeed', 'well',
'now', 'then', 'first', 'second', 'finally', 'meanwhile', 'therefore',
'thus', 'moreover', 'furthermore', 'nevertheless', 'in contrast'
];

// 句首介词短语 / 从属连词引导词（In 1958, there was ... / Because it is late, I must leave.）
// 逗号之后才是主句，按主句主语判定
var LEAD_PREPS = {
in: 1, at: 1, on: 1, after: 1, before: 1, for: 1, with: 1, without: 1,
according: 1, thanks: 1, despite: 1, during: 1, under: 1, over: 1,
between: 1, among: 1, through: 1, by: 1, from: 1, to: 1, of: 1,
because: 1, although: 1, though: 1, if: 1, when: 1, while: 1, as: 1,
since: 1, unless: 1, once: 1, whereas: 1
};

// “a bit of / a number of / a series of ...”：量词短语，真正的主语名词在 of 之后
var OF_QUANTIFIERS = { bit: 1, lot: 1, number: 1, series: 1, kind: 1, type: 1, part: 1, amount: 1, deal: 1, range: 1 };

function round2(n) {
return Math.round(n * 100) / 100;
}

function splitSentencesEn(text) {
return text.split(/[.!?]+/).map(function (s) { return s.trim(); }).filter(Boolean);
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

// 找 (冠词/物主代词/数量词 + 可跳过的形容词) 之后的名词
// 返回 { noun, subject }，找不到返回 null
// 也处理 "a bit of distance / a number of people"：of 之后的名词才是主语
// 形容词跳过策略：先跳已知形容词，再向后最多扫 3 个词找第一个能分类的名词
// （形容词不在任何词表里，不会被误认作名词）
function nounAfterDeterminer(tokens) {
var i = 0;
// 跳过冠词 / 物主代词 / 数量词
if (i < tokens.length && /^(the|a|an|my|our|your|his|her|their|most|many|few|some|all|every|each|no)$/i.test(tokens[i])) i++;
else return null;
// "a bit of X"：跳过 bit/lot/number/... + of，看 of 之后的名词
if (i < tokens.length && OF_QUANTIFIERS[tokens[i].toLowerCase()] &&
i + 1 < tokens.length && tokens[i + 1].toLowerCase() === 'of') {
i += 2;
}
// 跳过形容词，再向后扫最多 3 个词找第一个能分类的名词
var scanned = 0;
while (i < tokens.length && scanned < 3) {
var w = tokens[i].toLowerCase();
if (SKIP_ADJ[w]) { i++; scanned++; continue; }
if (classifyNoun(w) !== 'unknown') {
return { noun: w, subject: tokens.slice(0, i + 1).join(' ') };
}
i++;
scanned++;
}
return null;
}

function classifyNoun(noun) {
if (ABSTRACT_NOUNS[noun] || TIME_WORDS[noun]) return 'abstract';
if (INANIMATE_NOUNS[noun]) return 'abstract';
if (PERSON_NOUNS[noun]) return 'personal';
return 'unknown';
}

/**
 * 判定一个英文句子的主语类型。
 * 返回 { type, subject }，type 取值：
 *   abstract（抽象名词/无生命事物主语，第一类）
 *   it（it 作主语，第二类）
 *   therebe（there be 句式，第三类）
 *   personal（人称主语）
 *   unknown（待判断：规则拿不准，需人工判定）
 */
function classifySentence(raw) {
var s = stripFillers(raw);
if (!s) return { type: 'unknown', subject: '' };

// 句首介词短语：逗号之后才是主句（In 1958, there was ... / According to research, ...）
var firstWord = (s.match(/^[A-Za-z]+/) || [''])[0].toLowerCase();
if (LEAD_PREPS[firstWord]) {
var comma = s.indexOf(',');
if (comma !== -1) {
var rest = classifySentence(s.slice(comma + 1));
return rest;
}
}

var tokens = wordsOf(s);
if (!tokens.length) return { type: 'unknown', subject: '' };
var w0 = tokens[0].toLowerCase();

// there be 句式
if (w0 === 'there' && tokens.length > 1 && /^(is|are|was|were)$/i.test(tokens[1])) {
return { type: 'therebe', subject: 'There' };
}
// it 作主语（It's / It is / It never ... 一律计入第二类）
if (w0 === 'it' || /^it['’]s$/i.test(tokens[0])) {
return { type: 'it', subject: 'It' };
}
// 指示代词主语（This is ... / That changes ...）
if (w0 === 'this' || w0 === 'that' || w0 === 'these' || w0 === 'those') {
return { type: 'abstract', subject: tokens[0] };
}
// what / something / nothing 等作主语
if (w0 === 'what' || w0 === 'something' || w0 === 'nothing' || w0 === 'everything' ||
w0 === 'anything' || w0 === 'whatever') {
return { type: 'abstract', subject: tokens[0] };
}
// Not a sound ...（否定开头的无生命主语）
if (w0 === 'not') {
return { type: 'abstract', subject: tokens.slice(0, Math.min(3, tokens.length)).join(' ') };
}
// Neither sorrow nor regret ...：看 neither 之后的名词（直接就是名词，不带冠词）
if (w0 === 'neither' || w0 === 'either' || w0 === 'both') {
var after = nounAfterDeterminer(tokens.slice(1));
if (after) {
var t = classifyNoun(after.noun);
if (t !== 'unknown') {
var subj = tokens[0] + ' ' + after.subject;
// 并列主语：Neither sorrow nor regret / Both X and Y（接上 nor/or/and + 名词）
var consumed = after.subject.split(' ').length;
var rest = tokens.slice(1 + consumed);
if (rest.length >= 2 && /^(nor|or|and)$/i.test(rest[0])) {
subj += ' ' + rest[0] + ' ' + rest[1];
}
return { type: t, subject: subj };
}
}
if (tokens.length > 1) {
var direct = classifyNoun(tokens[1].toLowerCase());
if (direct !== 'unknown') {
var subj2 = tokens.slice(0, 2).join(' ');
// 并列主语：Neither sorrow nor regret（接上 nor/or/and + 名词）
if (tokens.length >= 4 && /^(nor|or|and)$/i.test(tokens[2])) {
subj2 += ' ' + tokens[2] + ' ' + tokens[3];
}
return { type: direct, subject: subj2 };
}
}
return { type: 'unknown', subject: tokens.slice(0, 2).join(' ') };
}
// Such cultural contrasts ...：such 后面的名词就是主语（向后扫找第一个能分类的名词）
if (w0 === 'such') {
for (var j = 1; j < tokens.length && j <= 3; j++) {
var st = classifyNoun(tokens[j].toLowerCase());
if (st !== 'unknown') return { type: st, subject: tokens.slice(0, j + 1).join(' ') };
}
return { type: 'unknown', subject: tokens.slice(0, 2).join(' ') };
}
// 人称代词主语
if (w0 === 'i' || w0 === 'we' || w0 === 'you' || w0 === 'he' || w0 === 'she' || w0 === 'they') {
return { type: 'personal', subject: tokens[0] };
}
// 冠词 / 物主代词 / 数量词 + 名词
var det = nounAfterDeterminer(tokens);
if (det) {
var ct = classifyNoun(det.noun);
if (ct !== 'unknown') return { type: ct, subject: det.subject };
return { type: 'unknown', subject: det.subject };
}
// 动名词主语（Getting away is ... / Nodding one's head denotes ...）
if (/^[A-Za-z]+ing$/i.test(tokens[0])) {
return { type: 'abstract', subject: tokens[0] };
}
// 星期 / 月份作主语（Friday started ... / March 1940 found ...）
if (TIME_WORDS[w0]) {
return { type: 'abstract', subject: tokens[0] };
}
// 祈使句（主语是省略的 you，属人称）
if (IMPERATIVE_VERBS[w0]) {
return { type: 'personal', subject: '(you)' };
}
// 句首单个名词：查词表
var bare = classifyNoun(w0);
if (bare !== 'unknown') return { type: bare, subject: tokens[0] };

return { type: 'unknown', subject: tokens[0] };
}

function emptyResult(lang) {
return {
lang: lang || 'en',
units: 0,
sentences: 0,
avgLen: 0,
impersonal: 0,
personal: 0,
unknown: 0,
byType: { abstract: 0, it: 0, therebe: 0 },
impersonalIndex: 0,
items: [],
personalStart: 0,
personalRatio: 0
};
}

// 英文：物称分析
function analyzeEn(text) {
var r = emptyResult('en');
var sentences = splitSentencesEn(text);
if (!sentences.length) return r;
var units = 0;
sentences.forEach(function (sent) {
var ws = wordsOf(sent);
units += ws.length;
var c = classifySentence(sent);
var item = { text: sent, type: c.type, subject: c.subject };
r.items.push(item);
if (c.type === 'abstract' || c.type === 'it' || c.type === 'therebe') {
r.impersonal++;
r.byType[c.type]++;
} else if (c.type === 'personal') {
r.personal++;
} else {
r.unknown++;
}
});
r.units = units;
r.sentences = sentences.length;
r.avgLen = sentences.length ? round2(units / sentences.length) : 0;
r.impersonalIndex = sentences.length ? round2((r.impersonal / sentences.length) * 100) : 0;
return r;
}

// 中文：只做本地对照——数以人称代词开头的句子，给出人称主语开头句占比
var ZH_PERSONAL_START = /^(我|我们|你|你们|他|她|它|他们|她们|它们|咱|咱们)/;
function analyzeZh(text) {
var r = emptyResult('zh');
var sentences = splitSentencesZh(text);
if (!sentences.length) return r;
var chars = text.match(/[\u4e00-\u9fff]/g) || [];
r.units = chars.length;
r.sentences = sentences.length;
r.avgLen = sentences.length ? round2(chars.length / sentences.length) : 0;
sentences.forEach(function (sent) {
var s = sent.replace(/^\s+/, '');
if (ZH_PERSONAL_START.test(s)) r.personalStart++;
r.items.push({ text: sent, type: ZH_PERSONAL_START.test(s) ? 'personal' : 'other', subject: '' });
});
r.personalRatio = sentences.length ? round2((r.personalStart / sentences.length) * 100) : 0;
return r;
}

function analyzeImpersonal(raw, lang) {
var text = (raw || '').replace(/\s+/g, ' ').trim();
if (!text) return emptyResult(lang);
return lang === 'zh' ? analyzeZh(text) : analyzeEn(text);
}

return {
ABSTRACT_NOUNS: ABSTRACT_NOUNS,
INANIMATE_NOUNS: INANIMATE_NOUNS,
PERSON_NOUNS: PERSON_NOUNS,
classifySentence: classifySentence,
analyzeImpersonal: analyzeImpersonal,
splitSentencesEn: splitSentencesEn,
splitSentencesZh: splitSentencesZh
};
});
