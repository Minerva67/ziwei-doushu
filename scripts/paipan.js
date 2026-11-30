#!/usr/bin/env node
// 紫微斗数排盘：基于 iztro（三合派《紫微斗数全书》默认口径）
// 用法：
//   node paipan.js --date 1998-06-15 --time 13:20 --gender 女 [--lunar] [--leap] [--lon 120.15] [--at 2026-11-30] [--json]
//   --date   出生日期（默认公历；加 --lunar 表示农历，闰月再加 --leap）
//   --time   出生钟表时间 HH:MM（北京时间）；未知时辰传 --time unknown，会输出 12 时辰命宫速查
//   --lon    出生地经度，传了就做真太阳时校正（经度差 + 均时差）
//   --at     看运的日期，默认今天，用于定当前大限/流年/流月
const { astro } = require('iztro');

const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i++) {
  const k = args[i];
  if (!k.startsWith('--')) continue;
  const key = k.slice(2);
  const next = args[i + 1];
  if (next === undefined || next.startsWith('--')) opt[key] = true;
  else { opt[key] = next; i++; }
}
if (!opt.date || !opt.time || !opt.gender) {
  console.error('缺参数：--date YYYY-MM-DD --time HH:MM --gender 男|女');
  process.exit(1);
}
const gender = /女|f/i.test(opt.gender) ? '女' : '男';

const SIHUA = {
  甲: ['廉贞', '破军', '武曲', '太阳'], 乙: ['天机', '天梁', '紫微', '太阴'],
  丙: ['天同', '天机', '文昌', '廉贞'], 丁: ['太阴', '天同', '天机', '巨门'],
  戊: ['贪狼', '太阴', '右弼', '天机'], 己: ['武曲', '贪狼', '天梁', '文曲'],
  庚: ['太阳', '武曲', '太阴', '天同'], 辛: ['巨门', '太阳', '文曲', '文昌'],
  壬: ['天梁', '紫微', '左辅', '武曲'], 癸: ['破军', '巨门', '太阴', '贪狼'],
};
const HUA = ['禄', '权', '科', '忌'];
const BRANCH_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const HOUR_NAMES = ['早子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '晚子'];

// 均时差（分钟），NOAA 近似式
function equationOfTime(d) {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0);
  const n = Math.floor((d - start) / 86400000);
  const B = (2 * Math.PI * (n - 81)) / 364;
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

// 钟表时间 → iztro timeIndex（0 早子 00-01，1 丑 01-03 … 11 亥 21-23，12 晚子 23-24）
function toTimeIndex(h, m) {
  const mins = h * 60 + m;
  if (mins < 60) return 0;
  if (mins >= 23 * 60) return 12;
  return Math.floor((mins - 60) / 120) + 1;
}

function buildAstrolabe(timeIndex) {
  if (opt.lunar) return astro.byLunar(opt.date, timeIndex, gender, !!opt.leap, true, 'zh-CN');
  return astro.bySolar(opt.date, timeIndex, gender, true, 'zh-CN');
}

// ---------- 未知时辰：输出 12 时辰速查 ----------
if (opt.time === 'unknown') {
  console.log(`# 时辰未知：12 个时辰的命宫速查（${opt.date} ${gender}）\n`);
  console.log('| 时辰 | 命宫 | 命宫主星 | 身宫在 | 五行局 |');
  console.log('|---|---|---|---|---|');
  for (let t = 0; t <= 11; t++) {
    const a = buildAstrolabe(t);
    const soul = a.palaces.find((p) => p.name === '命宫');
    const body = a.palaces.find((p) => p.isBodyPalace);
    const stars = soul.majorStars.map((s) => s.name + (s.mutagen ? '化' + s.mutagen : '')).join(' ') || '（空宫）';
    console.log(`| ${HOUR_NAMES[t]}时 | ${soul.heavenlyStem}${soul.earthlyBranch} | ${stars} | ${body.name} | ${a.fiveElementsClass} |`);
  }
  console.log('\n用法：拿每个时辰的命宫主星性格去对照本人，再用过去几年的大事验证（定盘），定了时辰再完整排盘。');
  process.exit(0);
}

// ---------- 时间与真太阳时 ----------
const [hh, mm] = String(opt.time).split(':').map(Number);
let h = hh, m = mm || 0;
let tstNote = '未做真太阳时校正（未提供经度）';
let dateForChart = opt.date;
if (opt.lon && !opt.lunar) {
  const lon = Number(opt.lon);
  const d = new Date(`${opt.date}T00:00:00Z`);
  const eot = equationOfTime(d);
  const delta = (lon - 120) * 4 + eot; // 分钟
  let total = h * 60 + m + delta;
  let dayShift = 0;
  if (total < 0) { total += 1440; dayShift = -1; }
  if (total >= 1440) { total -= 1440; dayShift = 1; }
  h = Math.floor(total / 60); m = Math.round(total % 60);
  if (m === 60) { h += 1; m = 0; }
  if (dayShift) {
    const nd = new Date(d.getTime() + dayShift * 86400000);
    dateForChart = nd.toISOString().slice(0, 10);
    opt.date = dateForChart;
  }
  tstNote = `真太阳时 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}（经度 ${lon}，校正 ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} 分钟${dayShift ? '，跨日→' + dateForChart : ''}）`;
} else if (opt.lon && opt.lunar) {
  tstNote = '农历输入不做真太阳时校正，请先换算公历再传 --lon';
}
const timeIndex = toTimeIndex(h, m);
const a = buildAstrolabe(timeIndex);

// 离时辰交界 ≤15 分钟就提示定盘
const minsOfDay = h * 60 + m;
const boundaries = [60, 180, 300, 420, 540, 660, 780, 900, 1020, 1140, 1260, 1380];
const nearest = Math.min(...boundaries.map((b) => Math.abs(minsOfDay - b)), Math.abs(minsOfDay - 1440));
const borderWarn = nearest <= 15 ? `⚠️ 出生时间离时辰交界仅 ${nearest} 分钟，需用相邻时辰对照定盘` : '';

// ---------- 工具 ----------
const byBranch = {};
a.palaces.forEach((p) => { byBranch[p.earthlyBranch] = p; });
const starLoc = {};
a.palaces.forEach((p) => [...p.majorStars, ...p.minorStars].forEach((s) => { starLoc[s.name] = p; }));
const fmtStar = (s) => s.name + (s.brightness ? `(${s.brightness})` : '') + (s.mutagen ? `[化${s.mutagen}]` : '');
const oppositeOf = (br) => BRANCH_NAMES[(BRANCH_NAMES.indexOf(br) + 6) % 12];
const sanfang = (br) => { const i = BRANCH_NAMES.indexOf(br); return [BRANCH_NAMES[(i + 4) % 12], BRANCH_NAMES[(i + 8) % 12]]; };

// 宫干四化：飞到哪宫、是否自化
function flyHua(p) {
  const list = SIHUA[p.heavenlyStem];
  return list.map((star, i) => {
    const to = starLoc[star];
    if (!to) return null;
    let tag = '';
    if (to.earthlyBranch === p.earthlyBranch) tag = '（自化·离心）';
    else if (to.earthlyBranch === oppositeOf(p.earthlyBranch)) tag = '（冲本宫·向心自化）';
    return { hua: HUA[i], star, to: to.name, tag };
  }).filter(Boolean);
}

const now = opt.at ? new Date(opt.at) : new Date();
const hz = a.horoscope(now);

if (opt.json) {
  console.log(JSON.stringify({ input: { ...opt, gender, timeIndex, tstNote }, astrolabe: a.toJSON ? a.toJSON() : a, horoscope: { decadal: hz.decadal, yearly: hz.yearly, monthly: hz.monthly, age: hz.age } }, null, 1));
  process.exit(0);
}

// ---------- 文本输出 ----------
const out = [];
out.push(`# 紫微斗数命盘`);
out.push(`- 性别：${gender}　阳历：${a.solarDate}　农历：${a.lunarDate}`);
out.push(`- 四柱：${a.chineseDate}　时辰：${a.time}（${a.timeRange}）`);
out.push(`- ${tstNote}${borderWarn ? '\n- ' + borderWarn : ''}`);
out.push(`- 五行局：${a.fiveElementsClass}　命主：${a.soul}　身主：${a.body}　生肖：${a.zodiac}　星座：${a.sign}`);
const soulP = a.palaces.find((p) => p.name === '命宫');
const bodyP = a.palaces.find((p) => p.isBodyPalace);
out.push(`- 命宫在${soulP.heavenlyStem}${soulP.earthlyBranch}，身宫在${bodyP.name}（${bodyP.earthlyBranch}）`);
const yearStem = a.chineseDate[0];
out.push(`- 生年四化（${yearStem}）：` + SIHUA[yearStem].map((s, i) => `${s}化${HUA[i]}→${starLoc[s] ? starLoc[s].name : '?'}`).join('，'));
out.push('');

out.push(`## 十二宫（从命宫逆排）`);
const order = [];
let idx = BRANCH_NAMES.indexOf(soulP.earthlyBranch);
for (let k = 0; k < 12; k++) order.push(byBranch[BRANCH_NAMES[(idx - k + 12) % 12]]);
for (const p of order) {
  const major = p.majorStars.map(fmtStar).join(' ') || '空宫（借对宫：' + byBranch[oppositeOf(p.earthlyBranch)].majorStars.map((s) => s.name).join('') + '）';
  const minor = p.minorStars.map(fmtStar).join(' ');
  const adj = p.adjectiveStars.map((s) => s.name).join(' ');
  out.push(`### ${p.name}${p.isBodyPalace ? '·身宫' : ''}　${p.heavenlyStem}${p.earthlyBranch}　大限 ${p.decadal.range[0]}–${p.decadal.range[1]} 岁`);
  out.push(`- 主星：${major}`);
  if (minor) out.push(`- 辅煞：${minor}`);
  if (adj) out.push(`- 杂曜：${adj}`);
  out.push(`- 长生：${p.changsheng12}　博士：${p.boshi12}　将前：${p.jiangqian12}　岁前：${p.suiqian12}`);
  const fly = flyHua(p).map((f) => `${f.star}化${f.hua}→${f.to}${f.tag}`).join('；');
  out.push(`- 宫干飞化：${fly}`);
}
out.push('');

const [s1, s2] = sanfang(soulP.earthlyBranch);
out.push(`## 命宫三方四正`);
for (const br of [soulP.earthlyBranch, s1, s2, oppositeOf(soulP.earthlyBranch)]) {
  const p = byBranch[br];
  out.push(`- ${p.name}（${br}）：${[...p.majorStars, ...p.minorStars].map(fmtStar).join(' ') || '空'}`);
}
out.push('');

// 当前运
const d = hz.decadal, y = hz.yearly;
const dp = a.palaces[d.index];
out.push(`## 当前运势（看运日 ${now.toISOString().slice(0, 10)}，虚岁 ${hz.age.nominalAge}）`);
out.push(`- 大限：${d.heavenlyStem}${d.earthlyBranch}，落本命${dp.name}（${dp.decadal.range[0]}–${dp.decadal.range[1]} 岁）`);
out.push(`- 大限四化：` + d.mutagen.map((s, i) => `${s}化${HUA[i]}→本命${starLoc[s] ? starLoc[s].name : '?'}`).join('，'));
out.push(`- 大限十二宫：` + d.palaceNames.map((n, i) => `${a.palaces[i].earthlyBranch}=限${n}`).join(' '));
const yp = a.palaces[y.index];
out.push(`- 流年：${y.heavenlyStem}${y.earthlyBranch}，流年命宫落本命${yp.name}`);
out.push(`- 流年四化：` + y.mutagen.map((s, i) => `${s}化${HUA[i]}→本命${starLoc[s] ? starLoc[s].name : '?'}`).join('，'));
out.push(`- 流年十二宫：` + y.palaceNames.map((n, i) => `${a.palaces[i].earthlyBranch}=年${n}`).join(' '));
const mo = hz.monthly, mp = a.palaces[mo.index];
out.push(`- 流月（斗君法）：${mo.heavenlyStem}${mo.earthlyBranch}月，流月命宫落本命${mp.name}；流月四化：` + mo.mutagen.map((s, i) => `${s}化${HUA[i]}→本命${starLoc[s] ? starLoc[s].name : '?'}`).join('，'));
const ag = a.palaces[hz.age.index];
out.push(`- 小限：落本命${ag.name}`);
out.push('');

out.push(`## 大限一览`);
const decs = [...a.palaces].sort((p, q) => p.decadal.range[0] - q.decadal.range[0]);
out.push(decs.map((p) => `${p.decadal.range[0]}–${p.decadal.range[1]}：${p.heavenlyStem}${p.earthlyBranch} ${p.name}（${p.majorStars.map((s) => s.name).join('') || '空宫'}）`).join('\n'));

console.log(out.join('\n'));
