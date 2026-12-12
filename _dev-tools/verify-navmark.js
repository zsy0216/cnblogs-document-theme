/**
 * 顶栏「当前页底色」首帧一致性的验证（v7.81）。
 *
 * 问题：切到下一页时，顶栏「首页」的选中底色会闪一下。
 * 观察到的时序（线上，首页 → ?page=2）：
 *   旧页有底色 —— commit —— 新页首绘时还没有底色（.on 还没加）—— 168ms 后
 *   页脚 bundle 的 markNav() 才补上。跨页视图过渡正好横跨这一段，
 *   旧页快照（有底色）与新页快照（无底色）对不上，换页瞬间就是「底色消失再出现」。
 *   .on 还带 font-weight:600，晚加会让菜单宽度差 1~2px，顺带抖一下。
 *
 * 修法：把判定搬进页首那段紧跟静态 HTML 的脚本，首绘前同步加 .on；
 * renderNav 重建菜单后立刻补回（不等 boot 里的 markNav），两处口径必须一致。
 *
 * 钉住：
 *   A 产物：两份页首都带「首帧高亮」代码，且排在 nav 之后；bundle 里 markNav 口径一致
 *   B 运行时：?page=2 / 站根 / 分类页 在「解析到 nav 之后的那一刻」就已经有 .on
 *   C 归档页：链接指向最新月，地址对不上，靠 /p/archive/ 兜底也要标上
 *   D 文章页：没有对应项，一个都不标
 *   E bundle 重建菜单后高亮集合不变（否则会补出第二次闪烁）
 *   F 配置 on:1 的强制高亮带 data-qb-on，markNav 不许摘掉
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const read = (p) => fs.readFileSync(ROOT + p, 'utf8');
const BUNDLE = read('dist/document-theme.js');
const FIELD = read('dist/paste/样式.min.css');
const HEAD_AUTHOR = read('dist/author/页首-我的站.html');
const HEAD_PASTE = read('dist/paste/页首.html');
const FOOT_SRC = read('snippets/footer-script-v7.html');

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

/* 页首里的 nav + 紧跟的那段脚本（这是首绘前唯一能改 DOM 的机会） */
function navBlock(head) {
  const i = head.indexOf('<div class="qb-nav"');
  const j = head.indexOf('</script>', head.indexOf('location.href.replace', i));
  return i >= 0 && j > i ? head.slice(i, j + 9) : null;
}

const MARK = /\.qb-nav \.qb-links a/;
const GUARD = /raw === '#'/;
const ARCHIVE = /\/p\/archive\//;

console.log('[A] 产物：首帧高亮代码在页首里，且排在 nav 之后');
const blkA = navBlock(HEAD_AUTHOR);
const blkP = navBlock(HEAD_PASTE);
ck('作者版页首能切出 nav 段', !!blkA);
ck('通用版页首能切出 nav 段', !!blkP);
for (const [n, b] of [['作者版', blkA], ['通用版', blkP]]) {
  if (!b) continue;
  ck(n + '：高亮判定在 nav 之后', b.indexOf('qb-nav') < b.indexOf('location.href.replace'));
  ck(n + '：跳过 # 占位链接', GUARD.test(b));
  ck(n + '：归档页兜底', ARCHIVE.test(b) && /classList\.add\('on'\)/.test(b));
  ck(n + '：强制高亮不被摘（data-qb-on）', /data-qb-on/.test(b));
}
ck('bundle 的 markNav 与页首同口径（也跳过 #、也带归档兜底）',
  GUARD.test(FOOT_SRC) && /hasAttribute\('data-qb-on'\)/.test(FOOT_SRC));
ck('renderNav 重建后立刻 markNav（不等 boot）',
  /markNav\(\);\s*\/\* 注意：这里不解锁首帧闸门/.test(FOOT_SRC.replace(/\n\s*/g, '\n')));
ck('配置 on:1 会写 data-qb-on', /data-qb-on="1"/.test(read('_dev-tools/gen-deploy.py')));

/* ---------- 运行时 ---------- */
const NAV = blkA || blkP;
const PAGE = (extra) => `<!doctype html><html><head><meta charset="utf-8">
<title>顶栏首帧高亮 - 博客园</title><style>${FIELD}</style></head><body>
<div id="top_nav"></div>
${NAV}
<script>
window.__atParse = [].map.call(document.querySelectorAll('.qb-nav .qb-links a.on'), function (a) { return a.textContent.trim(); });
/* 解析到 nav 这一行时，选中项必须已经有底色 —— 这条规则随页首内联下发，不等外链 */
window.__bgAtParse = (function () {
  var a = document.querySelector('.qb-nav .qb-links a.on');
  return a ? getComputedStyle(a).backgroundColor : '-';
})();
</script>
<div id="home"><div id="mainContent"><div class="forFlow">${extra}</div></div></div>
<script>window.LS_CONFIG = { dark: 'off', backToTop: false, archive: false };</script>
<script src="https://cdn.jsdelivr.net/gh/zsy0216/cnblogs-document-theme@master/dist/document-theme.js"></script>
</body></html>`;

async function openAt(browser, url, extra = '<p>内容</p>') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (route.request().resourceType() !== 'document') return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE(extra) });
  });
  await p.goto(url, { waitUntil: 'load' });
  return { ctx, p };
}

const state = () => ({
  parse: window.__atParse,
  bgParse: window.__bgAtParse,
  now: [].map.call(document.querySelectorAll('.qb-nav .qb-links a.on'), (a) => a.textContent.trim()),
  all: [].map.call(document.querySelectorAll('.qb-nav .qb-links a'), (a) => a.getAttribute('href'))
});

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  console.log('[B] 运行时：首绘前就有底色（解析期已标），bundle 后不变');
  for (const [label, url, want] of [
    ['站根', 'https://www.cnblogs.com/zhangshuaiyin/', '首页'],
    ['?page=2', 'https://www.cnblogs.com/zhangshuaiyin?page=2', '首页'],
    ['分类页', 'https://www.cnblogs.com/zhangshuaiyin/categories', '分类']
  ]) {
    const { ctx, p } = await openAt(browser, url);
    const s = await p.evaluate(state);
    ck(label + '：解析到 nav 那一刻就标了 ' + want, JSON.stringify(s.parse) === JSON.stringify([want]), s.parse);
    await p.waitForTimeout(700);
    const s2 = await p.evaluate(state);
    ck(label + '：bundle 重建菜单后仍是 [' + want + ']（无第二次变化）',
      JSON.stringify(s2.now) === JSON.stringify([want]), s2.now);
    await ctx.close();
  }

  console.log('[C] 归档页：地址是最新月才对得上，靠兜底标上');
  {
    const { ctx, p } = await openAt(browser, 'https://www.cnblogs.com/zhangshuaiyin/p/archive/2026/12');
    const s = await p.evaluate(state);
    ck('归档页解析期标上「归档」', JSON.stringify(s.parse) === JSON.stringify(['归档']), s.parse);
    await p.waitForTimeout(700);
    const s2 = await p.evaluate(state);
    ck('归档页 bundle 后仍是「归档」', JSON.stringify(s2.now) === JSON.stringify(['归档']), s2.now);
    await ctx.close();
  }

  console.log('[D] 文章页：没有对应项，一个都不标');
  {
    const { ctx, p } = await openAt(browser, 'https://www.cnblogs.com/zhangshuaiyin/p/12345678.html',
      '<div id="post_detail"><h1 class="postTitle">标题</h1></div>');
    const s = await p.evaluate(state);
    ck('文章页解析期无高亮', s.parse.length === 0, s.parse);
    await p.waitForTimeout(700);
    const s2 = await p.evaluate(state);
    ck('文章页 bundle 后也无高亮（不会无中生有）', s2.now.length === 0, s2.now);
    await ctx.close();
  }

  console.log('[E] 首帧就有底色（不等外链样式）');
  {
    const { ctx, p } = await openAt(browser, 'https://www.cnblogs.com/zhangshuaiyin/?page=2');
    const s = await p.evaluate(state);
    ck('解析到 nav 的那一刻已有底色（不是 transparent）',
      s.bgParse && s.bgParse !== '-' && !/rgba\(0, 0, 0, 0\)/.test(s.bgParse), s.bgParse);
    await p.waitForTimeout(700);
    const s2 = await p.evaluate(() => {
      const a = document.querySelector('.qb-nav .qb-links a.on');
      return a ? getComputedStyle(a).backgroundColor : '-';
    });
    ck('bundle 之后底色仍是同一个（不再二次变化）',
      s2 === s.bgParse, { before: s.bgParse, after: s2 });
    await ctx.close();
  }

  console.log('[F] 任意页面最多一个高亮项');
  {
    const { ctx, p } = await openAt(browser, 'https://www.cnblogs.com/zhangshuaiyin/?page=3');
    const s = await p.evaluate(state);
    ck('?page=3 只有一个高亮', s.parse.length === 1, s.parse);
    await ctx.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\n全部通过' : '\n失败 ' + bad + ' 项');
  process.exit(bad === 0 ? 0 : 1);
})();
