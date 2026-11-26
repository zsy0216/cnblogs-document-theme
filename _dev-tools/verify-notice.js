/**
 * v7.59 专项验证：公告注入边界与 notice.html 渲染前轻量拦截。
 *
 * 背景：notice.html 是站长手写的 HTML，会原样 innerHTML 插进页面。v7.59 起
 * 渲染前过一道 noticeHtmlSafe()：含 <script 或 on*= 事件属性时整段不渲染。
 *
 * 检查项：
 *   A 正常 HTML（含 <b>/<p>/<a> 等标签）正常渲染
 *   B <script> 整段不渲染
 *   C on*= 事件属性（onclick / onerror / onload / 大小写 OnClick）整段不渲染
 *   D 变体：< script>（带空格）、<SCRIPT>（大写）也拦得住
 *   E 正常文案里的 "script" 字样（非标签）、"on" 前缀但非属性 不误伤
 *   F 拦截后：不残留 #qb-notice 节点，也没把原生公告藏掉（没接管）
 *   G 纯文本安全；空 html 走「不接管」旧路径（不生成 #qb-notice）
 *
 * 假页用「页首字段前半段 + 本地 dist」拼，测的是读者那条链路。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* 通用页首：LS_CONFIG 里 notice 是注释掉的（html 默认空），正好测「默认不接管」与
   「注入的 html 能否正确接管」两条路径。作者版页首自带写死的公告，会干扰空 html 断言。 */
const FIELD_PRE = read('dist/paste/页首.html').split('<!-- 4) 样式与脚本')[0];
const CSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');

let pass = 0, fail = 0;
const ok = (name, got, want) => {
  const hit = got === want;
  hit ? pass++ : fail++;
  console.log(`${hit ? '✓' : '✗'} ${name}${hit ? '' : `  → 期望 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`}`);
};
const okTrue = (name, got) => ok(name, got, true);
const okFalse = (name, got) => ok(name, got, false);

/* 公告字段容器：园方原生结构 #sidebar_news > h3 + #blog-news。
   noticeHtml 在 FIELD_PRE（含默认 LS_CONFIG）之后、document-theme.js 加载前注入，
   这样 CFG 合并时就能读到它 —— 和真实读者「页首字段里手写 html」同一条链路。
   注意 JSON.stringify 后要把 `</` 转成 `<\/`，否则 notice 里的 `</script>` 会
   提前闭合这段注入脚本，把后续当成纯文本 —— 测试就测了个寂寞。 */
function page(noticeHtml) {
  const inject = noticeHtml === undefined || noticeHtml === ''
    ? ''
    : `<script>window.LS_CONFIG = window.LS_CONFIG || {};\nwindow.LS_CONFIG.notice = { show: true, title: '公告', html: ${JSON.stringify(noticeHtml).replace(/<\//g, '<\\/')} };</script>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<title>我的博客 - 博客园</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css"></head>
<body class="skin-custom has-navbar">
${FIELD_PRE}
${inject}
<div id="main"><div id="mainContent"><div class="forFlow">
<div class="day"><div class="postTitle"><a href="#">一篇文章</a></div></div>
</div></div></div>
<div id="sideBarMain"><div id="sidebar_news">
<h3>公告</h3><div id="blog-news">原生公告原文</div>
</div></div>
</body></html>`;
}

async function freshPage(browser, noticeHtml) {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.endsWith('/theme.css')) return r.fulfill({ contentType: 'text/css', body: CSS });
    if (u.endsWith('/document-theme.js')) return r.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: page(noticeHtml) });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/', { waitUntil: 'load' });
  await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
  await p.waitForTimeout(400);
  return { ctx, p };
}

(async () => {
  const browser = await chromium.launch();

  /* A：正常 HTML 渲染 */
  {
    const { ctx, p } = await freshPage(browser, '<p>你好，我是 <b>流苏</b></p>');
    const s = await p.evaluate(() => {
      const box = document.getElementById('qb-notice');
      const native = document.getElementById('blog-news');
      return {
        exists: !!box,
        html: box ? box.innerHTML : '',
        nativeHidden: native ? native.style.display === 'none' : false,
      };
    });
    okTrue('A 正常 HTML 生成 #qb-notice', s.exists);
    ok('A 内容原样保留标签', s.html.indexOf('<b>') >= 0, true);
    okTrue('A 接管后藏掉原生公告', s.nativeHidden);
    await ctx.close();
  }

  /* B：<script> 拦截 */
  {
    const { ctx, p } = await freshPage(browser, '<p>正常</p><script>alert(1)</script>');
    const s = await p.evaluate(() => ({
      exists: !!document.getElementById('qb-notice'),
      nativeHidden: document.getElementById('blog-news').style.display === 'none',
    }));
    okFalse('B 含 <script> 不生成 #qb-notice', s.exists);
    okFalse('B 拦截后也不藏原生公告（没接管）', s.nativeHidden);
    await ctx.close();
  }

  /* C：on*= 事件属性拦截（各种事件 + 大小写） */
  for (const [label, html] of [
    ['onclick', '<img src=x onclick="alert(1)">'],
    ['onerror', '<img src=x onerror="alert(1)">'],
    ['onload', '<body onload="alert(1)">'],
    ['OnClick 大写', '<a OnClick="alert(1)">x</a>'],
  ]) {
    const { ctx, p } = await freshPage(browser, html);
    const exists = await p.evaluate(() => !!document.getElementById('qb-notice'));
    okFalse(`C ${label} 不渲染`, exists);
    await ctx.close();
  }

  /* D：变体 < script>（带空格）、<SCRIPT>（大写） */
  for (const [label, html] of [
    ['带空格 < script', '< script>alert(1)</script>'],
    ['大写 <SCRIPT', '<SCRIPT>alert(1)</SCRIPT>'],
  ]) {
    const { ctx, p } = await freshPage(browser, html);
    const exists = await p.evaluate(() => !!document.getElementById('qb-notice'));
    okFalse(`D ${label} 不渲染`, exists);
    await ctx.close();
  }

  /* E：不误伤 —— 纯文案里出现 "script" 字样 / "on" 前缀非事件属性 */
  {
    const { ctx, p } = await freshPage(browser, '<p>这里聊的是 script 标签的用法，以及 one、only 这类词。</p>');
    const s = await p.evaluate(() => ({
      exists: !!document.getElementById('qb-notice'),
      hasText: (document.getElementById('qb-notice') || {}).textContent || '',
    }));
    okTrue('E 纯文案含 "script" 字样不误伤', s.exists);
    ok('E 文案完整保留', s.hasText.indexOf('script') >= 0, true);
    await ctx.close();
  }

  /* F：正常属性（class/style/href 等）不误伤 —— 只有 on* 才拦 */
  {
    const { ctx, p } = await freshPage(browser, '<a href="https://example.com" class="qb-notice-links" target="_blank">链接</a>');
    const exists = await p.evaluate(() => !!document.getElementById('qb-notice'));
    okTrue('F 含 href/class/target 等正常属性不误伤', exists);
    await ctx.close();
  }

  /* G：空 html 走旧路径（不接管，不生成 #qb-notice） */
  {
    const { ctx, p } = await freshPage(browser, '');
    const s = await p.evaluate(() => ({
      exists: !!document.getElementById('qb-notice'),
      nativeVisible: document.getElementById('blog-news').style.display !== 'none',
    }));
    okFalse('G 空 html 不生成 #qb-notice', s.exists);
    okTrue('G 空 html 保留园方原生公告可见', s.nativeVisible);
    await ctx.close();
  }

  await browser.close();

  console.log(`\n通过 ${pass} / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
