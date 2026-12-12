/**
 * 滚动条右边缘闪烁的验证（v7.80）。
 *
 * 问题：v7.77 让滚动条常驻（overflow-y:scroll + scrollbar-gutter:stable），宽度横移没了，
 * 但滑块长度只取决于文档高度，而闸门放行前后高度会分几次长大 —— 实测一篇文章页
 * 1.3 秒内 900 → 985 → 2889 → 3602 → 3978 → 4202 → 4745，滑块重画 8 次
 * （146px → 几乎消失 → 167 → 140 → 135 → 127 → 117 → 104 → 96 → 83），
 * 右边缘就是「一闪一闪」。宽度没变，闪的只是滑块。
 *
 * 修法：qb-sb 之前把滑块与轨道涂成全透明（槽位仍占住，滚动仍可用），
 * 显形按「高度安静 900ms / 用户开滚 / 2s 兜底」三条谁先到听谁的，
 * 显形那一刻高度已定稿，滑块一次画成最终长度。
 *
 * 钉住：
 *   A 产物四份都带这条规则（字段 CSS 必须有一份，否则首帧就在闪）
 *   B 静态页：不是一上来就显形；900ms 安静后显形；显形前后滚动条占位宽度不变；滚动照常可用
 *   C 持续长高时压着不显形，停下来之后才显形
 *   D 用户一滚就立刻显形（滑块是「还能往下」的反馈，不能压着）
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const read = (p) => fs.readFileSync(ROOT + p, 'utf8');
const BUNDLE = read('dist/document-theme.js');
const MINFOOT = read('snippets/footer-script-v7.min.html');
const CSS = read('css/theme-v7.css');
const MINCSS = read('css/theme-v7.min.css');
const FIELD = read('dist/paste/样式.min.css');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

const RULE = /html:not\(\.qb-sb\)\s*\{\s*scrollbar-color:\s*transparent\s+transparent/;

const SECTIONS = Array.from({ length: 10 }, (_, i) =>
  '<h2 id="s' + (i + 1) + '">第 ' + (i + 1) + ' 节</h2><p>正文段落。</p><div style="height:320px"></div>').join('');

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<title>滚动条显形测试 - 博客园</title><style>${FIELD}</style></head><body>
<div id="top_nav"></div>
<div id="home"><div id="main">
  <div id="mainContent"><div class="forFlow"><div id="post_detail">
    <h1 class="postTitle">滚动条显形测试</h1>
    <div id="cnblogs_post_body" class="postBody">${SECTIONS}</div>
    <div class="postDesc">posted @ 2026-12-12 测试</div>
  </div></div></div>
  <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
    <div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告</p></div></div>
  </div></div></div>
</div></div>
<div id="footer"></div>
<script>window.LS_CONFIG = { backToTop: true, archive: false, dark: 'off' };</script>
<script src="https://cdn.jsdelivr.net/gh/zsy0216/cnblogs-document-theme@master/dist/document-theme.js"></script>
</body></html>`;

async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/sb.html', { waitUntil: 'load' });
  return { ctx, p };
}

async function waitFor(p, fn, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await p.evaluate(fn)) return Date.now() - t0;
    await p.waitForTimeout(40);
  }
  return -1;
}

const hasSb = () => document.documentElement.classList.contains('qb-sb');

(async () => {
  /* ---------- A. 产物 ---------- */
  console.log('[A] 产物四份都带「加载期滚动条全透明」');
  ck('css/theme-v7.css 有 html:not(.qb-sb) 规则', RULE.test(CSS));
  ck('css/theme-v7.min.css 有该规则', RULE.test(MINCSS));
  ck('dist/paste/样式.min.css（字段 CSS）有该规则', RULE.test(FIELD), '字段 CSS 缺它 = 首帧就在闪');
  ck('dist/document-theme.js 会加 qb-sb', /qb-sb/.test(BUNDLE) && /SBB_QUIET/.test(BUNDLE));
  ck('footer 压缩版也带 qb-sb', /qb-sb/.test(MINFOOT));
  ck('不再用 qb-ready 当滚动条开关（只留一套）', !/not\(\.qb-ready\)\s*\{\s*scrollbar-color/.test(CSS + MINCSS + FIELD));

  const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });

  /* ---------- B. 静态页 ---------- */
  console.log('[B] 静态页：不抢跑、安静后显形、宽度不变、滚动可用');
  {
    const { ctx, p } = await open(browser);
    const early = await p.evaluate(hasSb);
    ck('刚载入时还没显形（不是一上来就画滑块）', early === false, early);
    const tReveal = await waitFor(p, hasSb, 1600);
    ck('高度安静约 900ms 后显形', tReveal > 500 && tReveal < 1400, tReveal);

    const state = await p.evaluate(() => {
      const de = document.documentElement;
      const cs = getComputedStyle(de);
      return { cls: de.className, color: cs.scrollbarColor, w: window.innerWidth - de.clientWidth };
    });
    ck('显形后 scrollbar-color 不再是透明', !/transparent/.test(state.color), state.color);
    ck('滚动条占位宽度 15px（宽度全程不变）', state.w === 15, state.w);

    await p.evaluate(() => window.scrollTo(0, 400));
    await p.waitForTimeout(120);
    const y = await p.evaluate(() => window.pageYOffset);
    ck('显形后页面照常可滚', y > 300, y);
    await ctx.close();
  }

  /* ---------- C. 持续长高 ---------- */
  console.log('[C] 页面持续长高时压着不显形');
  {
    const { ctx, p } = await open(browser);
    // 每 100ms 追加 200px，持续 700ms
    await p.evaluate(() => {
      window.__grow = setInterval(() => {
        const d = document.createElement('div');
        d.style.height = '200px';
        document.getElementById('cnblogs_post_body').appendChild(d);
      }, 100);
      setTimeout(() => clearInterval(window.__grow), 700);
    });
    await p.waitForTimeout(700);
    const during = await p.evaluate(hasSb);
    ck('长高期间不显形（滑块不会反复改长度）', during === false, during);
    const tAfter = await waitFor(p, hasSb, 2200);
    ck('停止长高后安静 900ms 内显形', tAfter > 0 && tAfter < 1400, tAfter);
    await ctx.close();
  }

  /* ---------- D. 用户开滚 ---------- */
  console.log('[D] 用户一滚就立刻显形');
  {
    const { ctx, p } = await open(browser);
    const t0 = Date.now();
    await p.evaluate(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120 })));
    const tR = await waitFor(p, hasSb, 400);
    ck('wheel 后 150ms 内显形（不等 900ms）', tR >= 0 && tR < 150, { tR, ms: Date.now() - t0 });
    await ctx.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\n全部通过' : '\n失败 ' + bad + ' 项');
  process.exit(bad === 0 ? 0 : 1);
})();
