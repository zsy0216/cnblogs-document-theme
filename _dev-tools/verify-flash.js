/**
 * 首帧闪白 / 抖动（v7.68）。
 *
 * 上一版把「页面先出来、样式后到」当成单纯的加载问题，实测下来是四条独立成因：
 *
 *   A 手动暗色 + 系统浅色 → 字段里只有 @media 那条深底，类选择器缺一条，
 *     首帧整屏白、只有顶栏是暗的，外链样式到了才变暗。
 *   B 手动浅色 + 系统暗色 → 对称的另一半：@media 命中给深底，首帧一片黑。
 *   C 闸门不等外链样式 → 1.5s 兜底一到就放行未样式化的页面，样式落地时整页换装。
 *   D 滚动条只在外链里预留 → 右栏 XHR 晚填，滚动条一出现宽度少 17px，整页横移。
 *
 * 另外钉住分类条占位（E）：名单是异步请求，条子若在放行后才插进来，正文会被下推。
 *
 * 做法：用真实产出的页首 + 字段 CSS 拼页，路由控制 CSS / 分类名单的到达时刻。
 * 不依赖外网。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 列表页：.day 是分类条认的判据；右栏给一个已填充的 #blog-sidecolumn，
   否则 settle 会为它等满 30 帧，把用例的时间线拉长。 */
const BODY = `
<div id="top_nav"></div>
<div id="home">
  <div id="main">
    <div id="mainContent"><div class="forFlow">
      <div class="day">
        <div class="dayTitle">2026-12-06</div>
        <div class="postTitle"><a class="postTitle2 vertical-middle">首帧测试文章</a></div>
        <div class="postCon"><div class="c_b_p_desc">摘要正文。</div></div>
      </div>
    </div></div>
    <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
      <div id="blog-sidecolumn"><div class="cat-item">分类</div></div>
    </div></div></div>
  </div>
</div>
<div id="footer"><a href="https://www.cnblogs.com/">博客园</a></div>`;

/* 分类页：parseCats 认 .category-list-item a，文本形如「后端 (12)」 */
const CATS = '<!doctype html><html><body><div class="category-list-item">'
  + '<a href="/zhangshuaiyin/category/1.html">后端 (12)</a>'
  + '<a href="/zhangshuaiyin/category/2.html">前端 (7)</a>'
  + '</div></body></html>';

function pageHtml() {
  return '<!doctype html><html><head><meta charset="utf-8"><title>闪白</title>'
    + '<style>' + FIELD + '</style></head><body>' + HEAD + BODY + '</body></html>';
}

/* 页面内探针：qb-ready 时刻、#home 首次可见时刻、__qbCss 落定时刻。
   用 rAF 轮询读 class / opacity，MutationObserver 盯不到 documentElement 自身的 class。 */
function probes() {
  window.__at = { ready: null, vis: null, css: null };
  (function tick() {
    var de = document.documentElement;
    if (!de) return requestAnimationFrame(tick);
    if (window.__at.ready == null && de.classList.contains('qb-ready')) {
      window.__at.ready = Math.round(performance.now());
    }
    if (window.__at.css == null && window.__qbCss && window.__qbCss.state) {
      window.__at.css = Math.round(performance.now());
    }
    var el = document.getElementById('home');
    if (el && window.__at.vis == null && parseFloat(getComputedStyle(el).opacity) > 0.5) {
      window.__at.vis = Math.round(performance.now());
    }
    requestAnimationFrame(tick);
  })();
}

async function open(browser, opts) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: opts.scheme || 'light',
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  if (opts.manualDark != null) {
    await p.addInitScript(function (v) {
      try { localStorage.setItem('qb-dark', v); } catch (e) {}
    }, opts.manualDark === '1' ? '1' : '0');
  }
  await p.addInitScript(probes);

  await p.route('**/*', async (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) {
      if (/\.css(\?|$)/.test(u)) {
        if (opts.cssDead) return route.abort('failed');
        if (opts.cssDelay) await sleep(opts.cssDelay);
        return route.fulfill({ contentType: 'text/css', body: MINCSS });
      }
      if (/v\.json/.test(u)) return route.fulfill({ contentType: 'application/json', body: '{"v":"7.68"}' });
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (/\/categories$/.test(u)) {
      if (opts.catDelay) await sleep(opts.catDelay);
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: CATS });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageHtml() });
  });

  await p.goto('https://www.cnblogs.com/zhangshuaiyin/', { waitUntil: 'domcontentloaded' });
  return { ctx, p, errs };
}

(async () => {
  const browser = await chromium.launch();

  /* A/B 要在样式到达之前采样，所以把外链 CSS 拖到 1600ms。
     采的是 html 的计算背景 —— #home 还 opacity:0，屏幕上就是这一层。 */
  console.log('\n[A] 手动暗色 + 系统浅色：首帧底色应已是暗的');
  {
    const { ctx, p } = await open(browser, { manualDark: '1', scheme: 'light', cssDelay: 1600 });
    await p.waitForTimeout(700);
    const st = await p.evaluate(() => ({
      bg: getComputedStyle(document.documentElement).backgroundColor,
      cls: document.documentElement.className,
      css: window.__qbCss && window.__qbCss.state,
    }));
    ck('html 带 qb-dark', /qb-dark/.test(st.cls), st.cls);
    ck('首帧底色是 #0d1117（实测 ' + st.bg + '）', st.bg === 'rgb(13, 17, 23)', st.bg);
    ck('此刻外链样式还没到（state=' + st.css + '）', st.css === 0, st.css);
    await ctx.close();
  }

  console.log('\n[B] 手动浅色 + 系统暗色：首帧底色应已是白的');
  {
    const { ctx, p } = await open(browser, { manualDark: '0', scheme: 'dark', cssDelay: 1600 });
    await p.waitForTimeout(700);
    const st = await p.evaluate(() => ({
      bg: getComputedStyle(document.documentElement).backgroundColor,
      cls: document.documentElement.className,
    }));
    ck('html 带 qb-light', /qb-light/.test(st.cls), st.cls);
    ck('首帧底色是 #fff（实测 ' + st.bg + '）', st.bg === 'rgb(255, 255, 255)', st.bg);
    await ctx.close();
  }

  console.log('\n[C] 外链样式慢 2.5s：闸门必须等它，不能先放出未样式化的页面');
  {
    const { ctx, p, errs } = await open(browser, { cssDelay: 2500 });
    await p.waitForTimeout(1700);
    const early = await p.evaluate(() => ({
      vis: window.__at.vis,
      opacity: parseFloat(getComputedStyle(document.getElementById('home')).opacity),
      wait: /qb-css-wait/.test(document.documentElement.className),
    }));
    ck('1.7s 时正文仍不可见（opacity=' + early.opacity + '）', early.opacity < 0.5, early.opacity);
    ck('1.7s 时还挂着 qb-css-wait', early.wait, early.wait);

    await p.waitForTimeout(1600);
    const late = await p.evaluate(() => ({
      at: window.__at,
      css: window.__qbCss.state,
      wait: /qb-css-wait/.test(document.documentElement.className),
    }));
    ck('样式落定后 state=1（实测 ' + late.css + '）', late.css === 1, late.css);
    ck('qb-ready 不早于样式到达（' + late.at.css + ' → ' + late.at.ready + 'ms）',
      late.at.ready != null && late.at.ready >= late.at.css - 60, late.at);
    ck('可见时刻也不早于样式到达（' + late.at.vis + 'ms）',
      late.at.vis != null && late.at.vis >= 2400, late.at.vis);
    ck('qb-css-wait 已摘掉', !late.wait, late.wait);
    ck('无未捕获异常', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[D] 两个样式源都 404：1.5s 兜底照常放行，不白屏');
  {
    const { ctx, p, errs } = await open(browser, { cssDead: true });
    await p.waitForTimeout(2200);
    const st = await p.evaluate(() => ({
      at: window.__at,
      css: window.__qbCss.state,
      wait: /qb-css-wait/.test(document.documentElement.className),
    }));
    ck('样式判定为失败（state=' + st.css + '）', st.css === 2, st.css);
    ck('页面在 2s 内可见（' + st.at.vis + 'ms）', st.at.vis != null && st.at.vis <= 2000, st.at.vis);
    ck('qb-css-wait 已摘掉（否则要多等 1.9s）', !st.wait, st.wait);
    ck('无未捕获异常', errs.length === 0, errs);
    await ctx.close();
  }

  console.log('\n[E] 滚动条：样式没到时槽位已经占住，宽度不会后变');
  {
    const { ctx, p } = await open(browser, { cssDelay: 1600 });
    await p.waitForTimeout(700);
    const st = await p.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        gutter: cs.scrollbarGutter,
        overflow: cs.overflowY,
        w1: document.documentElement.clientWidth,
      };
    });
    ck('scrollbar-gutter: stable（实测 ' + st.gutter + '）', st.gutter === 'stable', st.gutter);
    ck('overflow-y: scroll（实测 ' + st.overflow + '）', st.overflow === 'scroll', st.overflow);
    await p.waitForTimeout(1400);
    const w2 = await p.evaluate(() => document.documentElement.clientWidth);
    ck('样式落地前后可用宽度不变（' + st.w1 + ' → ' + w2 + '）', st.w1 === w2, { w1: st.w1, w2 });
    await ctx.close();
  }

  console.log('\n[F] 分类条：占位先顶着，条子晚到时正文不下推');
  {
    /* 名单拖到 1600ms：闸门最多等 900ms 就放行，条子必然在放行之后才插进来 */
    const { ctx, p, errs } = await open(browser, { catDelay: 1600 });
    await p.waitForTimeout(900);
    const early = await p.evaluate(() => {
      const day = document.querySelector('.day');
      const ph = document.querySelector('.qb-catbar-ph');
      return {
        ph: !!ph,
        bar: !!document.querySelector('.qb-catbar'),
        top: day ? Math.round(day.getBoundingClientRect().top) : null,
      };
    });
    ck('占位块在（.qb-catbar-ph）', early.ph, early.ph);
    ck('条子还没到', !early.bar, early.bar);

    await p.waitForTimeout(1200);
    const late = await p.evaluate(() => {
      const day = document.querySelector('.day');
      const ph = document.querySelector('.qb-catbar-ph');
      return {
        ph: !!ph,
        bar: !!document.querySelector('.qb-catbar'),
        top: day ? Math.round(day.getBoundingClientRect().top) : null,
        h: (document.querySelector('.qb-catbar') || {}).offsetHeight || 0,
      };
    });
    ck('条子已插入', late.bar, late.bar);
    ck('占位已让位', !late.ph, late.ph);
    ck('正文位置没被推走（' + early.top + ' → ' + late.top + 'px）',
      early.top != null && Math.abs(late.top - early.top) <= 2, { early: early.top, late: late.top });
    ck('条子高度与占位同档（' + late.h + 'px）', late.h >= 40 && late.h <= 52, late.h);
    ck('无未捕获异常', errs.length === 0, errs);
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 首帧底色 / 闸门等样式 / 滚动条 / 分类条占位全部通过');
  process.exit(bad ? 1 : 0);
})();
