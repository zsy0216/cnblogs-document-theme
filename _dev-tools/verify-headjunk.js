/**
 * 页首槽位「孤零零的 > 」（v7.83）。
 *
 * 现象：导航条正下方、页面最左边多出一个「>」，还带一条约 25px 的空带。
 * 定位：它不在任何元素里 —— 是 #page_begin_html 里一个**直接文本节点**：
 *       「1500 个空格 + 一个 >」（对照组：同一槽位没有其它可见内容）。
 *       页首字段本该只装 script / link / style，这段纯符号是后台粘贴时混进来的尾巴。
 *       本地产物（dist/author、dist/paste）末尾是干净的 `</script>`，说明生成器没问题。
 *
 * 两层修：
 *   ① 根因在字段内容 —— 重贴页首即可彻底消失；
 *   ② 防御：boot 最前面把槽位里「不含任何文字/数字」的非空文本节点清掉，
 *      别人刻意写在页首里的文字一律不动。
 *
 * 钉住：
 *   A 产物：两份页首末尾没有纯符号尾巴（最后一个非空白字符是 </script> 的 >）
 *   B 运行时：槽位里塞「空格 + >」，boot 后被清掉，槽位高度归 0，无脚本报错
 *   C 保守：槽位里的正常文字（「公告：测试」）不许动
 *   D 幂等：load 再清一次不会重复计数、不会删掉别的节点
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const read = (p) => fs.readFileSync(ROOT + p, 'utf8');
const FIELD = read('dist/paste/样式.min.css');
const MINCSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');
const HEAD_AUTHOR = read('dist/author/页首-我的站.html');
const HEAD_PASTE = read('dist/paste/页首.html');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

console.log('[A] 产物：页首末尾干净（没有纯符号尾巴）');
for (const [n, h] of [['作者版', HEAD_AUTHOR], ['通用版', HEAD_PASTE]]) {
  const tail = h.replace(/\s+$/, '');
  ck(n + '：最后一个非空白字符是 ?>', tail.slice(-1) === '>', tail.slice(-20));
  ck(n + '：末尾是 </script>', /<\/script>$/.test(tail), tail.slice(-30));
  ck(n + '：没有游离的 &gt; 行', !/^\s*&gt;\s*$/m.test(h));
}

/* ---------- 运行时 ---------- */
const PAGE = (slotHtml) => `<!doctype html><html><head><meta charset="utf-8">
<title>页首槽位 - 博客园</title><style>${FIELD}</style><style>${MINCSS}</style></head><body>
<div id="top_nav"></div>
<div id="page_begin_html">${slotHtml}</div>
<div id="home"><div id="main">
  <div id="mainContent"><div class="forFlow"><div id="post_detail">
    <h1 class="postTitle">T</h1>
    <div id="cnblogs_post_body" class="postBody"><h2 id="a">一</h2><p>x</p><h2 id="b">二</h2><p>y</p></div>
  </div></div></div>
  <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
    <div id="sidebar_news"><h3>公告</h3></div>
  </div></div></div>
</div></div>
<script>window.LS_CONFIG = { backToTop: false, archive: false, dark: 'off' };</script>
<script src="https://cdn.jsdelivr.net/gh/zsy0216/cnblogs-document-theme@master/dist/document-theme.js"></script>
</body></html>`;

async function open(browser, slotHtml) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const html = PAGE(slotHtml);
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr/.test(u)) return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (/images\.cnblogs|blog-static/.test(u)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/slot.html', { waitUntil: 'load' });
  return { ctx, p };
}

const state = () => {
  const el = document.getElementById('page_begin_html');
  const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  return {
    junk: window.__qbHeadJunk || 0,
    texts: texts.map((n) => n.textContent.trim().slice(0, 12)),
    h: Math.round(el.getBoundingClientRect().height),
    err: window.__QB_ERR__ || [],
    homeTop: Math.round((document.getElementById('home') || { getBoundingClientRect: () => ({ top: -1 }) }).getBoundingClientRect().top),
  };
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  console.log('[B] 运行时：槽位里的「空格 + >」被清掉');
  {
    const junk = '<script>/* 模拟页首脚本 */</script>\n' + ' '.repeat(1500) + '>\n    ';
    const { ctx, p } = await open(browser, junk);
    await p.waitForTimeout(900);
    const s = await p.evaluate(state);
    ck('清掉的垃圾节点数 ≥ 1', s.junk >= 1, s.junk);
    ck('槽位里不再有可见文本', s.texts.length === 0, s.texts);
    ck('槽位高度归 0（25px 空带消失）', s.h === 0, s.h);
    ck('没有脚本报错', s.err.length === 0, s.err);
    await ctx.close();
  }

  console.log('[C] 保守：正常文字不删');
  {
    const { ctx, p } = await open(browser, '<script>/* 页首脚本 */</script>公告：测试');
    await p.waitForTimeout(900);
    const s = await p.evaluate(state);
    ck('「公告：测试」原样留下', s.texts.length === 1 && s.texts[0] === '公告：测试', s.texts);
    ck('清理计数为 0', s.junk === 0, s.junk);
    await ctx.close();
  }

  console.log('[D] 幂等：load 再清一次不重复计数');
  {
    const junk = '<script>/* 页首脚本 */</script>' + ' '.repeat(1200) + '>';
    const { ctx, p } = await open(browser, junk);
    await p.waitForTimeout(900);
    const a = await p.evaluate(state);
    await p.evaluate(() => window.dispatchEvent(new Event('load')));
    await p.waitForTimeout(300);
    const b = await p.evaluate(state);
    ck('第二次清理没有新增计数（1 → 1）', a.junk >= 1 && b.junk === a.junk, { a: a.junk, b: b.junk });
    ck('槽位仍是空的', b.texts.length === 0, b.texts);
    await ctx.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\n全部通过' : '\n失败 ' + bad + ' 项');
  process.exit(bad === 0 ? 0 : 1);
})();
