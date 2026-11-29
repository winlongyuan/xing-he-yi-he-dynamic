// test/ch5.mjs — 第五章《物称与人称》测试（无需部署、无需真实 Supabase）
// 运行：npm test（与 test/smoke.mjs、test/ch4.mjs 一起跑）
// 验证：① wucheng-analyze.js 对教材 18 句例句与边界用例的实测值；
//       ② API 的 chapter 参数逻辑（mock fetch，不联网，mock Supabase 按 URL 里的
//       chapter=eq.<值> 真正过滤，含 ch5）；③ wucheng-yujian.html 的静态结构与口令门；
//       ④ 繁复指数对照模型（物称指数与繁复指数是两个维度）。
// 语料说明：EXAMPLES / CONV / NARRATIVE 均逐字取自 public/wucheng-yujian.html 内嵌数据
// （测试时由脚本直接提取，非手工抄录）。
// 数值说明：全部期望值均为本文件作者用 wucheng-analyze.js 与 fanfu-analyze.js 在
// node 里实测得出。注意两处与设计方案初稿的出入：
//   · 教材 18 句串联繁复指数实测 11.15（不是设计方案初稿的 8.06——初稿按截断版
//     E10“ Sleep did not visit him...”算，页面用的是完整句，词数 159、平均句长 8.83）；
//   · 汉译 3 句人称开头句占比实测 66.67%（2/3 句以人称代词开头，第三句“一看到那棵大树，
//     我便想起了童年的情景。”的“我”在句中，不在句首），不是 100%。
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = require(path.join(root, 'public/wucheng-analyze.js'));
const F = require(path.join(root, 'public/fanfu-analyze.js'));

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; failures.push(name); console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}
function approx(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 0.011 : tol); }
function round2(n) { return Math.round(n * 100) / 100; }
function mean(arr) { return arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0; }

/* ---------- 从页面内嵌数据提取语料（与 ch4.mjs 同法） ---------- */
const html = readFileSync(path.join(root, 'public/wucheng-yujian.html'), 'utf8');
const wuchengJs = readFileSync(path.join(root, 'public/wucheng-analyze.js'), 'utf8');
const fanfuJs = readFileSync(path.join(root, 'public/fanfu-analyze.js'), 'utf8');

function extractArray(name) {
  const m = html.match(new RegExp('var ' + name + ' = (\\[[\\s\\S]*?\\n  \\]);'));
  if (!m) throw new Error('未找到 ' + name);
  return new Function('return ' + m[1])();
}
function extractStr(name) {
  const m = html.match(new RegExp('var ' + name + ' = "([^"]*)";'));
  if (!m) throw new Error('未找到 ' + name);
  return m[1];
}
const EXAMPLES = extractArray('EXAMPLES');
const CONV = extractArray('CONV');
const NARRATIVE = extractStr('NARRATIVE');

/* ---------- 1. 分析函数实测 ---------- */
console.log('\n[1] 分析函数实测（教材 18 句例句）');
check('页面内嵌 EXAMPLES 共 18 句', EXAMPLES.length === 18, '实测 ' + EXAMPLES.length);
check('页面内嵌 CONV（汉英转换）共 9 句', CONV.length === 9, '实测 ' + CONV.length);

// 1a. 18 句逐句分类全对（14/3/1），主语提取与页面标注一致
{
  let ok = true;
  let bad = [];
  EXAMPLES.forEach(function (ex) {
    const live = W.classifySentence(ex.en);
    if (live.type !== ex.cls) { ok = false; bad.push(ex.id + ' live=' + live.type + ' 标注=' + ex.cls); }
  });
  check('18 句逐句分类全对（第一类 14 / 第二类 3 / 第三类 1）', ok, bad.join('；'));
  const counts = { abstract: 0, it: 0, therebe: 0 };
  EXAMPLES.forEach(function (ex) { counts[ex.cls]++; });
  check('三类句数：第一类 14、第二类 3、第三类 1',
    counts.abstract === 14 && counts.it === 3 && counts.therebe === 1,
    '实测 ' + counts.abstract + '/' + counts.it + '/' + counts.therebe);
}

// 1b. 18 句串联：159 词、18 句、平均句长 8.83、物称 18/18、指数 100%、待判断 0
const r18 = W.analyzeImpersonal(EXAMPLES.map((e) => e.en).join(' '), 'en');
console.log('  18 句串联实测：词数 ' + r18.units + '、句子 ' + r18.sentences + '、平均句长 ' + round2(r18.avgLen) +
  '、物称 ' + r18.impersonal + '、byType ' + r18.byType.abstract + '/' + r18.byType.it + '/' + r18.byType.therebe +
  '、待判断 ' + r18.unknown + '、指数 ' + round2(r18.impersonalIndex) + '%');
check('18 句串联：159 词、18 句、平均句长 ≈ 8.83',
  r18.units === 159 && r18.sentences === 18 && approx(round2(r18.avgLen), 8.83),
  '实测 units=' + r18.units + ' sentences=' + r18.sentences + ' avgLen=' + round2(r18.avgLen));
check('18 句串联：物称 18/18、指数 100%、待判断 0',
  r18.impersonal === 18 && r18.personal === 0 && r18.unknown === 0 && r18.impersonalIndex === 100,
  '实测 impersonal=' + r18.impersonal + ' unknown=' + r18.unknown + ' index=' + r18.impersonalIndex);
check('18 句串联：byType 14/3/1',
  r18.byType.abstract === 14 && r18.byType.it === 3 && r18.byType.therebe === 1,
  '实测 ' + JSON.stringify(r18.byType));

// 1c. 分组串联：第一类 14 句、第二类 3 句、第三类 1 句，各组指数均为 100%
{
  const c1 = EXAMPLES.filter((e) => e.cls === 'abstract');
  const c2 = EXAMPLES.filter((e) => e.cls === 'it');
  const c3 = EXAMPLES.filter((e) => e.cls === 'therebe');
  const r1 = W.analyzeImpersonal(c1.map((e) => e.en).join(' '), 'en');
  const r2 = W.analyzeImpersonal(c2.map((e) => e.en).join(' '), 'en');
  const r3 = W.analyzeImpersonal(c3.map((e) => e.en).join(' '), 'en');
  check('第一类 14 句串联：指数 100%、平均句长 ≈ 8.21',
    r1.sentences === 14 && r1.impersonalIndex === 100 && approx(round2(r1.avgLen), 8.21),
    '实测 sentences=' + r1.sentences + ' index=' + r1.impersonalIndex + ' avgLen=' + round2(r1.avgLen));
  check('第二类 3 句串联：指数 100%、平均句长 11',
    r2.sentences === 3 && r2.impersonalIndex === 100 && r2.avgLen === 11,
    '实测 sentences=' + r2.sentences + ' index=' + r2.impersonalIndex + ' avgLen=' + r2.avgLen);
  check('第三类 1 句串联：指数 100%、1 句',
    r3.sentences === 1 && r3.impersonalIndex === 100,
    '实测 sentences=' + r3.sentences + ' index=' + r3.impersonalIndex);
}

// 1d. 人称叙事示例：5 句全人称，指数 0%
const rNar = W.analyzeImpersonal(NARRATIVE, 'en');
console.log('  叙事示例实测：词数 ' + rNar.units + '、句子 ' + rNar.sentences + '、平均句长 ' + round2(rNar.avgLen) +
  '、人称 ' + rNar.personal + '、指数 ' + round2(rNar.impersonalIndex) + '%');
check('叙事示例：42 词、5 句、平均句长 8.4、全人称、指数 0%',
  rNar.units === 42 && rNar.sentences === 5 && rNar.avgLen === 8.4 &&
  rNar.personal === 5 && rNar.impersonal === 0 && rNar.impersonalIndex === 0,
  '实测 units=' + rNar.units + ' sentences=' + rNar.sentences + ' personal=' + rNar.personal + ' index=' + rNar.impersonalIndex);
check('叙事示例：5 句主语均为 I / We',
  rNar.items.every((it) => it.subject === 'I' || it.subject === 'We'),
  '实测 ' + rNar.items.map((it) => it.subject).join(','));

// 1e. 汉译 3 句（中文对照）：人称开头句 2/3，占比 66.67%
const ZH3 = '我惊得说不出话来。我突然想到了一个主意。一看到那棵大树，我便想起了童年的情景。';
const rZh3 = W.analyzeImpersonal(ZH3, 'zh');
check('汉译 3 句：35 字、3 句、人称开头句 2/3、占比 66.67%',
  rZh3.units === 35 && rZh3.sentences === 3 && rZh3.personalStart === 2 && approx(round2(rZh3.personalRatio), 66.67),
  '实测 units=' + rZh3.units + ' sentences=' + rZh3.sentences + ' personalStart=' + rZh3.personalStart + ' ratio=' + round2(rZh3.personalRatio));
check('汉译 3 句：第三句开头是“一看到”，不计入人称开头句（“我”在句中）',
  rZh3.items[2].type === 'other',
  '实测 items[2].type=' + rZh3.items[2].type);

// 1f. 汉英转换 9 句：除第 2 句外 live 分类均为第一类；第 2 句主句主语是 I（物称在从句里）
{
  let ok = true;
  let bad = [];
  CONV.forEach(function (c, i) {
    const live = W.classifySentence(c.en);
    if (i === 1) {
      if (live.type !== 'personal' || live.subject !== 'I') { ok = false; bad.push('#2 live=' + live.type + '/' + live.subject); }
    } else if (live.type !== 'abstract') {
      ok = false; bad.push('#' + (i + 1) + ' live=' + live.type);
    }
  });
  check('汉英转换 9 句：除第 2 句外 live 分类均为第一类', ok, bad.join('；'));
  check('汉英转换第 2 句：主句主语是 I（物称 the pressure 在从句里），页面有 note 说明',
    html.includes('主句主语仍是 I'),
    '页面 CONV #2 的 note 缺失');
  const subjOk = CONV.every(function (c) { return c.subject && c.cls === '第一类'; });
  check('汉英转换 9 句：每句都标注了物称主语与“第一类”',
    subjOk && CONV[8].subject === 'Neither sorrow nor regret',
    '实测 #9 subject=' + CONV[8].subject);
}

// 1g. 边界用例 18 句（词表与规则覆盖）
{
  const cases = [
    ['The data shows a clear trend.', 'abstract', 'The data'],
    ['Such cultural contrasts are striking.', 'abstract', 'Such cultural contrasts'],
    ['Because the evidence is weak, the claim fails.', 'abstract', 'the claim'],
    ['A bit of distance helps.', 'abstract', 'A bit of distance'],
    ['Getting away is hard.', 'abstract', 'Getting'],
    ['There are three reasons for this.', 'therebe', 'There'],
    ["It's raining.", 'it', 'It'],
    ['It is important to note that the data is limited.', 'it', 'It'],
    ['Neither sorrow nor regret followed my passionate outburst.', 'abstract', 'Neither sorrow nor regret'],
    ['The students submitted their homework.', 'personal', 'The students'],
    ['This is a book.', 'abstract', 'This'],
    ['What matters is the result.', 'abstract', 'What'],
    ['Not a sound reached our ears.', 'abstract', 'Not a sound'],
    ['March 1940 found me working in a small construction firm.', 'abstract', 'March'],
    ['I got up early.', 'personal', 'I'],
    ['The teacher explained the rule.', 'personal', 'The teacher'],
    ['My conscience told me that I deserved no extraordinary politeness.', 'abstract', 'My conscience'],
    ['Investigation fathered the baby on him.', 'abstract', 'Investigation']
  ];
  let ok = true;
  let bad = [];
  cases.forEach(function ([s, t, subj]) {
    const r = W.classifySentence(s);
    if (r.type !== t || r.subject !== subj) { ok = false; bad.push(s + ' => ' + r.type + '/' + r.subject); }
  });
  check('边界用例 18 句全过（含 data/claim 学术名词、Because 从句按主句判定、并列主语 Neither…nor…）', ok, bad.join('；'));
}

// 1h. 空文本全 0；中文按 。？！；切句
{
  const e1 = W.analyzeImpersonal('', 'en');
  const e2 = W.analyzeImpersonal('   ', 'zh');
  const allZero = (r) => r.units === 0 && r.sentences === 0 && r.avgLen === 0 && r.impersonal === 0 &&
    r.personal === 0 && r.unknown === 0 && r.impersonalIndex === 0 && r.items.length === 0 &&
    r.personalStart === 0 && r.personalRatio === 0 &&
    r.byType.abstract === 0 && r.byType.it === 0 && r.byType.therebe === 0;
  check('空文本（英文）全 0', allZero(e1), JSON.stringify(e1));
  check('空白文本（中文）全 0', allZero(e2), JSON.stringify(e2));
  const zh1 = W.analyzeImpersonal('他来了。他走了！你好吗？', 'zh');
  check('中文按 。？！切句：3 句、9 字', zh1.sentences === 3 && zh1.units === 9, '实测 sentences=' + zh1.sentences + ' units=' + zh1.units);
  const zh2 = W.analyzeImpersonal('甲；乙。', 'zh');
  check('中文分号 ；也切句：2 句', zh2.sentences === 2, '实测 sentences=' + zh2.sentences);
  const zh3b = W.analyzeImpersonal('我们出发了。你们先走吧。他来了。', 'zh');
  check('中文人称开头句：3/3，占比 100%', zh3b.personalStart === 3 && zh3b.personalRatio === 100,
    '实测 personalStart=' + zh3b.personalStart + ' ratio=' + zh3b.personalRatio);
}

// 1i. 被动句不加第五类（为民已定：判定标准保持四类，不加被动句）。
// 口径（分析器文件头已写明）：被动句不单独计入，主语是物称名词时按其名词类别计入，
// 主语是人称时仍算人称——语态本身不产生物称计数。
{
  const pb = W.analyzeImpersonal('He was invited to the meeting. The letter was written by him.', 'en');
  check('被动句不因语态计入物称：人称主语被动句算人称、不可判定主语算待判断，物称指数 0%',
    pb.impersonal === 0 && pb.impersonalIndex === 0 && pb.personal === 1 && pb.unknown === 1,
    '实测 impersonal=' + pb.impersonal + ' personal=' + pb.personal + ' unknown=' + pb.unknown + ' index=' + pb.impersonalIndex);
  const pb2 = W.classifySentence('The book was published in 2020.');
  check('被动句按主语名词类别计入：The book（无生命事物）作主语仍算第一类',
    pb2.type === 'abstract' && pb2.subject === 'The book',
    '实测 ' + JSON.stringify(pb2));
  check('分析器源码不把被动句作为第五类（无 passive 类型值）',
    !/'passive'/.test(wuchengJs) && !/type:\s*'passive'/.test(wuchengJs),
    '出现 passive 类型值');
  check('分析器文件头写明“被动句不加”的统计口径',
    wuchengJs.includes('被动句不加') && wuchengJs.includes('被动句不单独计入'),
    '文件头口径说明缺失');
}

/* ---------- 2. API chapter 参数逻辑（mock fetch，不联网） ---------- */
console.log('\n[2] API chapter 参数逻辑（mock Supabase，按 chapter=eq.<值> 过滤，含 ch5）');
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'anon-test-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test-key';
process.env.TEACHER_PIN = '1234';

const fetchCalls = [];
const sampleSubs = [
  { id: 1, chapter: 'ch3', nickname: '小林', text_lang: 'en', word_count: 10, connective_count: 1, density: 10, avg_sentence_length: 10, created_at: '2026-11-08T00:00:00Z' },
  { id: 2, chapter: 'ch3', nickname: '07', text_lang: 'zh', word_count: 8, connective_count: 1, density: 12.5, avg_sentence_length: 8, created_at: '2026-11-08T00:01:00Z' },
  { id: 3, chapter: 'ch4', nickname: '阿繁', text_lang: 'en', word_count: 53, connective_count: 4, density: 7.55, avg_sentence_length: 53, created_at: '2026-11-16T00:00:00Z' },
  { id: 4, chapter: 'ch4', nickname: '阿简', text_lang: 'zh', word_count: 45, connective_count: 3, density: 6.67, avg_sentence_length: 22.5, created_at: '2026-11-16T00:01:00Z' },
  { id: 5, chapter: 'ch5', nickname: '小物', text_lang: 'en', word_count: 20, connective_count: 4, density: 20, avg_sentence_length: 5, created_at: '2026-11-30T00:00:00Z' },
  { id: 6, chapter: 'ch5', nickname: '阿称', text_lang: 'zh', word_count: 15, connective_count: 0, density: 0, avg_sentence_length: 7.5, created_at: '2026-11-30T00:01:00Z' }
];
const sampleVotes = [
  { chapter: 'ch3', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch3', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch3', hypothesis: 'H1', choice: 'refute' },
  { chapter: 'ch4', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch4', hypothesis: 'H2', choice: 'unsure' },
  { chapter: 'ch4', hypothesis: 'H2', choice: 'unsure' },
  { chapter: 'ch5', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch5', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch5', hypothesis: 'H2', choice: 'refute' }
];
const sampleQuiz = [
  { chapter: 'ch3', score: 3 },
  { chapter: 'ch3', score: 2 },
  { chapter: 'ch4', score: 2 },
  { chapter: 'ch4', score: 2 },
  { chapter: 'ch4', score: 1 },
  { chapter: 'ch5', score: 3 },
  { chapter: 'ch5', score: 2 }
];
globalThis.fetch = async (url, opts) => {
  fetchCalls.push({ url: String(url), method: (opts && opts.method) || 'GET', body: opts && opts.body });
  const u = String(url);
  const m = u.match(/chapter=eq\.(ch3|ch4|ch5)/);
  const ch = m ? m[1] : null;
  const filter = (rows) => (ch ? rows.filter((r) => r.chapter === ch) : rows);
  let data = [];
  if (u.includes('/submissions')) {
    data = (opts && opts.method === 'POST') ? [{ id: 99, ...(JSON.parse(opts.body || '{}')) }] : filter(sampleSubs);
  } else if (u.includes('/votes')) {
    data = (opts && opts.method === 'POST') ? [{ id: 99, ...(JSON.parse(opts.body || '{}')) }] : filter(sampleVotes);
  } else if (u.includes('/quiz_results')) {
    data = (opts && opts.method === 'POST') ? [{ id: 99, ...(JSON.parse(opts.body || '{}')) }] : filter(sampleQuiz);
  }
  return { ok: true, status: 200, text: async () => JSON.stringify(data) };
};

function mockReq({ method = 'GET', body = undefined, query = {} } = {}) {
  return { method, body, headers: {}, query };
}
function mockRes() {
  const res = { statusCode: 200, headers: {}, body: '' };
  res.status = (c) => { res.statusCode = c; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; return res; };
  res.json = (o) => { res.body = JSON.stringify(o); return res; };
  res.end = (t) => { if (t !== undefined) res.body = t; return res; };
  return res;
}
const json = (res) => JSON.parse(res.body);

const submissions = require(path.join(root, 'api/submissions.js'));
const votes = require(path.join(root, 'api/votes.js'));
const quiz = require(path.join(root, 'api/quiz.js'));
const stats = require(path.join(root, 'api/stats.js'));
const clear = require(path.join(root, 'api/clear.js'));

// submissions GET：?chapter=ch5 → 只返回 ch5（2 人、平均物称指数 10）
{
  const before = fetchCalls.length;
  const res = mockRes();
  await submissions(mockReq({ method: 'GET', query: { chapter: 'ch5' } }), res);
  const d = json(res);
  const url = fetchCalls[before].url;
  check('GET /api/submissions?chapter=ch5 → 只返回 ch5 的行（count=2，avgDensity=10）',
    res.statusCode === 200 && d.count === 2 && d.avgDensity === 10 && d.items.every((r) => r.chapter === 'ch5'), res.body);
  check('GET /api/submissions?chapter=ch5 → 查询串带 chapter=eq.ch5', url.includes('chapter=eq.ch5'), url);
}
// submissions GET：不带 chapter → 只返回 ch3（缺省仍为 ch3，第三章数据不受影响）
{
  const res = mockRes();
  await submissions(mockReq({ method: 'GET', query: {} }), res);
  const d = json(res);
  check('GET /api/submissions 不带 chapter → 只返回 ch3 的行（count=2，第三章 49 条数据不受影响）',
    res.statusCode === 200 && d.count === 2 && d.items.every((r) => r.chapter === 'ch3'), res.body);
}
// submissions GET：非法 chapter 值一律按 ch3
{
  const res = mockRes();
  await submissions(mockReq({ method: 'GET', query: { chapter: 'ch9' } }), res);
  const d = json(res);
  check("GET /api/submissions?chapter=ch9 → 非法值按 ch3（count=2，全为 ch3）",
    res.statusCode === 200 && d.count === 2 && d.items.every((r) => r.chapter === 'ch3'), res.body);
}
// submissions POST：带 chapter:'ch5' → 写入 ch5；物称字段走现有列（density=物称指数、connective_count=物称句数）
{
  const before = fetchCalls.length;
  const res = mockRes();
  await submissions(mockReq({ method: 'POST', body: { chapter: 'ch5', nickname: '小物', text_lang: 'en', word_count: 20, connective_count: 4, density: 20, avg_sentence_length: 5 } }), res);
  const sent = JSON.parse(fetchCalls[before].body);
  check("POST /api/submissions 带 chapter:'ch5' → 201，写入体 chapter='ch5'、density=20（物称指数）、connective_count=4（物称句数）",
    res.statusCode === 201 && sent.chapter === 'ch5' && sent.density === 20 && sent.connective_count === 4,
    res.body + ' / 写入体 ' + fetchCalls[before].body);
  const before2 = fetchCalls.length;
  const res2 = mockRes();
  await submissions(mockReq({ method: 'POST', body: { nickname: '小林', text_lang: 'en', word_count: 10, connective_count: 1, density: 10, avg_sentence_length: 10 } }), res2);
  const sent2 = JSON.parse(fetchCalls[before2].body);
  check("POST /api/submissions 不带 chapter → 201，写入体 chapter='ch3'",
    res2.statusCode === 201 && sent2.chapter === 'ch3', res2.body + ' / 写入体 ' + fetchCalls[before2].body);
}
// votes GET：?chapter=ch5 → 只统计 ch5 的票
{
  const res = mockRes();
  await votes(mockReq({ method: 'GET', query: { chapter: 'ch5' } }), res);
  const d = json(res);
  check('GET /api/votes?chapter=ch5 → 只含 ch5 的票（H1 证实 2、H2 证伪 1）',
    res.statusCode === 200 && d.tally.H1.confirm === 2 && d.tally.H1.total === 2 &&
    d.tally.H2.refute === 1 && d.tally.H2.total === 1, res.body);
}
// votes POST：带 chapter:'ch5' → 写入 ch5
{
  const before = fetchCalls.length;
  const res = mockRes();
  await votes(mockReq({ method: 'POST', body: { hypothesis: 'H1', choice: 'confirm', chapter: 'ch5' } }), res);
  const sent = JSON.parse(fetchCalls[before].body);
  check("POST /api/votes 带 chapter:'ch5' → 201，写入体 chapter='ch5'",
    res.statusCode === 201 && sent.chapter === 'ch5', '写入体 ' + fetchCalls[before].body);
}
// quiz POST：带 chapter:'ch5' → 写入 ch5；不带 → 写入 ch3
{
  const before = fetchCalls.length;
  const res = mockRes();
  await quiz(mockReq({ method: 'POST', body: { chapter: 'ch5', nickname: '小物', score: 3, answers: [1, 1, 0] } }), res);
  const sent = JSON.parse(fetchCalls[before].body);
  check("POST /api/quiz 带 chapter:'ch5' → 201，写入体 chapter='ch5'",
    res.statusCode === 201 && sent.chapter === 'ch5', '写入体 ' + fetchCalls[before].body);
  const before2 = fetchCalls.length;
  const res2 = mockRes();
  await quiz(mockReq({ method: 'POST', body: { nickname: '07', score: 3, answers: [1, 2, 1] } }), res2);
  const sent2 = JSON.parse(fetchCalls[before2].body);
  check("POST /api/quiz 不带 chapter → 201，写入体 chapter='ch3'",
    res2.statusCode === 201 && sent2.chapter === 'ch3', '写入体 ' + fetchCalls[before2].body);
}
// stats GET：?chapter=ch5 → 三张表查询串都带 chapter=eq.ch5，且统计只含 ch5 的行
{
  const before = fetchCalls.length;
  const res = mockRes();
  await stats(mockReq({ method: 'GET', query: { chapter: 'ch5' } }), res);
  const d = json(res);
  const urls = fetchCalls.slice(before).map((c) => c.url);
  const tables = ['/submissions', '/votes', '/quiz_results'];
  check('GET /api/stats?chapter=ch5 → 三张表查询串都带 chapter=eq.ch5',
    urls.length === 3 && tables.every((t) => urls.some((u) => u.includes(t) && u.includes('chapter=eq.ch5'))),
    'URLs: ' + urls.join(' | '));
  check('GET /api/stats?chapter=ch5 → 统计只含 ch5 的行（提交 2 人、平均物称指数 10、平均分 2.5、3 分 1 人、2 分 1 人）',
    res.statusCode === 200 && d.submissionCount === 2 && d.avgDensity === 10 &&
    d.avgScore === 2.5 && d.scoreDist['3'] === 1 && d.scoreDist['2'] === 1 && d.scoreDist['0'] === 0, res.body);
}
// clear POST：{pin, chapter:'ch5'} → DELETE 带 chapter=eq.ch5；缺省 → ch3；错误 PIN → 403 且不删
{
  const before = fetchCalls.filter((c) => c.method === 'DELETE').length;
  const res = mockRes();
  await clear(mockReq({ method: 'POST', body: { pin: '1234', chapter: 'ch5' } }), res);
  const dels = fetchCalls.filter((c) => c.method === 'DELETE').slice(before);
  check("POST /api/clear {pin, chapter:'ch5'} → 200，三张表 DELETE 都带 chapter=eq.ch5&id=gt.0",
    res.statusCode === 200 && dels.length === 3 &&
    dels.every((c) => c.url.includes('chapter=eq.ch5') && c.url.includes('id=gt.0')),
    res.body + ' / DELETEs: ' + dels.map((c) => c.url).join(' | '));
  const before2 = fetchCalls.filter((c) => c.method === 'DELETE').length;
  const res2 = mockRes();
  await clear(mockReq({ method: 'POST', body: { pin: '1234' } }), res2);
  const dels2 = fetchCalls.filter((c) => c.method === 'DELETE').slice(before2);
  check("POST /api/clear 缺省 chapter → 200，三张表 DELETE 都带 chapter=eq.ch3（只清第三章，不碰第五章）",
    res2.statusCode === 200 && dels2.length === 3 &&
    dels2.every((c) => c.url.includes('chapter=eq.ch3') && c.url.includes('id=gt.0')),
    res2.body + ' / DELETEs: ' + dels2.map((c) => c.url).join(' | '));
  const before3 = fetchCalls.filter((c) => c.method === 'DELETE').length;
  const res3 = mockRes();
  await clear(mockReq({ method: 'POST', body: { pin: '0000', chapter: 'ch5' } }), res3);
  const after3 = fetchCalls.filter((c) => c.method === 'DELETE').length;
  check('POST /api/clear 错误 PIN → 403，且一次 DELETE 都没发',
    res3.statusCode === 403 && after3 === before3, res3.body);
}

/* ---------- 3. 新页面静态检查 ---------- */
console.log('\n[3] 新页面静态检查（wucheng-yujian.html / wucheng-analyze.js）');
// 口令遮罩层：id="gate" 且调 /api/gate
check('口令遮罩层：存在 id="gate"', html.includes('id="gate"'));
check('口令遮罩层：调用 /api/gate 验证', html.includes('/api/gate'));
// 9 个模块齐全
['theory', 'lab', 'mine', 'verify', 'discuss', 'quiz', 'guide', 'stats', 'model'].forEach((id) => {
  check('模块齐全：存在 <section id="' + id + '">', new RegExp('<section[^>]*id="' + id + '"').test(html));
});
// 教材 18 句例句逐句出现在页面
{
  let ok = true;
  let bad = [];
  EXAMPLES.forEach(function (ex) {
    if (!html.includes(ex.en)) { ok = false; bad.push(ex.id); }
  });
  check('教材 18 句例句逐句出现在页面（英文原句）', ok, '缺失：' + bad.join(','));
}
// 汉英转换 9 句逐句出现在页面
{
  let ok = true;
  let bad = [];
  CONV.forEach(function (c, i) {
    if (!html.includes(c.zh) || !html.includes(c.en)) { ok = false; bad.push('#' + (i + 1)); }
  });
  check('汉英转换 9 句逐句出现在页面（汉语句 + 英文译文）', ok, '缺失：' + bad.join(','));
}
// 章节导航：返回第三章、第四章链接与“第五章（本章）”
check('章节导航：含返回第三章与第四章链接、“第五章 物称与人称（本章）”',
  html.includes('href="index.html"') && html.includes('href="fanfu-yujian.html"') &&
  html.includes('第五章 物称与人称（本章）'));
// API 调用均带 chapter='ch5'
check("含 chapter:'ch5' 的 API 调用", /chapter:\s*'ch5'/.test(html));
check('提交/数据墙/投票/小测/统计均按 chapter=ch5 调用后端',
  html.includes('/api/submissions?chapter=ch5') && html.includes('/api/votes?chapter=ch5') &&
  html.includes('/api/stats?chapter=ch5') && html.includes("chapter: 'ch5'"));
// 实验一/实验三入口
check('实验一：分类标注入口齐全', html.includes('clsGroups') && html.includes('btnClsAll') && html.includes('btnClsStats') && html.includes('btnClsReset'));
check('实验三：繁复指数对照入口齐全', html.includes('btnCompare') && html.includes('cmpTextA') && html.includes('cmpTextB') && html.includes('compareResult'));
// 教师指南含 45 分钟流程
check('教师指南：含 45 分钟流程', html.includes('45 分钟'));
// 新页面与分析脚本里不出现任何 PIN/密钥字面值
[ ['wucheng-yujian.html', html], ['wucheng-analyze.js', wuchengJs] ].forEach(([name, src]) => {
  check(name + ' 里不含 STUDENT_PIN 字符串', !src.includes('STUDENT_PIN'), '出现 ' + (src.match(/STUDENT_PIN/g) || []).length + ' 次');
  check(name + ' 里不含 TEACHER_PIN 字符串', !src.includes('TEACHER_PIN'), '出现 ' + (src.match(/TEACHER_PIN/g) || []).length + ' 次');
  check(name + ' 里不含 STUDENT_PIN / TEACHER_PIN 赋值', !/STUDENT_PIN\s*=/.test(src) && !/TEACHER_PIN\s*=/.test(src));
  check(name + ' 里不含真实课堂口令“翻译2026”', !src.includes('翻译2026'));
});
// 物称指数定义与判定标准写明（四类，不加被动句）
check('页面写明物称指数公式（非人称主语句数 ÷ 句子总数 × 100）',
  html.includes('非人称主语句数') && html.includes('句子总数') && html.includes('× 100'));
check('页面写明判定标准四类且不加被动句',
  html.includes('不加第五类被动句') || (html.includes('四类') && html.includes('被动句不计入物称')));

/* ---------- 4. 繁复指数对照模型 ---------- */
console.log('\n[4] 繁复指数对照模型（物称指数与繁复指数是两个维度）');
// 4a. 从页面内嵌数据实时算出两组指数
function groupModel(text, lang) {
  const r = W.analyzeImpersonal(text, lang);
  const f = F.analyzeText(text, lang);
  const m = F.complexityIndex(f, lang);
  return { r, m };
}
const gA = groupModel(EXAMPLES.map((e) => e.en).join(' '), 'en');
const gB = groupModel(NARRATIVE, 'en');
const gC1 = groupModel(EXAMPLES.filter((e) => e.cls === 'abstract').map((e) => e.en).join(' '), 'en');
const gC2 = groupModel(EXAMPLES.filter((e) => e.cls === 'it').map((e) => e.en).join(' '), 'en');
console.log('  对照组实测：A 组物称 ' + round2(gA.r.impersonalIndex) + '% / 繁复 ' + round2(gA.m.index) +
  '、B 组物称 ' + round2(gB.r.impersonalIndex) + '% / 繁复 ' + round2(gB.m.index) +
  '、第一类繁复 ' + round2(gC1.m.index) + '、第二类繁复 ' + round2(gC2.m.index));
check('对照 A 组：物称指数 100%、繁复指数 ≈ 11.15、简短',
  gA.r.impersonalIndex === 100 && approx(round2(gA.m.index), 11.15) && gA.m.level === '简短',
  '实测 物称 ' + gA.r.impersonalIndex + '% 繁复 ' + round2(gA.m.index));
check('对照 B 组：物称指数 0%、繁复指数 ≈ 9.74、简短',
  gB.r.impersonalIndex === 0 && approx(round2(gB.m.index), 9.74) && gB.m.level === '简短',
  '实测 物称 ' + gB.r.impersonalIndex + '% 繁复 ' + round2(gB.m.index));
check('维度独立：物称 100% vs 0% 天差地别，繁复却同属简短档（11.15 vs 9.74，均 < 30）',
  gA.r.impersonalIndex - gB.r.impersonalIndex === 100 && gA.m.level === '简短' && gB.m.level === '简短' &&
  Math.abs(gA.m.index - gB.m.index) < 5,
  '实测 A 繁复 ' + round2(gA.m.index) + ' B 繁复 ' + round2(gB.m.index));
check('第一类 14 句繁复指数 ≈ 6.95、简短',
  approx(round2(gC1.m.index), 6.95) && gC1.m.level === '简短', '实测 ' + round2(gC1.m.index));
check('第二类 3 句繁复指数 ≈ 28.86、简短（it 句从句多，从属密度分高）',
  approx(round2(gC2.m.index), 28.86) && gC2.m.level === '简短', '实测 ' + round2(gC2.m.index));
check('第二类 it 句比第一类更繁复（从句多）', gC2.m.index > gC1.m.index,
  '实测 第一类 ' + round2(gC1.m.index) + ' 第二类 ' + round2(gC2.m.index));
// 4b. 第 9 节静态结构
check('第 9 节：存在 <section id="model">', html.includes('<section class="card" id="model">'));
check('第 9 节：含单文本检测与翻译对照入口', html.includes('btnModelSingle') && html.includes('btnModelPair') && html.includes('modelText') && html.includes('modelPairEn') && html.includes('modelPairZh'));
check('第 9 节：含参照表与刷新按钮', html.includes('btnModelRef') && html.includes('modelRefTable'));
check('第 9 节：导航与 i18n 有物称指数入口', html.includes('href="#model"') && html.includes('sec_model') && html.includes('nav_model'));
check('第 9 节：参照表说明写明实测值 11.15 与 9.74', html.includes('11.15') && html.includes('9.74'));
check('模型函数已导出：fanfu-analyze.js 含 complexityIndex（第四章模型复用）', fanfuJs.includes('complexityIndex'));
check('物称分析函数已导出：wucheng-analyze.js 含 analyzeImpersonal 与 classifySentence',
  wuchengJs.includes('analyzeImpersonal') && wuchengJs.includes('classifySentence'));

/* ---------- 汇总 ---------- */
console.log('\n========================================');
console.log('PASS ' + pass + ' / FAIL ' + fail);
if (fail) {
  console.log('失败项：' + failures.join('；'));
  process.exit(1);
} else {
  console.log('全部通过。');
}
