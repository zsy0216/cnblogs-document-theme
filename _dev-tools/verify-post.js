/**
 * v7.20 专项验证：主题色选择 / 阅读时长 / 标题锚点 / 文末版权。
 *
 * 用真实详情页的 DOM 结构造一份假页（.post > h1.postTitle + .postBody > #cnblogs_post_body + .postDesc），
 * 只替换正文内容，其余结构照抄线上，避免「测试页对了、线上不对」。
 *
 * 重点断言的四个坑：
 *   1) 锚点里不能有文本，否则目录每条后面多一个 #
 *   2) 版权块不能算进字数
 *   3) 重复调用不能出现两块版权 / 两个阅读时长（boot 与 DCL 各跑一次）
 *   4) 主题色必须在首帧前生效，且「默认」项不能盖掉 LS_CONFIG.accent
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
/* 真实样式表：默认「不塞进页面」（这些用例只关心脚本行为）。
   cssInBody 的用例把它放到 body 末尾，复现线上「样式在 body、脚本注入的变量在 head」的顺序。 */
const THEME_CSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');

const PARA = '这是一段用来凑字数的正文，讨论的是 ArrayList 的扩容与随机访问。'.repeat(12);
const CODE = ['public class A {', '    int n = 1;', '}'].join('\n');

/* v7.75：园方上下篇的真实写法（箭头本身也是链接，方向只能看链接前面的文本节点） */
const NATIVE_NAV = `<div id="post_next_prev"><a class="p_n_p_prefix" href="https://www.cnblogs.com/zhangshuaiyin/p/prev.html">« </a> 上一篇： <a href="https://www.cnblogs.com/zhangshuaiyin/p/prev.html" title="发布于 2021-07-20 10:00">上一篇的标题</a><br/><a class="p_n_p_prefix" href="https://www.cnblogs.com/zhangshuaiyin/p/next.html">» </a> 下一篇： <a href="https://www.cnblogs.com/zhangshuaiyin/p/next.html" title="发布于 2021-07-25 10:00">下一篇的标题</a></div>`;

/* 分类总览页：侧栏名单与筛选条都从 .category-list-item 解析 */
const CATS_PAGE = `<!doctype html><html><body><div id="mainContent">
<div class="category-block"><ul class="category-link-list">
<li class="category-list-item"><a href="https://www.cnblogs.com/zhangshuaiyin/category/1348147.html">软件教程(9)</a></li>
<li class="category-list-item"><a href="https://www.cnblogs.com/zhangshuaiyin/category/2540496.html">后端(34)</a></li>
</ul></div></div></body></html>`;

/* 单分类文章列表：按发布时间倒序，当前文章排在第二条 */
const CAT_ARTICLES = `<!doctype html><html><body><div id="mainContent">
<div class="entrylist">
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/newer.html">更新的一篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/fake.html">ArrayList 深入浅出</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older1.html">更早的一篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older2.html">更早的另一篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older3.html">更早的第三篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older4.html">更早的第四篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older5.html">更早的第五篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older6.html">更早的第六篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older7.html">更早的第七篇</a>
</div></div></body></html>`;

/* v7.78：小分类（只有 4 篇，去掉当前与上下篇后只剩 1 条）—— 这种情况不建推荐块。 */
const CAT_ARTICLES_SMALL = `<!doctype html><html><body><div id="mainContent">
<div class="entrylist">
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/newer.html">更新的一篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/fake.html">ArrayList 深入浅出</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older1.html">更早的一篇</a>
<a class="entrylistItemTitle" href="https://www.cnblogs.com/zhangshuaiyin/p/older2.html">更早的另一篇</a>
</div></div></body></html>`;

const FAKE = `<!doctype html><html><head><meta charset="utf-8">
<title>ArrayList 深入浅出 - 我的博客 - 博客园</title></head><body>
<div id="page_begin_html"></div>
<div id="main"><div id="mainContent"><div class="forFlow">
<div id="post_detail"><div id="topics"><div class="post">
<h1 class="postTitle"><a id="cb_post_title_url" href="https://www.cnblogs.com/zhangshuaiyin/p/fake.html"><span>ArrayList 深入浅出</span></a></h1>
<div class="clear"></div>
<div class="postBody">
<div id="cnblogs_post_body" class="blogpost-body cnblogs-markdown">
<p>${PARA}</p>
<h2 id="huanrong">扩容原理</h2><p>${PARA}</p>
<h3>1.5 倍</h3><p>${PARA}</p>
<h2>随机访问</h2><p>${PARA}</p>
<h3>下标定位</h3><p>${PARA}</p>
<pre><code class="language-java">${CODE.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>
<h2>线程安全</h2><p>${PARA}</p>
</div>
<div id="blog_post_info_block"><div id="blog_post_info"></div><div id="post_next_prev"></div></div>
</div>
<div class="postDesc">posted @
<span id="post-date" data-date-updated="2021-07-23 17:15">2021-07-23 17:15</span>&nbsp;
<a href="https://www.cnblogs.com/zhangshuaiyin">Ep流苏</a>&nbsp;
阅读(<span id="post_view_count">375</span>)&nbsp;
评论(<span id="post_comment_count">0</span>)&nbsp;
<a href="javascript:void(0)">收藏</a>&nbsp;
<a href="https://report.cnblogs.com?targetId=1" target="_blank">举报</a>
</div>
</div></div></div>
</div></div>
<div id="sideBar"><div id="sideBarMain">
<div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告</p></div></div>
</div></div></div></body></html>`;

let bad = 0;
function expect(label, got, want) {
  const ok = String(got) === String(want);
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}: ${JSON.stringify(got)}${ok ? '' : '  (期望 ' + JSON.stringify(want) + ')'}`);
}
function truthy(label, got) {
  const ok = !!got;
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}: ${got}`);
}
function match(label, got, re) {
  const ok = re.test(String(got));
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}: ${JSON.stringify(got)}${ok ? '' : '  (应匹配 ' + re + ')'}`);
}

async function open(browser, opts = {}) {
  const ctx = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    colorScheme: opts.scheme || 'light',
  });
  await ctx.addInitScript((s) => {
    if (s.theme) localStorage.setItem('qb-theme', s.theme);
  }, { theme: opts.theme || '' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
  const cfg = opts.config || '';
  let html = cfg ? FAKE.replace('<div id="page_begin_html">', cfg + '<div id="page_begin_html">') : FAKE;
  /* v7.75 的导航/推荐要文章带分类（meta keywords 末位）与分类页数据才触发。
     只在需要的用例里打开，避免改变既有用例的页面内容。 */
  if (opts.nav) {
    const kw = opts.keywords || 'Java,软件教程';
    html = html
      .replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="keywords" content="' + kw + '">')
      .replace('<div id="post_next_prev"></div>',
        opts.nav === 'native' ? NATIVE_NAV : '<div id="post_next_prev"></div>');
  }
  if (opts.cssInBody) html = html.replace('</body>', '<style>' + THEME_CSS + '</style></body>');
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (u.endsWith('/document-theme.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (opts.nav && /\/categories$/.test(u)) {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: CATS_PAGE });
    }
    if (opts.nav && /\/category\/1348147\.html$/.test(u)) {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: opts.smallCat ? CAT_ARTICLES_SMALL : CAT_ARTICLES });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/fake.html', { waitUntil: 'load' });
  /* 和线上一致：脚本由页首字段 document.write 同步加载，这里补一个同样的外链 */
  await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
  await p.waitForTimeout(1200);
  return { ctx, p, errs };
}

(async () => {
  const browser = await chromium.launch();

  /* ---------- 1. 文章页三项 ---------- */
  console.log('\n[1] 阅读时长 / 锚点 / 版权');
  {
    const { ctx, p, errs } = await open(browser);
    const r = await p.evaluate(() => {
      const rt = document.querySelector('.qb-readtime');
      const cr = document.querySelector('.qb-copyright');
      const body = document.getElementById('cnblogs_post_body');
      const hs = body.querySelectorAll('h2, h3');
      const anchors = body.querySelectorAll('.qb-hanchor');
      const tocLabels = [].slice.call(document.querySelectorAll('.qb-toc-list a')).map((a) => a.textContent);
      const dt = rt ? rt.querySelector('.qb-rt-date') : null;
      return {
        rtCount: document.querySelectorAll('.qb-readtime').length,
        rtText: rt ? rt.textContent.trim() : '',
        rtDate: dt ? dt.textContent : null,
        rtDateAttr: dt ? dt.getAttribute('datetime') : null,
        rtDateFirst: !!(rt && dt && rt.firstElementChild === dt),
        rtUpd: rt ? !!rt.querySelector('.qb-rt-upd') : false,
        rtBeforeBody: rt ? !!(rt.compareDocumentPosition(body) & 4) : false,
        heads: hs.length,
        anchors: anchors.length,
        anchorText: [].slice.call(anchors).filter((a) => a.textContent !== '').length,
        anchorOk: [].slice.call(anchors).every((a) =>
          a.getAttribute('href') === '#' + a.parentNode.id && a.parentNode.id),
        crCount: document.querySelectorAll('.qb-copyright').length,
        crText: cr ? cr.textContent.replace(/\s+/g, ' ').trim() : '',
        crUrl: cr ? cr.querySelector('a[href^="http"]:not([href*="/zhangshuaiyin"])') !== null : false,
        crInsideBody: cr ? cr.parentNode.id === 'cnblogs_post_body' : false,
        crLast: cr ? body.lastElementChild === cr : false,
        tocHash: tocLabels.filter((t) => t.indexOf('#') >= 0).length,
        tocCount: tocLabels.length,
        code: !!document.querySelector('.qb-code'),
        codeLines: document.querySelectorAll('.qb-cl').length,
      };
    });
    match('元信息行文案（日期 + 时长 + 字数）', r.rtText, /^\d{4}-\d{2}-\d{2}·约 \d+ 分钟·[\d,]+ 字$/);
    expect('发布日期取到文末 #post-date 的日期部分', r.rtDate, '2021-07-23');
    expect('发布日期带 machine-readable datetime', r.rtDateAttr, '2021-07-23');
    truthy('日期排在时长之前（最先看到新旧）', r.rtDateFirst);
    expect('更新日与发布日相同时不重复显示', r.rtUpd, false);
    expect('阅读时长只有一个', r.rtCount, 1);
    truthy('阅读时长在正文之前', r.rtBeforeBody);
    expect('标题数 = 锚点数', r.anchors, r.heads);
    expect('锚点里没有文本节点（# 靠 CSS 画）', r.anchorText, 0);
    truthy('锚点 href 与标题 id 一致', r.anchorOk);
    expect('目录条目不掺 #', r.tocHash, 0);
    truthy('目录已生成', r.tocCount > 3);
    expect('版权块只有一个', r.crCount, 1);
    truthy('版权块在正文内且为末元素', r.crInsideBody && r.crLast);
    match('版权署名 + 首发日期', r.crText, /本文作者：Ep流苏\s首发：2021-07-23(?! )/);
    match('版权原文链接', r.crText, /原文链接：https:\/\/www\.cnblogs\.com\/zhangshuaiyin\/p\/fake\.html/);
    match('版权提示语', r.crText, /转载请注明作者与原文链接/);
    expect('代码块仍正常加工', r.code, true);
    expect('代码行数未被版权块污染', r.codeLines, 3);
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 2. 字数口径 ---------- */
  console.log('\n[2] 字数不含版权块 / 代码工具条');
  {
    const { ctx, p } = await open(browser);
    const w = await p.evaluate(() => {
      const t = document.querySelector('.qb-rt-word').textContent;
      return parseInt(t.replace(/[^\d]/g, ''), 10);
    });
    truthy('字数已解析: ' + w, w > 300 && w < 3000);
    const again = await p.evaluate(() => {
      /* 再等一轮：boot 与 DCL 各调一次 enhancePost，重复插入会在这里暴露 */
      return new Promise((res) => setTimeout(() => res({
        rt: document.querySelectorAll('.qb-readtime').length,
        cr: document.querySelectorAll('.qb-copyright').length,
        an: document.querySelectorAll('.qb-hanchor').length,
      }), 600));
    });
    expect('重复调用后阅读时长仍为 1', again.rt, 1);
    expect('重复调用后版权仍为 1', again.cr, 1);
    expect('重复调用后锚点数不变', again.an, 5);
    await ctx.close();
  }

  /* ---------- 3. 主题色：默认 / 切换 / 记忆 / 暗色 ---------- */
  console.log('\n[3] 主题色选择');
  {
    const { ctx, p, errs } = await open(browser);
    const d = await p.evaluate(() => ({
      dots: document.querySelectorAll('.qb-theme-dot').length,
      on: (document.querySelector('.qb-theme-dot.on') || {}).dataset &&
          document.querySelector('.qb-theme-dot.on').dataset.theme,
      hidden: document.getElementById('qb-theme-pop').hidden,
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      styleId: !!document.getElementById('qb-theme-sel'),
    }));
    expect('色点 6 个', d.dots, 6);
    expect('默认选中紫', d.on, 'purple');
    expect('面板默认收起', d.hidden, true);
    expect('默认不注入样式', d.styleId, false);
    expect('默认强调色', d.accent, '#d05ce8');

    /* 打开面板 -> 点蓝 */
    await p.click('#qb-theme-toggle');
    const opened = await p.evaluate(() => document.getElementById('qb-theme-pop').hidden);
    expect('点按钮展开面板', opened, false);
    const box = await p.locator('#qb-theme-pop').boundingBox();
    truthy('面板在视口内', box && box.x >= 0 && box.x + box.width <= 1440);

    await p.click('.qb-theme-dot[data-theme="blue"]');
    await p.waitForTimeout(120);
    const b = await p.evaluate(() => ({
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      deep: getComputedStyle(document.documentElement).getPropertyValue('--accent-deep').trim(),
      soft: getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim(),
      ls: localStorage.getItem('qb-theme'),
      on: document.querySelector('.qb-theme-dot.on').dataset.theme,
      hidden: document.getElementById('qb-theme-pop').hidden,
    }));
    expect('切蓝后 --accent', b.accent, '#3b82f6');
    expect('deep 由色值派生', b.deep, '#306bca');
    match('soft 跟着变', b.soft, /rgba\(59,\s*130,\s*246,\s*0?\.11\)/);
    expect('写入 localStorage', b.ls, 'blue');
    expect('选中态跟着走', b.on, 'blue');
    expect('选完自动收起', b.hidden, true);

    /* 暗色下的同一套色必须是提亮值 */
    await p.click('#qb-dark-toggle');
    await p.waitForTimeout(120);
    const dark = await p.evaluate(() => ({
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      dots: getComputedStyle(document.querySelector('.qb-theme-dot[data-theme="blue"]')).backgroundColor,
    }));
    expect('暗色下 --accent 用提亮值', dark.accent, '#58a6ff');
    match('暗色色点用 --d2', dark.dots, /rgba?\(88, 166, 255/);

    /* 切回浅色再验「默认」：暗色下的默认强调色本来就是 #58a6ff，不切回来会误判 */
    await p.click('#qb-dark-toggle');
    await p.waitForTimeout(120);

    /* 点回默认：样式必须被移除，把配色还给样式表 / accent */
    await p.click('#qb-theme-toggle');
    await p.click('.qb-theme-dot[data-theme="purple"]');
    await p.waitForTimeout(120);
    const back = await p.evaluate(() => ({
      styleId: !!document.getElementById('qb-theme-sel'),
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    }));
    expect('回默认后移除注入样式', back.styleId, false);
    expect('回默认后强调色回到样式表值', back.accent, '#d05ce8');

    /* Esc 收起 */
    await p.click('#qb-theme-toggle');
    await p.keyboard.press('Escape');
    expect('Esc 收起面板', await p.evaluate(() => document.getElementById('qb-theme-pop').hidden), true);

    /* 点页面空白收起 */
    await p.click('#qb-theme-toggle');
    await p.mouse.click(300, 500);
    expect('点空白收起面板', await p.evaluate(() => document.getElementById('qb-theme-pop').hidden), true);
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 4. 刷新后记住 + accent 优先级 ---------- */
  console.log('\n[4] 记忆与优先级');
  {
    const { ctx, p } = await open(browser, { theme: 'rose' });
    const r = await p.evaluate(() => ({
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      on: document.querySelector('.qb-theme-dot.on').dataset.theme,
    }));
    expect('刷新后仍是玫红', r.accent, '#e11d48');
    expect('选中态来自 localStorage', r.on, 'rose');
    await ctx.close();

    /* 站长在 LS_CONFIG 里设了 accent，读者选「默认」时必须回到站长的色 */
    const cfg = '<script>window.LS_CONFIG={accent:"#0ea5e9"};</scr' + 'ipt>';
    const o = await open(browser, { config: cfg });
    const got = await o.p.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue('--accent').trim());
    expect('默认项不盖掉 LS_CONFIG.accent', got, '#0ea5e9');
    await o.ctx.close();

    /* 读者选了蓝，就该盖住站长的色 */
    const o2 = await open(browser, { config: cfg, theme: 'blue' });
    const got2 = await o2.p.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue('--accent').trim());
    expect('读者选择优先于 accent', got2, '#3b82f6');
    await o2.ctx.close();

    /* v7.33 回归：样式表在 body 里的时候也必须能改色。
       线上主题样式是页首里的 document.write 写进 #page_begin_html（body 开头）的，
       而 applyTheme 的 <style> 是解析期追加到 <head> 末尾 —— 文档顺序反而更靠前。
       同为 :root、同特异度，后出现的赢，曾经把配色按回紫色（色点能点、选中态也对，
       只有颜色不动）。旧版本样式内联在 CSS 字段里（head）所以从没暴露。 */
    const o3 = await open(browser, { theme: 'blue', cssInBody: true });
    const got3 = await o3.p.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue('--accent').trim());
    expect('样式在 body 里也能改色', got3, '#3b82f6');
    await o3.ctx.close();
  }

  /* ---------- 5. 移动端 ---------- */
  console.log('\n[5] 移动端 375px');
  {
    const { ctx, p } = await open(browser, { viewport: { width: 375, height: 780 } });
    const m = await p.evaluate(() => {
      const nav = document.querySelector('.qb-nav-inner');
      const pop = document.getElementById('qb-theme-pop');
      pop.hidden = false;
      const b = pop.getBoundingClientRect();
      const r = {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        navOverflow: nav.scrollWidth - nav.clientWidth,
        popLeft: Math.round(b.left),
        popRight: Math.round(b.right),
      };
      pop.hidden = true;
      return r;
    });
    expect('整页无横向溢出', m.overflow <= 0, true);
    truthy('展开面板不出屏: ' + m.popLeft + '~' + m.popRight,
      m.popLeft >= 0 && m.popRight <= 375);
    truthy('色点仍可见(6 个)', await p.evaluate(() => document.querySelectorAll('.qb-theme-dot').length === 6));
    await ctx.close();
  }

  /* ---------- 6. 文末上下篇（原生数据） ---------- */
  console.log('\n[6] 文末上下篇（园方 #post_next_prev）');
  {
    const { ctx, p, errs } = await open(browser, { nav: 'native' });
    await p.waitForTimeout(900);
    const n = await p.evaluate(() => {
      const nav = document.querySelector('#cnblogs_post_body .qb-postnav');
      const cards = nav ? [].slice.call(nav.querySelectorAll('.qb-pn')) : [];
      const cr = document.querySelector('.qb-copyright');
      const body = document.getElementById('cnblogs_post_body');
      return {
        count: document.querySelectorAll('.qb-postnav').length,
        n: nav ? nav.getAttribute('data-n') : null,
        dirs: cards.map((a) => a.querySelector('.qb-pn-dir').textContent),
        titles: cards.map((a) => a.querySelector('.qb-pn-t').textContent),
        hrefs: cards.map((a) => a.getAttribute('href')),
        beforeCr: !!(nav && cr && (nav.compareDocumentPosition(cr) & 4)),
        crLast: cr ? body.lastElementChild === cr : false,
        aria: nav ? nav.getAttribute('aria-label') : null,
      };
    });
    expect('上下篇只有一块', n.count, 1);
    expect('左右两张卡', n.n, '2');
    expect('方向标签', n.dirs.join('|'), '上一篇|下一篇');
    expect('标题来自园方节点', n.titles.join('|'), '上一篇的标题|下一篇的标题');
    expect('链接去 query 后保留', n.hrefs.join('|'),
      'https://www.cnblogs.com/zhangshuaiyin/p/prev.html|https://www.cnblogs.com/zhangshuaiyin/p/next.html');
    truthy('导航排在版权之前', n.beforeCr);
    truthy('版权仍是正文末元素', n.crLast);
    expect('导航有可读名称', n.aria, '文章导航');
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 7. 原生为空时靠分类页补全 + 同分类推荐 ---------- */
  console.log('\n[7] 分类页补全上下篇 + 同分类推荐');
  {
    const { ctx, p, errs } = await open(browser, { nav: 'list' });
    await p.waitForTimeout(1500);
    const n = await p.evaluate(() => {
      const nav = document.querySelector('#cnblogs_post_body .qb-postnav');
      const cards = nav ? [].slice.call(nav.querySelectorAll('.qb-pn')) : [];
      const rel = document.querySelector('#cnblogs_post_body .qb-related');
      const items = rel ? [].slice.call(rel.querySelectorAll('.qb-related-list a')) : [];
      const cr = document.querySelector('.qb-copyright');
      const body = document.getElementById('cnblogs_post_body');
      return {
        n: nav ? nav.getAttribute('data-n') : null,
        dirs: cards.map((a) => a.querySelector('.qb-pn-dir').textContent),
        titles: cards.map((a) => a.querySelector('.qb-pn-t').textContent),
        hrefs: cards.map((a) => a.getAttribute('href')),
        relCount: items.length,
        relTitles: items.map((a) => a.textContent),
        relHrefs: items.map((a) => a.getAttribute('href')),
        relMore: rel ? (rel.querySelector('.qb-related-more') || {}).textContent : null,
        relHead: rel ? rel.querySelector('.qb-related-h').textContent : null,
        beforeCr: !!(rel && cr && (rel.compareDocumentPosition(cr) & 4)),
        navBeforeRel: !!(nav && rel && (nav.compareDocumentPosition(rel) & 4)),
        crLast: cr ? body.lastElementChild === cr : false,
        bodyChildrenTail: [].slice.call(body.children).slice(-3).map((e) => e.className),
      };
    });
    expect('分类页序列补出两张卡', n.n, '2');
    expect('左「上一篇」右「下一篇」', n.dirs.join('|'), '上一篇|下一篇');
    expect('左侧是更早的、右侧是更新的', n.titles.join('|'), '更早的一篇|更新的一篇');
    truthy('分类页链接被补成绝对地址',
      /^https:\/\/www\.cnblogs\.com\/zhangshuaiyin\/p\/(newer|older1)\.html$/.test(n.hrefs[0]));
    expect('推荐正好 3 条', n.relCount, 3);
    expect('推荐不含当前文章', n.relTitles.indexOf('ArrayList 深入浅出'), -1);
    expect('推荐按分类页顺序', n.relTitles.join('|'), '更早的另一篇|更早的第三篇|更早的第四篇');
    expect('推荐不含上下篇（不重复占用版面）',
      [n.relTitles.indexOf('更新的一篇'), n.relTitles.indexOf('更早的一篇')].join('|'), '-1|-1');
    expect('推荐标题栏', n.relHead, '同分类推荐');
    expect('推荐右侧是分类页入口', n.relMore, '软件教程 ›');
    truthy('推荐排在版权之前', n.beforeCr);
    truthy('导航在推荐之前', n.navBeforeRel);
    truthy('版权仍是正文末元素', n.crLast);
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 8. 复制链接 ---------- */
  console.log('\n[8] 标题旁复制链接');
  {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
    await p.route('**/*', (route) => {
      const u = route.request().url();
      if (u.endsWith('/document-theme.js')) return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: FAKE });
    });
    await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/fake.html', { waitUntil: 'load' });
    await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
    await p.waitForTimeout(1000);

    const before = await p.evaluate(() => {
      const b = document.querySelector('#post_detail .postTitle .qb-copy');
      return {
        count: document.querySelectorAll('.qb-copy').length,
        inTitle: !!b && b.parentNode.classList.contains('postTitle'),
        label: b ? b.getAttribute('aria-label') : null,
        type: b ? b.getAttribute('type') : null,
        svg: b ? !!b.querySelector('svg') : false,
        text: b ? b.textContent.trim() : null,
      };
    });
    expect('复制按钮只有一个', before.count, 1);
    truthy('按钮在标题行内', before.inTitle);
    expect('可读名称', before.label, '复制本文链接');
    expect('不是表单提交按钮', before.type, 'button');
    truthy('带图标', before.svg);
    expect('默认文案', before.text, '复制');

    await p.click('#post_detail .qb-copy');
    await p.waitForTimeout(250);
    const after = await p.evaluate(async () => {
      const b = document.querySelector('#post_detail .qb-copy');
      let clip = '';
      try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'ERR'; }
      return { clip, text: b.textContent.trim(), label: b.getAttribute('aria-label'), ok: b.classList.contains('qb-copy-ok') };
    });
    expect('剪贴板写入的是去参数的永久地址', after.clip, 'https://www.cnblogs.com/zhangshuaiyin/p/fake.html');
    expect('点击后文案变「已复制」', after.text, '已复制');
    truthy('同时给屏幕阅读器一个反馈', after.label === '链接已复制');
    truthy('有成功态样式类', after.ok);

    await p.waitForTimeout(1700);
    const back = await p.evaluate(() => {
      const b = document.querySelector('#post_detail .qb-copy');
      return { text: b.textContent.trim(), label: b.getAttribute('aria-label'), ok: b.classList.contains('qb-copy-ok') };
    });
    expect('1.6s 后还原文案', back.text, '复制');
    expect('1.6s 后还原可读名称', back.label, '复制本文链接');
    expect('1.6s 后摘掉成功态', back.ok, false);
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 9. keywords 末位是「父分类 / 子分类」 ---------- */
  /* 园方就把子分类存成「软件教程 / Hexo」，整串比名单永远对不上：
     分类胶囊会消失、文末导航与推荐整条不出现。线上 10961916 / 10961912 即此类。 */
  console.log('\n[9] 子分类「父 / 子」写法');
  {
    const { ctx, p, errs } = await open(browser, { nav: 'list', keywords: 'hexo,个人博客,软件教程 / Hexo' });
    await p.waitForTimeout(1500);
    const n = await p.evaluate(() => {
      const pill = document.querySelector('#post_detail .qb-tax-cat');
      const tax = document.querySelector('#post_detail .qb-tax');
      const nav = document.querySelector('#cnblogs_post_body .qb-postnav');
      const rel = document.querySelector('#cnblogs_post_body .qb-related');
      return {
        pill: pill ? pill.textContent.trim() : null,
        pillHref: pill ? pill.getAttribute('href') : null,
        tags: tax ? [].slice.call(tax.querySelectorAll('.qb-tax-tag')).map((a) => a.textContent) : [],
        n: nav ? nav.getAttribute('data-n') : null,
        relCount: rel ? rel.querySelectorAll('.qb-related-list a').length : 0,
        relMore: rel ? rel.querySelector('.qb-related-more').textContent : null,
      };
    });
    expect('分类胶囊取父分类名', n.pill, '软件教程');
    truthy('胶囊指向父分类列表页', /\/category\/1348147\.html$/.test(n.pillHref));
    expect('标签里不再留「父 / 子」原串', n.tags.join('|'), 'hexo|个人博客');
    expect('导航从分类页补齐', n.n, '2');
    expect('推荐仍是 3 条', n.relCount, 3);
    expect('推荐入口写父分类', n.relMore, '软件教程 ›');
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 10. 带斜杠的标签不被当成分类 ---------- */
  /* 「软件教程 / Hexo」不在末位时不该拆（分类恒在末位），
     否则名单里碰巧有「软件教程」就把一串标签挂成分类。 */
  console.log('\n[10] 斜杠只在分类槽拆');
  {
    const { ctx, p, errs } = await open(browser, { nav: 'list', keywords: '软件教程 / Hexo,TCP/IP' });
    await p.waitForTimeout(1500);
    const n = await p.evaluate(() => {
      const pill = document.querySelector('#post_detail .qb-tax-cat');
      const tax = document.querySelector('#post_detail .qb-tax');
      const nav = document.querySelector('#cnblogs_post_body .qb-postnav');
      return {
        pill: pill ? pill.textContent.trim() : null,
        tags: tax ? [].slice.call(tax.querySelectorAll('.qb-tax-tag')).map((a) => a.textContent) : [],
        n: nav ? nav.getAttribute('data-n') : null,
      };
    });
    expect('末位不是分类就不挂分类', n.pill, null);
    expect('两串都按标签留着', n.tags.join('|'), '软件教程 / Hexo|TCP/IP');
    expect('也不硬凑文末导航', n.n, null);
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 11. 重复调用不重复生成（v7.77） ---------- */
  /* enhancePost 在 boot 与 DCL 各跑一次。bundle 恰好落在「正文已解析、DCL 未发」
     之间时两次都拿得到正文 —— 而文末导航当初没有「已存在就复用」的判断，
     第二遍会再插一块，页面上出现两份一模一样的上下篇。
     这里手工再派发一次 DOMContentLoaded，等价于让两次都命中。 */
  console.log('\n[11] 重复调用幂等（文末导航不再插两块）');
  {
    const { ctx, p, errs } = await open(browser, { nav: 'list' });
    await p.waitForTimeout(1600);
    const before = await p.evaluate(() => ({
      nav: document.querySelectorAll('#cnblogs_post_body .qb-postnav').length,
      copy: document.querySelectorAll('#post_detail .qb-copy').length,
      rt: document.querySelectorAll('#post_detail .qb-readtime').length,
      rel: document.querySelectorAll('#cnblogs_post_body .qb-related').length,
    }));
    await p.evaluate(() => document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true })));
    await p.waitForTimeout(1200);
    const after = await p.evaluate(() => ({
      nav: document.querySelectorAll('#cnblogs_post_body .qb-postnav').length,
      copy: document.querySelectorAll('#post_detail .qb-copy').length,
      rt: document.querySelectorAll('#post_detail .qb-readtime').length,
      rel: document.querySelectorAll('#cnblogs_post_body .qb-related').length,
      n: (document.querySelector('#cnblogs_post_body .qb-postnav') || {}).dataset
        ? document.querySelector('#cnblogs_post_body .qb-postnav').getAttribute('data-n') : null,
    }));
    expect('导航仍是 1 块', after.nav, before.nav);
    expect('复制按钮仍是 1 个', after.copy, before.copy);
    expect('元信息行仍是 1 行', after.rt, before.rt);
    expect('推荐仍是 1 块', after.rel, before.rel);
    expect('重画后两侧仍在', after.n, '2');
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 12. 可点目标 ≥ 24×24（v7.77，窄屏） ---------- */
  /* WCAG 2.5.8 要求指针目标至少 24×24 CSS px。主题自建的四类目标实测：
     代码块「复制」40×23、标题旁「复制」40×23、推荐行链接 338×21 —— 全部差 1～3px。
     .qb-related-more 用 ::after 向外扩 6px，盒子尺寸不变，所以这里要按「有效区域」量。 */
  console.log('\n[12] 触点尺寸 ≥24×24（390 宽）');
  {
    const { ctx, p, errs } = await open(browser, { viewport: { width: 390, height: 844 }, nav: 'list' });
    await p.waitForTimeout(1600);
    const m = await p.evaluate(() => {
      function eff(el) {
        const b = el.getBoundingClientRect();
        let w = b.width, h = b.height;
        const a = getComputedStyle(el, '::after');
        if (a && a.content && a.content !== 'none' && a.position === 'absolute') {
          const v = parseFloat(a.inset);
          if (!isNaN(v)) { w += Math.abs(v) * 2; h += Math.abs(v) * 2; }
        }
        return [Math.round(w), Math.round(h)];
      }
      const one = (s) => { const e = document.querySelector(s); return e ? eff(e) : null; };
      return {
        copy: one('#post_detail .qb-copy'),
        code: one('#cnblogs_post_body .qb-code-copy'),
        more: one('#cnblogs_post_body .qb-related-more'),
        rel: one('#cnblogs_post_body .qb-related-list a'),
      };
    });
    ['copy', 'code', 'more', 'rel'].forEach((k) => {
      const v = m[k];
      const name = { copy: '标题旁复制', code: '代码块复制', more: '推荐入口', rel: '推荐行链接' }[k];
      truthy(`${name} ${v ? v.join('×') : '缺失'} ≥24×24`, v && v[0] >= 24 && v[1] >= 24);
    });
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  /* ---------- 13. 小分类不建「只有 1 条」的推荐块（v7.78） ---------- */
  /* 排除上下篇之后只剩 1 条的，整块不建：一个标题配「同分类推荐」的抬头像没加载完，
     而且这种分类的「继续读」本来就被上下篇卡片接住了。 */
  console.log('\n[13] 小分类：排除后不足 2 条就不建推荐');
  {
    const { ctx, p, errs } = await open(browser, { nav: 'list', smallCat: true });
    await p.waitForTimeout(1600);
    const n = await p.evaluate(() => ({
      rel: !!document.querySelector('#cnblogs_post_body .qb-related'),
      nav: (document.querySelector('#cnblogs_post_body .qb-postnav') || {}).dataset ?
        document.querySelector('#cnblogs_post_body .qb-postnav').getAttribute('data-n') : null,
      navCount: document.querySelectorAll('#cnblogs_post_body .qb-postnav').length,
      copy: document.querySelectorAll('.qb-copy').length,
    }));
    expect('分类只有 4 篇时不建推荐块', n.rel, false);
    expect('上下篇照常补齐', n.nav, '2');
    expect('导航仍只有 1 块', n.navCount, 1);
    expect('复制按钮不受影响', n.copy, 1);
    expect('无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 条未通过` : '\n✓ 全部通过');
  process.exit(bad ? 1 : 0);
})();
