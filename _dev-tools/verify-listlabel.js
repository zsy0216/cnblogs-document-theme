/**
 * v7.75 专项验证：左栏面板标题按页面类型生成。
 *
 * 问题：分类总览页（/categories）的条目也是 .category-list-item，被 buildPostList
 * 当成文章收录，于是标题写「文章列表 7 篇」—— 7 个分类被标成 7 篇文章。
 * 读者会以为站里只有 7 篇。
 *
 * 钉住三件事：
 *   1) 分类总览页：标题「分类」、量词「个」
 *   2) 单分类文章列表：仍「文章列表 / 篇」（那确实是文章）
 *   3) 首页：仍「文章列表 / 篇」
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const SITE = 'https://www.cnblogs.com/zhangshuaiyin/';

const CATS_HTML = `<!doctype html><html><body><div class="forFlow">
<div class="category-list-item"><a href="${SITE}category/1348147.html">软件教程(9)</a></div>
<div class="category-list-item"><a href="${SITE}category/2540496.html">后端(34)</a></div>
</div></body></html>`;

/* 三种页面的公共外壳：左栏要 #main / #mainContent / #leftcontentcontainer 都在才建 */
function shell(inner, title) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>
<div id="page_begin_html"></div>
<div id="main">
  <div id="mainContent"><div class="forFlow">${inner}</div></div>
</div>
<div id="sideBar"><div id="sideBarMain">
  <div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告</p></div></div>
  <div id="leftcontentcontainer"></div>
</div></div>
</body></html>`;
}

/* 分类总览页：7 个分类 */
const PAGE_CATS = shell(`
<div class="category-block"><div class="category-block-list">
<div class="category-list-item"><a href="${SITE}category/1475104.html">Linux(3)</a></div>
<div class="category-list-item"><a href="${SITE}category/2051348.html">Web前端(9)</a></div>
<div class="category-list-item"><a href="${SITE}category/1475102.html">编程语言(3)</a></div>
<div class="category-list-item"><a href="${SITE}category/2540496.html">后端(34)</a></div>
<div class="category-list-item"><a href="${SITE}category/2542354.html">计算机网络(7)</a></div>
<div class="category-list-item"><a href="${SITE}category/1348147.html">软件教程(9)</a></div>
<div class="category-list-item"><a href="${SITE}category/2541174.html">英语(8)</a></div>
</div></div>`, '分类 - 我的博客 - 博客园');

/* 单分类页：9 篇文章 */
const PAGE_CAT_POSTS = shell(Array.from({ length: 9 }, (_, i) =>
  `<a class="entrylistItemTitle" href="${SITE}p/100${i}.html">第 ${i + 1} 篇文章</a>`).join(''), '软件教程 - 我的博客 - 博客园');

/* 首页：3 天 4 篇。注意选择器是 .day .postTitle a —— 标题元素本身含 <a> */
const PAGE_HOME = shell(`
<div class="day"><div class="dayTitle">2026-11-20</div>
  <div class="postTitle"><a href="${SITE}p/a.html">第一篇</a></div>
  <div class="postTitle"><a href="${SITE}p/b.html">第二篇</a></div></div>
<div class="day"><div class="dayTitle">2026-11-18</div>
  <div class="postTitle"><a href="${SITE}p/c.html">第三篇</a></div>
  <div class="postTitle"><a href="${SITE}p/d.html">第四篇</a></div></div>`, '我的博客 - 博客园');

let bad = 0;
function eq(label, got, want) {
  const ok = String(got) === String(want);
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}: ${JSON.stringify(got)}${ok ? '' : '  (期望 ' + JSON.stringify(want) + ')'}`);
}
function ck(label, ok) {
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}`);
}

async function open(browser, url, html) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
  await p.route('**/*', (route) => {
    const u = route.request().url();
    /* 主文档优先：分类总览用例的 URL 就是 /categories，先判子请求会把主文档也吞掉 */
    if (route.request().resourceType() === 'document') {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    }
    if (u.endsWith('/document-theme.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (/\/categories$/.test(u)) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: CATS_HTML });
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  await p.goto(url, { waitUntil: 'load' });
  await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
  await p.waitForTimeout(1800);
  const read = await p.evaluate(() => {
    const hd = document.querySelector('#qb-left .qb-panel-hd');
    return {
      panel: document.querySelectorAll('#qb-left .qb-panel').length,
      title: hd ? hd.querySelector('.qb-panel-title').textContent : null,
      count: hd ? (hd.querySelector('.qb-count') || {}).textContent : null,
      items: document.querySelectorAll('#qb-left .qb-toc-list li').length,
    };
  });
  return { ctx, read, errs };
}

(async () => {
  const browser = await chromium.launch();

  console.log('\n[1] 分类总览页：7 个分类');
  {
    const { ctx, read, errs } = await open(browser, SITE + 'categories', PAGE_CATS);
    eq('标题是「分类」不是「文章列表」', read.title, '分类');
    eq('量词是「个」不是「篇」', read.count, '7 个');
    eq('条目数与分类数一致', read.items, 7);
    eq('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  console.log('\n[2] 单分类页：9 篇文章');
  {
    const { ctx, read, errs } = await open(browser, SITE + 'category/1348147.html', PAGE_CAT_POSTS);
    eq('标题仍是「文章列表」', read.title, '文章列表');
    eq('量词仍是「篇」', read.count, '9 篇');
    eq('条目数', read.items, 9);
    eq('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  console.log('\n[3] 首页：4 篇文章');
  {
    const { ctx, read, errs } = await open(browser, SITE, PAGE_HOME);
    eq('标题「文章列表」', read.title, '文章列表');
    eq('量词「篇」', read.count, '4 篇');
    eq('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 条未通过` : '\n✓ 全部通过');
  process.exit(bad ? 1 : 0);
})();
