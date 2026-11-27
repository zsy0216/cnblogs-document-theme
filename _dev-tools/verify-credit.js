/**
 * v7.28 专项验证：页脚署名（写死，无配置开关）。
 *
 * 署名文案与地址都在 footer-script 里写死：`Theme powered by cnblogs-document-theme`，
 * 链回仓库。配置对象里已经没有 credit 这个键了，写 false 也无处生效 —— 这一条是
 * 这次改动的核心，必须真跑一遍来钉住，不能只看代码。
 *
 * 要钉住的几条：
 *   1) 在 #footer 内加一行，有且只有一条（boot 与 DCL 各跑一次也不叠）
 *   2) 文案固定，链接指向仓库，target=_blank 且 rel 含 noopener
 *   3) <meta name="generator"> 只写一次
 *   4) credit:false 不生效（写死）；credit 传字符串也不改文案
 *   5) 页面没有 #footer 时不抛错，其余功能照常
 *   6) 打印样式里页脚整块隐藏，署名不会印在纸上
 *
 * v7.65 追加第 7 段：页脚署名旁的**当前版本小字**。
 *   之前页面上唯一的版本字样是置顶推广帖正文里手写的「当前版本 v7.36」，
 *   文章不会跟着发版更新，早就是旧数。现在版本号改由脚本自带的 QB_VER 常量
 *   随发版自动 +1，页脚直接显示「这一刻真正在跑的那一版」。
 *   这一段要钉住：版本号取自 bundle 里的 QB_VER（不写死）、与 CSS 头部版本
 *   真源一致、格式 v7.N、挂在 <a> 外（署名链接文案不变）、幂等、打印隐藏。
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const REPO = 'https://github.com/zsy0216/cnblogs-document-theme';
const TEXT = 'Theme powered by cnblogs-document-theme';

/* 版本号一律从产物里读，杜绝验证脚本自己又抄一份「旧数」 */
const CSS_SRC = fs.readFileSync(ROOT + 'css/theme-v7.css', 'utf8');
const CSS_VER = (CSS_SRC.match(/流苏主题\s+(v\d+\.\d+)\s*·/) || [])[1];
const JS_VER = (BUNDLE.match(/\bQB_VER\s*=\s*'([^']+)'/) || [])[1];
if (!CSS_VER || !JS_VER) {
  console.error('✗ 读不到版本真源 / QB_VER：', { CSS_VER, JS_VER });
  process.exit(1);
}

const SITE = 'https://www.cnblogs.com/zhangshuaiyin/';
const PARA = '这一段用来凑字数，讨论的是页脚署名的展示方式。'.repeat(5);

/* 园方页脚的真实长相（2026-11-17 抓线上首页）：一行品牌 + 版权，一行备案 */
const FOOTER = `<div id="footer">
<a href="https://www.cnblogs.com/" id="footer_site_link" class="footer-brand">博客园</a>
<span class="footer-copyright"> &nbsp;&copy;&nbsp; 2004-2026</span>
<br /><span class="footer-icp"><a href="https://beian.miit.gov.cn" target="_blank">浙ICP备2021040463号-3</a></span>
</div>`;

function page(opts) {
  return `<!doctype html><html><head><meta charset="utf-8">
<title>我的博客 - 博客园</title></head><body>
<div id="page_begin_html"></div>
<div id="main"><div id="mainContent"><div class="forFlow">
<div class="day"><div class="postTitle"><a class="postTitle2" href="${SITE}p/23690291">一次网页请求的完整链路</a></div>
<div class="postCon"><div class="c_b_p_desc">摘要：${PARA}</div></div>
<div class="postDesc">posted @ 2026-11-17 09:35 Ep流苏 <span class="post-view-count">阅读(128)</span></div></div>
</div></div>
<div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
<div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告内容</p></div></div>
</div></div></div></div>
${opts && opts.noFooter ? '' : FOOTER}
</body></html>`;
}

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}
function eq(label, got, want) {
  ck(label + ': ' + JSON.stringify(got), String(got) === String(want), '期望 ' + JSON.stringify(want));
}

async function open(browser, opts) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
  await p.route('**/*', async (route) => {
    const u = route.request().url();
    if (u.endsWith('/document-theme.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: page(opts) });
  });
  await p.goto(SITE, { waitUntil: 'load' });
  /* 配置必须在脚本执行前挂上，页首字段在真实页面里就是这么做的 */
  if (opts && opts.cfg) await p.evaluate((c) => { window.LS_CONFIG = c; }, opts.cfg);
  await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
  await p.waitForTimeout(900);
  return { ctx, p, errs };
}

const probe = () => {
  const boxes = document.querySelectorAll('.qb-credit');
  const box = boxes[0];
  const a = box ? box.querySelector('a') : null;
  const ft = document.getElementById('footer');
  const gen = document.querySelector('meta[name="generator"]');
  const vers = document.querySelectorAll('.qb-credit-ver');
  const ver = vers[0];
  return {
    n: boxes.length,
    text: a ? a.textContent : '',
    href: a ? a.getAttribute('href') : '',
    target: a ? a.getAttribute('target') : '',
    rel: a ? a.getAttribute('rel') : '',
    inFooter: !!(box && ft && ft.contains(box)),
    lastChild: !!(box && ft && ft.lastElementChild === box),
    genN: document.querySelectorAll('meta[name="generator"]').length,
    gen: gen ? gen.getAttribute('content') : '',
    /* 版本小字：个数 / 文本 / 是否为 <a> 的兄弟节点（不在链接内）/ 标签 / title */
    verN: vers.length,
    ver: ver ? ver.textContent : '',
    verSibling: !!(ver && a && ver.parentNode === a.parentNode && !a.contains(ver)),
    verTitle: ver ? ver.getAttribute('title') : '',
    verColor: ver ? getComputedStyle(ver).color : '',
    verFontSize: ver ? getComputedStyle(ver).fontSize : '',
    verVisible: ver ? getComputedStyle(ver).display : '',
    left: !!document.getElementById('qb-left'),
    footerVisible: ft ? getComputedStyle(ft).display : '',
  };
};

(async () => {
  const browser = await chromium.launch();

  /* ---------- 1. 默认：有署名、指向仓库、只有一条 ---------- */
  console.log('\n[1] 默认输出');
  {
    const { ctx, p, errs } = await open(browser, {});
    const r = await p.evaluate(probe);
    eq('署名只有一个', r.n, 1);
    ck('挂在 #footer 里面', r.inFooter, r);
    ck('是 #footer 的最后一个子节点', r.lastChild, r);
    eq('文案写死', r.text, TEXT);
    eq('指向仓库', r.href, REPO);
    eq('新窗口打开', r.target, '_blank');
    ck('rel 带 noopener', /noopener/.test(r.rel || ''), r.rel);
    eq('generator 只写一次', r.genN, 1);
    ck('generator 内容标识主题', /cnblogs-document-theme/.test(r.gen), r.gen);
    ck('页面没有 JS 报错', errs.length === 0, errs);
    await ctx.close();
  }

  /* ---------- 2. 幂等：DCL 补调后仍是一条 ---------- */
  console.log('\n[2] 重复调用不叠加');
  {
    const { ctx, p } = await open(browser, {});
    const r = await p.evaluate(() => {
      document.dispatchEvent(new Event('DOMContentLoaded'));
      const n1 = document.querySelectorAll('.qb-credit').length;
      document.dispatchEvent(new Event('DOMContentLoaded'));
      return {
        n1,
        n2: document.querySelectorAll('.qb-credit').length,
        genN: document.querySelectorAll('meta[name="generator"]').length,
      };
    });
    eq('DCL 一次后仍一条', r.n1, 1);
    eq('DCL 两次后仍一条', r.n2, 1);
    eq('generator 不重复', r.genN, 1);
    await ctx.close();
  }

  /* ---------- 3. 写死：配置里关不掉 ---------- */
  console.log('\n[3] credit:false 不生效（写死）');
  {
    const { ctx, p, errs } = await open(browser, { cfg: { credit: false } });
    const r = await p.evaluate(probe);
    eq('署名照样出现', r.n, 1);
    eq('文案不受配置影响', r.text, TEXT);
    eq('generator 照写', r.genN, 1);
    ck('页面其余功能正常（左栏已建）', r.left, r);
    ck('没有 JS 报错', errs.length === 0, errs);
    await ctx.close();
  }

  /* ---------- 4. 写死：自定义文案也不生效 ---------- */
  console.log('\n[4] credit 传字符串也不改文案');
  {
    const { ctx, p } = await open(browser, { cfg: { credit: 'Theme by Ep' } });
    const r = await p.evaluate(probe);
    eq('文案仍是写死那句', r.text, TEXT);
    eq('地址仍是仓库', r.href, REPO);
    await ctx.close();
  }

  /* ---------- 5. 没有 #footer 的页面 ---------- */
  console.log('\n[5] 无 #footer 时不崩');
  {
    const { ctx, p, errs } = await open(browser, { noFooter: true });
    const r = await p.evaluate(probe);
    eq('不硬塞署名', r.n, 0);
    eq('generator 照写（与页脚无关）', r.genN, 1);
    ck('页面照常初始化', r.left, r);
    ck('没有 JS 报错', errs.length === 0, errs);
    await ctx.close();
  }

  /* ---------- 6. 打印不署名 ---------- */
  console.log('\n[6] 打印');
  {
    const { ctx, p } = await open(browser, {});
    await p.emulateMedia({ media: 'print' });
    const r = await p.evaluate(probe);
    eq('打印时 #footer 隐藏', r.footerVisible, 'none');
    await p.emulateMedia({ media: 'screen' });
    await ctx.close();
  }

  /* ---------- 7. 页脚当前版本小字（v7.65） ---------- */
  console.log('\n[7] 页脚当前版本小字');
  {
    eq('版本真源与脚本 QB_VER 一致', JS_VER, CSS_VER);
    ck('QB_VER 格式为 v7.N', /^v\d+\.\d+$/.test(JS_VER), JS_VER);

    const { ctx, p, errs } = await open(browser, {});
    const r = await p.evaluate(probe);
    eq('版本小字恰好一个', r.verN, 1);
    eq('小字文本 = 脚本 QB_VER', r.ver, JS_VER);
    eq('小字与 CSS 版本真源一致', r.ver, CSS_VER);
    ck('版本号格式 v7.N', /^v\d+\.\d+$/.test(r.ver), r.ver);
    ck('是署名 <a> 的兄弟节点，不在链接内', r.verSibling, r);
    eq('署名链接文案未被版本号污染', r.text, TEXT);
    ck('title 说明这是当前版本', /当前.*版本/.test(r.verTitle || ''), r.verTitle);
    ck('generator 也带同一版本', r.gen.indexOf(JS_VER) >= 0, r.gen);
    /* --meta 达标色：浅色 #5f6b7a / 暗色 #8b949e，只看有取到颜色且不是纯黑兜底 */
    ck('版本小字有计算出的颜色', !!r.verColor && r.verColor !== 'rgb(0, 0, 0)', r.verColor);
    ck('字号确实比署名小（< 12px）', parseFloat(r.verFontSize) > 0 && parseFloat(r.verFontSize) < 12,
      r.verFontSize);
    eq('屏幕上版本小字可见', r.verVisible, 'inline');
    ck('没有 JS 报错', errs.length === 0, errs);
    await ctx.close();
  }

  /* ---------- 8. 版本小字的幂等 / 无页脚 / 打印 ---------- */
  console.log('\n[8] 版本小字：幂等、无 #footer、打印');
  {
    const { ctx, p } = await open(browser, {});
    const idem = await p.evaluate(() => {
      document.dispatchEvent(new Event('DOMContentLoaded'));
      document.dispatchEvent(new Event('DOMContentLoaded'));
      return {
        n: document.querySelectorAll('.qb-credit-ver').length,
        genN: document.querySelectorAll('meta[name="generator"]').length,
      };
    });
    eq('DCL 两次后仍只有一个版本小字', idem.n, 1);
    eq('generator 仍只有一个', idem.genN, 1);
    await ctx.close();
  }
  {
    const { ctx, p } = await open(browser, { noFooter: true });
    const r = await p.evaluate(probe);
    eq('无 #footer 时不硬塞版本小字', r.verN, 0);
    await ctx.close();
  }
  {
    const { ctx, p } = await open(browser, {});
    await p.emulateMedia({ media: 'print' });
    const r = await p.evaluate(probe);
    eq('打印时版本小字随页脚隐藏', r.footerVisible, 'none');
    await p.emulateMedia({ media: 'screen' });
    await ctx.close();
  }

  await browser.close();
  console.log('\n' + (bad ? '✗ 失败 ' + bad + ' 项' : '✓ 全部通过'));
  process.exit(bad ? 1 : 0);
})();
