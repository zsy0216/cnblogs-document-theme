/**
 * 首帧闸门的「失败也要快」验证（v7.44 建，v7.64 补 D/E）。
 *
 * 背景：闸门靠 CSS 动画兜底 + 脚本强制定时器放行。v7.43 之前 boot() 是一条直线，
 * 中间任何一个初始化模块抛错，后面的模块、settle、以及「结构齐就放行」全都跑不到，
 * 页面只能等那个定时器 —— 用户实测到的「失败时白屏明显超过一秒」就是这个。
 *
 * v7.64：settle 里等归档 / 侧栏卡 / 分类名单的上限原本只按帧数（60/30/30 ≈ 1s/0.5s/0.5s），
 * 该换算只在 60fps 成立。真实文章页实测单帧最长 367ms，30 帧能拖到 4 秒以上
 *（「顶栏出来后正文灰着约 5 秒」）。现在三组 pending 另有墙钟 deadline 钳制，
 * 到点无条件 unlock，qb-ready 不得晚于 CSS 那条 1.5s 兜底。
 *
 * 五条要钉住：
 *   A 正常页：qb-ready 由 settle 放行（远早于 1.2s 兜底），__QB_ERR__ 为空
 *   B 单个模块抛错：其余模块照常、qb-ready 照常、错误记在 __QB_ERR__ 里
 *   C 脚本整包 404：纯 CSS 兜底在 1.5s 把 #home 放出来（1.6s 内可见）
 *   D 低帧率(120ms/帧) + 侧栏卡永不满足 + 屏蔽 1.2s 兜底：墙钟上限强制放行
 *     （改动前实测 qb-ready=4024ms，即等满 30 帧 × 120ms）
 *   E 正常帧率 + 侧栏卡永不满足：仍按帧数快速放行，不回归
 *
 * 时间基准用 performance.timeOrigin（≈ navigationStart），在页面内用
 * 定时器轮询记录（不用 rAF —— D 场景要节流 rAF，探针本身不能被拖慢）。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

const BODY = `
<div id="top_nav"></div>
<div id="page_begin_html">
  <link rel="icon" href="https://images.cnblogs.com/other.ico">
</div>
<div id="home">
  <div id="main">
    <div id="mainContent"><div class="forFlow">
      <div id="post_detail">
        <h1 class="postTitle">闸门测试文章</h1>
        <div id="cnblogs_post_body" class="postBody">
          <h2>一、第一节</h2><p>正文。</p>
          <h2>二、第二节</h2><p>正文。</p>
          <pre><code class="language-js">var a = 1;</code></pre>
        </div>
        <div class="postDesc">posted @ 2026-11-26 18:00 测试</div>
      </div>
    </div></div>
    <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
      <div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告正文</p></div></div>
      <div id="blog-sidecolumn"><div class="cat-item">分类</div></div>
    </div></div></div>
  </div>
</div>
<div id="footer"><a href="https://www.cnblogs.com/">博客园</a></div>`;

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<title>闸门测试 - 博客园</title><style>${FIELD}</style></head><body>${HEAD}${BODY}</body></html>`;
/* D/E 场景：侧栏卡容器恒空（colPending 永远为 true），模拟「后台关掉全部侧栏部件」。 */
const PAGE_EMPTY = PAGE.replace(
  '<div id="blog-sidecolumn"><div class="cat-item">分类</div></div>',
  '<div id="blog-sidecolumn"></div>');

/* rAF 节流 + 可选屏蔽主题那条 setTimeout(...,1200) 绝对兜底。
   addInitScript 只序列化函数体，参数必须内联成字符串，否则闭包变量会丢失。 */
const throttleSrc = (frameMs, killFallback) => `(() => {
  const FRAME_MS = ${frameMs};
  const KILL = ${killFallback};
  const realTimeout = window.setTimeout.bind(window);
  window.requestAnimationFrame = (cb) => realTimeout(() => cb(performance.now()), FRAME_MS);
  if (KILL) {
    window.setTimeout = function (fn, ms) {
      if (ms === 1200) return 0;
      return realTimeout(fn, ms);
    };
  }
})()`;

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

/* 页面内埋两个探针：qb-ready 出现的时刻、#home 第一次可见的时刻（都用 navigationStart 为 0）。
   用 rAF 轮询而不是 MutationObserver：init script 跑的时候 documentElement 还不存在，
   observe(document) 又收不到 <html> 的 class 变化（只监听子节点的话）。 */
function probes() {
  window.__QB_ERR__ = window.__QB_ERR__ || [];
  window.__readyAt = null;
  window.__visAt = null;
  (function tick() {
    var de = document.documentElement;
    if (window.__readyAt == null && de && de.classList.contains('qb-ready')) {
      window.__readyAt = Math.round(performance.now());
    }
    var el = document.getElementById('home');
    if (el && window.__visAt == null && parseFloat(getComputedStyle(el).opacity) > 0.5) {
      window.__visAt = Math.round(performance.now());
    }
    if (window.__readyAt == null || window.__visAt == null) setTimeout(tick, 16);
  })();
}

async function open(browser, opts) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  if (opts.rafMs) await p.addInitScript({ content: throttleSrc(opts.rafMs, !!opts.killFallback) });
  if (opts.sabotage) await p.addInitScript(opts.sabotage);
  await p.addInitScript(probes);
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) {
      if (opts.jsDead) return route.abort('failed');
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com')) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: opts.emptySide ? PAGE_EMPTY : PAGE });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/gate.html', { waitUntil: 'load' });
  await p.waitForTimeout(opts.wait == null ? 1800 : opts.wait);
  const st = await p.evaluate(() => ({
    ready: /qb-ready/.test(document.documentElement.className),
    readyAt: window.__readyAt,
    visAt: window.__visAt,
    err: window.__QB_ERR__ || [],
    nav: document.querySelectorAll('#qb-nav a').length,
    toc: document.querySelectorAll('#qb-left a').length,
    credit: !!document.querySelector('.qb-credit'),
    code: document.querySelectorAll('.qb-code-bar').length,
  }));
  await ctx.close();
  return { st, errs };
}

(async () => {
  const browser = await chromium.launch();

  console.log('\n[A] 正常路径：由 settle 放行，不等兜底');
  {
    const { st, errs } = await open(browser, {});
    ck('qb-ready 已添加', st.ready, st.ready);
    ck('放行早于 1.2s 兜底（实测 ' + st.readyAt + 'ms）', st.readyAt != null && st.readyAt < 900, st.readyAt);
    ck('__QB_ERR__ 为空', st.err.length === 0, st.err);
    ck('顶栏建好', st.nav >= 5, st.nav);
    ck('目录建好', st.toc >= 2, st.toc);
    ck('页脚署名在', st.credit, st.credit);
    ck('无未捕获异常', errs.length === 0, errs);
  }

  console.log('\n[B] favicon 模块抛错，其余模块照常、闸门照放行');
  {
    /* 只让 favicon 那一次查询失败：其它模块用的是别的选择器，不受影响 */
    const sabotage = () => {
      const q = Element.prototype.querySelector;
      Element.prototype.querySelector = function (sel) {
        if (String(sel).indexOf('apple-touch-icon') >= 0) throw new Error('boom: favicon');
        return q.call(this, sel);
      };
    };
    const { st, errs } = await open(browser, { sabotage });
    ck('错误被记下（favicon）', st.err.indexOf('favicon') >= 0, st.err);
    ck('qb-ready 仍然添加', st.ready, st.ready);
    ck('放行仍早于兜底（实测 ' + st.readyAt + 'ms）', st.readyAt != null && st.readyAt < 1000, st.readyAt);
    ck('favicon 之后的模块照跑（页脚署名）', st.credit, st.credit);
    ck('favicon 之前的模块照跑（目录）', st.toc >= 2, st.toc);
    ck('异常没有逃逸成页面错误', errs.length === 0, errs);
  }

  console.log('\n[C] 脚本整包 404：纯 CSS 兜底 1.5s 放行');
  {
    const { st } = await open(browser, { jsDead: true, wait: 2000 });
    ck('页面已可见（' + st.visAt + 'ms）', st.visAt != null, st.visAt);
    ck('在 1.6s 内可见', st.visAt != null && st.visAt <= 1600, st.visAt);
    ck('确实是 CSS 兜底放的（没有 qb-ready）', !st.ready, st.ready);
  }

  console.log('\n[D] 低帧率(120ms/帧) + 侧栏卡永不满足 + 屏蔽 1.2s 兜底：墙钟上限强制放行');
  {
    /* 三层都掐掉，只剩 settle 自身：rAF 被节流（帧数上限≈3.6s）、侧栏卡永不到、
       外层 setTimeout(1200) 被屏蔽。若没有 v7.64 的墙钟 deadline，qb-ready 要等满
       30 帧才出现（改动前实测 4024ms）—— 正是用户看到的「灰着约 5 秒」。 */
    const { st, errs } = await open(browser, { rafMs: 120, killFallback: true, emptySide: true, wait: 4600 });
    ck('qb-ready 已添加', st.ready, st.ready);
    ck('墙钟超时强制放行（实测 ' + st.readyAt + 'ms，改动前 4024ms）',
      st.readyAt != null && st.readyAt <= 1800, st.readyAt);
    ck('未等满 30 帧（早于 2.5s）', st.readyAt != null && st.readyAt < 2500, st.readyAt);
    ck('__QB_ERR__ 为空', st.err.length === 0, st.err);
    ck('无未捕获异常', errs.length === 0, errs);
  }

  console.log('\n[E] 正常帧率 + 侧栏卡永不满足：仍按帧数快速放行，不回归');
  {
    const { st } = await open(browser, { emptySide: true });
    ck('qb-ready 已添加', st.ready, st.ready);
    ck('放行仍早于 1.2s 兜底（实测 ' + st.readyAt + 'ms）', st.readyAt != null && st.readyAt < 900, st.readyAt);
    ck('__QB_ERR__ 为空', st.err.length === 0, st.err);
  }

  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 闸门的五条路径全部通过');
  process.exit(bad ? 1 : 0);
})();
