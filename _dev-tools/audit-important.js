/* !important 审计与守门
   ------------------------------------------------------------
   CSS 里一条 !important 就是一个「以后谁也盖不住」的承诺。theme-v7.css 里
   有 280 多条，混着四种完全不同的动机：

     vendor  和博客园原生样式抢同一批节点（隐藏原生区、清浮动/宽度、
             压掉广告位、清掉内联 float）—— 园方的选择器与我们同特异度、
             还常常带内联样式，不加 !important 就是随机两边赢。
     guard   防园方改版的兜底（暗色覆盖原生控件、打印、窄屏互斥的
             display 开关）—— 园方随时可能换皮肤，覆盖必须硬。
     layout  主题自己的布局骨架（#main 的 grid、#sideBar 的 contents、
             float/width/margin 归零）—— 其中大部分可以靠提高特异度
             去掉，属于待清理。
     local   主题自建节点上的样式（.qb-toc-list / .qb-catbar / .qb-pager
             …）—— 这些节点园方不认识，!important 纯属惯性，属于待清理。
             v7.50 起这一类的预算锁在 0：新写的 qb-* 样式不许再带它。

   规则：
     1. 每个含 !important 的规则块，上方必须有一行标记，写成 CSS 的
        important 注释（感叹号 + 星号 + imp:分类 + 竖线 + 理由 + 星号 +
        斜线）。压缩时会被删掉，不占线上体积。
     2. 理由至少 8 个字，且不能是「覆盖样式」这类空话（见 EMPTY 列表）。
     3. 各类数量受 _dev-tools/important-budget.json 约束，超了就是失败。
     4. 想放宽预算，必须在 budget 的 raises 里追加一条记录（谁 / 为什么 /
        日期），并且在这一条改动的提交说明里写清楚 —— 检查只认文件里
        有记录，人怎么审是另一回事。
     5. 标记作用于「紧接其后的一个块」；若后面跟的是 @media / @supports
        容器，则作用于该容器里所有块（整段一个理由，避免逐块重复）。

   用法：
     node _dev-tools/audit-important.js            人看的报表
     node _dev-tools/audit-important.js --check    只输出结论，超预算退出码 1
     node _dev-tools/audit-important.js --list     逐块明细（JSON）
     node _dev-tools/audit-important.js --json     汇总（JSON）
*/
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CSS = path.join(ROOT, 'css', 'theme-v7.css');
const BUDGET = path.join(__dirname, 'important-budget.json');

const CLASSES = ['vendor', 'guard', 'layout', 'local'];
/* 只有「整句就是一句空话」才算不合格。别把「必须」「需要」这类常用词列进来 ——
   好理由里几乎都有它们，按包含匹配会把正常说明全判死。 */
const EMPTY = ['覆盖样式', '压掉样式', '必须加', '待定', 'todo', '待补', 'xxx', '无'];

/* ---------- 行号索引：offset → 行号，二分。手写计数器在多行选择器上
   会漂（差过 179 行），插入标记全靠它，错一行就插进别人的规则里。 ---------- */
function buildLines(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
  return starts;
}
function lineOf(starts, idx) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= idx) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

/* ---------- 解析 ---------- */
/* 手写扫描器，够用即可：注释、@media 嵌套、规则块三种东西。
   不引第三方 parser，省得为了一个检查装一棵依赖树。 */
function parse(src) {
  const starts = buildLines(src);
  const blocks = [];
  let section = '(文件头)';
  let pending = null;                 // 紧邻的上一条标记
  const stack = [];                   // at-rule 容器栈
  let i = 0;
  let bufStart = 0;                   // 当前选择器起点
  let buf = '';

  const tagRe = /^\/\*!\s*imp:([a-z-]+)\s*(?:\|\s*([\s\S]*?))?\s*\*\/$/;

  while (i < src.length) {
    const ch = src[i];

    if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const raw = src.slice(i, end < 0 ? src.length : end + 2);
      const text = raw.replace(/^\/\*/, '').replace(/\*\/$/, '').trim();

      const m = tagRe.exec(raw.trim());
      if (m) {
        pending = { cls: m[1], reason: (m[2] || '').replace(/\s+/g, ' ').trim(), line: lineOf(starts, i) };
      } else {
        const msec = /-{3,}\s*([0-9][^\n]*?)\s*-{3,}/.exec(text);
        if (msec) section = msec[1].replace(/\s+/g, ' ').slice(0, 44);
      }
      i += raw.length;
      continue;
    }

    if (ch === '{') {
      const prelude = buf.trim().replace(/\s+/g, ' ');
      if (/^@(media|supports|layer|container)\b/.test(prelude)) {
        stack.push({ prelude, tag: pending, section });
        pending = null;
        buf = ''; bufStart = i + 1;
        i++;
        continue;
      }
      // 普通规则：找到配对的 }
      let depth = 1, j = i + 1, body = '';
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (c === '/' && src[j + 1] === '*') {
          const e2 = src.indexOf('*/', j + 2);
          j = e2 < 0 ? src.length : e2 + 2;
          continue;
        }
        if (c === '{') depth++;
        else if (c === '}') { depth--; if (!depth) break; }
        body += c;
        j++;
      }
      const n = (body.match(/!important/g) || []).length;
      if (n) {
        const ctx = stack[stack.length - 1];
        blocks.push({
          line: lineOf(starts, bufStart),
          endLine: lineOf(starts, j),
          section: ctx ? ctx.section : section,
          at: ctx ? ctx.prelude : '',
          selector: prelude,
          count: n,
          tag: pending || (ctx && ctx.tag) || null,
        });
      }
      pending = null;
      buf = ''; bufStart = j + 1;
      i = j + 1;
      continue;
    }

    if (ch === '}') {
      stack.pop();
      buf = ''; bufStart = i + 1;
      i++;
      continue;
    }

    if (!buf && /\s/.test(ch)) { i++; bufStart = i; continue; }
    buf += ch;
    i++;
  }
  return blocks;
}

/* ---------- 判定 ---------- */
function audit() {
  const src = fs.readFileSync(CSS, 'utf8');
  const blocks = parse(src);
  const problems = [];
  const byClass = {};
  CLASSES.forEach((c) => (byClass[c] = 0));
  let untagged = 0, total = 0;

  blocks.forEach((b) => {
    total += b.count;
    if (!b.tag) {
      untagged++;
      problems.push({ kind: 'untagged', line: b.line, selector: b.selector, count: b.count });
      return;
    }
    if (CLASSES.indexOf(b.tag.cls) < 0) {
      problems.push({ kind: 'bad-class', line: b.line, selector: b.selector, cls: b.tag.cls });
      return;
    }
    const r = b.tag.reason;
    const plain = (r || '').replace(/[\s\p{P}]/gu, '');
    if (plain.length < 12) {
      problems.push({ kind: 'thin-reason', line: b.line, selector: b.selector, reason: r });
    } else if (EMPTY.indexOf(plain.toLowerCase()) >= 0) {
      problems.push({ kind: 'empty-reason', line: b.line, selector: b.selector, reason: r });
    }
    byClass[b.tag.cls] += b.count;
  });

  const budget = JSON.parse(fs.readFileSync(BUDGET, 'utf8'));
  const over = [];
  /* 硬规则：主题自建节点上的 !important 一律为 0，不看预算文件。
     budget 里的 local 只是给人看的现状，写大了也不放行。 */
  if (byClass.local > 0) over.push({ cls: 'local(硬规则)', now: byClass.local, cap: 0 });
  CLASSES.forEach((c) => {
    const cap = budget.byClass[c];
    if (cap == null) return;
    if (byClass[c] > cap) over.push({ cls: c, now: byClass[c], cap });
  });
  if (total > budget.total) over.push({ cls: 'total', now: total, cap: budget.total });

  /* 放宽预算必须留记录：谁 / 为什么 / 哪天。只改数字不写记录，等于没写理由。 */
  (budget.raises || []).forEach((r, i) => {
    if (!r || !r.who || !r.why || !r.date) {
      over.push({ cls: 'raises[' + i + ']', now: '字段不全', cap: 'who / why / date' });
    }
  });

  return { total, byClass, blocks: blocks.length, untagged, problems, over, budget, detail: blocks };
}

/* ---------- 输出 ---------- */
const mode = process.argv[2] || '';
const r = audit();

if (mode === '--json' || mode === '--list') {
  const detail = mode === '--list';
  console.log(JSON.stringify(detail
    ? { total: r.total, byClass: r.byClass, blocks: r.detail }
    : {
      total: r.total, byClass: r.byClass, blocks: r.blocks,
      untagged: r.untagged, problems: r.problems, over: r.over,
    }, null, 2));
  process.exit(detail ? 0 : (r.problems.length || r.over.length ? 1 : 0));
}

if (mode === '--check') {
  const bad = [];
  if (r.untagged) bad.push(r.untagged + ' 个含 !important 的规则块没有标记');
  r.problems.filter((p) => p.kind !== 'untagged').forEach((p) => {
    bad.push('第 ' + p.line + ' 行 ' + p.kind + '：' + (p.reason || p.cls) + ' — ' + p.selector.slice(0, 60));
  });
  r.over.forEach((o) => bad.push(o.cls + ' 超预算 ' + o.now + ' > ' + o.cap));
  if (bad.length) {
    console.log('✗ !important 审计不通过');
    bad.slice(0, 12).forEach((x) => console.log('  - ' + x));
    if (bad.length > 12) console.log('  … 共 ' + bad.length + ' 条');
    process.exit(1);
  }
  console.log('✓ !important ' + r.total + ' 条 / ' + r.blocks + ' 块，全部有标记且在预算内'
    + '（' + CLASSES.map((c) => c + ' ' + r.byClass[c]).join(' / ') + '）');
  process.exit(0);
}

/* 默认：报表 */
console.log('!important 总量 ' + r.total + ' 条，分布在 ' + r.blocks + ' 个规则块\n');
const groups = {};
r.detail.forEach((b) => {
  const k = b.tag ? b.tag.cls : '(未标记)';
  groups[k] = (groups[k] || 0) + b.count;
});
console.log('按类：');
CLASSES.concat(['(未标记)']).forEach((c) => {
  const n = groups[c] || 0;
  const cap = r.budget.byClass[c];
  const bar = '█'.repeat(Math.min(40, Math.round(n / 6)));
  console.log('  ' + c.padEnd(10) + String(n).padStart(4)
    + ' / 预算 ' + String(cap == null ? '-' : cap).padStart(4) + '  ' + bar);
});
console.log('  ' + 'total'.padEnd(10) + String(r.total).padStart(4) + ' / 预算 ' + String(r.budget.total).padStart(4));

const secs = {};
r.detail.forEach((b) => {
  const k = b.section || '(无)';
  secs[k] = secs[k] || { n: 0, cls: {} };
  secs[k].n += b.count;
  const c = b.tag ? b.tag.cls : '未标记';
  secs[k].cls[c] = (secs[k].cls[c] || 0) + b.count;
});
console.log('\n按段：');
Object.keys(secs).sort((a, b) => secs[b].n - secs[a].n).forEach((k) => {
  const v = secs[k];
  const mix = Object.keys(v.cls).map((c) => c + ' ' + v.cls[c]).join(' ');
  console.log('  ' + String(v.n).padStart(4) + '  ' + k.slice(0, 30).padEnd(32) + mix);
});

if (r.untagged) {
  console.log('\n未标记（' + r.untagged + ' 块，必须先分类再加理由）：');
  r.problems.filter((p) => p.kind === 'untagged').forEach((p) => {
    console.log('  L' + String(p.line).padStart(4) + '  ×' + p.count + '  ' + p.selector.slice(0, 96));
  });
}
const other = r.problems.filter((p) => p.kind !== 'untagged');
if (other.length) {
  console.log('\n标记本身有问题：');
  other.forEach((p) => console.log('  L' + p.line + '  ' + p.kind + '  ' + p.selector.slice(0, 70)));
}
if (r.over.length) {
  console.log('\n超预算：');
  r.over.forEach((o) => console.log('  ' + o.cls + ' ' + o.now + ' > ' + o.cap));
}
console.log('\n' + (r.problems.length || r.over.length ? '✗ 不通过' : '✓ 通过'));
process.exit(r.problems.length || r.over.length ? 1 : 0);
