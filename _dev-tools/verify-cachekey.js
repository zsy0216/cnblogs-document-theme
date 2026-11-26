/**
 * 跟随版页首的缓存键：v7.43 起按「内容版本」换，不按时间。
 *
 * 这条链路上的每一样东西都看不见（键是运行时拼的、探测是旁路的），只能真跑：
 *   A 首次进站       → 用 BOOT（贴这段时的版本）；探测一次，页面照常加载
 *   B 同会话刷新     → 键不变（本页不换样式），1 小时内不再探测
 *   C 同站新标签页   → 用探测到的新版本（换键只发生在会话之间）
 *   D 全新访客       → 从 BOOT 重新开始（localStorage 是空的）
 *
 * 为什么要 B 这一条：一旦有人把「探测到新版本就当场换样式」加回来，
 * 结果就是「新 CSS 配旧脚本」——比整页旧一个版本更难看。键必须是会话级常量。
 *
 * 做法：读真实产物页首，把 CDN 地址换成测试域名，用 page.route 记账 + 回内容。
 * 不依赖外网，也不改产物。BOOT 从产物里读，不硬编码版本号。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

const BOOT = (HEAD.match(/var BOOT = '([^']+)'/) || [])[1];
const NEWER = '9.99';                     // 探针要报的「新版本」

/* 把产物里的 CDN 地址整体搬到测试域名下，路径保持不变 */
function page() {
  return HEAD.replace(/https:\/\/(?:cdn|fastly)\.jsdelivr\.net\/gh\/[^/]+\/[^/]+\/[\w.-]+/g,
    (u) => u.replace(/https:\/\/(?:cdn|fastly)\.jsdelivr\.net/, 'https://t.test'));
}

/* 开一个新页面；hits 由调用方给，方便「刷新同一页」时接着记账 */
async function view(ctx, hits) {
  const p = await ctx.newPage();
  await p.route('**/*', (route) => {
    const req = route.request();
    const u = req.url();
    /* 导航请求给页面本身（它也在 t.test 下，别被下面的资源分支截走） */
    if (!req.isNavigationRequest() && u.indexOf('https://t.test/') === 0) {
      hits.push(u);
      if (/\/v\.json/.test(u)) {
        return route.fulfill({ contentType: 'application/json', body: '{"v":"' + NEWER + '"}' });
      }
      if (/\.css/.test(u)) return route.fulfill({ contentType: 'text/css', body: '/*x*/' });
      return route.fulfill({ contentType: 'application/javascript', body: '/*stub*/' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8',
                           body: '<!doctype html><html><head><meta charset="utf-8"></head><body>'
                                 + page() + '</body></html>' });
  });
  await p.goto('https://t.test/p/1.html', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  return p;
}

const key = (u) => (u.match(/[?&]v=([^&]*)/) || [])[1];
function read(hits) {
  return {
    css: hits.filter((u) => /\.css/.test(u)).map(key),
    js: hits.filter((u) => /document-theme\.js/.test(u)).map(key),
    probe: hits.filter((u) => /v\.json/.test(u)).length,
    d: hits.filter((u) => /[?&]d=/.test(u)).length,
    proberaw: hits.filter((u) => /v\.json/.test(u)),
  };
}

(async () => {
  const browser = await chromium.launch();
  console.log('\nBOOT = ' + BOOT + '，探针会报 ' + NEWER);

  const ctx = await browser.newContext();

  /* ---------- A. 首次进站 ---------- */
  console.log('\n[A] 首次进站');
  let hits = [];
  const p = await view(ctx, hits);
  const a = read(hits);
  ck('样式用 BOOT 当键', JSON.stringify(a.css) === JSON.stringify([BOOT]), a.css);
  ck('脚本用同一个键', JSON.stringify(a.js) === JSON.stringify([BOOT]), a.js);
  ck('没有残留时间戳参数', a.d === 0, a.d);
  ck('探测了一次', a.probe === 1, a.probe);
  ck('探测打的是 dist/v.json', /\/dist\/v\.json$/.test(a.proberaw[0] || ''), a.proberaw);
  ck('探测不带键（它自己就是版本的来源）', !/\?/.test(a.proberaw[0] || '?'), a.proberaw);

  /* ---------- B. 同会话刷新 ---------- */
  console.log('\n[B] 同会话刷新（sessionStorage 还在）');
  hits = [];
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  /* 刷新时资源多半直接命中浏览器缓存、不发请求，所以看 DOM 里定下来的地址 */
  const dom = await p.evaluate(() => {
    var l = document.getElementById('qb-theme-css');
    var s = [].map.call(document.querySelectorAll('script[src]'), function (e) { return e.src; });
    return { href: l ? l.href : '', src: s, sess: sessionStorage.getItem('qb-sess') };
  });
  ck('刷新后键仍是 BOOT（本页不换样式）',
     dom.href.indexOf('?v=' + BOOT) > 0 && /v=([^&]*)/.test(dom.src[0] || '')
     && (dom.src[0].match(/v=([^&]*)/) || [])[1] === BOOT, dom);
  ck('会话锁仍是 BOOT', dom.sess === BOOT, dom.sess);
  ck('1 小时内不重复探测', hits.filter((u) => /v\.json/.test(u)).length === 0,
     hits.filter((u) => /v\.json/.test(u)));

  /* ---------- C. 同站新标签页 = 新会话 ---------- */
  console.log('\n[C] 同站新标签页（新会话，localStorage 里已是 ' + NEWER + '）');
  hits = [];
  const c = read(await view(ctx, hits).then(() => hits));
  ck('换成探测到的版本', JSON.stringify(c.css) === JSON.stringify([NEWER]), c.css);
  ck('脚本同键（样式与脚本不脱节）', JSON.stringify(c.js) === JSON.stringify([NEWER]), c.js);
  ck('新会话里不必再探测', c.probe === 0, c.probe);

  /* ---------- D. 全新访客 ---------- */
  console.log('\n[D] 全新访客（空 localStorage）');
  const ctx2 = await browser.newContext();
  hits = [];
  await view(ctx2, hits);
  const d = read(hits);
  ck('回到 BOOT 起步', JSON.stringify(d.css) === JSON.stringify([BOOT]), d.css);
  ck('照常探测一次', d.probe === 1, d.probe);
  await ctx2.close();

  await ctx.close();
  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 缓存键全部通过');
  process.exit(bad ? 1 : 0);
})();
