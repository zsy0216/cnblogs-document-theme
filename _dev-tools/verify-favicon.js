/**
 * favicon 模块的「开销有上限」验证（v7.47）。
 *
 * 背景：旧版 initFavicon 在 apply() 里用 setInterval 每秒跑一次、连跑十次，而每次
 * apply → alreadyOK() 都会扫一遍 document.querySelectorAll('body link[rel=...]')，
 * 等于一进页面就做十次全文档查询；观察器还收了 attributes，head 上任何属性变化都进回调。
 *
 * 四条要钉住：
 *   A 正常页：只扫 body 一次、没有 1s 定时器、head 里只剩用户图标
 *   B 园方 700ms 后塞回默认图标 → 被立刻清掉（观察器只认 icon 节点）
 *   C 往 head 塞 20 个非 icon 节点 → 不触发任何搬图标动作（回调先判 nodeName/rel）
 *   D load 后 3 次核对就停：3.2s 与 5.5s 两次采样的 head 查询数相同（不再有十秒轮询）
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

const ICON_SEL = 'link[rel="shortcut icon"], link[rel="icon"]';
const USER_ICON = 'https://images.cnblogs.com/other.ico';

const BODY = `
<div id="top_nav"></div>
<div id="page_begin_html">
  <link rel="icon" href="${USER_ICON}">
</div>
<div id="home">
  <div id="main">
    <div id="mainContent"><div class="forFlow">
      <div id="post_detail">
        <h1 class="postTitle">favicon 测试文章</h1>
        <div id="cnblogs_post_body" class="postBody">
          <h2>一、第一节</h2><p>正文。</p>
        </div>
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
<title>favicon 测试 - 博客园</title><style>${FIELD}</style>
<link rel="shortcut icon" href="https://static.cnblogs.com/favicon_v3_3.ico">
<link rel="icon" href="https://static.cnblogs.com/favicon_v3_3.svg">
</head><body>${HEAD}${BODY}</body></html>`;

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

/* 埋点：body 全文档查询次数、head 里的 icon 查询次数、head 里 <link> 插入次数、
   setInterval 的间隔列表。用原型补丁而不是事后读代码，量的是运行时的真实行为。 */
function probes() {
  var F = (window.__fav = { bodyScan: 0, headCheck: 0, linkAdds: 0, intervals: [] });

  var dqa = Document.prototype.querySelectorAll;
  Document.prototype.querySelectorAll = function (sel) {
    var s = String(sel);
    /* stripBody 用的就是这条（旧版在 alreadyOK 里，每次 apply 都跑一遍） */
    if (s.indexOf('body link[rel=') === 0) F.bodyScan += 1;
    return dqa.call(this, sel);
  };

  var eqa = Element.prototype.querySelectorAll;
  Element.prototype.querySelectorAll = function (sel) {
    if (this === document.head && String(sel).indexOf('link[rel="shortcut icon"]') >= 0) {
      F.headCheck += 1;
    }
    return eqa.call(this, sel);
  };

  var ap = Node.prototype.appendChild;
  Node.prototype.appendChild = function (n) {
    if (this === document.head && n && n.nodeName === 'LINK') F.linkAdds += 1;
    return ap.call(this, n);
  };

  var si = window.setInterval;
  window.setInterval = function (fn, d) {
    F.intervals.push(d);
    return si.apply(window, arguments);
  };

  F.icons = function () {
    return [].map.call(document.head.querySelectorAll('link[rel="shortcut icon"], link[rel="icon"]'),
      function (el) { return el.getAttribute('href'); });
  };
}

async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
  await p.addInitScript(probes);
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) {
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/fav.html', { waitUntil: 'load' });
  return { ctx, p, errs };
}

(async () => {
  const browser = await chromium.launch();

  /* ---------- A. 正常页：一次 body 扫描、无 1s 定时器 ---------- */
  console.log('[A] 正常页：搬完就停，不做十秒全文档查询');
  let a;
  {
    const { ctx, p, errs } = await open(browser);
    await p.waitForTimeout(4000);
    const st = await p.evaluate(() => ({
      bodyScan: window.__fav.bodyScan,
      headCheck: window.__fav.headCheck,
      linkAdds: window.__fav.linkAdds,
      intervals: window.__fav.intervals,
      icons: window.__fav.icons(),
      /* 注意别用 document.querySelectorAll('body link[rel=...]') —— 探针就是数这条，
         自己查一次会把计数加一。改用 body 上的 Element 查询 */
      bodyLeft: document.body.querySelectorAll('link[rel="shortcut icon"], link[rel="icon"]').length,
    }));
    /* 打开页面时就带两个园方默认图标，必须被清掉、只留用户那一个 */
    ck('head 里只剩用户图标（' + st.icons.length + '）', st.icons.length === 1, st.icons);
    ck('用户图标带 ?v=6.20', /v=6\.20$/.test(st.icons[0] || ''), st.icons);
    ck('body 里没有残留 icon', st.bodyLeft === 0, st.bodyLeft);
    ck('body 全文档只扫 1 次（实测 ' + st.bodyScan + '，旧版 11 次）', st.bodyScan === 1, st.bodyScan);
    ck('没有 1000ms 的 setInterval（实测 ' + JSON.stringify(st.intervals) + '）',
      st.intervals.indexOf(1000) < 0, st.intervals);
    ck('head 查询次数有上限（' + st.headCheck + ' ≤ 8）', st.headCheck <= 8, st.headCheck);
    ck('head 只插入过 1 个 link', st.linkAdds === 1, st.linkAdds);
    ck('无未捕获异常', errs.length === 0, errs);

    a = { st, ctx, p, errs };
  }

  /* ---------- B/C/D 都在同一个页面上做，避免重复加载 ---------- */
  console.log('\n[B] 园方 700ms 后塞回默认图标 → 立刻清掉');
  {
    const { p } = a;
    await p.evaluate(() => {
      const l = document.createElement('link');
      l.setAttribute('rel', 'shortcut icon');
      l.setAttribute('href', 'https://static.cnblogs.com/favicon_v3_3.ico');
      document.head.appendChild(l);
    });
    await p.waitForTimeout(150);
    const st = await p.evaluate(() => ({ icons: window.__fav.icons(), bodyScan: window.__fav.bodyScan }));
    ck('塞回来的默认图标被清掉（' + st.icons.length + '）', st.icons.length === 1, st.icons);
    ck('清的过程没再扫 body', st.bodyScan === 1, st.bodyScan);

    /* 我们的图标被摘掉也要补回来 */
    await p.evaluate(() => {
      document.head.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove());
    });
    await p.waitForTimeout(150);
    const st2 = await p.evaluate(() => ({ icons: window.__fav.icons() }));
    ck('用户图标被摘掉后自动补回（' + st2.icons.length + '）', st2.icons.length === 1, st2.icons);
  }

  console.log('\n[C] head 里塞 20 个非 icon 节点 → 不触发任何搬图标动作');
  {
    const { p } = a;
    const before = await p.evaluate(() => ({
      headCheck: window.__fav.headCheck, linkAdds: window.__fav.linkAdds, bodyScan: window.__fav.bodyScan,
    }));
    await p.evaluate(() => {
      for (let i = 0; i < 20; i++) {
        const m = document.createElement('meta');
        m.setAttribute('name', 'noise-' + i);
        document.head.appendChild(m);
      }
    });
    await p.waitForTimeout(200);
    const after = await p.evaluate(() => ({
      headCheck: window.__fav.headCheck, linkAdds: window.__fav.linkAdds,
      bodyScan: window.__fav.bodyScan, icons: window.__fav.icons(),
    }));
    ck('head 里的 icon 查询没有增加（' + before.headCheck + ' → ' + after.headCheck + '）',
      after.headCheck === before.headCheck, [before.headCheck, after.headCheck]);
    ck('没有重新插入 link（' + before.linkAdds + ' → ' + after.linkAdds + '）',
      after.linkAdds === before.linkAdds, [before.linkAdds, after.linkAdds]);
    ck('body 仍只扫过 1 次', after.bodyScan === 1, after.bodyScan);
    ck('图标仍只有一个', after.icons.length === 1, after.icons);
  }

  console.log('\n[D] load 后只核对三次：之后不再有轮询');
  {
    const { p } = a;
    /* 页面在 ~load 时就打开了，这里早已过 3s；再取两次相隔 2.3s 的采样 */
    const s1 = await p.evaluate(() => window.__fav.headCheck);
    await p.waitForTimeout(2300);
    const s2 = await p.evaluate(() => window.__fav.headCheck);
    ck('3s 之后 head 查询数不再增长（' + s1 + ' → ' + s2 + '）', s1 === s2, [s1, s2]);

    const st = await p.evaluate(() => ({ errs: window.__fav ? 0 : 0 }));
    ck('全程无未捕获异常', a.errs.length === 0, a.errs);
    void st;
    await a.ctx.close();
  }

  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ favicon 开销的四条路径全部通过');
  process.exit(bad ? 1 : 0);
})();
