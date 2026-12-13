// 第七、八章《静态与动态》《抽象与具体》合并实验室测试：
// 语料完整性 + 八项指标实测 + 识别规则边界 + API chapter=ch7 逻辑 + 页面静态检查。
// 运行：npm test（或 node test/ch7.mjs）。注意：本测试不触网、不碰真实数据库，
// API 用 mock fetch 模拟 Supabase；页面只读静态文本检查，不启动浏览器。
// 实测值口径（201 组教材语料按组聚合，英文含对照说法全文，中文 197 组有汉译）：
//   英文 3053 词 / 251 句：名词 907（名词占比 29.71%）、动词 642（动词密度 2.56 个/句，
//   动词占比 21.03%）、介词 410（介词密度 13.43%）、九介词 350（九介词占比 85.37%）、
//   弱化动词 247（弱化动词占比 38.47%）、抽象名词 207（抽象名词占比 22.82%）、施事者名词 54。
//   第七章名词占比 29.8%、抽象名词占比 20.5%、九介词占比 83.42%；
//   第八章名词占比 29.61%、抽象名词占比 25.41%、九介词占比 87.2%。
//   中文 3927 字 / 241 句：动词 695（中文动词密度 2.88 个/句；第七章 3.4、第八章 2.41）、
//   动词重叠式 3 处、范畴词 49 个、含范畴词组 39/197（范畴词使用率 19.8%；第八章 29.17%）。
//   化虚为实 62 组、化实为虚 14 组、未标注 125 组。
// 教材参照值：科技英语名词占比 44%、一般文本 28%；强名词化下动词频率仅为一般英语
// 1/2–1/3（Gramley & Patzold 1992）；九个介词占介词用法九成以上；
// Survival of the Fittest 4 词 vs 具体说法 14 词；word economy 三组 10→7、19→14、8→6。
// 后端口径：小测满分 5 分（5 题）；chapter=ch7 为第七、八章合并，教师清空只清 ch7，
// 绝不动第三章已有数据（normalizeChapter 未知值缺省 ch3 的旧行为保留并在此复核）。

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = require(path.join(root, 'public/jingtai-analyze.js'));
const html = readFileSync(path.join(root, 'public/jingtai-chouxiang.html'), 'utf8');
const analyzeJs = readFileSync(path.join(root, 'public/jingtai-analyze.js'), 'utf8');
const ch6Html = readFileSync(path.join(root, 'public/beidong-zhudong.html'), 'utf8');
const indexHtml = readFileSync(path.join(root, 'public/index.html'), 'utf8');
const utilJs = readFileSync(path.join(root, 'api/_util.js'), 'utf8');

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
  else { failed++; failures.push(`${label}：缺少「${needle}」`); }
}
function notHas(haystack, needle, label) {
  if (!haystack.includes(needle)) { passed++; }
  else { failed++; failures.push(`${label}：不应出现「${needle}」`); }
}

function extractJsonArray(name) {
  const m = html.match(new RegExp('var ' + name + ' = (\\[.*\\]);'));
  if (!m) throw new Error('未找到 ' + name);
  return JSON.parse(m[1]);
}
const EXAMPLES = extractJsonArray('EXAMPLES');
const EXTRAS = extractJsonArray('EXTRAS');

// ---------------------------------------------------------------- [1] 语料完整性
{
  eq(EXAMPLES.length, 201, '1 语料 201 组齐全');
  eq(EXTRAS.length, 31, '1 未编号对照例与词表 31 条');
  const ch7 = EXAMPLES.filter((e) => e.chapter === 7);
  const ch8 = EXAMPLES.filter((e) => e.chapter === 8);
  eq(ch7.length, 103, '1 第七章 103 组');
  eq(ch8.length, 98, '1 第八章 98 组');
  // 编号连续：7-1..7-103、8-1..8-98，无缺号无重号
  const ids7 = ch7.map((e) => e.id);
  const ids8 = ch8.map((e) => e.id);
  eq(ids7.join(','), Array.from({ length: 103 }, (_, i) => '7-' + (i + 1)).join(','), '1 第七章编号 7-1–7-103 连续');
  eq(ids8.join(','), Array.from({ length: 98 }, (_, i) => '8-' + (i + 1)).join(','), '1 第八章编号 8-1–8-98 连续');
  eq(new Set(EXAMPLES.map((e) => e.id)).size, 201, '1 编号无重复');
  eq(new Set(EXTRAS.map((e) => e.id)).size, 31, '1 extras 编号无重复');
  // 字段齐全；4 组 zh 为空是教材未给汉译，保留原样
  eq(EXAMPLES.every((e) => e.id && e.chapter && e.section && e.en && e.clsEn && e.clsZh && e.note !== undefined), true, '1 每组字段齐全');
  eq(EXAMPLES.filter((e) => !e.zh).map((e) => e.id).join(','), '7-26,7-27,8-25,8-26', '1 4 组教材未给汉译保留原样');
  eq(EXAMPLES.every((e) => e.en.length > 0), true, '1 英文无空缺');
  // 分类计数与语料标注一致
  const countBy = (list, key) => {
    const out = {};
    list.forEach((e) => { const k = e[key] ?? 'none'; out[k] = (out[k] || 0) + 1; });
    return out;
  };
  const cEn7 = countBy(ch7, 'clsEn'), cZh7 = countBy(ch7, 'clsZh');
  const cEn8 = countBy(ch8, 'clsEn'), cZh8 = countBy(ch8, 'clsZh');
  eq(cEn7.nominalization, 17, '1 七章名词化 17 组');
  eq(cEn7.agentive, 15, '1 七章施事者名词 15 组');
  eq(cEn7.headline, 23, '1 七章标题式短语 23 组');
  eq(cEn7.preposition, 7, '1 七章介词短语 7 组');
  eq(cEn7.weakverb, 7, '1 七章弱化动词 7 组');
  eq(cEn7.adjadv, 10, '1 七章形副表动义 10 组');
  eq(cEn7.other, 24, '1 七章英文其他 24 组');
  eq(cZh7.verbseries, 51, '1 七章动词连用 51 组');
  eq(cZh7.verbcomponent, 11, '1 七章动词充当成分 11 组');
  eq(cZh7.reduplication, 11, '1 七章重复重叠 11 组');
  eq(cZh7.other, 30, '1 七章中文其他 30 组');
  eq(cEn8.affix, 27, '1 八章虚化词缀 27 组');
  eq(cEn8.lexicalization, 10, '1 八章词化 10 组');
  eq(cEn8.prepvague, 5, '1 八章介词虚泛 5 组');
  eq(cEn8.loanword, 2, '1 八章外来词 2 组');
  eq(cEn8.abstractother, 25, '1 八章抽象表达（其他）25 组');
  eq(cEn8.other, 29, '1 八章英文其他 29 组');
  eq(cZh8.verbreplace, 11, '1 八章动词取代 11 组');
  eq(cZh8.category, 8, '1 八章范畴词 8 组');
  eq(cZh8.explain, 50, '1 八章具体阐释 50 组');
  eq(cZh8.figuration, 22, '1 八章形象词语 22 组');
  eq(cZh8.other, 7, '1 八章中文其他 7 组');
  const dir = countBy(EXAMPLES, 'direction');
  eq(dir.huaxu, 62, '1 化虚为实 62 组');
  eq(dir.huashi, 14, '1 化实为虚 14 组');
  eq(dir.none, 125, '1 未标注方向 125 组');
}

// ---------------------------------------------------------------- [2] 八项指标实测（201 组）
const R = J.analyzeExamples(EXAMPLES);
{
  eq(R.total, 201, '2 聚合总组数 201');
  eq(R.ch7Count, 103, '2 聚合第七章 103');
  eq(R.ch8Count, 98, '2 聚合第八章 98');
  // ① 名词占比
  eq(R.enAll.units, 3053, '2 英文总词数 3053');
  eq(R.enAll.sentences, 251, '2 英文句子数 251');
  approx(R.enAll.avgLen, 12.16, '2 英文平均句长 12.16');
  eq(R.enAll.nouns, 907, '2 名词 907');
  eq(R.enAll.nounRatio, 29.71, '2 名词占比 29.71%');
  eq(R.enCh7.nounRatio, 29.8, '2 第七章名词占比 29.8%');
  eq(R.enCh8.nounRatio, 29.61, '2 第八章名词占比 29.61%');
  eq(R.enAll.nounRatio > 28 && R.enAll.nounRatio < 44, true, '2 名词占比介于一般文本 28% 与科技英语 44% 之间');
  // ② 动词密度
  eq(R.enAll.verbs, 642, '2 动词 642');
  eq(R.enAll.verbDensity, 2.56, '2 动词密度 2.56 个/句');
  eq(R.enAll.verbRatio, 21.03, '2 动词占比 21.03%');
  eq(R.enCh7.verbDensity, 2.53, '2 第七章动词密度 2.53');
  eq(R.enCh8.verbDensity, 2.58, '2 第八章动词密度 2.58');
  // ③ 介词密度与九介词占比
  eq(R.enAll.prepositions, 410, '2 介词 410');
  eq(R.enAll.prepDensity, 13.43, '2 介词密度 13.43%');
  eq(R.enAll.ninePrep, 350, '2 九介词 350');
  eq(R.enAll.ninePrepRatio, 85.37, '2 九介词占比 85.37%');
  eq(R.enCh7.ninePrepRatio, 83.42, '2 第七章九介词占比 83.42%');
  eq(R.enCh8.ninePrepRatio, 87.2, '2 第八章九介词占比 87.2%');
  eq(R.enAll.ninePrepRatio < 90, true, '2 九介词占比接近但未到教材九成以上');
  // ④ 弱化动词占比
  eq(R.enAll.weakVerbs, 247, '2 弱化动词 247');
  eq(R.enAll.weakRatio, 38.47, '2 弱化动词占比 38.47%');
  eq(R.enCh7.weakRatio, 36.5, '2 第七章弱化动词占比 36.5%');
  eq(R.enCh8.weakRatio, 40.66, '2 第八章弱化动词占比 40.66%');
  // ⑤ 中文动词密度
  eq(R.zhAll.units, 3927, '2 中文总字数 3927');
  eq(R.zhAll.sentences, 241, '2 中文句子数 241');
  eq(R.zhAll.verbs, 695, '2 中文动词 695');
  eq(R.zhAll.verbDensity, 2.88, '2 中文动词密度 2.88 个/句');
  eq(R.zhCh7.verbDensity, 3.4, '2 第七章中文动词密度 3.4');
  eq(R.zhCh8.verbDensity, 2.41, '2 第八章中文动词密度 2.41');
  eq(R.zhCh7.verbDensity > R.zhCh8.verbDensity, true, '2 第七章中文动词密度高于第八章');
  eq(R.zhAll.reduplications, 3, '2 动词重叠式 3 处');
  eq(R.zhAll.redupList.join('、'), '说说笑笑、跑跑跳跳、偷偷摸摸', '2 重叠式清单');
  // ⑥ 抽象名词占比
  eq(R.enAll.abstractNouns, 207, '2 抽象名词 207');
  eq(R.enAll.abstractRatio, 22.82, '2 抽象名词占比 22.82%');
  eq(R.enCh7.abstractRatio, 20.5, '2 第七章抽象名词占比 20.5%');
  eq(R.enCh8.abstractRatio, 25.41, '2 第八章抽象名词占比 25.41%');
  eq(R.enCh8.abstractRatio > R.enCh7.abstractRatio, true, '2 第八章抽象名词占比高于第七章');
  eq(R.enAll.agentiveNouns, 54, '2 施事者名词 54');
  // ⑦ 化虚/化实分布
  eq(R.direction.huaxu, 62, '2 化虚为实 62');
  eq(R.direction.huashi, 14, '2 化实为虚 14');
  eq(R.direction.none, 125, '2 未标注 125');
  eq(R.clsZhCh8.explain, 50, '2 八章具体阐释 50');
  eq(R.clsZhCh8.figuration, 22, '2 八章形象词语 22');
  // ⑧ 范畴词使用率
  eq(R.zhAll.categoryWords, 49, '2 范畴词 49 个');
  eq(R.zhAll.groupsWithZh, 197, '2 有汉译 197 组');
  eq(R.zhAll.groupsWithCategory, 39, '2 含范畴词 39 组');
  eq(R.zhAll.categoryGroupRatio, 19.8, '2 范畴词使用率 19.8%');
  eq(R.zhCh7.categoryGroupRatio, 10.89, '2 第七章范畴词使用率 10.89%');
  eq(R.zhCh8.categoryGroupRatio, 29.17, '2 第八章范畴词使用率 29.17%');
  eq(R.zhCh8.categoryGroupRatio > R.zhCh7.categoryGroupRatio, true, '2 第八章范畴词使用率高于第七章');
  eq(R.emptyZh.join(','), '7-26,7-27,8-25,8-26', '2 无汉译组清单');
}

// ---------------------------------------------------------------- [3] 识别规则抽查与边界
{
  // 施事者名词 + 弱化动词
  const t1 = J.tagSentenceEn('He is a good eater and a good sleeper.');
  eq(t1.map((t) => t.tag).join(','), 'pron,verb,det,adj,noun,conj,det,adj,noun', '3 eater/sleeper 句词性序列');
  eq(t1.filter((t) => t.agentive).length, 2, '3 eater/sleeper 施事者名词 2');
  eq(t1.filter((t) => t.weak).length, 1, '3 is 弱化动词 1');
  const r1 = J.analyzeStatic('He is a good eater and a good sleeper.', 'en');
  eq(r1.units, 9, '3 eater 句词数 9');
  eq(r1.nounRatio, 22.22, '3 eater 句名词占比 22.22%');
  eq(r1.weakRatio, 100, '3 eater 句弱化动词占比 100%');
  // 介词短语代动词短语 + 抽象词缀
  const r2 = J.analyzeStatic('The machine is in operation.', 'en');
  eq(r2.nouns, 2, '3 operation 句名词 2');
  eq(r2.nounRatio, 40, '3 operation 句名词占比 40%');
  eq(r2.prepositions, 1, '3 operation 句介词 1');
  eq(r2.ninePrepRatio, 100, '3 in 属九介词');
  eq(r2.abstractNouns, 1, '3 operation 抽象名词 1（-tion）');
  eq(r2.abstractRatio, 50, '3 operation 句抽象名词占比 50%');
  const r3 = J.analyzeStatic('He is at his books.', 'en');
  eq(r3.prepositions, 1, '3 at his books 介词 1');
  eq(r3.ninePrep, 1, '3 at 属九介词');
  // word economy 三组词数 10→7、19→14、8→6（教材原句）
  const wc = (s) => (s.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || []).length;
  const pair = (id) => {
    const ex = EXAMPLES.find((e) => e.id === id);
    const parts = ex.en.split(' / ');
    return [parts[0].replace(/\s*\(\d+ words\)\s*$/, '').trim(), parts.slice(1).join(' / ').trim()];
  };
  eq(wc(pair('7-48')[0]), 10, '3 word economy 1 原句 10 词');
  eq(wc(pair('7-48')[1]), 7, '3 word economy 1 改写 7 词');
  eq(wc(pair('7-49')[0]), 19, '3 word economy 2 原句 19 词');
  eq(wc(pair('7-49')[1]), 14, '3 word economy 2 改写 14 词');
  eq(wc(pair('7-50')[0]), 8, '3 word economy 3 原句 8 词');
  eq(wc(pair('7-50')[1]), 6, '3 word economy 3 改写 6 词');
  // to + 动词原形是不定式标记，不计介词
  const r4 = J.analyzeStatic('There are many advantages to buying that house.', 'en');
  eq(r4.units, 8, '3 advantages 原句 8 词');
  eq(r4.prepositions, 0, '3 to buying 的 to 不计介词');
  const r5 = J.analyzeStatic('Buying that house offers many advantages.', 'en');
  eq(r5.units, 6, '3 advantages 改写 6 词');
  eq(r5.weakVerbs, 0, '3 改写后无弱化动词');
  // 名词化句抽象名词
  const r6 = J.analyzeStatic('The examination of the patient brought about his recovery.', 'en');
  eq(r6.nouns, 3, '3 examination 句名词 3');
  eq(r6.abstractNouns, 2, '3 examination/recovery 抽象名词 2');
  eq(r6.prepositions, 2, '3 of/about 介词 2');
  eq(r6.ninePrep, 1, '3 只有 of 属九介词');
  // Survival of the Fittest 4 词 vs 14 词
  eq(J.analyzeStatic('Survival of the Fittest', 'en').units, 4, '3 Survival of the Fittest 4 词');
  eq(J.analyzeStatic('Those individuals of a species are preserved that are best adapted for their environments', 'en').units, 14, '3 具体说法 14 词');
  // 虚化动词 vs 实义动词
  const r7 = J.analyzeStatic('A distinction must be made between economic and economical.', 'en');
  const r8 = J.analyzeStatic('We must distinguish between economic and economical.', 'en');
  eq(r7.weakVerbs, 2, '3 distinction 句弱化动词 2（be/made）');
  eq(r8.weakVerbs, 0, '3 distinguish 句无弱化动词');
  eq(r7.abstractNouns, 1, '3 distinction 抽象名词 1');
  // 抽象词缀与施事者名词判定
  eq(J.isAbstractNoun('examination'), true, '3 -tion 抽象名词');
  eq(J.isAbstractNoun('happiness'), true, '3 -ness 抽象名词');
  eq(J.isAbstractNoun('flexibility'), true, '3 -ity 抽象名词');
  eq(J.isAbstractNoun('patriotism'), true, '3 -ism 抽象名词');
  eq(J.isAbstractNoun('table'), false, '3 table 非抽象名词');
  eq(J.isAgentiveNoun('eater'), true, '3 eater 施事者名词');
  eq(J.isAgentiveNoun('operator'), true, '3 operator 施事者名词');
  eq(J.isAgentiveNoun('water'), false, '3 water 非施事者名词');
  eq(J.isAgentiveNoun('mother'), false, '3 mother 非施事者名词（亲属词）');
  // 中文动词与重叠式八格式
  const redup = J.findReduplications('谈谈 谈一谈 谈了谈 想了一想 算了一算 看着看着 说说笑笑 来来往往 摇摇晃晃 讨论讨论 学习学习 无依无靠 有始有终 任劳任怨 没完没了 敢作敢为');
  eq(redup.length, 16, '3 重叠式八格式共 16 处');
  eq([...new Set(redup.map((x) => x.form))].sort().join(','), ['AA','AABB','ABAB','ABAC','A一A','A了A','A了一A','A着A着'].sort().join(','), '3 重叠式八格式齐全');
  eq(J.findReduplications('妈妈 天天 人人 处处').length, 0, '3 妈妈/天天/人人/处处非动词重叠不计');
  const z1 = J.analyzeStatic('医生迅速到达，并非常仔细地检查了病人，因此病人很快就康复了。', 'zh');
  eq(z1.verbs, 3, '3 医生句中文动词 3（到达/检查/康复）');
  eq(z1.verbDensity, 3, '3 医生句动词密度 3');
  eq(z1.units, 27, '3 医生句字数 27');
  // 范畴词：性/化/度/品/主义 + 问题/情况/工作/态度/局面
  const cat = J.countCategoryWords('复杂性、必要性、现代化、爱国主义、日用品、问题、情况、工作、灵活态度、摇摆不定的局面');
  eq(cat.count, 10, '3 范畴词抽查 10 个');
  eq(J.countCategoryWords('他去学校读书。').count, 0, '3 无范畴词句计数 0');
  // 空文本与切句
  const e0 = J.analyzeStatic('', 'en');
  eq(e0.units, 0, '3 英文空文本词数 0');
  eq(e0.nounRatio, 0, '3 英文空文本名词占比 0');
  const z0 = J.analyzeStatic('   ', 'zh');
  eq(z0.units, 0, '3 中文空文本字数 0');
  eq(z0.verbDensity, 0, '3 中文空文本动词密度 0');
  eq(J.splitSentencesEn('It happened in the U.S. in 1980. The case is known.').length, 2, '3 U.S. 句点受保护切 2 句');
  eq(J.splitSentencesZh('他来了。他走了！你好吗？').length, 3, '3 中文按 。？！切句 3');
  // 名词化说法 vs 动词化改写（extras U1）
  const u1 = EXTRAS.find((x) => x.id === 'U1');
  const [u1a, u1b] = u1.en.split(' / ').map((s) => s.trim());
  const ra = J.analyzeStatic(u1a, 'en'), rb = J.analyzeStatic(u1b, 'en');
  eq(ra.nounRatio > rb.nounRatio, true, '3 名词化说法名词占比高于动词化改写');
  eq(EXTRAS.find((x) => x.id === 'U3') !== undefined, true, '3 Gumperz 长段在 extras');
  eq(EXTRAS.find((x) => x.id === 'U19').en.includes('Buzz-phrase Generator'), true, '3 Buzz-phrase Generator 在 extras');
  eq(EXTRAS.find((x) => x.id === 'U27').en.includes('-ness'), true, '3 虚化词缀表在 extras');
}

// ---------------------------------------------------------------- [4] API chapter=ch7 逻辑（mock fetch，不联网）
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'anon-test-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test-key';
process.env.TEACHER_PIN = '1234';

const fetchCalls = [];
const sampleSubs = [
  { id: 1, chapter: 'ch3', nickname: '丁', text_lang: 'zh', word_count: 8, connective_count: 2, density: 10, avg_sentence_length: 8, created_at: '2026-11-03T00:00:00Z' },
  { id: 2, chapter: 'ch6', nickname: '丙', text_lang: 'en', word_count: 20, connective_count: 4, density: 80, avg_sentence_length: 5, created_at: '2026-12-07T00:00:00Z' },
  { id: 3, chapter: 'ch7', nickname: '甲', text_lang: 'en', word_count: 100, connective_count: 30, density: 30, avg_sentence_length: 12, created_at: '2026-12-14T00:00:00Z' },
  { id: 4, chapter: 'ch7', nickname: '乙', text_lang: 'en', word_count: 50, connective_count: 20, density: 40, avg_sentence_length: 10, created_at: '2026-12-14T00:10:00Z' },
];
const sampleVotes = [
  { chapter: 'ch7', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch7', hypothesis: 'H1', choice: 'unsure' },
  { chapter: 'ch7', hypothesis: 'H2', choice: 'refute' },
  { chapter: 'ch6', hypothesis: 'H1', choice: 'confirm' },
  { chapter: 'ch3', hypothesis: 'H1', choice: 'confirm' },
];
const sampleQuiz = [
  { chapter: 'ch7', score: 5 },
  { chapter: 'ch7', score: 3 },
  { chapter: 'ch6', score: 5 },
  { chapter: 'ch3', score: 2 },
];
globalThis.fetch = async (url, opts) => {
  fetchCalls.push({ url: String(url), method: (opts && opts.method) || 'GET', body: opts && opts.body });
  const u = String(url);
  const m = u.match(/chapter=eq\.(ch3|ch4|ch5|ch6|ch7)/);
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
  const util = require(path.join(root, 'api/_util.js'));

  // 4a. normalizeChapter：ch7 认得，未知值缺省 ch3（旧行为保留）
  eq(util.normalizeChapter('ch7'), 'ch7', '4a normalizeChapter ch7');
  eq(util.normalizeChapter('ch6'), 'ch6', '4a normalizeChapter ch6 不受影响');
  eq(util.normalizeChapter('ch3'), 'ch3', '4a normalizeChapter ch3');
  eq(util.normalizeChapter(undefined), 'ch3', '4a normalizeChapter 缺省 ch3');
  eq(util.normalizeChapter('ch99'), 'ch3', '4a normalizeChapter 未知值缺省 ch3');

  // 4b. submissions GET：?chapter=ch7 → 只返回 ch7（2 人、平均名词占比 35）
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await subs(mockReq({ method: 'GET', query: { chapter: 'ch7' } }), res);
    const d = json(res);
    const url = fetchCalls[before].url;
    eq(res.statusCode, 200, '4b submissions GET ch7 状态 200');
    eq(d.count, 2, '4b submissions GET ch7 count=2');
    eq(d.avgDensity, 35, '4b submissions GET ch7 平均名词占比 35');
    eq(d.items.every((r) => r.chapter === 'ch7'), true, '4b submissions GET ch7 全部是 ch7');
    eq(url.includes('chapter=eq.ch7'), true, '4b submissions GET ch7 查询串带 chapter=eq.ch7');
  }
  // 4c. submissions POST：带 chapter:'ch7' → 写入 ch7；不带 → 写入 ch3（不误落）
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await subs(mockReq({ method: 'POST', body: { chapter: 'ch7', nickname: '甲', text_lang: 'en', word_count: 100, connective_count: 30, density: 29.71, avg_sentence_length: 12.16 } }), res);
    const sent = JSON.parse(fetchCalls[before].body);
    eq(res.statusCode, 201, '4c submissions POST ch7 状态 201');
    eq(sent.chapter, 'ch7', "4c submissions POST ch7 写入体 chapter='ch7'");
    eq(sent.density, 29.71, '4c submissions POST ch7 density=29.71（名词占比）');
    eq(sent.connective_count, 30, '4c submissions POST ch7 connective_count=30（名词数）');
    const before2 = fetchCalls.length;
    const res2 = mockRes();
    await subs(mockReq({ method: 'POST', body: { nickname: '丁', text_lang: 'en', word_count: 10, connective_count: 1, density: 10, avg_sentence_length: 5 } }), res2);
    eq(JSON.parse(fetchCalls[before2].body).chapter, 'ch3', '4c submissions POST 不带 chapter 缺省 ch3');
  }
  // 4d. votes GET/POST：chapter=ch7
  {
    const res = mockRes();
    await votes(mockReq({ method: 'GET', query: { chapter: 'ch7' } }), res);
    const d = json(res);
    eq(res.statusCode, 200, '4d votes GET ch7 状态 200');
    eq(d.tally.H1.confirm, 1, '4d votes GET ch7 H1 证实 1');
    eq(d.tally.H1.unsure, 1, '4d votes GET ch7 H1 存疑 1');
    eq(d.tally.H1.total, 2, '4d votes GET ch7 H1 共 2 票');
    eq(d.tally.H2.refute, 1, '4d votes GET ch7 H2 证伪 1');
    const before = fetchCalls.length;
    const res2 = mockRes();
    await votes(mockReq({ method: 'POST', body: { hypothesis: 'H3', choice: 'confirm', chapter: 'ch7' } }), res2);
    eq(res2.statusCode, 201, '4d votes POST ch7 状态 201');
    eq(JSON.parse(fetchCalls[before].body).chapter, 'ch7', "4d votes POST ch7 写入体 chapter='ch7'");
  }
  // 4e. quiz POST：chapter=ch7、满分 5 分；6 分拒收
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await quiz(mockReq({ method: 'POST', body: { chapter: 'ch7', nickname: '甲', score: 5, answers: [1, 1, 1, 2, 1] } }), res);
    const sent = JSON.parse(fetchCalls[before].body);
    eq(res.statusCode, 201, '4e quiz POST ch7 满分 5 分状态 201');
    eq(sent.chapter, 'ch7', "4e quiz POST ch7 写入体 chapter='ch7'");
    eq(sent.score, 5, '4e quiz POST ch7 score=5');
    eq(sent.answers.length, 5, '4e quiz POST ch7 5 道答案全数写入');
    const resBad = mockRes();
    await quiz(mockReq({ method: 'POST', body: { chapter: 'ch7', nickname: '甲', score: 6, answers: [1, 1, 1, 2, 1] } }), resBad);
    eq(resBad.statusCode, 400, '4e quiz POST ch7 得分 6 分拒收 400');
  }
  // 4f. stats GET：?chapter=ch7 → 三张表查询串都带 chapter=eq.ch7，统计只含 ch7
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await stats(mockReq({ method: 'GET', query: { chapter: 'ch7' } }), res);
    const d = json(res);
    const urls = fetchCalls.slice(before).map((c) => c.url);
    eq(urls.length, 3, '4f stats ch7 查三张表');
    eq(['submissions', 'votes', 'quiz_results'].every((t) => urls.some((u) => u.includes(t) && u.includes('chapter=eq.ch7'))), true, '4f stats ch7 三张表查询串都带 chapter=eq.ch7');
    eq(res.statusCode, 200, '4f stats ch7 状态 200');
    eq(d.submissionCount, 2, '4f stats ch7 提交数 2');
    eq(d.avgDensity, 35, '4f stats ch7 平均名词占比 35');
    eq(d.quizCount, 2, '4f stats ch7 小测数 2');
    eq(d.avgScore, 4, '4f stats ch7 平均分 4');
    eq(d.scoreDist['5'], 1, '4f stats ch7 得 5 分 1 人');
    eq(d.voteDist.H1.total, 2, '4f stats ch7 H1 共 2 票');
  }
  // 4g. clear POST：{pin, chapter:'ch7'} → DELETE 只带 chapter=eq.ch7，绝不碰 ch3；
  //     错误 PIN → 403 且不删；缺省 chapter → ch3（旧行为，页面始终显式传 ch7）
  {
    const before = fetchCalls.length;
    const res = mockRes();
    await clear(mockReq({ method: 'POST', body: { pin: '1234', chapter: 'ch7' } }), res);
    const dels = fetchCalls.slice(before).filter((c) => c.method === 'DELETE');
    eq(res.statusCode, 200, '4g clear ch7 带 PIN 状态 200');
    eq(dels.length, 3, '4g clear ch7 发 3 条 DELETE');
    eq(dels.every((c) => c.url.includes('chapter=eq.ch7') && c.url.includes('id=gt.0')), true, '4g clear ch7 三张表 DELETE 都带 chapter=eq.ch7&id=gt.0');
    eq(dels.some((c) => c.url.includes('chapter=eq.ch3')), false, '4g clear ch7 绝不删第三章数据');
    const before3 = fetchCalls.filter((c) => c.method === 'DELETE').length;
    const res3 = mockRes();
    await clear(mockReq({ method: 'POST', body: { pin: '0000', chapter: 'ch7' } }), res3);
    eq(res3.statusCode, 403, '4g clear ch7 错误 PIN 状态 403');
    eq(fetchCalls.filter((c) => c.method === 'DELETE').length, before3, '4g clear ch7 错误 PIN 一次 DELETE 都没发');
  }

  // ---------------------------------------------------------------- [5] 页面静态检查
  has(html, 'id="gate"', '5 页面有口令门');
  has(html, '/api/gate', '5 页面调口令接口');
  ['theory', 'lab', 'mine', 'verify', 'discuss', 'quiz', 'guide', 'stats', 'model'].forEach((id) => {
    eq(new RegExp('<section[^>]*id="' + id + '"').test(html), true, '5 页面有第 ' + id + ' 节');
  });
  has(html, 'jingtai-analyze.js', '5 页面引用第七、八章分析脚本');
  has(html, "chapter: 'ch7'", '5 页面提交写 chapter=ch7');
  has(html, '/api/submissions?chapter=ch7', '5 页面按 ch7 拉取提交');
  has(html, '/api/votes?chapter=ch7', '5 页面按 ch7 拉取投票');
  has(html, '/api/stats?chapter=ch7', '5 页面按 ch7 拉取统计');
  has(html, '/api/quiz', '5 页面调小测提交接口 /api/quiz');
  has(html, '/api/clear', '5 页面调教师清空接口');
  has(html, "chapter: 'ch7' } });", '5 教师清空显式传 chapter=ch7');
  has(html, 'data-module-tab="ch7"', '5 双模块页签（模块一）');
  has(html, 'data-module-tab="ch8"', '5 双模块页签（模块二）');
  has(html, 'data-module-panel="ch7"', '5 模块一面板');
  has(html, 'data-module-panel="ch8"', '5 模块二面板');
  has(html, '名词占比 = 英文名词数 ÷ 英文总词数 × 100', '5 页面写明名词占比公式');
  has(html, '44%', '5 页面写明科技英语参照 44%');
  has(html, '28%', '5 页面写明一般文本参照 28%');
  has(html, '1/2–1/3', '5 页面写明动词频率 1/2–1/3');
  has(html, 'Gramley', '5 页面写明 Gramley & Patzold 出处');
  has(html, '九成以上', '5 页面写明九介词九成以上');
  has(html, '29.71', '5 页面写明实测名词占比 29.71%');
  has(html, '85.37', '5 页面写明实测九介词占比 85.37%');
  has(html, '10→7', '5 页面写明 word economy 10→7');
  has(html, '19→14', '5 页面写明 word economy 19→14');
  has(html, '8→6', '5 页面写明 word economy 8→6');
  has(html, 'Gumperz', '5 页面有 Gumperz 改写练习');
  has(html, '化虚为实', '5 页面有化虚为实');
  has(html, '范畴词', '5 页面有范畴词');
  has(html, 'id="clsGroupsCh7"', '5 标注容器（第七章）');
  has(html, 'id="clsGroupsCh8"', '5 标注容器（第八章）');
  has(html, 'id="btnShard"', '5 分片按钮（80 人每人 2–3 组）');
  has(html, 'id="btnClsStats"', '5 算指数按钮');
  has(html, 'id="convList"', '5 转换练习容器');
  has(html, 'id="btnCompare"', '5 对照按钮');
  has(html, 'id="btnModelSingle"', '5 模型单文本按钮');
  has(html, 'id="btnModelPair"', '5 模型对照按钮');
  has(html, 'id="btnModelRef"', '5 模型参照按钮');
  has(html, 'beidong-zhudong.html', '5 页面回链第六章');
  has(html, 'fanfu-yujian.html', '5 页面回链第四章');
  has(html, 'wucheng-yujian.html', '5 页面回链第五章');
  has(html, '第七、八章 静态与动态 · 抽象与具体（本章）', '5 页面章节导航标明本章');
  has(html, ' / 5', '5 小测得分按 /5 计');
  has(html, '五道题', '5 小测题数写明五道');
  has(html, '教材未给汉译', '5 页面标注教材未给汉译');
  // 小测 5 题答案序号：1、1、1、2、1（与页面 QUIZ 数组一致）
  const quizM = html.match(/var QUIZ = (\[[\s\S]*?\n  \]);/);
  eq(quizM !== null, true, '5 页面有 QUIZ 数组');
  const QUIZ = new Function('return ' + quizM[1])();
  eq(QUIZ.length, 5, '5 小测 5 题');
  eq(QUIZ.map((q) => q.answer).join(','), '1,1,1,2,1', '5 小测答案序号 1、1、1、2、1');
  // 新页面与分析脚本里不出现任何 PIN/密钥/口令字面值
  [['jingtai-chouxiang.html', html], ['jingtai-analyze.js', analyzeJs]].forEach(([name, src]) => {
    notHas(src, 'STUDENT_PIN', '5 ' + name + ' 里不含 STUDENT_PIN 字符串');
    notHas(src, 'TEACHER_PIN', '5 ' + name + ' 里不含 TEACHER_PIN 字符串');
    notHas(src, '翻译2026', '5 ' + name + ' 里不含真实课堂口令');
  });
  // 201 组例句逐句出现在页面（英文 + 中文，逐字不改；JSON 转义形式亦可）
  {
    const inHtml = (s) => html.includes(s) || html.includes(JSON.stringify(s).slice(1, -1));
    const missing = EXAMPLES.filter((ex) => !inHtml(ex.en));
    eq(missing.length, 0, '5 201 组英文例句逐句出现在页面');
    if (missing.length) missing.forEach((m) => failures.push('5 缺失例句 ' + m.id));
    const missingZh = EXAMPLES.filter((ex) => ex.zh && !inHtml(ex.zh));
    eq(missingZh.length, 0, '5 中文译文逐句出现在页面');
    if (missingZh.length) missingZh.forEach((m) => failures.push('5 缺失中文 ' + m.id));
    const missingX = EXTRAS.filter((x) => x.en && !inHtml(x.en));
    eq(missingX.length, 0, '5 31 条 extras 逐条出现在页面');
  }
  // 导航互链：第六章页与实验室主页都加了本章入口
  has(ch6Html, 'jingtai-chouxiang.html', '5 第六章页面导航加第七、八章入口');
  has(ch6Html, '第七、八章：静态与动态 · 抽象与具体 →', '5 第六章页面入口文案');
  has(indexHtml, 'jingtai-chouxiang.html', '5 实验室主页导航加第七、八章入口');
  has(utilJs, "v === 'ch7'", '5 api/_util.js 认 ch7');

  console.log(`ch7: ${passed} 通过，${failed} 失败`);
  if (failures.length) {
    console.log('失败明细：');
    failures.forEach((f) => console.log('  - ' + f));
    process.exit(1);
  }
})().catch((err) => { console.error('ch7 测试异常：', err); process.exit(1); });
