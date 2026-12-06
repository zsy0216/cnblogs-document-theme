/**
 * 页首加载器的双源逻辑，两份页首各测一遍。
 *
 * 现在有两份（gen-deploy.py 生成）：
 *   dist/paste/页首.html          通用版（发给别人）：主源 cdn、备源 fastly，两个都是 jsDelivr
 *   dist/author/页首-我的站.html  作者版：同上（v7.36 起不再用作者的 blog-static；单独放 author/）
 *
 * 每条链路都要真跑四种情况：
 *   A 主源正常   → 只发一个脚本请求，主题生效，不写失败记忆
 *   B 主源失效   → 先试主源再切备源，主题仍生效，写入失败记忆
 *   C 记忆生效   → 同 context 再进站，直接走备源，不再空等主源
 *   D 记忆过期   → 回到主源优先
 *
 * 做法：读真实的产物页首，把两个源地址换成测试域名，用 page.route 决定谁给内容、谁 abort。
 * 不依赖外网，也不改产物。正则取地址而不硬编码版本号 —— 版本随发版变化。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
/* 「页面定制 CSS 代码」字段：闸门就在这里面。测兜底放行必须让它真的生效 */
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

function lit(head, name) {
  /* 地址可能被 q() 包着（拼当天日期参数用），两种写法都要认 */
  const m = head.match(new RegExp("var " + name + " = (?:q\\()?'([^']+)'"));
  return m && m[1];
}

/* 把真实的源地址换成测试域名：q('…') 与 '…' 两种写法都替换 */
function swap(head, name, litText, newUrl) {
  head = head.replace("var " + name + " = q('" + litText + "')", "var " + name + " = '" + newUrl + "'");
  return head.replace("var " + name + " = '" + litText + "'", "var " + name + " = '" + newUrl + "'");
}

function makeCase(file, tag) {
  /* 作者版页首单独放 dist/author/，其余在 dist/paste/ */
  const dir = file === '页首-我的站.html' ? 'dist/author/' : 'dist/paste/';
  const head = fs.readFileSync(ROOT + dir + file, 'utf8');
  const mirrorLit = lit(head, 'MIRROR');
  const fallbackLit = lit(head, 'FALLBACK');
  if (!mirrorLit || !fallbackLit) {
    console.error('✗ ' + file + ' 里找不到 MIRROR / FALLBACK 字面量，加载器可能被改写了');
    process.exit(1);
  }
  const MIRROR = 'https://' + tag + '-main.test/bundle.js';
  const FALLBACK = 'https://' + tag + '-backup.test/bundle.js';
  const headHtml = swap(swap(head, 'MIRROR', mirrorLit, MIRROR), 'FALLBACK', fallbackLit, FALLBACK);
  const body = '<div id="main"><div id="post_detail"><h1 class="postTitle">测试</h1>'
    + '<div class="postBody"><h2>一、小节</h2><p>正文。</p></div></div></div>';
  const page = '<!doctype html><html><head><meta charset="utf-8"><title>loader</title></head><body>'
    + headHtml + body + '</body></html>';
  return { file, MIRROR, FALLBACK, page, head: headHtml, mirrorLit, fallbackLit };
}

/* 双源全死时用的假页：带「页面定制 CSS 代码」字段（闸门在里面）+ 被闸门藏的两个容器 */
function deadPage(C) {
  return '<!doctype html><html><head><meta charset="utf-8"><title>loader 全灭</title>'
    + '<style>' + FIELD + '</style></head><body>'
    + C.head
    + '<div id="top_nav"></div><div id="home">'
    + '<div id="main"><div id="post_detail"><h1 class="postTitle">测试</h1>'
    + '<div class="postBody"><h2>一、小节</h2><p>正文。</p></div></div></div>'
    + '</div><div id="footer"></div></body></html>';
}

async function open(ctx, C, mainOk) {
  const p = await ctx.newPage();
  const order = [];
  p.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(C.MIRROR)) order.push('main');
    else if (u.startsWith(C.FALLBACK)) order.push('backup');
  });
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(C.MIRROR)) {
      return mainOk
        ? route.fulfill({ contentType: 'application/javascript', body: BUNDLE })
        : route.abort('failed');
    }
    if (u.startsWith(C.FALLBACK)) {
      return mainOk
        ? route.abort('failed')                                   /* A 里不该被请求 */
        : route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    /* v7.68：样式表必须真的给一份 CSS。以前这里落到最后那个 HTML 分支，
       浏览器拿 HTML 当样式表解析 —— 旧的「link.sheet 存在即成功」判据照样放行，
       现在闸门认哨兵变量（--qb-css），拿到 HTML 永远读不到，会白等 3 秒。 */
    if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: C.page });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/fake.html', { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    nav: document.querySelectorAll('#qb-nav a').length,
    cls: document.documentElement.className,
    mem: localStorage.getItem('qb-src-fail'),
  }));
  return { p, order, nav: st.nav, cls: st.cls, mem: st.mem };
}

async function runCase(browser, file, tag) {
  const C = makeCase(file, tag);
  console.log('\n=== ' + file + ' ===');
  console.log('  主源 ' + C.mirrorLit);
  console.log('  备源 ' + C.fallbackLit);

  console.log('\n  [A] 主源正常');
  {
    const ctx = await browser.newContext();
    const r = await open(ctx, C, true);
    ck('只请求主源一个', JSON.stringify(r.order) === '["main"]', r.order);
    ck('主题生效（顶栏有链接）', r.nav >= 5, r.nav);
    ck('首帧闸门已放行（html.qb-ready）', /qb-ready/.test(r.cls), r.cls);
    ck('不写失败记忆', r.mem === null, r.mem);
    await ctx.close();
  }

  console.log('\n  [B] 主源失效 → 备源接管');
  {
    const ctx = await browser.newContext();
    const r = await open(ctx, C, false);
    ck('先试主源再走备源', JSON.stringify(r.order) === '["main","backup"]', r.order);
    ck('切备源后主题仍生效', r.nav >= 5, r.nav);
    ck('写入失败记忆（时间戳）', /^\d{10,}$/.test(r.mem || ''), r.mem);

    console.log('\n  [C] 失败记忆生效（同 context 再进一次）');
    const r2 = await open(ctx, C, false);
    ck('不再尝试主源', !r2.order.includes('main'), r2.order);
    ck('首个请求就是备源', r2.order[0] === 'backup', r2.order);
    ck('主题生效', r2.nav >= 5, r2.nav);

    console.log('\n  [D] 记忆过期后回到主源优先');
    await r2.p.evaluate(() => {
      localStorage.setItem('qb-src-fail', String(Date.now() - 3600000 - 1000));
    });
    const r3 = await open(ctx, C, false);
    ck('过期后重新试主源', r3.order[0] === 'main', r3.order);
    await ctx.close();
  }
}

/* [E] 双源全死：闸门只能靠纯 CSS 兜底放行 —— 不能把读者留在白屏。
   这一条钉的是「兜底时长」和「字段里的闸门真的生效」两件事。 */
async function gateCase(browser, file, tag) {
  const C = makeCase(file, tag);
  console.log('\n  [E] 主源 + 备源全 404 → 纯 CSS 兜底放行');
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    window.__visAt = null;
    (function tick() {
      var el = document.getElementById('home');
      if (el && window.__visAt == null && parseFloat(getComputedStyle(el).opacity) > 0.5) {
        window.__visAt = Math.round(performance.now());
        return;
      }
      if (window.__visAt == null) requestAnimationFrame(tick);
    })();
  });
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(C.MIRROR) || u.startsWith(C.FALLBACK)) return route.abort('failed');
    if (/jsdelivr\.net/.test(u)) {
      /* 样式照常给（真实安装里它和外链 js 是两个独立请求），
         js 与 v.json 一起挂 —— 这才是「脚本整包不可用」 */
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
      return route.abort('failed');
    }
    if (u.includes('images.cnblogs.com')) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: deadPage(C) });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/dead.html', { waitUntil: 'load' });
  await p.waitForTimeout(2000);
  const st = await p.evaluate(() => ({
    visAt: window.__visAt,
    ready: /qb-ready/.test(document.documentElement.className),
  }));
  ck('页面在 1.6s 内可见（' + st.visAt + 'ms）', st.visAt != null && st.visAt <= 1600, st.visAt);
  ck('确实没跑到脚本（无 qb-ready）', !st.ready, st.ready);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  await runCase(browser, '页首.html', 'generic');
  await runCase(browser, '页首-我的站.html', 'author');
  await gateCase(browser, '页首.html', 'generic');
  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 两份页首的双源加载全部通过');
  process.exit(bad ? 1 : 0);
})();
