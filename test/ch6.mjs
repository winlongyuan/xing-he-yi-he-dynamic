// 第六章《被动与主动》测试：分析函数实测 + API chapter 参数逻辑 + 新页面静态检查 + 繁复指数对照模型
// 运行：npm test（或 node test/ch6.mjs）。注意：本测试不触网、不碰真实数据库，
// API 用 mock fetch 模拟 Supabase；页面只读静态文本检查，不启动浏览器。
// 实测值口径（本章教材语料）：
//   英文 81 句：结构被动 63、非人称被动 1、意义被动 7、主动 10，被动指数 79.01%
//   中文 81 组（按组计）：结构被动 13、处置式 9、通称泛称 8，其余 51，结构被动指数 16.05%
//   带 by-施事的被动句 21 句（约 33%），无明言施事 43 句（约 67%）；
//   第 73 句 in meters by second 里的 by 是单位表达，不是施事，不计。
// 后端口径（与 api/quiz.js、api/stats.js 一致）：小测满分 5 分（第六章 5 题，
// 第三、四、五章 3 题；上限按题数多的章节取 5，旧数据 0–3 分仍有效），
// 统计得分分布 0–5 分。

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = require(path.join(root, 'public/beidong-analyze.js'));
const F = require(path.join(root, 'public/fanfu-analyze.js'));
const html = readFileSync(path.join(root, 'public/beidong-zhudong.html'), 'utf8');
const beidongJs = readFileSync(path.join(root, 'public/beidong-analyze.js'), 'utf8');

let passed = 0, failed = 0;
const failures = [];
function eq(actual, expected, label) {
  if (actual === expected) { passed++; }
  else { failed++; failures.push(`${label}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`); }
}
function approx(actual, expected, label, tol = 0.01) {
  if (Math.abs(actual - expected) <= tol) { passed++; }
  else { failed++; failures.push(`${label}：期望 ≈ ${expected}，实际 ${actual}`); }
}
function has(haystack, needle, label) {
  if (haystack.includes(needle)) { passed++; }
  else { failed++; failures.push(`${label}：页面缺少「${needle}」`); }
}
function notHas(haystack, needle, label) {
  if (!haystack.includes(needle)) { passed++; }
  else { failed++; failures.push(`${label}：页面不应出现「${needle}」`); }
}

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
const QUIZ = extractArray('QUIZ');
const NARRATIVE = extractStr('NARRATIVE');

// ---------------------------------------------------------------- [1] 分析函数实测
// 1a. 81 句逐句分类全对（与人工逐句标注对照）
{
  const bad = [];
  EXAMPLES.forEach((ex) => {
    const live = B.classifyVoiceEn(ex.en);
    if (live.type !== ex.cls) bad.push(ex.id + ' live=' + live.type + ' 标注=' + ex.cls + ' :: ' + ex.en);
  });
  eq(bad.length, 0, '1a 81 句逐句分类与人工标注一致');
  if (bad.length) bad.forEach((b) => failures.push('1a ' + b));
  const counts = { syntactic: 0, impersonal: 0, notional: 0, active: 0 };
  EXAMPLES.forEach((ex) => counts[ex.cls]++);
  eq(counts.syntactic, 63, '1a 结构被动 63 句');
  eq(counts.impersonal, 1, '1a 非人称被动 1 句');
  eq(counts.notional, 7, '1a 意义被动 7 句');
  eq(counts.active, 10, '1a 主动 10 句');
}
// 1b. 81 句英文串联
{
  const r = B.analyzePassive(EXAMPLES.map((e) => e.en).join(' '), 'en');
  eq(r.units, 780, '1b 81 句总词数 780');
  eq(r.sentences, 81, '1b 81 句切句 81');
  approx(r.avgLen, 9.63, '1b 平均句长 9.63');
  eq(r.passive, 64, '1b 被动句 64');
  eq(r.syntactic, 63, '1b 结构被动 63');
  eq(r.impersonal, 1, '1b 非人称被动 1');
  eq(r.notional, 7, '1b 意义被动 7');
  eq(r.active, 10, '1b 主动 10');
  eq(r.unknown, 0, '1b 待判断 0');
  eq(r.passiveIndex, 79.01, '1b 被动指数 79.01%');
  eq(r.byType.syntactic, 63, '1b byType 结构被动 63');
  eq(r.byType.impersonal, 1, '1b byType 非人称被动 1');
  eq(r.byType.notional, 7, '1b byType 意义被动 7');
  eq(r.byType.active, 10, '1b byType 主动 10');
}
// 1c. 分组串联：结构被动 63 句指数 100%、意义被动 7 句指数 0%、主动 10 句指数 0%、非人称 1 句指数 100%
{
  const g = (cls) => B.analyzePassive(EXAMPLES.filter((e) => e.cls === cls).map((e) => e.en).join(' '), 'en');
  eq(g('syntactic').passiveIndex, 100, '1c 结构被动组指数 100%');
  eq(g('syntactic').sentences, 63, '1c 结构被动组 63 句');
  eq(g('notional').passiveIndex, 0, '1c 意义被动组指数 0%（不计入分子）');
  eq(g('notional').sentences, 7, '1c 意义被动组 7 句');
  eq(g('active').passiveIndex, 0, '1c 主动组指数 0%');
  eq(g('active').sentences, 10, '1c 主动组 10 句');
  eq(g('impersonal').passiveIndex, 100, '1c 非人称被动组指数 100%');
  eq(g('impersonal').sentences, 1, '1c 非人称被动组 1 句');
}
// 1d. B 组叙事文本（自编，5 句全主动）
{
  const r = B.analyzePassive(NARRATIVE, 'en');
  eq(r.units, 27, '1d B 组词数 27');
  eq(r.sentences, 5, '1d B 组句数 5');
  approx(r.avgLen, 5.4, '1d B 组平均句长 5.4');
  eq(r.passive, 0, '1d B 组被动句 0');
  eq(r.passiveIndex, 0, '1d B 组被动指数 0%');
  eq(r.active, 5, '1d B 组全主动 5 句');
}
// 1e. 中文按组计（81 组）
{
  const z = B.analyzeZhItems(EXAMPLES);
  eq(z.total, 81, '1e 中文按组 81 组');
  eq(z.structural, 13, '1e 中文结构被动 13 组');
  eq(z.disposal, 9, '1e 中文处置式 9 组');
  eq(z.generic, 8, '1e 中文通称泛称 8 组');
  eq(z.other, 51, '1e 中文其他 51 组');
  eq(z.structuralIndex, 16.05, '1e 中文结构被动指数 16.05%');
  // 13 组结构被动的 id 与教材逐组核对
  const ids = z.details.filter((d) => d.type === 'structural').map((d) => d.id);
  eq(ids.join(','), 'E1,E6,E25,E26,E27,E28,E30,E32,E59,E61,E63,E70,E71', '1e 结构被动 13 组 id');
  const dids = z.details.filter((d) => d.type === 'disposal').map((d) => d.id);
  eq(dids.join(','), 'E50,E60,E62,E64,E65,E66,E67,E68,E69', '1e 处置式 9 组 id');
  const gids = z.details.filter((d) => d.type === 'generic').map((d) => d.id);
  eq(gids.join(','), 'E33,E37,E53,E54,E55,E56,E57,E58', '1e 通称泛称 8 组 id');
}
// 1f. 转换练习 CONV 6 句：实测分类与建议一致（#5 为非人称被动，其余为结构被动）
{
  eq(CONV.length, 6, '1f 转换练习 6 句');
  const types = CONV.map((c) => B.classifyVoiceEn(c.en).type);
  eq(types.join(','), 'syntactic,syntactic,syntactic,syntactic,impersonal,syntactic', '1f CONV 实测分类');
  eq(B.classifyVoiceEn(CONV[0].en).subject, 'My holiday afternoons', '1f CONV #1 主语提取');
  eq(B.classifyVoiceEn(CONV[1].en).subject, 'Language', '1f CONV #2 主语提取');
  eq(B.classifyVoiceEn(CONV[2].en).subject, 'The tree', '1f CONV #3 主语提取');
  eq(B.classifyVoiceEn(CONV[3].en).subject, 'She', '1f CONV #4 主语提取');
  eq(B.classifyVoiceEn(CONV[4].en).subject, 'It', '1f CONV #5 主语提取');
  eq(B.classifyVoiceEn(CONV[5].en).subject, 'Air resistance', '1f CONV #6 主语提取（情态动词 must 不进主语）');
  eq(CONV.filter((c) => c.type.startsWith('处置式')).length, 2, '1f 建议转处置式 2 句');
  eq(CONV.filter((c) => c.type.startsWith('主动式')).length, 2, '1f 建议转主动式 2 句');
  eq(CONV.filter((c) => c.type.startsWith('通称')).length, 1, '1f 建议转通称/泛称 1 句');
  eq(CONV.filter((c) => c.type === '无主句').length, 1, '1f 建议转无主句 1 句');
}
// 1g. 边界用例：英文分类（主语取分析器实际返回值：句首从属分词句主语记“(省略主语)”；
// There be 句主语记“There”；无助动词的主动句主语取句首短语）
{
  const cases = [
    ['The data was analyzed carefully.', 'syntactic', 'The data'],
    ['It is believed that the plan will work.', 'impersonal', 'It'],
    ['It is generally considered that the earth is round.', 'impersonal', 'It'],
    ['When asked about the plan, he smiled.', 'syntactic', '(省略主语)'],
    ['The cake was eaten by the children.', 'syntactic', 'The cake'],
    ['She was given a book.', 'syntactic', 'She'],
    ['The book is being printed now.', 'syntactic', 'The book'],
    ['He is printing the book now.', 'active', 'He'],
    ['He winds up the meeting.', 'active', 'He'],
    ['The door opened slowly.', 'active', 'The door opened'],
    ['They built the house in 1990.', 'active', 'They'],
    ['The house was built in 1990.', 'syntactic', 'The house'],
    ['It is raining.', 'active', 'It is'],
    ['There are three reasons for this.', 'active', 'There'],
    ['The students submitted their homework.', 'active', 'The students'],
    ['No reason had been assigned.', 'syntactic', 'reason'],
  ];
  cases.forEach(([sent, wantType, wantSubject], i) => {
    const live = B.classifyVoiceEn(sent);
    eq(live.type, wantType, `1g 边界 #${i + 1} ${sent}`);
    if (wantSubject !== undefined) eq(live.subject, wantSubject, `1g 边界 #${i + 1} 主语 ${sent}`);
  });
}
// 1h. 边界用例：中文分类（假阳性防护是本节重点）
{
  const cases = [
    ['昨晚我盖了两条被子。', 'other'],
    ['叫他一声，他没听见。', 'other'],
    ['这个问题将在下一章加以讨论。', 'other'],
    ['风把树刮倒了。', 'disposal'],
    ['利用发电机，可以将机械能再变回成电能。', 'disposal'],
    ['众所周知，中国人很久以前就发明了指南针。', 'generic'],
    ['树被风刮倒了。', 'structural'],
    ['茅屋为秋风所破。', 'structural'],
    ['庄稼让大水冲跑了。', 'structural'],
    ['这股敌人全给游击队消灭了。', 'structural'],
    ['这家工厂在地震中遭到严重破坏。', 'structural'],
    ['叫你猜对了。', 'structural'],
    ['在教堂里，人们不仅要有礼貌。', 'generic'],
    ['困难克服了，工作完成了，问题也解决了。', 'other'],
    ['玻璃杯破了。', 'other'],
  ];
  cases.forEach(([sent, want], i) => {
    eq(B.classifyZh(sent).type, want, `1h 中文边界 #${i + 1} ${sent}`);
  });
}
// 1i. 空文本与切句
{
  const e0 = B.analyzePassive('', 'en');
  eq(e0.units, 0, '1i 英文空文本词数 0');
  eq(e0.sentences, 0, '1i 英文空文本句数 0');
  eq(e0.passiveIndex, 0, '1i 英文空文本指数 0');
  eq(e0.unknown, 0, '1i 英文空文本待判断 0');
  const z0 = B.analyzePassive('   ', 'zh');
  eq(z0.units, 0, '1i 中文空文本字数 0');
  eq(z0.sentences, 0, '1i 中文空文本句数 0');
  eq(z0.structuralIndex, 0, '1i 中文空文本指数 0');
  const rz = B.analyzePassive('他来了。他走了！你好吗？', 'zh');
  eq(rz.sentences, 3, '1i 中文按 。？！切句 3');
  eq(rz.units, 9, '1i 中文切句字数 9');
  const rAbbrev = B.analyzePassive('It happened in the U.S. in 1980. The case is known.', 'en');
  eq(rAbbrev.sentences, 2, '1i 英文 U.S. 句点受保护，切 2 句');
  const rEg = B.analyzePassive('He came, e.g. yesterday. She left.', 'en');
  eq(rEg.sentences, 2, '1i 英文 e.g. 句点受保护，切 2 句');
}
// 1j. 意义被动不计入被动指数分子；by-施事计数
{
  const notionalOnly = B.analyzePassive(EXAMPLES.filter((e) => e.cls === 'notional').map((e) => e.en).join(' '), 'en');
  eq(notionalOnly.notional, 7, '1j 意义被动 7 句');
  eq(notionalOnly.passiveIndex, 0, '1j 意义被动指数 0%（不计入分子）');
  const bySentences = EXAMPLES.filter((ex) => (ex.cls === 'syntactic' || ex.cls === 'impersonal') && /\bby\b/i.test(ex.en));
  eq(bySentences.length, 22, '1j 含 by 的被动句 22 句');
  const nonAgent = bySentences.filter((ex) => /by\s+second/i.test(ex.en));
  eq(nonAgent.length, 1, '1j 非施事 by 只有 1 句（E73 by second 单位表达）');
  eq(nonAgent[0].id, 'E73', '1j 非施事 by 是 E73');
  eq(bySentences.length - nonAgent.length, 21, '1j 带 by-施事的被动句 21 句');
  approx((bySentences.length - nonAgent.length) / 64 * 100, 33, '1j 带施事占比约 33%', 1);
}

// ---------------------------------------------------------------- [2] API chapter 参数逻辑（mock fetch，不联网）
// 与 test/ch5.mjs 同一 mock 体例：拦截 Supabase REST 调用，按 chapter=eq.<值> 过滤，
// 记录 fetchCalls；各 handler 的返回形状以 api/*.js 为准。
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'anon-test-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test-key';
process.env.TEACHER_PIN = '1234';

const fetchCalls = [];
const sampleSubs = [
  { id: 1, chapter: 'ch3', nickname: '丁', text_lang: 'zh', word_count: 8, connective_count: 2, density: 10, avg_sentence_length: 8, created_at: '2026-11-03T00:00:00Z' },
  { id: 2, chapter: 'ch5', nickname: '丙', text_lang: 'en', word_count: 20, connective_count: 0, density: 0, avg_sentence_length: 5, created_at: '2026-11-30T00:00:00Z' },
  { id: 3, chapter: 'ch6', nickname: '甲', text_lang: 'en', word_count: 20, connective_count: 4, density: 80, avg_sentence_length: 5, created_at: '2026-12-07T00:00:00Z' },
  { id: 4, chapter: 'ch6', nickname: '乙', text_lang: 'zh', word_count: 15, connective_count: 3, density: 60, avg_sentence_length: 7.5, created_at: '2026-12-07T00:10:00Z' },
];
const sampleVotes = [
  { chapter: 'ch6', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch6', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch6', hypothesis: 'H2', choice: 'refute' },
  { chapter: 'ch5', hypothesis: 'H1', choice: 'confirm' },
];
const sampleQuiz = [
  { chapter: 'ch6', score: 5 },
  { chapter: 'ch6', score: 3 },
  { chapter: 'ch5', score: 2 },
];
globalThis.fetch = async (url, opts) => {
  fetchCalls.push({ url: String(url), method: (opts && opts.method) || 'GET', body: opts && opts.body });
  const u = String(url);
  const m = u.match(/chapter=eq\.(ch3|ch4|ch5|ch6)/);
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

(async () => {
  const subs = require(path.join(root, 'api/submissions.js'));
  const votes = require(path.join(root, 'api/votes.js'));
  const quiz = require(path.join(root, 'api/quiz.js'));
  const stats = require(path.join(root, 'api/stats.js'));
  const clear = require(path.join(root, 'api/clear.js'));

  // 2a. submissions GET：?chapter=ch6 → 只返回 ch6（2 人、平均被动指数 70）
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await subs(mockReq({ method: 'GET', query: { chapter: 'ch6' } }), res);
    const d = json(res);
    const url = fetchCalls[before].url;
    eq(res.statusCode, 200, '2a submissions GET ch6 状态 200');
    eq(d.count, 2, '2a submissions GET ch6 count=2');
    eq(d.avgDensity, 70, '2a submissions GET ch6 平均被动指数 70');
    eq(d.items.every((r) => r.chapter === 'ch6'), true, '2a submissions GET ch6 全部是 ch6');
    eq(url.includes('chapter=eq.ch6'), true, '2a submissions GET ch6 查询串带 chapter=eq.ch6');
  }
  // 2b. submissions GET：不带 chapter → 只返回 ch3；非法 chapter → ch3
  {
    const res = mockRes();
    await subs(mockReq({ method: 'GET', query: {} }), res);
    const d = json(res);
    eq(d.count, 1, '2b submissions 不带 chapter 回 ch3（count=1）');
    eq(d.items.every((r) => r.chapter === 'ch3'), true, '2b submissions 不带 chapter 全部是 ch3');
    const res2 = mockRes();
    await subs(mockReq({ method: 'GET', query: { chapter: 'ch9' } }), res2);
    const d2 = json(res2);
    eq(d2.count, 1, '2b submissions chapter=ch9 非法值按 ch3（count=1）');
  }
  // 2c. submissions POST：带 chapter:'ch6' → 写入 ch6；不带 → 写入 ch3
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await subs(mockReq({ method: 'POST', body: { chapter: 'ch6', nickname: '甲', text_lang: 'en', word_count: 20, connective_count: 4, density: 80, avg_sentence_length: 5 } }), res);
    const sent = JSON.parse(fetchCalls[before].body);
    eq(res.statusCode, 201, '2c submissions POST ch6 状态 201');
    eq(sent.chapter, 'ch6', "2c submissions POST ch6 写入体 chapter='ch6'");
    eq(sent.density, 80, '2c submissions POST ch6 density=80（被动指数）');
    eq(sent.connective_count, 4, '2c submissions POST ch6 connective_count=4（被动句数）');
    const before2 = fetchCalls.length;
    const res2 = mockRes();
    await subs(mockReq({ method: 'POST', body: { nickname: '丁', text_lang: 'zh', word_count: 8, connective_count: 2, density: 10, avg_sentence_length: 8 } }), res2);
    const sent2 = JSON.parse(fetchCalls[before2].body);
    eq(sent2.chapter, 'ch3', "2c submissions POST 不带 chapter 写入体 chapter='ch3'");
  }
  // 2d. votes GET/POST：chapter=ch6
  {
    const res = mockRes();
    await votes(mockReq({ method: 'GET', query: { chapter: 'ch6' } }), res);
    const d = json(res);
    eq(res.statusCode, 200, '2d votes GET ch6 状态 200');
    eq(d.tally.H1.confirm, 2, '2d votes GET ch6 H1 证实 2');
    eq(d.tally.H1.total, 2, '2d votes GET ch6 H1 共 2 票');
    eq(d.tally.H2.refute, 1, '2d votes GET ch6 H2 证伪 1');
    eq(d.tally.H2.total, 1, '2d votes GET ch6 H2 共 1 票');
    const before = fetchCalls.length;
    const res2 = mockRes();
    await votes(mockReq({ method: 'POST', body: { hypothesis: 'H3', choice: 'confirm', chapter: 'ch6' } }), res2);
    const sent = JSON.parse(fetchCalls[before].body);
    eq(res2.statusCode, 201, '2d votes POST ch6 状态 201');
    eq(sent.chapter, 'ch6', "2d votes POST ch6 写入体 chapter='ch6'");
  }
  // 2e. quiz POST：第六章 5 题满分 5 分可提交；6 分拒收；不带 chapter 写入 ch3
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await quiz(mockReq({ method: 'POST', body: { chapter: 'ch6', nickname: '甲', score: 5, answers: [2, 1, 1, 2, 1] } }), res);
    const sent = JSON.parse(fetchCalls[before].body);
    eq(res.statusCode, 201, '2e quiz POST ch6 满分 5 分状态 201');
    eq(sent.chapter, 'ch6', "2e quiz POST ch6 写入体 chapter='ch6'");
    eq(sent.score, 5, '2e quiz POST ch6 score=5');
    eq(sent.answers.length, 5, '2e quiz POST ch6 5 道答案全数写入（不截成 3 道）');
    const resBad = mockRes();
    await quiz(mockReq({ method: 'POST', body: { chapter: 'ch6', nickname: '甲', score: 6, answers: [2, 1, 1, 2, 1] } }), resBad);
    eq(resBad.statusCode, 400, '2e quiz POST ch6 得分 6 分拒收 400');
    const before2 = fetchCalls.length;
    const res2 = mockRes();
    await quiz(mockReq({ method: 'POST', body: { nickname: '丁', score: 3, answers: [1, 1, 0] } }), res2);
    const sent2 = JSON.parse(fetchCalls[before2].body);
    eq(sent2.chapter, 'ch3', "2e quiz POST 不带 chapter 写入体 chapter='ch3'");
  }
  // 2f. stats GET：?chapter=ch6 → 三张表查询串都带 chapter=eq.ch6，且统计只含 ch6 的行
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await stats(mockReq({ method: 'GET', query: { chapter: 'ch6' } }), res);
    const d = json(res);
    const urls = fetchCalls.slice(before).map((c) => c.url);
    const tables = ['/submissions', '/votes', '/quiz_results'];
    eq(urls.length, 3, '2f stats ch6 查三张表');
    eq(tables.every((t) => urls.some((u) => u.includes(t) && u.includes('chapter=eq.ch6'))), true, '2f stats ch6 三张表查询串都带 chapter=eq.ch6');
    eq(res.statusCode, 200, '2f stats ch6 状态 200');
    eq(d.submissionCount, 2, '2f stats ch6 提交数 2');
    eq(d.avgDensity, 70, '2f stats ch6 平均被动指数 70');
    eq(d.quizCount, 2, '2f stats ch6 小测数 2');
    eq(d.avgScore, 4, '2f stats ch6 平均分 4');
    eq(d.scoreDist['5'], 1, '2f stats ch6 得 5 分 1 人');
    eq(d.scoreDist['3'], 1, '2f stats ch6 得 3 分 1 人');
    eq(d.scoreDist['4'], 0, '2f stats ch6 得 4 分 0 人');
    eq(d.scoreDist['0'], 0, '2f stats ch6 得 0 分 0 人');
    eq(d.byLang.en, 1, '2f stats ch6 英文 1 条');
    eq(d.byLang.zh, 1, '2f stats ch6 中文 1 条');
    eq(d.voteDist.H1.confirm, 2, '2f stats ch6 H1 证实 2 票');
    eq(d.voteDist.H2.refute, 1, '2f stats ch6 H2 证伪 1 票');
    const res3 = mockRes();
    await stats(mockReq({ method: 'GET', query: {} }), res3);
    const d3 = json(res3);
    eq(d3.submissionCount, 1, '2f stats 缺省 chapter 回 ch3（提交 1 条）');
    eq(d3.avgDensity, 10, '2f stats 缺省 chapter 回 ch3（平均 10）');
  }
  // 2g. clear POST：{pin, chapter:'ch6'} → DELETE 带 chapter=eq.ch6；缺省 → ch3；错误 PIN → 403 且不删
  {
    const before = fetchCalls.filter((c) => c.method === 'DELETE').length;
    const res = mockRes();
    await clear(mockReq({ method: 'POST', body: { pin: '1234', chapter: 'ch6' } }), res);
    const dels = fetchCalls.filter((c) => c.method === 'DELETE').slice(before);
    eq(res.statusCode, 200, '2g clear ch6 带 PIN 状态 200');
    eq(dels.length, 3, '2g clear ch6 发 3 条 DELETE');
    eq(dels.every((c) => c.url.includes('chapter=eq.ch6') && c.url.includes('id=gt.0')), true, "2g clear ch6 三张表 DELETE 都带 chapter=eq.ch6&id=gt.0");
    const before2 = fetchCalls.filter((c) => c.method === 'DELETE').length;
    const res2 = mockRes();
    await clear(mockReq({ method: 'POST', body: { pin: '1234' } }), res2);
    const dels2 = fetchCalls.filter((c) => c.method === 'DELETE').slice(before2);
    eq(dels2.length, 3, '2g clear 缺省 chapter 发 3 条 DELETE');
    eq(dels2.every((c) => c.url.includes('chapter=eq.ch3') && c.url.includes('id=gt.0')), true, "2g clear 缺省 chapter 三张表 DELETE 都带 chapter=eq.ch3（只清第三章，不碰第六章）");
    const before3 = fetchCalls.filter((c) => c.method === 'DELETE').length;
    const res3 = mockRes();
    await clear(mockReq({ method: 'POST', body: { pin: '0000', chapter: 'ch6' } }), res3);
    const after3 = fetchCalls.filter((c) => c.method === 'DELETE').length;
    eq(res3.statusCode, 403, '2g clear ch6 错误 PIN 状态 403');
    eq(after3, before3, '2g clear ch6 错误 PIN 一次 DELETE 都没发');
  }

  // ---------------------------------------------------------------- [3] 新页面静态检查
  has(html, 'id="gate"', '3 页面有口令门');
  has(html, '/api/gate', '3 页面调口令接口');
  ['theory', 'lab', 'mine', 'verify', 'discuss', 'quiz', 'guide', 'stats', 'model'].forEach((id) => {
    eq(new RegExp('<section[^>]*id="' + id + '"').test(html), true, '3 页面有第 ' + id + ' 节');
  });
  has(html, 'beidong-analyze.js', '3 页面引用第六章分析脚本');
  has(html, 'fanfu-analyze.js', '3 页面引用第四章分析脚本（繁复指数对照）');
  has(html, "chapter: 'ch6'", '3 页面提交写 chapter=ch6');
  has(html, '/api/submissions?chapter=ch6', '3 页面按 ch6 拉取提交');
  has(html, '/api/votes?chapter=ch6', '3 页面按 ch6 拉取投票');
  has(html, '/api/stats?chapter=ch6', '3 页面按 ch6 拉取统计');
  has(html, '/api/quiz', '3 页面调小测提交接口 /api/quiz');
  has(html, '/api/clear', '3 页面调教师清空接口');
  has(html, '被动指数 =（结构被动句数 + 非人称被动句数）÷ 句子总数 × 100', '3 页面写明被动指数公式');
  has(html, '意义被动句不计入被动指数的分子', '3 页面写明意义被动不计入分子');
  has(html, '79.01', '3 页面写明教材被动指数 79.01%');
  has(html, '16.05', '3 页面写明中文结构被动指数 16.05%');
  has(html, 'id="clsGroups"', '3 实验一分类容器');
  has(html, 'id="btnClsAll"', '3 实验一全部分类按钮');
  has(html, 'id="btnClsStats"', '3 实验一统计按钮');
  has(html, 'id="btnClsReset"', '3 实验一重置按钮');
  has(html, 'id="btnCompare"', '3 实验三对照按钮');
  has(html, 'id="cmpTextA"', '3 实验三 A 组输入框');
  has(html, 'id="cmpTextB"', '3 实验三 B 组输入框');
  has(html, 'id="compareResult"', '3 实验三对照结果区');
  has(html, 'id="btnModelSingle"', '3 模型单文本按钮');
  has(html, 'id="btnModelPair"', '3 模型对照按钮');
  has(html, 'id="modelText"', '3 模型单文本输入框');
  has(html, 'id="modelPairEn"', '3 模型英文输入框');
  has(html, 'id="modelPairZh"', '3 模型中文输入框');
  has(html, 'id="btnModelRef"', '3 模型参照按钮');
  has(html, 'id="modelRefTable"', '3 模型参照表');
  has(html, 'data-i18n="nav_model"', '3 主导航有第 9 节模型链接');
  has(html, 'href="#model"', '3 主导航模型链接指向 #model');
  has(html, '45 分钟', '3 教师指南 45 分钟流程');
  has(html, 'wucheng-yujian.html', '3 页面回链第五章');
  has(html, 'fanfu-yujian.html', '3 页面回链第四章');
  has(html, '第六章 被动与主动（本章）', '3 页面章节导航标明本章');
  has(html, ' / 5', '3 小测得分按 /5 计');
  has(html, '五道题', '3 小测题数写明五道');
  // 小测 5 题答案序号：2、1、1、2、1（与页面 QUIZ 数组一致）
  eq(QUIZ.length, 5, '3 小测 5 题');
  eq(QUIZ.map((q) => q.answer).join(','), '2,1,1,2,1', '3 小测答案序号 2、1、1、2、1');
  // 新页面与分析脚本里不出现任何 PIN/密钥/口令字面值
  [['beidong-zhudong.html', html], ['beidong-analyze.js', beidongJs]].forEach(([name, src]) => {
    notHas(src, 'STUDENT_PIN', '3 ' + name + ' 里不含 STUDENT_PIN 字符串');
    notHas(src, 'TEACHER_PIN', '3 ' + name + ' 里不含 TEACHER_PIN 字符串');
    eq(/STUDENT_PIN\s*=/.test(src), false, '3 ' + name + ' 里不含 STUDENT_PIN 赋值');
    eq(/TEACHER_PIN\s*=/.test(src), false, '3 ' + name + ' 里不含 TEACHER_PIN 赋值');
    notHas(src, '翻译2026', '3 ' + name + ' 里不含真实课堂口令“翻译2026”');
  });
  // 81 句例句逐句出现（英文句 + 中文译文，逐字不改；含引号的句在源码里是转义形式）
  {
    const inHtml = (s) => html.includes(s) || html.includes(s.replace(/"/g, '\\"'));
    const missing = EXAMPLES.filter((ex) => !inHtml(ex.en));
    eq(missing.length, 0, '3 81 句英文例句逐句出现在页面');
    if (missing.length) missing.forEach((m) => failures.push('3 缺失例句 ' + m.id + ' ' + m.en));
    const missingZh = EXAMPLES.filter((ex) => !inHtml(ex.zh));
    eq(missingZh.length, 0, '3 81 句中文译文逐句出现在页面');
    if (missingZh.length) missingZh.forEach((m) => failures.push('3 缺失中文 ' + m.id + ' ' + m.zh));
  }
  // CONV 6 句逐句出现
  {
    const inHtml = (s) => html.includes(s) || html.includes(s.replace(/"/g, '\\"'));
    const missing = CONV.filter((c) => !inHtml(c.en));
    eq(missing.length, 0, '3 转换练习 6 句逐句出现在页面');
  }
  // 每句标注与组名
  has(html, 'CLS_GROUPS', '3 页面按 A–F 六组渲染例句');
  has(html, '结构被动', '3 页面出现“结构被动”分类名');
  has(html, '非人称被动', '3 页面出现“非人称被动”分类名');
  has(html, '意义被动', '3 页面出现“意义被动”分类名');
  has(html, '主动', '3 页面出现“主动”分类名');

  // ---------------------------------------------------------------- [4] 繁复指数对照模型
  {
    const a = F.analyzeText(EXAMPLES.map((e) => e.en).join(' '), 'en');
    const ma = F.complexityIndex(a, 'en');
    approx(ma.index, 10.87, '4 A 组繁复指数 10.87', 0.01);
    eq(ma.level, '简短', '4 A 组繁复档位 简短');
    const b = F.analyzeText(NARRATIVE, 'en');
    const mb = F.complexityIndex(b, 'en');
    eq(mb.index, 0, '4 B 组繁复指数 0');
    eq(mb.level, '简短', '4 B 组繁复档位 简短');
    eq(ma.index > mb.index, true, '4 A 组繁复高于 B 组（对照有效）');
    // 维度独立：被动指数落差大、繁复指数落差小
    const deltaPassive = 79.01 - 0;
    const deltaComplex = ma.index - mb.index;
    eq(deltaPassive > deltaComplex, true, '4 两维度落差不同（被动落差 79.01 > 繁复落差 10.87）');
    // 分组繁复指数
    const gSyn = F.analyzeText(EXAMPLES.filter((e) => e.cls === 'syntactic').map((e) => e.en).join(' '), 'en');
    approx(F.complexityIndex(gSyn, 'en').index, 12.8, '4 结构被动 63 句繁复指数 12.8', 0.01);
    const gNot = F.analyzeText(EXAMPLES.filter((e) => e.cls === 'notional').map((e) => e.en).join(' '), 'en');
    eq(F.complexityIndex(gNot, 'en').index, 0, '4 意义被动 7 句繁复指数 0');
  }

  console.log(`ch6: ${passed} 通过，${failed} 失败`);
  if (failures.length) {
    console.log('失败明细：');
    failures.forEach((f) => console.log('  - ' + f));
    process.exit(1);
  }
})().catch((err) => { console.error('ch6 测试异常：', err); process.exit(1); });
