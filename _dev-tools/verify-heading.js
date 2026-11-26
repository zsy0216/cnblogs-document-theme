/**
 * v7.56 专项验证：列表页的标题层级（视觉隐藏 h1）。
 *
 * 背景：园方的站名是个 h1，藏在 #header > #blogTitle > h1 > a#Header1_HeaderTitle。
 * 本主题为了三栏布局把 #header 整块 display:none，列表页因此一个 h1 都不剩 ——
 * 标题层级从 h2 起跳，读屏的「按标题跳转」没有页级入口，搜索结果也拿不到主标题。
 *
 * 检查项：
 *   A 列表页：补了且只补了一个 h1，文案是博客名，位置在 #mainContent 之前
 *   B 视觉隐藏：1×1 + clip + absolute，但不是 display:none / visibility:hidden
 *     （后者等于没写：读屏和搜索引擎都看不见）
 *   C 无障碍：能按 heading / level=1 查到，且名称正确；不在 aria-hidden 里
 *   D 零布局影响：删掉 h1 前后，#mainContent 的 rect 与整页 scrollHeight 完全一致
 *   E 文章页：已有 h1.postTitle 就不插，内容区仍然只有一个 h1（不制造双 h1）
 *   F 已有可见 h1 的页面：不插（哪怕它不是 postTitle）
 *   G 文案来源：#Header1_HeaderTitle 优先；它缺席时退回顶栏品牌
 *   H 幂等：脚本重复初始化也只有一份；#header 里那个 h1 永远不算「已有」
 *
 * 假页用「页首字段前半段 + 本地 dist」拼，测的是读者那条链路。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const FIELD_PRE = read('dist/author/页首-我的站.html').split('<!-- 4) 样式与脚本')[0];
/* 通用页首：nav.brand 是注释掉的（留空），正好用来测「回退到 title 推导」这条路径 */
const FIELD_PRE_GENERIC = read('dist/paste/页首.html').split('<!-- 4) 样式与脚本')[0];
const CSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');

const PARA = '这是一段用来凑字数的正文，讨论的是列表页标题层级。'.repeat(6);

/* 列表页：没有 #post_detail，只有 .day / .postTitle（div，不是 h1） */
const LIST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div class="day"><div class="dayTitle"><a href="#">2026年11月</a></div>
<div class="postTitle"><a class="postTitle2" href="#">一篇文章</a></div>
<div class="postCon"><div class="c_b_p_desc">摘要</div></div></div>
<div class="day"><div class="postTitle"><a class="postTitle2" href="#">另一篇</a></div>
<div class="postCon"><div class="c_b_p_desc">摘要</div></div></div>
</div></div></div>`;

/* 文章页：#post_detail 里是 h1.postTitle —— 主题不能再来一个 */
const POST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div id="post_detail"><div id="topics"><div class="post">
<h1 class="postTitle"><a id="cb_post_title_url" href="https://www.cnblogs.com/zhangshuaiyin/p/fake.html"><span>标题层级</span></a></h1>
<div class="postBody"><div id="cnblogs_post_body" class="blogpost-body"><p>${PARA}</p><h2>小节一</h2><p>${PARA}</p></div></div>
<div class="postDesc">posted @ 2026-11-26</div>
</div></div></div></div></div>`;

/* 列表页但主内容区自带一个可见 h1（某些园方页面会这样）：同样不能插 */
const LIST_WITH_H1 = `<div id="main"><div id="mainContent"><div class="forFlow">
<h1 class="entrylistTitle">随笔档案</h1>
<div class="day"><div class="postTitle"><a class="postTitle2" href="#">一篇文章</a></div></div>
</div></div></div>`;

/* 园方 #header：#blogTitle > h1 > a#Header1_HeaderTitle，显示上被 CSS 藏掉 */
const header = (name) => name == null ? ''
  : `<div id="header"><div id="blogTitle"><h1><a id="Header1_HeaderTitle"
     class="headermaintitle HeaderMainTitle" href="https://www.cnblogs.com/zhangshuaiyin">${name}</a></h1>
     </div><div id="navigator"></div></div>`;

function page(body, o = {}) {
  return `<!doctype html><html><head><meta charset="utf-8">
<title>${o.title || '我的博客 - 博客园'}</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css"></head>
<body class="skin-custom has-navbar">
${o.generic ? FIELD_PRE_GENERIC : FIELD_PRE}${o.header === undefined ? header('我的博客') : header(o.header)}${body}
</body></html>`;
}

function freshPage(browser, o = {}) {
  return browser.newContext({ viewport: { width: 1440, height: 900 } }).then(async (ctx) => {
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });

    const html = page(o.body == null ? LIST : o.body, o);
    await p.route('**/*', (route) => {
      const u = route.request().url();
      if (u.endsWith('/theme.css')) return route.fulfill({ contentType: 'text/css', body: CSS });
      if (u.endsWith('/document-theme.js')) {
        return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
      }
      if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
        return route.fulfill({ status: 404, body: '' });
      }
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    });

    await p.goto('https://www.cnblogs.com/zhangshuaiyin/', { waitUntil: 'load' });
    await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
    await p.waitForTimeout(520);
    return { ctx, p, errs };
  });
}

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

/* 一次取全：节点、位置、样式、无障碍 */
const probe = (p) => p.evaluate(() => {
  const h1 = document.getElementById('qb-page-h1');
  const cs = h1 ? getComputedStyle(h1) : null;
  const mc = document.getElementById('mainContent');
  const main = document.getElementById('main');
  const inHeader = document.querySelectorAll('#header h1').length;
  /* 插入约定：h1 是 #main 的第一个节点（在左栏 #qb-left 与正文 #mainContent 之前） */
  const firstChildOfMain = !!(h1 && main && h1.parentNode === main && main.firstElementChild === h1);
  const afterMain = !!(h1 && mc && !!(h1.compareDocumentPosition(mc) & Node.DOCUMENT_POSITION_FOLLOWING));
  return {
    exists: !!h1,
    tag: h1 ? h1.tagName : '',
    text: h1 ? h1.textContent.trim() : '',
    cls: h1 ? h1.className : '',
    parent: h1 && h1.parentNode ? (h1.parentNode.id || h1.parentNode.className) : '',
    firstChildOfMain,
    afterMain,
    ariaHidden: h1 ? (h1.getAttribute('aria-hidden') || '') : '',
    display: cs ? cs.display : '',
    visibility: cs ? cs.visibility : '',
    position: cs ? cs.position : '',
    size: cs ? cs.width + '×' + cs.height : '',
    overflow: cs ? cs.overflow : '',
    clip: cs ? (cs.clip || cs.clipPath) : '',
    headerH1: inHeader,
    contentH1: document.querySelectorAll('#mainContent h1').length,
    allH1: document.querySelectorAll('h1').length,
  };
});

(async () => {
  const browser = await chromium.launch();

  console.log('\n[A] 列表页：补一个 h1，位置在 #mainContent 之前');
  {
    const { ctx, p, errs } = await freshPage(browser, { body: LIST });
    const s = await probe(p);
    expect('存在 #qb-page-h1', s.exists, true);
    expect('是 h1', s.tag, 'H1');
    expect('文案是博客名', s.text, '我的博客');
    expect('类名带 qb-sr-only', s.cls.indexOf('qb-sr-only') >= 0, true);
    expect('父节点是 #main', s.parent, 'main');
    expect('是 #main 的第一个节点（在左栏与正文之前）', s.firstChildOfMain, true);
    expect('文档顺序在 #mainContent 之前', s.afterMain, true);
    expect('园方 #header 里原本有 h1', s.headerH1, 1);
    expect('正文容器内没有 h1（新补的在容器外）', s.contentH1, 0);
    expect('全文档 h1 共 2 个（含隐藏站名）', s.allH1, 2);
    expect('没有脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  console.log('\n[B] 视觉隐藏的正确姿势：1×1 + clip + absolute，不是 display:none');
  {
    const { ctx, p } = await freshPage(browser, { body: LIST });
    const s = await probe(p);
    expect('display', s.display, 'block');
    expect('visibility', s.visibility, 'visible');
    expect('position', s.position, 'absolute');
    expect('尺寸', s.size, '1px×1px');
    expect('overflow', s.overflow, 'hidden');
    truthy('clip 已生效（' + s.clip + '）', /rect\(0px, 0px, 0px, 0px\)|inset\(50%\)/.test(s.clip));
    expect('没有 aria-hidden', s.ariaHidden, '');
    await ctx.close();
  }

  console.log('\n[C] 无障碍树：能按一级标题查到，名称就是博客名');
  {
    const { ctx, p } = await freshPage(browser, { body: LIST });
    const all = await p.getByRole('heading', { level: 1 }).count();
    const named = await p.getByRole('heading', { level: 1, name: '我的博客' }).count();
    expect('无障碍树里恰好一个 h1（隐藏的站名被排除）', all, 1);
    expect('按名称命中', named, 1);
    const box = await p.getByRole('heading', { level: 1 }).boundingBox();
    truthy('盒子只有 1px 宽（' + JSON.stringify(box) + '）', box && box.width <= 1.5 && box.height <= 1.5);
    await ctx.close();
  }

  console.log('\n[D] 零布局影响：删掉前后 #mainContent 与整页高度完全一致');
  {
    const { ctx, p } = await freshPage(browser, { body: LIST });
    const delta = await p.evaluate(() => {
      const mc = document.getElementById('mainContent');
      const a = mc.getBoundingClientRect();
      const before = { top: a.top, left: a.left, w: a.width, h: a.height, sh: document.documentElement.scrollHeight };
      const h1 = document.getElementById('qb-page-h1');
      h1.parentNode.removeChild(h1);
      const b = mc.getBoundingClientRect();
      const after = { top: b.top, left: b.left, w: b.width, h: b.height, sh: document.documentElement.scrollHeight };
      return { before, after };
    });
    expect('#mainContent 位置与尺寸', JSON.stringify(delta.after), JSON.stringify(delta.before));
    await ctx.close();
  }

  console.log('\n[E] 文章页：已有 h1.postTitle，绝不加第二个');
  {
    const { ctx, p, errs } = await freshPage(browser, { body: POST });
    const s = await probe(p);
    expect('没有 #qb-page-h1', s.exists, false);
    expect('主内容区 h1 仍是 .postTitle 那一个', s.contentH1, 1);
    expect('全文档 h1 共 2 个（隐藏站名 + 文章标题）', s.allH1, 2);
    const all = await p.getByRole('heading', { level: 1 }).count();
    expect('无障碍树里只有一个 h1', all, 1);
    expect('没有脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  console.log('\n[F] 已有可见 h1 的页面（不叫 postTitle）：同样不插');
  {
    const { ctx, p } = await freshPage(browser, { body: LIST_WITH_H1 });
    const s = await probe(p);
    expect('没有 #qb-page-h1', s.exists, false);
    expect('主内容区仍是原有的那一个 h1', s.contentH1, 1);
    const all = await p.getByRole('heading', { level: 1 }).count();
    expect('无障碍树里只有一个 h1', all, 1);
    await ctx.close();
  }

  console.log('\n[G] 文案来源：园方站名优先，缺席时退回顶栏品牌');
  {
    const { ctx, p } = await freshPage(browser, {
      body: LIST,
      title: '随笔 - 别的名字 - 博客园',
      header: 'Ep流苏',
    });
    expect('#Header1_HeaderTitle 优先', (await probe(p)).text, 'Ep流苏');
    await ctx.close();
  }
  {
    /* 没有 #header 时：作者页首写死了 brand，直接用它；通用页首 brand 留空，
       退到 title 推导的博客名（title 里摘掉「页面名 -」和「- 博客园」）。 */
    const { ctx, p } = await freshPage(browser, {
      body: LIST,
      title: '随笔 - 别的名字 - 博客园',
      header: null,
      generic: true,
    });
    const s = await probe(p);
    expect('通用页首回退到 title 推导的博客名', s.text, '别的名字');
    expect('#header 缺席时不报错', s.exists, true);
    await ctx.close();
  }

  console.log('\n[H] 幂等 + 隐藏站名永不算数');
  {
    const { ctx, p } = await freshPage(browser, { body: LIST });
    await p.evaluate(() => document.dispatchEvent(new Event('DOMContentLoaded')));
    await p.waitForTimeout(60);
    expect('重复初始化仍只有一个', await p.locator('#qb-page-h1').count(), 1);
    expect('仍是 #main 的第一个节点', (await probe(p)).firstChildOfMain, true);
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 项未通过` : '\n✓ 全部通过');
  process.exit(bad ? 1 : 0);
})();
