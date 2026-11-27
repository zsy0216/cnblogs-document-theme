/**
 * 滚动监听合并的验证（v7.48）。
 *
 * 背景：目录高亮（桌面左栏）、抽屉目录高亮、续读保存、回到顶部进度环、归档补漏，
 * 原先各挂一条 window scroll 监听、各带一个 rAF 去重标志。一次滚动要跑 4 个监听
 * 回调 + 4 次 rAF 调度，每个回调又各自读 pageYOffset 与 scrollHeight（后者强制布局）。
 *
 * 五条要钉住：
 *   A 详情页：window 上只有 1 条 scroll 监听（旧版 4 条），四个功能都进了同一个队列
 *   B 一次滚动只调度一次 rAF：滚动 30 次，rAF 调用 ≈ 30（旧版实测 90），快照一帧一份
 *   C 回调抛错不连坐：注册一个必抛的回调之后，其它回调照跑、错误进 __QB_ERR__
 *   D 没人注册就不挂监听：关掉回到顶部 + 空页 → window scroll 监听 0 条
 *   E 首访（还没有旧记录）也会保存位置，刷新后能回到原位 —— 这是 v7.48 顺手修的旧缺陷
 *
 * 另外单看续读保存的低频：滚动 30 帧只应落盘 1~2 次（450ms 节流），不是每帧一次。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

/* 8 节正文，每节 320px 高：滚起来有行程，总高过 1200px 才够「续读」的判据 */
const SECTIONS = Array.from({ length: 8 }, (_, i) =>
  '<h2 id="s' + (i + 1) + '">第 ' + (i + 1) + ' 节</h2>' +
  '<p>正文段落。</p><div style="height:320px"></div>').join('');

const BODY_A = `
<div id="top_nav"></div>
<div id="page_begin_html"><link rel="icon" href="https://images.cnblogs.com/other.ico"></div>
<div id="home">
  <div id="main">
    <div id="mainContent"><div class="forFlow">
      <div id="post_detail">
        <h1 class="postTitle">滚动调度测试文章</h1>
        <div id="cnblogs_post_body" class="postBody">${SECTIONS}</div>
        <div class="postDesc">posted @ 2026-11-26 19:00 测试</div>
      </div>
    </div></div>
    <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
      <div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告正文</p></div></div>
      <div id="blog-sidecolumn"><div class="cat-item">分类</div></div>
    </div></div></div>
  </div>
</div>
<div id="footer"><a href="https://www.cnblogs.com/">博客园</a></div>`;

const PAGE_A = `<!doctype html><html><head><meta charset="utf-8">
<title>滚动调度测试 - 博客园</title><style>${FIELD}</style></head><body>${HEAD}${BODY_A}</body></html>`;

/* 空页：没有正文、没有文章列表、侧栏也空 —— 目录 / 续读 / 归档都不会注册；
   再把回到顶部关掉，队列应当一个回调都没有，也就没有 scroll 监听。
   注意不能借页首那段 HTML：它自己的 LS_CONFIG 会盖掉这里的配置，
   所以这里直接引 bundle，配置脚本放在它前面、DOM 末尾（解析已完，boot 立刻跑）。 */
const PAGE_D = `<!doctype html><html><head><meta charset="utf-8">
<title>空页 - 博客园</title><style>${FIELD}</style></head><body>
<div id="top_nav"></div>
<div id="home"><div id="main">
  <div id="mainContent"></div>
  <div id="sideBar"><div id="sideBarMain"></div></div>
</div></div>
<div id="footer"></div>
<script>window.LS_CONFIG = { backToTop: false, archive: false, dark: 'off' };</script>
<script src="https://cdn.jsdelivr.net/gh/zsy0216/cnblogs-document-theme@master/dist/document-theme.js"></script>
</body></html>`;

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

/* 探针：window 级 scroll/resize 监听数、rAF 调用数、qb-pos 落盘次数 */
function probes() {
  /* 浏览器自己也会在 reload 后恢复滚动位置，那会把 restore() 里的「y > 120 就不抢」
     提前触发，测到的就不是主题的恢复了。统一交给脚本管 */
  try { history.scrollRestoration = 'manual'; } catch (e) {}

  var F = (window.__scr = {
    scrollWin: 0, resizeWin: 0, raf: 0, posWrites: 0,
    flushes: 0, lastY: -1, lastMax: -1, lastP: -1
  });

  var ael = window.addEventListener;
  window.addEventListener = function (type, fn, opt) {
    if (type === 'scroll') F.scrollWin += 1;
    if (type === 'resize') F.resizeWin += 1;
    return ael.call(this, type, fn, opt);
  };

  var raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) { F.raf += 1; return raf.call(window, cb); };

  var set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (String(k).indexOf('qb-pos:') === 0) F.posWrites += 1;
    return set.call(this, k, v);
  };

  /* 排在队尾，因此它的执行次数就是「调度器跑了多少帧」，且拿得到同一份快照 */
  window.__scrProbe = function () {
    window.__QB_SCROLL__.add(function (s) {
      F.flushes += 1;
      F.lastY = s.y;
      F.lastMax = s.max;
      F.lastP = s.p;
    }, 'probe');
  };
}

async function open(browser, { body, url, config }) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
  await p.addInitScript(probes);
  const html = config ? body.replace('</head>', '<script>' + config + '</script></head>') : body;
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) {
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(500);
  return { ctx, p, errs };
}

/* 滚动 steps 次、每次隔一帧多一点；返回这段时间里 rAF 与 flush 的增量 */
async function wheel(p, steps, px) {
  const before = await p.evaluate(() => ({
    raf: window.__scr.raf, flushes: window.__scr.flushes, y: window.pageYOffset,
  }));
  await p.evaluate(async ({ steps, px }) => {
    /* 用 setTimeout 等帧，别用 rAF —— 探针自身调 rAF 会把计数搅浑 */
    const wait = () => new Promise((r) => setTimeout(r, 17));
    for (let i = 0; i < steps; i++) { window.scrollBy(0, px); await wait(); }
  }, { steps, px });
  await p.waitForTimeout(150);
  const after = await p.evaluate(() => ({
    raf: window.__scr.raf, flushes: window.__scr.flushes, y: window.pageYOffset,
  }));
  return {
    raf: after.raf - before.raf,
    flushes: after.flushes - before.flushes,
    from: before.y,
    to: after.y,
    steps: steps,
  };
}

(async () => {
  const browser = await chromium.launch();

  /* ---------- A. 详情页：只有一条 window scroll 监听 ---------- */
  console.log('[A] 详情页：四个功能合成一条 scroll 监听');
  const { ctx, p, errs } = await open(browser, {
    body: PAGE_A,
    url: 'https://www.cnblogs.com/zhangshuaiyin/p/scroll.html',
  });

  {
    const st = await p.evaluate(() => ({
      scrollWin: window.__scr.scrollWin,
      names: (window.__QB_SCROLL__ && window.__QB_SCROLL__.names) || [],
      hasTop: !!document.getElementById('qb-top'),
      tocLinks: document.querySelectorAll('#qb-left .qb-toc-list a').length,
    }));
    ck('window 上只有 1 条 scroll 监听（实测 ' + st.scrollWin + '，旧版 4）', st.scrollWin === 1, st.scrollWin);
    ck('队列里 4 个回调：' + st.names.join(' / '),
      st.names.slice().sort().join(',') === 'resume,toc,toc-drawer,top', st.names);
    ck('目录已生成（' + st.tocLinks + ' 个链接）', st.tocLinks >= 8, st.tocLinks);
    ck('回到顶部按钮已生成', st.hasTop, st.hasTop);
  }

  /* ---------- B. 一次滚动只调度一次 rAF ---------- */
  console.log('\n[B] 滚动 30 次：rAF ≈ 30（旧版 ≈ 120），快照一帧一份');
  await p.evaluate(() => window.__scrProbe());
  const sc = await wheel(p, 30, 60);
  {
    ck('滚起来了（' + sc.from + ' → ' + sc.to + '）', sc.to > sc.from + 1200, sc);
    ck('rAF 调用 ' + sc.raf + ' ≤ 38（每帧一次；旧版四份监听各排各的，实测 90）', sc.raf <= 38, sc.raf);
    ck('回调执行次数 ' + sc.flushes + ' 与 rAF 同量级（不重复跑）',
      sc.flushes <= sc.raf && sc.flushes >= sc.steps * 0.6, sc);
    const s = await p.evaluate(() => ({
      y: window.__scr.lastY, max: window.__scr.lastMax, p: window.__scr.lastP,
      real: window.pageYOffset,
      ring: parseFloat(document.querySelector('.qb-top-ring-fg').style.strokeDashoffset),
      on: (document.querySelector('#qb-left .qb-toc-list a.on') || {}).textContent || '',
      topShown: document.getElementById('qb-top').classList.contains('show'),
    }));
    ck('快照 y 跟得上实际滚动位置（' + s.y + ' vs ' + s.real + '）', Math.abs(s.y - s.real) <= 4, s);
    ck('快照 max / p 有效（max ' + s.max + '，p ' + s.p.toFixed(3) + '）',
      s.max > 1000 && s.p > 0 && s.p <= 1, s);
    ck('进度环已按比例填充（dashoffset ' + s.ring + '）', s.ring >= 0 && s.ring < 125, s.ring);
    ck('目录高亮已跟着走（当前：' + s.on + '）', !!s.on, s.on);
    ck('回到顶部按钮已出现', s.topShown, s.topShown);

    /* 续读保存：450ms 节流，30 帧不该落盘 30 次 */
    await p.waitForTimeout(700);
    const w = await p.evaluate(() => ({
      writes: window.__scr.posWrites,
      saved: !!localStorage.getItem('qb-pos:' + location.pathname),
    }));
    ck('续读位置已记录', w.saved, w.saved);
    ck('落盘次数 ' + w.writes + ' ≤ 3（450ms 节流，不是每帧一次）', w.writes >= 1 && w.writes <= 3, w.writes);
  }

  /* ---------- C. 单个回调抛错不连坐 ---------- */
  console.log('\n[C] 一个回调抛错：其余照跑，错误进 __QB_ERR__');
  {
    const before = await p.evaluate(() => ({
      ring: parseFloat(document.querySelector('.qb-top-ring-fg').style.strokeDashoffset),
      flushes: window.__scr.flushes,
    }));
    await p.evaluate(() => {
      window.__QB_SCROLL__.add(function () { throw new Error('boom'); }, 'boom');
    });
    /* 一路滚回顶部：C 段要同时看「按钮收起」 */
    const sc2 = await wheel(p, 14, -160);
    const after = await p.evaluate(() => ({
      ring: parseFloat(document.querySelector('.qb-top-ring-fg').style.strokeDashoffset),
      flushes: window.__scr.flushes,
      errs: window.__QB_ERR__ || [],
      topShown: document.getElementById('qb-top').classList.contains('show'),
    }));
    ck('抛错被记进 __QB_ERR__（' + after.errs.join(',') + '）', after.errs.indexOf('boom') > -1, after.errs);
    ck('其它回调继续执行（flush ' + before.flushes + ' → ' + after.flushes + '）',
      sc2.flushes > 0 && after.flushes > before.flushes, after.flushes);
    ck('进度环仍在更新（' + before.ring + ' → ' + after.ring + '）', after.ring !== before.ring,
      [before.ring, after.ring]);
    ck('滚回 300px 以内后按钮收起', !after.topShown, after.topShown);
    ck('没有未捕获异常（pageerror）', errs.length === 0, errs);

    const one = await p.evaluate(() => window.__scr.scrollWin);
    ck('注入回调没有新增监听（仍是 ' + one + ' 条）', one === 1, one);
  }
  await ctx.close();

  /* ---------- D. 没人注册就不挂监听 ---------- */
  console.log('\n[D] 空页 + 关掉回到顶部：0 个回调，0 条监听');
  {
    const d = await open(browser, {
      body: PAGE_D,
      url: 'https://www.cnblogs.com/zhangshuaiyin/p/blank.html',
    });
    const st = await d.p.evaluate(() => ({
      scrollWin: window.__scr.scrollWin,
      list: (window.__QB_SCROLL__ && window.__QB_SCROLL__.list.length) || 0,
    }));
    ck('window 上没有 scroll 监听（' + st.scrollWin + '）', st.scrollWin === 0, st.scrollWin);
    ck('队列为空（' + st.list + '）', st.list === 0, st.list);
    ck('空页无未捕获异常', d.errs.length === 0, d.errs);
    await d.ctx.close();
  }

  /* ---------- E. 首访也保存：下次回来才恢复 ---------- */
  console.log('\n[E] 首访没有旧记录也照样记位置，刷新后能回到原位');
  {
    const e = await open(browser, {
      body: PAGE_A,
      url: 'https://www.cnblogs.com/zhangshuaiyin/p/scroll.html',
    });
    const fresh = await e.p.evaluate(() => localStorage.getItem('qb-pos:' + location.pathname));
    ck('新访客开始时没有记录', fresh === null, fresh);

    await wheel(e.p, 30, 60);
    await e.p.waitForTimeout(700);
    const saved = await e.p.evaluate(() => {
      try { return JSON.parse(localStorage.getItem('qb-pos:' + location.pathname) || 'null'); }
      catch (_) { return null; }
    });
    ck('首访滚过之后已写下位置（y=' + (saved && saved.d && saved.d.y) + '）', !!saved && !!saved.d && saved.d.y > 1200, saved);

    await e.p.reload({ waitUntil: 'load' });
    await e.p.waitForTimeout(900);
    const back = await e.p.evaluate(() => ({
      y: window.pageYOffset,
      toast: !!document.getElementById('qb-toast'),
    }));
    ck('刷新后回到上次位置（y=' + back.y + '）', back.y > 1000, back);
    ck('并给出可撤销的提示', back.toast, back.toast);
    const backWin = await e.p.evaluate(() => window.__scr.scrollWin);
    ck('恢复页仍是 1 条 scroll 监听', backWin === 1, backWin);
    await e.ctx.close();
  }

  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 滚动调度的五条路径全部通过');
  process.exit(bad ? 1 : 0);
})();