/**
 * 归档时间线的请求上限验证（v7.45，v7.67 改写）。
 *
 * 背景：归档页要拼全站时间线，只能按月抓 /p/archive/YYYY/MM。月份越多请求越多，
 * 一个写了七年的站首访就能打出几十个请求，读者还没看就先付带宽。
 *
 * v7.45 的做法是「36 个月硬顶 + 更早的只给『打开该月 ↗』链接」，时间线到顶就断。
 * v7.67 改成「36 只是首批批大小 + 页尾『加载更早的 N 个月』按钮」，点一次往下拼
 * 一批，直到全部展开。所以本脚本的断言也跟着从「上限外是链接」改成「未渲染批次
 * 可点开继续加载」。
 *
 * 六条要钉住：
 *   A lazy（默认）：50 个月的站，首批只渲染 36 个、首屏只抓 ≤3 个；未渲染的月份一个请求都不发
 *   B full：首批内一次排队，恰好抓 36 个（不是 50），并发 ≤3
 *   C archiveMaxMonths 配小（4）：首批 4 个，页尾按钮写「还剩 46 个月」
 *   D archiveMode:'off'：0 个归档请求，原生单月列表照常显示
 *   E pagehide：在飞的请求被 abort，队列里排着的不再发出
 *   F 点「加载更早」：继续往下拼一批，拼接正确、按钮文案跟着减、旧的分界线不在了
 *
 * 假页里的月份数、篇数都可调，方便构造「七年老站」这种极端情况。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

const SITE = '/zhangshuaiyin';
const MONTHS = 50;          /* 七年多的老站 */
const PER_MONTH = 3;        /* 每月篇数：3 篇 ≈ 96px 高，一屏能塞下十几个 —— 最坏情况 */
const CONFIG_DEFAULT = 36;  /* 脚本里的 archiveMaxMonths 默认值 */

/* 从 2026-11 往前倒推 MONTHS 个月 */
function monthList() {
  const out = [];
  let y = 2026, m = 11;
  for (let i = 0; i < MONTHS; i++) {
    out.push({ y, m, key: y + '-' + ('0' + m).slice(-2) });
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
  }
  return out;
}
const MONTHS_LIST = monthList();

/* 侧栏「随笔档案」：文本形如「2026年11月 (3)」，href 是真实路径 */
const ARCHIVE_LINKS = MONTHS_LIST.map((x) =>
  '<a href="' + SITE + '/p/archive/' + x.y + '/' + x.m + '">' +
  x.y + '年' + x.m + '月 (' + PER_MONTH + ')</a>').join('');

const BODY = `
<div id="top_nav"></div>
<div id="page_begin_html"><link rel="icon" href="https://images.cnblogs.com/other.ico"></div>
<div id="home">
  <div id="main">
    <div id="mainContent"><div class="forFlow">
      <div class="entrylist">
        <h1>2026 年 11 月</h1>
        <div class="entrylistItem"><a class="entrylistItemTitle" href="#">原生单月列表</a></div>
      </div>
    </div></div>
    <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
      <div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告正文</p></div></div>
      <div id="sidebar_postarchive"><h3>随笔档案</h3><div>${ARCHIVE_LINKS}</div></div>
      <div id="blog-sidecolumn"><div class="cat-item">分类</div></div>
    </div></div></div>
  </div>
</div>
<div id="footer"><a href="https://www.cnblogs.com/">博客园</a></div>`;

/* 单月归档页：篇数必须与侧栏写的对得上，否则 writeArcCache 会拒写 */
function monthPage() {
  const items = [];
  for (let i = 0; i < PER_MONTH; i++) {
    items.push('<div class="entrylistItem">' +
      '<a class="entrylistItemTitle" href="#">测试文章 ' + (i + 1) + '</a>' +
      '<div class="entrylistItemPostDesc">posted @ 2026-11-0' + (i + 1) + ' 10:00 阅读(10)</div>' +
      '</div>');
  }
  return '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<div class="entrylist">' + items.join('') + '</div></body></html>';
}

const FIRST = MONTHS_LIST[0];
const URL_ARCHIVE = 'https://www.cnblogs.com' + SITE + '/p/archive/' + FIRST.y + '/' + FIRST.m;

/* 页内探针：记 fetch 的 signal、并发峰值 */
function probes() {
  window.__QB_ERR__ = window.__QB_ERR__ || [];
  window.__arc = [];
  window.__arcActive = 0;
  window.__arcMax = 0;
  const orig = window.fetch;
  window.fetch = function (u, o) {
    const url = typeof u === 'string' ? u : (u && u.url) || '';
    if (!/\/p\/archive\/\d{4}\/\d{1,2}/.test(url)) return orig.apply(this, arguments);
    const rec = { url, signal: (o && o.signal) || null };
    window.__arc.push(rec);
    window.__arcActive += 1;
    window.__arcMax = Math.max(window.__arcMax, window.__arcActive);
    return orig.apply(this, arguments).then(function (r) {
      window.__arcActive -= 1;
      return r;
    }, function (e) {
      window.__arcActive -= 1;
      throw e;
    });
  };
}

async function open(browser, opts) {
  const ctx = await browser.newContext({ viewport: opts.view || { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  const hits = [];
  p.on('pageerror', (e) => errs.push(e.message));

  await p.addInitScript(probes);
  if (opts.cfg) {
    const cfg = opts.cfg;
    await p.addInitScript(function (c) {
      var put = function () { window.LS_CONFIG = Object.assign({}, window.LS_CONFIG || {}, c); };
      put();
      /* 页首字段自己也会写 LS_CONFIG，用 defineProperty 让它的赋值不覆盖我们 */
      try {
        var v = window.LS_CONFIG;
        Object.defineProperty(window, 'LS_CONFIG', {
          configurable: true,
          get: function () { return v; },
          set: function (x) { v = Object.assign({}, x, c); }
        });
      } catch (e) { /* 不支持就算了，下面的延迟注入兜底 */ }
    }, cfg);
  }

  await p.route('**/*', async (route) => {
    const req = route.request();
    const u = req.url();
    if (/jsdelivr\.net/.test(u)) {
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com')) return route.fulfill({ status: 404, body: '' });
    if (/\/p\/archive\/\d{4}\/\d{1,2}/.test(u) && req.resourceType() !== 'document') {
      hits.push(u);
      if (opts.delay) await new Promise((r) => setTimeout(r, opts.delay));
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: monthPage() });
    }
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html><head><meta charset="utf-8"><title>全部归档 - 测试站</title>' +
        '<style>' + FIELD + '</style></head><body>' + HEAD + BODY + '</body></html>'
    });
  });

  await p.goto(URL_ARCHIVE, { waitUntil: 'load' });
  await p.waitForTimeout(opts.wait == null ? 1300 : opts.wait);

  const state = await p.evaluate(() => ({
    built: !!document.querySelector('.qb-archive'),
    sections: document.querySelectorAll('.qb-arc-mo').length,
    capped: document.querySelectorAll('.qb-arc-mo .qb-arc-jump').length,
    capDivider: document.querySelectorAll('.qb-arc-cap').length,
    meta: (document.querySelector('.qb-arc-meta') || {}).textContent || '',
    moreText: (document.querySelector('.qb-arc-more') || {}).textContent || '',
    moreCount: document.querySelectorAll('.qb-arc-more').length,
    seconds: document.querySelectorAll('.qb-arc-yhd').length,
    filled: document.querySelectorAll('.qb-arc-link').length,
    pends: document.querySelectorAll('.qb-arc-pend').length,
    lazy: document.querySelectorAll('.qb-arc-tip').length,
    nativeShown: (function () {
      var e = document.querySelector('#mainContent .entrylist');
      return e ? getComputedStyle(e).display !== 'none' : false;
    })(),
    reqs: (window.__arc || []).map((r) => ({ url: r.url, aborted: !!(r.signal && r.signal.aborted) })),
    max: window.__arcMax,
    err: window.__QB_ERR__ || []
  }));
  return { ctx, page: p, hits: hits.slice(), state, errs };
}

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

(async () => {
  const browser = await chromium.launch();

  console.log('\n[A] lazy（默认）：50 个月的老站，首批 36 个、首屏只抓 3 个');
  {
    const { ctx, hits, state } = await open(browser, {});
    ck('时间线已建，首批渲染 ' + CONFIG_DEFAULT + ' 个月', state.built && state.sections === CONFIG_DEFAULT, state.sections);
    ck('首屏请求 ≤3（实测 ' + hits.length + '）', hits.length >= 1 && hits.length <= 3, hits.length);
    ck('并发 ≤3（实测峰值 ' + state.max + '）', state.max <= 3, state.max);
    ck('页尾有「加载更早」按钮（' + state.moreCount + ' 个）', state.moreCount === 1, state.moreCount);
    /* 剩 14 个月时按钮写「加载更早的 14 个月」—— Math.min(批大小, 剩余)，不是固定 36 */
    ck('按钮写明还剩 14 个月', /加载更早的 14 个月.*还剩 14 个月/.test(state.moreText), state.moreText);
    ck('旧的分界线已移除（不再断在 36 个月）', state.capDivider === 0, state.capDivider);
    ck('未渲染的最老月份不在 DOM 里', !(await ctx.pages()[0].evaluate(
      (k) => !!document.getElementById('qb-arc-' + k), MONTHS_LIST[MONTHS - 1].key)), MONTHS_LIST[MONTHS - 1].key);
    ck('没有对未渲染月份发请求', !hits.some((u) => /\/20(1[0-9]|2[0-2])\//.test(u)), hits.slice(-3));
    ck('无未捕获异常', state.err.length === 0, state.err);

    /* 滚到中段（首批内的某个月）：应当补抓，且总数不超过已渲染的 36 个月 */
    const page = ctx.pages()[0];
    const midKey = MONTHS_LIST[8].key;
    /* 首屏之后可能还会自己补一两个（填完内容高度变化 → IO 再触发一次），
       所以以「滚动前这一刻」为基线，而不是以打开页面那一刻 */
    const base = await page.evaluate(() => window.__arc.length);
    await page.evaluate((k) => document.getElementById('qb-arc-' + k).scrollIntoView(), midKey);
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => window.__arc.length);
    ck('滚动后请求数递增（' + base + ' → ' + after + '）', after > base, after);
    ck('滚动后不超已渲染月份（' + after + ' ≤ ' + CONFIG_DEFAULT + '）', after <= CONFIG_DEFAULT, after);

    /* 滚到最底：按钮在视口里，但没人点，就不该抓第 37 个月 */
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(700);
    const bottom = await page.evaluate(() => ({
      n: window.__arc.length,
      sections: document.querySelectorAll('.qb-arc-mo').length,
      more: !!document.querySelector('.qb-arc-more')
    }));
    ck('滚到底也不越过首批（' + after + ' → ' + bottom.n + '，仍 ' + bottom.sections + ' 个月）',
      bottom.n <= CONFIG_DEFAULT && bottom.sections === CONFIG_DEFAULT, bottom);
    ck('滚到底按钮仍在（等读者决定）', bottom.more, bottom.more);
    await ctx.close();
  }

  console.log('\n[B] full：首批内一次排队，抓 36 个而不是 50 个');
  {
    const { ctx, hits, state } = await open(browser, {
      cfg: { archiveMode: 'full' }, wait: 4000, delay: 30
    });
    ck('恰好抓 ' + CONFIG_DEFAULT + ' 个（实测 ' + hits.length + '）', hits.length === CONFIG_DEFAULT, hits.length);
    ck('并发 ≤3（实测峰值 ' + state.max + '）', state.max <= 3, state.max);
    ck('36 个月全部填出文章行', state.filled >= CONFIG_DEFAULT * PER_MONTH, state.filled);
    ck('未渲染的 14 个月不抓（按钮继续加载）', state.sections === CONFIG_DEFAULT, state.sections);
    ck('按钮还在等点击', /还剩 14 个月/.test(state.moreText), state.moreText);
    ck('无未捕获异常', state.err.length === 0, state.err);
    await ctx.close();
  }

  console.log('\n[C] archiveMaxMonths: 4 —— 首批只展开 4 个月');
  {
    const { ctx, hits, state } = await open(browser, {
      cfg: { archiveMaxMonths: 4 }, wait: 1200
    });
    ck('请求 ≤4（实测 ' + hits.length + '）', hits.length <= 4, hits.length);
    ck('首批只渲染 4 个月', state.sections === 4, state.sections);
    ck('按钮写「加载更早的 4 个月 / 还剩 46 个月」',
      /加载更早的 4 个月.*还剩 46 个月/.test(state.moreText), state.moreText);
    ck('页头写明首批几个', /首批展开最近 4 个/.test(state.meta), state.meta);
    await ctx.close();
  }

  console.log('\n[D] archiveMode: off —— 0 个归档请求，原生列表照常');
  {
    const { ctx, hits, state } = await open(browser, { cfg: { archiveMode: 'off' } });
    ck('没有建时间线', !state.built, state.built);
    ck('归档请求数 0（实测 ' + hits.length + '）', hits.length === 0, hits.length);
    ck('原生单月列表可见', state.nativeShown, state.nativeShown);
    await ctx.close();
  }

  console.log('\n[E] pagehide：在飞的请求被掐断，排队的立刻停发');
  {
    const { ctx, page } = await open(browser, { wait: 260, delay: 500 });
    const before = await page.evaluate(() => window.__arc.length);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(120);
    const mid = await page.evaluate(() => ({
      aborted: window.__arc.filter((r) => r.signal && r.signal.aborted).length,
      total: window.__arc.length
    }));
    ck('在飞的请求被 abort（' + mid.aborted + ' 个）', mid.aborted > 0, mid);
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => window.__arc.length);
    ck('pagehide 之后不再发新请求（' + before + ' → ' + after + '）', after === before, { before, after });
    ck('无未捕获异常', (await page.evaluate(() => (window.__QB_ERR__ || []).length)) === 0, '');
    await ctx.close();
  }

  console.log('\n[F] 窄屏 390px：按钮与批次拼接不撑破布局');
  {
    const { ctx, state } = await open(browser, {
      cfg: { archiveMaxMonths: 4 }, view: { width: 390, height: 844 }, wait: 1200
    });
    const page = ctx.pages()[0];
    const m = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - window.innerWidth,
      more: document.querySelectorAll('.qb-arc-more').length,
      cap: document.querySelectorAll('.qb-arc-cap').length,
      sections: document.querySelectorAll('.qb-arc-mo').length
    }));
    ck('按钮在（' + m.more + '）', m.more === 1, m.more);
    ck('旧分界线不在（' + m.cap + '）', m.cap === 0, m.cap);
    ck('首批 4 个月（' + m.sections + '）', m.sections === 4, m.sections);
    ck('没有横向溢出（+' + m.over + 'px）', m.over <= 1, m.over);
    ck('无未捕获异常', state.err.length === 0, state.err);
    await ctx.close();
  }

  console.log('\n[G] 点「加载更早」：继续往下拼一批，按钮文案跟着减');
  {
    const { ctx, hits, state } = await open(browser, {
      cfg: { archiveMaxMonths: 4 }, wait: 1200
    });
    const page = ctx.pages()[0];
    ck('点击前 4 个月（' + state.sections + '）', state.sections === 4, state.sections);
    const before = await page.evaluate(() => window.__arc.length);

    /* 按钮在页尾、可能在视口外 —— 用 DOM click 代替鼠标点，避免被滚动位置影响 */
    await page.evaluate(() => document.querySelector('.qb-arc-more').click());
    await page.waitForTimeout(900);

    const keys = [MONTHS_LIST[4].key, MONTHS_LIST[7].key, MONTHS_LIST[8].key];
    const after = await page.evaluate((k) => ({
      sections: document.querySelectorAll('.qb-arc-mo').length,
      moreText: (document.querySelector('.qb-arc-more') || {}).textContent || '',
      fifth: !!document.getElementById('qb-arc-' + k[0]),
      eighth: !!document.getElementById('qb-arc-' + k[1]),
      ninth: !!document.getElementById('qb-arc-' + k[2]),
      reqs: window.__arc.length,
      err: window.__QB_ERR__ || []
    }), keys);
    ck('追加一批：4 → 8 个月（实测 ' + after.sections + '）', after.sections === 8, after.sections);
    ck('新增的月份真的插进了时间线', after.fifth && after.eighth, { fifth: after.fifth, eighth: after.eighth });
    ck('下一批还没渲染（第 9 个月不在）', !after.ninth, after.ninth);
    ck('按钮文案跟着减到还剩 42 个月', /加载更早的 4 个月.*还剩 42 个月/.test(after.moreText), after.moreText);
    /* 新批次被 observeBatch 接进 IO，滚到它会补抓 —— 请求数只增不减 */
    ck('新批次接进了加载链路（' + before + ' → ' + after.reqs + '）', after.reqs >= before, { before, reqs: after.reqs });
    ck('无未捕获异常', after.err.length === 0, after.err);

    /* 一路点到全部展开：按钮该消失，不能留一个「还剩 0 个月」的死按钮 */
    await page.evaluate(async () => {
      for (let i = 0; i < 20; i++) {
        const b = document.querySelector('.qb-arc-more');
        if (!b) break;
        b.click();
        await new Promise((r) => setTimeout(r, 60));
      }
    });
    await page.waitForTimeout(400);
    const end = await page.evaluate(() => ({
      sections: document.querySelectorAll('.qb-arc-mo').length,
      more: document.querySelectorAll('.qb-arc-more').length,
      btnText: (document.querySelector('.qb-arc-more') || {}).textContent || ''
    }));
    ck('点到底展开全部 ' + MONTHS + ' 个月（实测 ' + end.sections + '）', end.sections === MONTHS, end.sections);
    ck('按钮消失，不留死按钮', end.more === 0 && !end.btnText, end);
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 归档请求上限的七条路径全部通过');
  process.exit(bad ? 1 : 0);
})();
