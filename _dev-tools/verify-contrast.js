/**
 * 文字对比度门禁：把「小字看不清」变成可测量的问题。
 *
 *   node _dev-tools/verify-contrast.js          # 对拍 HEAD 与工作区
 *   node _dev-tools/verify-contrast.js --now    # 只测工作区（基线缺失时）
 *
 * 为什么不是「把颜色值跟 WCAG 公式乘一遍」就完事：
 *   同一个 var(--meta) 会落在白卡片、页面底、--bg 徽标底、--accent-soft 悬停底上，
 *   还有 opacity 叠在文字上（.qb-credit 曾经 opacity:.85，等效色比变量本身浅一档）。
 *   只有按元素取「实际前景 + 实际背景」才算得准，所以这里开真浏览器，逐元素算。
 *
 * 判定（WCAG 2.1 AA）：
 *   正文小字      4.5:1
 *   大字          3.0:1（≥24px，或 ≥18.66px 且字重 ≥700）
 *
 * 门禁的硬判据只压两条（其余如实打印、不改颜色）：
 *   1. 前景色来自 --meta / --num 的文本必须全部达标 —— 这两个变量就是本轮的对象；
 *   2. 任何元素的对比度不得比 HEAD 版本更低（防止以后把某一处又调浅）。
 * 品牌色（--accent / --accent-deep）上的白字与彩色字仍有个别低于 4.5，
 * 属于配色本身的选择，不在这一轮的范围，脚本会单独列出来。
 *
 * 豁免（写在 EXEMPT 里，每条都要有理由）：
 *   · 禁用态控件（.qb-dis）：AA 明确不要求非活动组件
 *   · 骨架占位（.qb-arc-pend）：加载中的省略点，不承载信息
 *   · hover 才出现的锚点符号（.qb-hanchor）：默认 opacity:0，不是可读文本
 *
 * 空元素的 ::before / ::after 也会查：目录编号、分类序号、归档「阅」都是伪元素，
 * 光看 DOM 文本节点会漏掉本轮的两位主角。
 *
 * 暗色：v7.67 起 --num 已提亮达标（#818a94 / 4.94），两个值都钉住防回退；
 * AA 失败是否计入失败由 --dark-strict 决定（默认只记录，避免线上页面噪声干扰）。
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const CSS_FILE = path.join(ROOT, 'css', 'theme-v7.css');
const BUNDLE = fs.readFileSync(path.join(ROOT, 'dist', 'document-theme.js'), 'utf8');
const NOW = fs.readFileSync(CSS_FILE, 'utf8');
const ONLY_NOW = process.argv.includes('--now');
const FAIL_DARK = process.argv.includes('--dark-strict');

const SITE = 'https://www.cnblogs.com/zhangshuaiyin';
const PAGES = [
  { name: '首页', url: SITE + '/' },
  { name: '归档页', url: SITE + '/p/archive/2026/11' },
];

const EXEMPT = [
  '.qb-dis',                 // 禁用态分页：AA 不要求非活动组件
  '.qb-arc-pend',            // 骨架省略点：加载中占位，无信息
  '.qb-hanchor',             // hover 才显示的 # 锚点，默认不可见
  '.qb-arc-ytotal',          // 「N 篇」胶囊本身是 meta on --bg，会正常通过；留名字便于排查
];

/* 伪元素豁免：只跳过指定伪元素，不连带跳过宿主元素的正文。
   目前只有一条 —— 签名行末尾的方块光标。
   v7.74 按 liuke-site 的做法把它做成 ▌ 字符、跟 --accent，白底 3.29:1；
   光标是「正在打字」的指示符、不是可读文本，按 WCAG 1.4.11 非文本对比度 3:1
   判合格。要它过 4.5 就只能放弃 --accent（用户明确要求主题色），不值得。 */
const PSEUDO_EXEMPT = [
  { sel: '.qb-note-sign-t', ps: '::after', why: '方块光标（装饰性指示符，3:1）' },
];

function baseCSS() {
  if (ONLY_NOW) return null;
  try {
    return execSync('git show HEAD:css/theme-v7.css', { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 << 20 });
  } catch (e) {
    return null;
  }
}

/* 页面里跑的采集器。返回每个可见文本元素的实际前景/背景与比值。 */
const COLLECT = (arg) => {
  const exempt = (arg && arg.exempt) || [];
  const pex = (arg && arg.pex) || [];
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s);
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lin = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const L = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const ratio = (a, b) => {
    const x = L(a), y = L(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  /* 从元素往上叠背景，直到不透明；到 html 还没有就按白底算 */
  function bgOf(el) {
    let acc = null;
    let node = el;
    while (node && node.nodeType === 1) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c.a > 0) acc = acc ? over(acc, c) : c;
      if (acc && acc.a >= 1) return acc;
      node = node.parentElement;
    }
    return acc ? over(acc, { r: 255, g: 255, b: 255, a: 1 }) : { r: 255, g: 255, b: 255, a: 1 };
  }
  /* 祖先 opacity 会连带压淡文字，逐级乘出来 */
  function opacityOf(el) {
    let o = 1, node = el;
    while (node && node.nodeType === 1) {
      const v = parseFloat(getComputedStyle(node).opacity);
      if (!isNaN(v)) o *= v;
      node = node.parentElement;
    }
    return o;
  }
  function pathOf(el) {
    const bits = [];
    let n = el;
    for (let i = 0; n && n.nodeType === 1 && i < 4; i++) {
      let s = n.tagName.toLowerCase();
      if (n.id) s += '#' + n.id;
      else if (n.classList.length) s += '.' + [...n.classList].slice(0, 2).join('.');
      bits.unshift(s);
      n = n.parentElement;
    }
    return bits.join('>');
  }
  const skipped = (el) => exempt.some((sel) => {
    try { return el.matches(sel); } catch (e) { return false; }
  });
  const varRGB = (() => {
    const root = getComputedStyle(document.documentElement);
    const conv = (h) => {
      const n = parseInt(h.trim().replace('#', ''), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
    };
    return { meta: conv(root.getPropertyValue('--meta')), num: conv(root.getPropertyValue('--num')) };
  })();
  function record(el, colorStr, size, weight, text, pseudo) {
    const fg = parse(colorStr);
    if (!fg) return null;
    const bg = bgOf(el);
    const op = opacityOf(el);
    const eff = op < 1 ? over({ ...fg, a: fg.a * op }, bg) : over(fg, bg);
    const px = size;
    const large = px >= 24 || (px >= 18.66 && weight >= 700);
    const rgb = [Math.round(fg.r), Math.round(fg.g), Math.round(fg.b)].join(',');
    const fromVar = rgb === varRGB.meta ? 'meta' : (rgb === varRGB.num ? 'num' : '');
    return {
      fromVar,
      sel: pathOf(el) + (pseudo || ''),
      text: text.slice(0, 22),
      fg: hex(eff),
      bg: hex(bg),
      px: Math.round(px * 10) / 10,
      weight,
      need: large ? 3 : 4.5,
      ratio: Math.round(ratio(eff, bg) * 100) / 100,
    };
  }

  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || !el.getClientRects().length) continue;
    if (skipped(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = record(el, cs.color, parseFloat(cs.fontSize), parseInt(cs.fontWeight, 10) || 400, t);
    if (r) out.push(r);
  }
  /* 伪元素：目录编号、分类序号、归档「阅」—— 只查有内容的 */
  document.querySelectorAll('*').forEach((el) => {
    if (!el.getClientRects().length || skipped(el)) return;
    ['::before', '::after'].forEach((ps) => {
      if (pex.some((e) => e.ps === ps && el.matches(e.sel))) return;
      const cs = getComputedStyle(el, ps);
      const c = cs.content;
      if (!c || c === 'none' || c === 'normal' || c === '""' || c === "''") return;
      const r = record(el, cs.color, parseFloat(cs.fontSize), parseInt(cs.fontWeight, 10) || 400,
        c.replace(/^"|"$/g, ''), ps);
      if (r) out.push(r);
    });
  });

  out.sort((a, b) => a.ratio - b.ratio);
  const fails = out.filter((x) => x.ratio < x.need);
  return {
    total: out.length,
    fails,
    failsVar: fails.filter((x) => x.fromVar),
    failsOther: fails.filter((x) => !x.fromVar),
    all: out.map((x) => ({ k: x.sel + '\u0001' + x.text, ratio: x.ratio })),
    worst: out.slice(0, 4),
    vars: {
      meta: getComputedStyle(document.documentElement).getPropertyValue('--meta').trim(),
      num: getComputedStyle(document.documentElement).getPropertyValue('--num').trim(),
    },
  };
};

async function routeLocal(page) {
  await page.route('**/*', (r) => {
    const u = r.request().url();
    if (/jsdelivr\.net.*document-theme\.js/.test(u)) {
      return r.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('blog-static.cnblogs.com')) return r.fulfill({ status: 404, body: '' });
    /* 线上「页面定制 CSS」字段是手工贴的，往往落后于仓库（还会带旧的 opacity:.85）。
       要测的是仓库这份 CSS，所以把字段编译出来的 custom.css 清空，避免双重叠色。 */
    if (/\/custom\.css/.test(u)) return r.fulfill({ contentType: 'text/css', body: '' });
    return r.continue();
  });
}

/* 线上「页面定制 CSS」字段与 tema 自带的样式表都会整份带上变量定义。
   不摘掉的话，字段里旧规则删掉的属性（比如 .qb-credit 的 opacity:.85）
   仍会从旧表里补回来 —— 属性是合并的，新表「不写」不等于「清空」。
   所以把带变量定义的那几张整表摘掉，只留我们自己的 #qb-contrast。 */
async function stripThemeSheets(page) {
  await page.evaluate(() => {
    document.querySelectorAll('style').forEach((s) => {
      const t = s.textContent || '';
      if (s.id !== 'qb-contrast' && (t.includes('--meta:') || t.includes('--meta :'))) s.remove();
    });
    document.querySelectorAll('link[rel=stylesheet]').forEach((l) => {
      if (/theme-v7/.test(l.href)) l.remove();
    });
  });
}

async function ready(page) {
  try {
    await page.waitForFunction(() => document.documentElement.classList.contains('qb-ready'), null,
      { timeout: 9000 });
  } catch (e) { /* 闸门没放开也继续，元素都在 */ }
  await page.waitForTimeout(700);
}

/* v7.67：测量前先冻结动画。
   主题里 .qb-panel 带 animation: qb-panel-in .16s（opacity 0→1），COLLECT 会滚动整个
   页面，IntersectionObserver 又把淡入重新触发一遍 —— 采样时读到的是半透明合成色
   （暗色下 #626973 而不是 #818a94），算出来 3.13:1 的假失败。这不是配色问题，是测量
   时机问题，所以不为此改任何 CSS，只在测试页注入一条冻结规则。
   该规则只存在于本脚本注入的 style 标签里，不写进主题 CSS，不占 !important 预算。
   finish() 兜底：已经是 running 的动画直接跳到终态。 */
async function freezeMotion(page) {
  await page.evaluate(() => {
    if (!document.getElementById('qb-freeze')) {
      const s = document.createElement('style');
      s.id = 'qb-freeze';
      s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
      document.documentElement.appendChild(s);
    }
    if (document.getAnimations) {
      document.getAnimations().forEach((a) => {
        try { a.finish(); } catch (e) { /* 无限循环动画 finish 会抛，忽略 */ }
      });
    }
  });
  await page.waitForTimeout(60);
}

/* 换 CSS：同一个 style 标签改内容，再挪到末尾保证它排在主题自带样式之后 */
async function applyCSS(page, css) {
  await page.evaluate((text) => {
    let s = document.getElementById('qb-contrast');
    if (!s) { s = document.createElement('style'); s.id = 'qb-contrast'; }
    s.textContent = text;
    document.documentElement.appendChild(s);
  }, css);
  await page.waitForTimeout(220);
}

(async () => {
  const BASE = baseCSS();
  if (!BASE && !ONLY_NOW) {
    console.log('! 取不到 HEAD 版本的 CSS（--now 只测当前工作区）');
  }
  let bad = 0;
  const browser = await chromium.launch();

  for (const meta of [{ name: '浅色', dark: false }, { name: '暗色', dark: true }]) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      locale: 'zh-CN',
      colorScheme: meta.dark ? 'dark' : 'light',
    });
    const page = await ctx.newPage();
    await routeLocal(page);

    for (const pg of PAGES) {
      await page.goto(pg.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await ready(page);
      await stripThemeSheets(page);
      if (meta.dark) {
        await page.evaluate(() => {
          document.documentElement.classList.add('qb-dark');
          document.body.classList.add('qb-dark');
        });
        await page.waitForTimeout(250);
      }

      await freezeMotion(page);

      console.log(`\n=== ${meta.name} · ${pg.name}`);
      let before = null;
      let now = null;
      if (BASE) {
        await applyCSS(page, BASE);
        before = await page.evaluate(COLLECT, { exempt: EXEMPT, pex: PSEUDO_EXEMPT });
        await applyCSS(page, NOW);
        now = await page.evaluate(COLLECT, { exempt: EXEMPT, pex: PSEUDO_EXEMPT });
        const bv = before.failsVar.length;
        console.log(`  由 --meta/--num 着色的小字：基线 ${bv} 处不达标 → 现在 ${now.failsVar.length} 处` +
          `（全部文本不达标 ${before.fails.length} → ${now.fails.length}）`);
        console.log(`  最低值：${before.worst[0] ? before.worst[0].ratio + ':1（' + before.worst[0].sel + '）' : '—'}` +
          `　→ ${now.worst[0] ? now.worst[0].ratio + ':1（' + now.worst[0].sel + '）' : '—'}`);
      } else {
        await applyCSS(page, NOW);
        now = await page.evaluate(COLLECT, { exempt: EXEMPT, pex: PSEUDO_EXEMPT });
        console.log(`  共 ${now.total} 处文本，最低 ${now.worst[0] ? now.worst[0].ratio : '—'}:1`);
      }

      console.log(`  --meta ${now.vars.meta}　--num ${now.vars.num}`);

      if (!meta.dark) {
        if (now.vars.meta.toLowerCase() !== '#5f6b7a' || now.vars.num.toLowerCase() !== '#66717f') {
          console.log('  ✗ 浅色变量不是预期值 (#5f6b7a / #66717f)');
          bad++;
        }
        if (now.failsVar.length) {
          bad += now.failsVar.length;
          console.log(`  ✗ ${now.failsVar.length} 处 --meta/--num 小字低于 AA：`);
          now.failsVar.slice(0, 8).forEach((f) =>
            console.log(`     ${f.ratio}:1 (需 ${f.need})  ${f.px}px/${f.weight}  ${f.fg} on ${f.bg}  ${f.sel} 「${f.text}」`));
        } else {
          console.log('  ✓ --meta/--num 的全部小字达标（≥4.5，大字 ≥3.0）');
        }
        if (before) {
          const bmap = new Map(before.all.map((x) => [x.k, x.ratio]));
          const drops = now.all.filter((x) => bmap.has(x.k) && x.ratio < bmap.get(x.k) - 0.15);
          if (drops.length) {
            bad += drops.length;
            console.log(`  ✗ ${drops.length} 处比基线更浅：`);
            drops.slice(0, 5).forEach((x) =>
              console.log(`     ${bmap.get(x.k)} → ${x.ratio}  ${x.k.split('\u0001')[0]}`));
          } else {
            console.log('  ✓ 没有任何一处比基线更浅');
          }
        }
        if (now.failsOther.length) {
          console.log(`  · 另有 ${now.failsOther.length} 处品牌色上的文字低于 AA（非本轮范围，仅记录）：`);
          now.failsOther.slice(0, 5).forEach((f) =>
            console.log(`     ${f.ratio}:1 (需 ${f.need})  ${f.px}px  ${f.fg} on ${f.bg}  ${f.sel} 「${f.text}」`));
        }
      } else {
        /* v7.67：暗色 --num 从 #6e7681（3.77）提到 #818a94（4.94），不再是「已知取舍」。
           这里钉住两个值防止回退；--dark-strict 下同时把 AA 失败计入失败数。 */
        if (now.vars.meta.toLowerCase() !== '#8b949e' || now.vars.num.toLowerCase() !== '#818a94') {
          console.log('  ✗ 暗色变量被改动了（v7.67 起应为 #8b949e / #818a94）');
          bad++;
        }
        const n = now.failsVar.length;
        if (n) {
          const worst = now.failsVar[0];
          console.log(`  ! 暗色 --meta/--num 仍有 ${n} 处低于 AA：最低 ${worst.ratio}:1 ` +
            `${worst.fg} on ${worst.bg} ${worst.sel}`);
          if (FAIL_DARK) bad += n;
        } else {
          console.log('  ✓ 暗色 --meta/--num 达标');
        }
      }
    }
    await ctx.close();
  }

  /* 字重：层级从「更浅」改成「更重」，这里钉住四处关键位置 */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p2 = await ctx.newPage();
  await routeLocal(p2);
  await p2.goto(SITE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await ready(p2);
  await stripThemeSheets(p2);
  await freezeMotion(p2);
  await applyCSS(p2, NOW);
  const weights = await p2.evaluate(() => {
    const g = (sel, ps) => {
      const el = document.querySelector(sel);
      return el ? parseInt(getComputedStyle(el, ps || null).fontWeight, 10) : null;
    };
    const numEl = document.querySelector('.qb-toc-list a');
    return {
      count: g('.qb-panel-hd .qb-count'),
      lv2: g('.qb-toc-list .qb-lv2 a'),
      num: numEl ? parseInt(getComputedStyle(numEl, '::before').fontWeight, 10) : null,
    };
  });
  console.log('\n=== 字重');
  console.log(`  面板篇数 ${weights.count}（期望 500）　一级条目 ${weights.lv2}（期望 500）　编号 ${weights.num}（期望 600）`);
  if (weights.count !== 500 || weights.lv2 !== 500 || weights.num !== 600) {
    console.log('  ✗ 字重不符合预期');
    bad++;
  } else {
    console.log('  ✓ 层级改由字重承担');
  }
  await ctx.close();

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 项不通过` : '\n✓ 对比度门禁通过');
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error('失败：', e.message);
  process.exit(1);
});
