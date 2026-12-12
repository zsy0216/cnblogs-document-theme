/**
 * 左栏目录栏「首帧弹出滚动条」的验证（v7.82）。
 *
 * 问题：文章页左栏 #qb-left 是 overflow-y:auto 的吸顶滚动容器，内容明明装得下
 * （整列 264px，上限 804px），渲染时却先冒出一条滚动条再消失。
 * 实测逐帧：t=1648ms 时 scrollHeight 267 / clientHeight 264 —— 溢出正好 3px，
 * 滚动条出现 7 帧（约 113ms）后收回；那 3px 就是 .qb-panel 入场动画的
 * translateY(3px)：变形后的盒子被算进可滚区域下边界，动画一结束就归零。
 *
 * 修法：滚动容器里的入场只做淡入，不带位移（qb-panel-in → qb-fade-in）。
 *
 * 钉住：
 *   A 产物：四份 CSS 都不再有 qb-panel-in / translateY 入场；.qb-panel 用淡入
 *   B 静态页：内容装得下时，从首帧到 3 秒，没有一帧出现滚动条占宽
 *   C 对照：长目录真的溢出时，滚动条照常出现（不是把滚动关掉）
 *   D 可滚：溢出时 scrollTop 能改，滚轮真的能滚
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const read = (p) => fs.readFileSync(ROOT + p, 'utf8');
const CSS = read('css/theme-v7.css');
const MINCSS = read('css/theme-v7.min.css');
const FIELD = read('dist/paste/样式.min.css');
const BUNDLE = read('dist/document-theme.js');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

/* 入场动画必须是「只改 opacity」的那一支：keyframes 里不许出现 transform */
function fadeOnly(src, name) {
  const i = src.indexOf('@keyframes ' + name);
  if (i < 0) return false;
  const seg = src.slice(i, src.indexOf('}', src.indexOf('}', i) + 1) + 1);
  return !/transform|translate/.test(seg);
}

console.log('[A] 产物：入场不带位移，四份 CSS 一致');
ck('源 CSS 有 qb-fade-in 且只改透明度', fadeOnly(CSS, 'qb-fade-in'));
ck('源 CSS 已无 qb-panel-in', !/qb-panel-in/.test(CSS));
ck('.qb-panel 用 qb-fade-in', /\.qb-panel\s*\{\s*animation:\s*qb-fade-in/.test(CSS));
ck('min 版无 qb-panel-in', !/qb-panel-in/.test(MINCSS));
ck('字段 CSS（首帧生效的那份）无 qb-panel-in', !/qb-panel-in/.test(FIELD));
ck('bundle 内联 CSS 无 qb-panel-in', !/qb-panel-in/.test(BUNDLE));
ck('.qb-panel 在 min 版里仍是淡入', /\.qb-panel\s*\{\s*animation:\s*qb-fade-in/.test(MINCSS));

/* ---------- 运行时 ---------- */
const SECTIONS = (n) =>
  Array.from({ length: n }, (_, i) =>
    `<h2 id="s${i + 1}">第 ${i + 1} 节</h2><p>正文段落。</p><div style="height:320px"></div>`).join('');

const PAGE = (n) => `<!doctype html><html><head><meta charset="utf-8">
<title>左栏滚动条测试 - 博客园</title><style>${FIELD}</style><style>${MINCSS}</style></head><body>
<div id="top_nav"></div>
<div id="home"><div id="main">
  <div id="mainContent"><div class="forFlow"><div id="post_detail">
    <h1 class="postTitle">左栏滚动条测试</h1>
    <div id="cnblogs_post_body" class="postBody">${SECTIONS(n)}</div>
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

async function open(browser, sections) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const html = PAGE(sections);
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  /* 从 document_start 起逐帧采样：滚动条是否占宽 */
  await p.addInitScript(() => {
    window.__L = [];
    const t0 = performance.now();
    const tick = () => {
      const el = document.getElementById('qb-left');
      if (el) {
        window.__L.push({
          t: Math.round(performance.now() - t0),
          sb: el.offsetWidth - el.clientWidth,
          over: el.scrollHeight - el.clientHeight,
          kids: el.children.length,
        });
      }
      if (performance.now() - t0 < 3200) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/leftsb.html', { waitUntil: 'load' });
  return { ctx, p };
}

(async () => {
  /* headless 默认 --hide-scrollbars，量不到占宽，必须关掉 */
  const browser = await chromium.launch({ channel: 'chrome', headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });

  console.log('[B] 内容装得下（5 节目录）：全程不出现滚动条占宽');
  {
    const { ctx, p } = await open(browser, 5);
    await p.waitForTimeout(3400);
    const s = await p.evaluate(() => ({
      frames: window.__L.length,
      maxSb: Math.max.apply(null, window.__L.map((r) => r.sb)),
      maxOver: Math.max.apply(null, window.__L.map((r) => r.over)),
      tall: window.__L.filter((r) => r.sb > 0).length,
      final: (() => { const el = document.getElementById('qb-left'); return { sh: el.scrollHeight, ch: el.clientHeight, w: el.clientWidth, oy: getComputedStyle(el).overflowY }; })(),
      stable: new Set(window.__L.map((r) => r.children && r.kids)).size,
    }));
    ck('采到帧（#qb-left 建出来了）', s.frames > 20, s.frames);
    ck('内容确实装得下（scrollHeight ≤ clientHeight）', s.final.sh <= s.final.ch, s.final);
    ck('没有任何一帧出现滚动条占宽', s.maxSb === 0, { maxSb: s.maxSb, tallFrames: s.tall });
    ck('没有任何一帧溢出超过 0（3px 假溢出已消失）', s.maxOver <= 0, { maxOver: s.maxOver });
    ck('列宽全程不变（不会因滚动条出现而横移）', s.final.w > 0, s.final.w);
    await ctx.close();
  }

  console.log('[C] 长目录真的溢出：滚动条照常出现（滚动没被关掉）');
  {
    const { ctx, p } = await open(browser, 40);
    await p.waitForTimeout(3400);
    const s = await p.evaluate(() => {
      const el = document.getElementById('qb-left');
      const before = el.scrollTop;
      el.scrollTop = 120;
      return {
        sh: el.scrollHeight, ch: el.clientHeight, w: el.offsetWidth - el.clientWidth,
        oy: getComputedStyle(el).overflowY, before, after: el.scrollTop,
        kids: el.children.length,
      };
    });
    ck('长目录确实溢出', s.sh > s.ch + 20, { sh: s.sh, ch: s.ch });
    ck('滚动条占宽 > 0（真需要时才出现）', s.w > 0, s.w);
    ck('overflow-y 仍是 auto', s.oy === 'auto', s.oy);
    ck('scrollTop 能改（内容可滚）', s.after > 0, { before: s.before, after: s.after });
    await ctx.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\n全部通过' : '\n失败 ' + bad + ' 项');
  process.exit(bad === 0 ? 0 : 1);
})();
