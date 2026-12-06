/**
 * 临时：截 v7.69 公告名片的实况图（桌面右栏 + 窄屏折叠块展开）。
 *
 * 用的是「作者版页首字段 + 本地 dist」拼假页 —— 配置（头像 data URI、签名两句）都在字段里，
 * 不再由脚本注入，所以图上看到的就是贴到后台之后的样子。
 * 假页补了一段布局：博客园真实侧栏约 260px，不补的话公告卡会占满整个宽度。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FIELD_PRE = read('dist/author/页首-我的站.html').split('<!-- 4) 样式与脚本')[0];
const CSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');

const sidebar = () => `<div id="sideBarMain"><div id="sidebar_news"><h3>公告</h3>
<div id="blog-news" class="sidebar-news">
<div id="sidebar_news_container">
<div id="profile_block">昵称：<a href="https://home.cnblogs.com/u/zhangshuaiyin/">Ep流苏</a><br>园龄：8年</div>
</div></div></div></div>`;

const POST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div id="post_detail"><div class="post"><h1 class="postTitle"><a id="cb_post_title_url" href="#"><span>一篇用来撑版面的文章标题</span></a></h1>
<div class="postBody"><div id="cnblogs_post_body"><p>正文段落，用于观察右栏卡片在真实页面里的位置与宽度。</p><p>再来一段，让正文有足够高度。</p></div></div></div></div>
</div></div></div>`;

const page = () => `<!doctype html><html><head><meta charset="utf-8">
<title>页面名 - 我的博客 - 博客园</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css">
<style>
/* 假页布局：模拟博客园「正文区 + 260px 侧栏」的两栏结构（真实站点由博客园自身 CSS 提供） */
#qb-layout{display:flex;gap:28px;max-width:1180px;margin:0 auto;padding:24px 20px;align-items:flex-start}
#main{flex:1 1 auto;min-width:0}
#sideBarMain{flex:0 0 260px;width:260px}
</style></head>
<body class="skin-custom"><div id="header"><h1><a id="Header1_HeaderTitle" href="/">Ep 的博客</a></h1></div>
${FIELD_PRE}
<div id="qb-layout">${POST}${sidebar()}</div>
</body></html>`;

/* 签名是一行会打完再删光的字：采样要在「打完之后、删之前」那一小段窗口里取到整句。
   做法是连续两次采样长度相同且已经够长（>8 字）就认为停住了 —— 打字间隔约 90ms，
   停顿约 1.8s，用 150ms 的采样间隔足够把这两者分开。 */
async function waitFullSign(p, ms) {
  let best = '', prev = -1, stable = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await p.evaluate(() => {
      const e = document.querySelector('.qb-note-sign-t');
      return e ? (e.textContent || '') : '';
    });
    if (s.length > best.length) best = s;
    if (s.length === prev && s.length >= 8) { if (++stable >= 2) return best; }
    else stable = 0;
    prev = s.length;
    await p.waitForTimeout(150);
  }
  return best;
}

(async () => {
  const browser = await chromium.launch();
  for (const [tag, vp, card] of [['desktop', { width: 1440, height: 900 }, true],
                                 ['mobile', { width: 390, height: 844 }, false]]) {
    const ctx = await browser.newContext({ viewport: vp, locale: 'zh-CN' });
    const p = await ctx.newPage();
    await p.route('**/*', (r) => {
      const u = r.request().url();
      if (u.endsWith('/theme.css')) return r.fulfill({ contentType: 'text/css', body: CSS });
      if (u.endsWith('/document-theme.js')) return r.fulfill({ contentType: 'application/javascript', body: BUNDLE });
      if (/\.(png|jpe?g|gif|webp|svg)(\?|$)/.test(u) && !u.startsWith('data:')) return r.abort('failed');
      return r.fulfill({ contentType: 'text/html; charset=utf-8', body: page() });
    });
    await p.goto('https://www.cnblogs.com/zhangshuaiyin/', { waitUntil: 'load' });
    await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
    await p.waitForTimeout(900);

    // 窄屏的公告在折叠块里，默认收起 —— 展开再截，否则只能看到标题行
    if (!card) {
      const t = await p.$('.qb-notice-fold-hd');
      if (t) { await t.click().catch(() => {}); await p.waitForTimeout(700); }
    }

    const sign = await waitFullSign(p, 3000);
    const out = path.join(ROOT, '..', `_tmp_card_${tag}.png`);
    /* 桌面截整个 #sidebar_news（含「公告」标题），读者看到的是一张完整的侧栏卡；
       窄屏截折叠块 */
    const el = card
      ? ((await p.$('#sidebar_news')) || (await p.$('#qb-notice')))
      : ((await p.$('#qb-notice-fold')) || (await p.$('#qb-notice')));
    const box = el ? await el.boundingBox() : null;
    if (card && box) {
      await p.screenshot({ path: out, clip: { x: Math.max(0, box.x - 14), y: Math.max(0, box.y - 14), width: box.width + 28, height: box.height + 28 } });
      await p.screenshot({ path: path.join(ROOT, '..', '_tmp_card_full.png'), fullPage: false });
    } else if (box) {
      await p.screenshot({ path: out, clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 8), width: Math.min(box.width + 16, vp.width), height: box.height + 16 } });
    } else {
      await p.screenshot({ path: out, fullPage: false });
    }

    const info = await p.evaluate(() => {
      /* 窄屏只有折叠块是可见的（右栏那份 #qb-notice 被 CSS 隐藏），所以先试折叠块 */
      const r = document.querySelector('#qb-notice-fold') || document.querySelector('#qb-notice') || document.querySelector('#blog-news');
      if (!r) return { missing: true };
      const av = r.querySelector('.qb-note-av');
      const bb = r.getBoundingClientRect();
      const h3 = document.querySelector('#sidebar_news h3');
      const sg = r.querySelector('.qb-note-sign');
      return {
        w: Math.round(bb.width), h: Math.round(bb.height),
        name: (r.querySelector('.qb-note-name') || {}).textContent,
        sign: ((r.querySelector('.qb-note-sign-t') || {}).textContent || ''),
        avBox: av ? Math.round(av.getBoundingClientRect().width) + '×' + Math.round(av.getBoundingClientRect().height) : null,
        imgLoaded: !!(av && av.querySelector('img') && av.querySelector('img').naturalWidth > 0),
        /* 上留白 = 标题底/卡顶 → 头像顶；下留白 = 签名底 → 卡底，用来核对是否对称。
           h3 被 display:none（title:false）时它的 rect 全是 0，得退回卡顶算，否则量出 118 这种假数。 */
        gapTop: av ? Math.round(av.getBoundingClientRect().top -
                ((h3 && h3.offsetParent !== null) ? h3.getBoundingClientRect().bottom : bb.top)) : null,
        gapBottom: sg ? Math.round(bb.bottom - sg.getBoundingClientRect().bottom) : null
      };
    });
    console.log(tag, JSON.stringify(info), '| 采样到最长签名：', JSON.stringify(sign), '|', out);
    await ctx.close();
  }
  await browser.close();
})();
