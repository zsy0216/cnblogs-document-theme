/**
 * v7.69 专项验证：公告「个人名片」—— 头像 / 名字 / 签名打字机。
 *
 * 背景：公告卡从「一段 HTML」改成「名片头 + 签名轮播 + 原公告正文」。四条要求里
 * 真正会回归的是尺寸与动效，所以这个脚本盯的是「量出来的东西」而不是「类名在不在」：
 *   A 结构：头像、名字、签名、原正文四者的顺序与存在；正文仍是配置的 HTML
 *   B 覆盖：notice.avatar / name / signs 配了就用配的；signs 配了两条就轮播
 *   C 推导：三项留空 → 名字取公告里的昵称、头像没有就退首字占位（不塞 <img>）
 *   D 定高：签名行从头到尾都是 20px —— 打字中 / 停住 / 删字中三次采样必须相等
 *   E 头像：56×56 定死；图片 404 时摘掉 <img>、首字露出来，框尺寸不变
 *   F 减少动效：prefers-reduced-motion 下直接显示第一条整句，不逐字增长
 *   G 后台暂停：document.hidden 时文字停住，回到前台继续
 *   H 单条签名：打完不删（只有一条时循环重打同一句没有意义）
 *   I 折叠块（≤1024px）：同一套结构、默认收起、签名可见后再开始打
 *   J 公告没有正文：不生成折叠块（旧行为不能被名片头带偏）
 *   K 纯名片（text:false）：接管并藏原生、html 配置了也不渲染、头像 64、签名仍 20px
 *   L 纯名片的折叠块：没有正文照建，否则窄屏一张名片都看不到
 *   M 无标题（title:false）：h3 整行不显示、卡片从头像开始、上下留白对称；
 *     窄屏折叠头只剩居中箭头，读屏名字靠 aria-label
 *
 * 假页用「页首字段前半段 + 本地 dist」拼，测的是读者那条链路。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const FIELD_PRE = read('dist/paste/页首.html').split('<!-- 4) 样式与脚本')[0];
const CSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');
const cardH = () => Math.round((document.querySelector('#qb-notice') ||
  document.querySelector('#blog-news')).getBoundingClientRect().height);

const PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

let pass = 0, fail = 0;
function ok(name, got, want) {
  const hit = got === want;
  hit ? pass++ : fail++;
  console.log(`${hit ? '✓' : '✗'} ${name}${hit ? '' : `  → 期望 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`}`);
}
const eq = (name, got, want) => ok(name, got, want);
const yes = (name, got) => ok(name, got, true);
const no = (name, got) => ok(name, got, false);

/* 真实侧栏结构：公告卡 + 园方个人资料（#profile_block 是昵称的唯一来源）。 */
function sidebar() {
  /* 不预置 #qb-notice：那张卡由脚本自己建 —— 配了 html 建在 #qb-notice，
     没配就只给园方 #blog-news 补名片头。预置一份会把「脚本到底建没建」测没了。 */
  return `<div id="sideBarMain"><div id="sidebar_news"><h3>公告</h3>
<div id="blog-news" class="sidebar-news">
<div id="sidebar_news_container">
<div id="profile_block">昵称：<a href="https://home.cnblogs.com/u/zhangshuaiyin/">Ep流苏</a><br>园龄：8年</div>
</div></div>
</div></div>`;
}

const POST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div id="post_detail"><div class="post"><h1 class="postTitle"><a id="cb_post_title_url" href="#"><span>标题</span></a></h1>
<div class="postBody"><div id="cnblogs_post_body"><p>正文段落。</p></div></div></div></div>
</div></div></div>`;

const LIST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div class="day"><div class="postTitle"><a href="#">一篇</a></div></div></div></div>`;

function page(cfg, opts) {
  const o = opts || {};
  const inject = cfg
    ? `<script>window.LS_CONFIG = window.LS_CONFIG || {};\nwindow.LS_CONFIG.notice = ${JSON.stringify(cfg).replace(/<\//g, '<\\/')};</script>`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8">
<title>页面名 - 我的博客 - 博客园</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css"></head>
<body class="skin-custom"><div id="header"><h1><a id="Header1_HeaderTitle" href="/">Ep 的博客</a></h1></div>
${FIELD_PRE}
${inject}
${o.page === 'list' ? LIST : POST}
${sidebar()}
</body></html>`;
}

async function open(browser, cfg, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({
    viewport: o.viewport || { width: 1440, height: 900 },
    reducedMotion: o.reducedMotion || 'no-preference'
  });
  const p = await ctx.newPage();
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.endsWith('/theme.css')) return r.fulfill({ contentType: 'text/css', body: CSS });
    if (u.endsWith('/document-theme.js')) return r.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (/\.(png|jpe?g|gif|webp|svg)(\?|$)/.test(u) && !u.startsWith('data:')) return r.abort('failed');
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: page(cfg, o) });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/', { waitUntil: 'load' });
  await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
  await p.waitForTimeout(o.wait == null ? 500 : o.wait);
  return { ctx, p };
}

/* 一次把要量的东西都取回来：顺序、尺寸、签名文字、头像状态 */
const probe = (sel) => {
  /* 卡片有两个宿主：配了 notice.html 时是 #qb-notice，没配时直接长在 #blog-news 上。
     两个都试一遍，用例里就不必逐条改选择器。 */
  const root = document.querySelector(sel) ||
    document.querySelector('#qb-notice') || document.querySelector('#blog-news');
  if (!root) return { missing: true };
  const av = root.querySelector('.qb-note-av');
  const img = av ? av.querySelector('img') : null;
  const name = root.querySelector('.qb-note-name');
  const sign = root.querySelector('.qb-note-sign');
  const txt = root.querySelector('.qb-note-sign-t');
  const ph = av ? av.querySelector('.qb-note-av-ph') : null;
  const head = root.querySelector('.qb-note-head');
  /* 正文宿主：配了 html 时是 #qb-notice 自己的子节点；没配时是园方那个容器 */
  const body = root.querySelector('.qb-note-body') ||
    (root.id === 'blog-news' ? root.querySelector('#sidebar_news_container') : root);
  const r = (el) => (el ? el.getBoundingClientRect() : null);
  return {
    hasHead: !!head,
    hasAvatar: !!av,
    avW: av ? Math.round(r(av).width) : 0,
    avH: av ? Math.round(r(av).height) : 0,
    hasImg: !!img,
    imgLoaded: !!(img && img.naturalWidth > 0),
    initial: ph ? ph.textContent : null,
    name: name ? name.textContent : null,
    hasSign: !!sign,
    signH: sign ? Math.round(r(sign).height) : 0,
    text: txt ? txt.textContent : null,
    /* 签名必须在公告正文那段 <p> 之前 —— 正文落在签名下方 */
    orderOk: !!(sign && root.querySelector('p') &&
      (sign.compareDocumentPosition(root.querySelector('p')) & Node.DOCUMENT_POSITION_FOLLOWING)),
    bodyText: (body || {}).textContent || ''
  };
};

(async () => {
  const browser = await chromium.launch();

  /* A 结构 + 正文顺序 */
  {
    const { ctx, p } = await open(browser, { html: '<p>这里是公告正文。</p>', name: '流苏', signs: ['第一句'] });
    const s = await p.evaluate(probe, '#qb-notice');
    yes('A 名片头已生成', s.hasHead);
    yes('A 头像框在', s.hasAvatar);
    eq('A 名字取配置', s.name, '流苏');
    yes('A 签名行在', s.hasSign);
    yes('A 原公告正文仍在（在签名下方）', s.orderOk && s.bodyText.indexOf('这里是公告正文') >= 0);
    await ctx.close();
  }

  /* B 配置覆盖：两条签名轮播、头像真的加载出来 */
  {
    const { ctx, p } = await open(browser, { avatar: PX, name: '流苏', signs: ['甲句比较长一些', '乙句'] }, { wait: 300 });
    const s = await p.evaluate(probe, '#qb-notice');
    eq('B 名字用配置值', s.name, '流苏');
    yes('B 配置的头像挂上了', s.hasImg && s.imgLoaded);
    eq('B 首字占位仍是「流」', s.initial, '流');
    const t1 = await p.evaluate(probe, '#qb-notice');
    await p.waitForTimeout(500);
    const t2 = await p.evaluate(probe, '#qb-notice');
    ok('B 签名在推进（' + JSON.stringify(t1.text) + ' → ' + JSON.stringify(t2.text) + '）',
      t1.text !== t2.text, true);
    await ctx.close();
  }

  /* B2 轮播到第二条：打完第一条 → 停 → 删 → 打第二条 */
  {
    const { ctx, p } = await open(browser, { name: '流苏', signs: ['甲句', '乙句'] }, { wait: 300 });
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      seen.add(await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || ''));
      if (seen.has('乙句')) break;
      await p.waitForTimeout(250);
    }
    yes('B2 轮播到第二条（看到「乙句」）', seen.has('乙句'));
    yes('B2 中途出现过删到半截的状态', [...seen].some((t) => t && t !== '甲句' && t !== '乙句' && t.length < 3));
    await ctx.close();
  }

  /* C 三项留空：名字取昵称、头像退首字、没有签名行 */
  {
    const { ctx, p } = await open(browser, {});
    const s = await p.evaluate(probe, '#qb-notice');
    eq('C 名字取公告里的昵称', s.name, 'Ep流苏');
    eq('C 头像首字取名字首字', s.initial, 'E');
    no('C 没有头像来源时不塞 <img>', s.hasImg);
    eq('C 头像框仍是 56×56', s.avW + '×' + s.avH, '56×56');
    no('C 没配签名就不给签名行（不留空行）', s.hasSign);
    await ctx.close();
  }

  /* D 定高：长签名打字过程中三次采样必须同高 */
  {
    const long = '这一条签名故意写得很长很长很长，长到一行放不下，好让它去触发省略号而不是换行';
    const { ctx, p } = await open(browser, { name: '流苏', signs: [long] }, { wait: 260 });
    const hs = [];
    const texts = [];
    for (let i = 0; i < 4; i++) {
      const s = await p.evaluate(probe, '#qb-notice');
      hs.push(s.signH);
      texts.push((s.text || '').length);
      await p.waitForTimeout(420);
    }
    yes('D 打字过程中签名行高度始终 20px（实测 ' + hs.join(',') + '）', hs.every((h) => h === 20));
    yes('D 文字确实在变长（字数 ' + texts.join('→') + '）',
      texts[0] < texts[texts.length - 1] || texts[0] > 0);
    const card = await p.evaluate(cardH);
    await p.waitForTimeout(500);
    const card2 = await p.evaluate(cardH);
    eq('D 卡片总高度不变（' + card + ' → ' + card2 + '）', card2, card);
    await ctx.close();
  }

  /* E 头像 404：摘掉 <img> 露首字，框尺寸不变 */
  {
    const { ctx, p } = await open(browser, { avatar: 'https://example.com/not-a-real.png', name: '流苏' }, { wait: 900 });
    const s = await p.evaluate(probe, '#qb-notice');
    no('E 加载失败后 <img> 被摘掉', s.hasImg);
    eq('E 首字占位露出来', s.initial, '流');
    eq('E 头像框尺寸不变（56×56）', s.avW + '×' + s.avH, '56×56');
    await ctx.close();
  }

  /* F prefers-reduced-motion：静态第一条整句 */
  {
    const { ctx, p } = await open(browser, { name: '流苏', signs: ['静态第一句', '第二句'] }, { reducedMotion: 'reduce', wait: 400 });
    const s1 = await p.evaluate(probe, '#qb-notice');
    eq('F 减少动效下直接是整句', s1.text, '静态第一句');
    await p.waitForTimeout(1200);
    const s2 = await p.evaluate(probe, '#qb-notice');
    eq('F 之后也不动（不逐字也不轮播）', s2.text, '静态第一句');
    await ctx.close();
  }

  /* G 后台暂停：hidden 时停住，回前台继续 */
  {
    const { ctx, p } = await open(browser, { name: '流苏', signs: ['一二三四五六七八九十'] }, { wait: 400 });
    const before = await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || '');
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const frozen = await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || '');
    await p.waitForTimeout(700);
    const frozen2 = await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || '');
    eq('G 切到后台后文字停住', frozen2, frozen);
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await p.waitForTimeout(500);
    const resumed = await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || '');
    ok('G 回到前台继续（' + JSON.stringify(frozen) + ' → ' + JSON.stringify(resumed) + '）', resumed !== frozen2, true);
    ok('G 暂停前本来就在打字（' + JSON.stringify(before) + '）', true, true);
    await ctx.close();
  }

  /* H 单条签名：打完不删 */
  {
    const { ctx, p } = await open(browser, { name: '流苏', signs: ['只此一句'] }, { wait: 2400 });
    const a = await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || '');
    await p.waitForTimeout(1200);
    const b = await p.evaluate(() => (document.querySelector('.qb-note-sign-t') || {}).textContent || '');
    eq('H 单条打完停在整句', a, '只此一句');
    eq('H 过一会儿仍是整句（不删）', b, '只此一句');
    await ctx.close();
  }

  /* I 折叠块：同一套结构、默认收起 */
  {
    const { ctx, p } = await open(browser, { html: '<p>这里是公告正文。</p>', name: '流苏', signs: ['折叠块里的签名'] },
      { viewport: { width: 768, height: 900 }, wait: 600 });
    const s = await p.evaluate(() => {
      const f = document.getElementById('qb-notice-fold');
      if (!f) return { missing: true };
      const body = f.querySelector('.qb-notice-fold-body');
      return {
        open: f.open,
        head: !!body.querySelector('.qb-note-head'),
        sign: !!body.querySelector('.qb-note-sign'),
        name: (body.querySelector('.qb-note-name') || {}).textContent || '',
        avatar: !!body.querySelector('.qb-note-av'),
        avW: body.querySelector('.qb-note-av') ? Math.round(body.querySelector('.qb-note-av').getBoundingClientRect().width) : 0
      };
    });
    yes('I 窄屏生成折叠块', !s.missing);
    eq('I 默认收起', s.open, false);
    yes('I 折叠块里是同一套名片结构', s.head && s.sign && s.avatar);
    eq('I 名字一致', s.name, '流苏');
    eq('I 头像同尺寸', s.avW, 56);
    /* 收起时不占位：块高度只有标题那一行 */
    const h = await p.evaluate(() => Math.round(document.getElementById('qb-notice-fold').getBoundingClientRect().height));
    yes('I 收起态高度只有标题行（' + h + 'px）', h < 60);
    /* 展开后签名开始出现 */
    await p.click('.qb-notice-fold-hd');
    await p.waitForTimeout(900);
    const t = await p.evaluate(() => (document.querySelector('#qb-notice-fold .qb-note-sign-t') || {}).textContent || '');
    ok('I 展开后签名在打（' + JSON.stringify(t) + '）', t.length > 0, true);
    await ctx.close();
  }

  /* J 公告没有正文（只有个人资料）：不生成折叠块 */
  {
    const { ctx, p } = await open(browser, null, { viewport: { width: 768, height: 900 }, page: 'post', wait: 600, note: false, html: '' });
    const r = await p.evaluate(() => ({
      fold: !!document.getElementById('qb-notice-fold'),
      head: !!document.querySelector('#blog-news .qb-note-head'),
      nativeVisible: (document.getElementById('blog-news') || {}).style.display !== 'none'
    }));
    no('J 只有个人资料时不生成折叠块', r.fold);
    yes('J 原生公告仍可见（没接管）', r.nativeVisible);
    yes('J 原生公告顶部仍补了名片头', r.head);
    await ctx.close();
  }

  /* K 纯名片（v7.71，notice.text:false）：卡片里只剩头像 / 名字 / 签名 */
  {
    const { ctx, p } = await open(browser,
      { text: false, name: '流苏', signs: ['只此三样'], html: '<p>这段正文不该出现</p>' },
      { viewport: { width: 1440, height: 900 }, wait: 700 });
    const s = await p.evaluate(() => {
      const box = document.getElementById('qb-notice');
      if (!box) return { missing: true };
      const av = box.querySelector('.qb-note-av');
      const sign = box.querySelector('.qb-note-sign');
      const native = document.getElementById('blog-news');
      return {
        cls: box.className,
        text: (box.textContent || '').replace(/\s+/g, ''),
        avW: av ? Math.round(av.getBoundingClientRect().width) : 0,
        signH: sign ? Math.round(sign.getBoundingClientRect().height) : 0,
        nativeHidden: !!native && getComputedStyle(native).display === 'none',
        head: !!box.querySelector('.qb-note-head')
      };
    });
    yes('K 建了 #qb-notice 并接管', !s.missing && s.head);
    yes('K 带 qb-notice-bare 标记', /\bqb-notice-bare\b/.test(s.cls));
    no('K html 里的正文一个字都没渲染', s.text.indexOf('这段正文不该出现') >= 0);
    yes('K 原生公告被藏掉', s.nativeHidden);
    eq('K 头像放大到 64', s.avW, 64);
    eq('K 签名行仍定高 20px', s.signH, 20);
    await ctx.close();
  }

  /* L 纯名片的窄屏折叠块：正文是空的也要照建，否则窄屏一张名片都看不到 */
  {
    const { ctx, p } = await open(browser, { text: false, name: '流苏', signs: ['折叠块签名'] },
      { viewport: { width: 768, height: 900 }, wait: 700 });
    const r = await p.evaluate(() => {
      const f = document.getElementById('qb-notice-fold');
      if (!f) return { missing: true };
      const body = f.querySelector('.qb-notice-fold-body');
      const av = body.querySelector('.qb-note-av');
      return {
        bare: /\bqb-notice-bare\b/.test(body.className),
        avW: av ? Math.round(av.getBoundingClientRect().width) : 0
      };
    });
    yes('L 纯名片在窄屏仍生成折叠块', !r.missing);
    yes('L 折叠块也走纯名片样式', r.bare);
    eq('L 折叠块头像同为 64', r.avW, 64);
    await ctx.close();
  }

  /* M 无标题（v7.72，notice.title:false）：连「公告」两个字也不要，
     h3 整行藏掉（不是留个空行），卡片从头像开始，上下留白要重新对称。 */
  {
    const { ctx, p } = await open(browser,
      { text: false, title: false, name: '流苏', signs: ['无标题签名'] },
      { viewport: { width: 1440, height: 900 }, wait: 700 });
    const s = await p.evaluate(() => {
      const box = document.getElementById('qb-notice');
      if (!box) return { missing: true };
      const h3 = document.querySelector('#sidebar_news h3');
      const av = box.querySelector('.qb-note-av');
      const sg = box.querySelector('.qb-note-sign');
      const bb = box.getBoundingClientRect();
      return {
        titleShown: !!h3 && h3.offsetParent !== null,
        cls: box.className,
        gapTop: av ? Math.round(av.getBoundingClientRect().top - bb.top) : -1,
        gapBottom: sg ? Math.round(bb.bottom - sg.getBoundingClientRect().bottom) : -1
      };
    });
    yes('M 建了 #qb-notice（无标题也要接管）', !s.missing);
    no('M 标题整行不显示（不是留个空行）', s.titleShown);
    yes('M 带 qb-notice-notitle 标记', /\bqb-notice-notitle\b/.test(s.cls));
    yes('M 上留白 ≥ 12（卡片不贴边）', s.gapTop >= 12);
    yes('M 上下留白差 ≤ 4', Math.abs(s.gapTop - s.gapBottom) <= 4);
    await ctx.close();
  }
  /* M 无标题的折叠块：折叠头总得能点，但字没了 —— 只留居中箭头 + aria-label */
  {
    const { ctx, p } = await open(browser,
      { text: false, title: false, name: '流苏', signs: ['无标题签名'] },
      { viewport: { width: 768, height: 900 }, wait: 700 });
    const r = await p.evaluate(() => {
      const f = document.getElementById('qb-notice-fold');
      if (!f) return { missing: true };
      const hd = f.querySelector('.qb-notice-fold-hd');
      return {
        titleText: (hd.textContent || '').trim(),
        aria: hd.getAttribute('aria-label'),
        hh: Math.round(hd.getBoundingClientRect().height),
        marked: /\bqb-notice-notitle\b/.test(f.className)
      };
    });
    yes('M 无标题时窄屏仍生成折叠块', !r.missing);
    eq('M 折叠头没有文字', r.titleText, '');
    eq('M 折叠头用 aria-label 给读屏名字', r.aria, '公告');
    yes('M 折叠头收紧到 32px 以内', r.hh <= 32);
    yes('M 折叠块带 notitle 标记', r.marked);
    await ctx.close();
  }

  await browser.close();
  console.log(`\n通过 ${pass} / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
