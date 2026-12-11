/**
 * v7.55 专项验证：≤1024px 右栏消失后的替代入口。
 *
 * 背景：右栏在 1024 断点整列 display:none，但汉堡按钮原本只在 860 以下出现，
 * 于是 861~1024 这段成了空洞 —— 公告、搜索、排行全都没有入口。
 *
 * 检查项：
 *   A 断点对齐：三档宽度下「右栏隐藏 / 汉堡出现 / 菜单让位」必须同步
 *     （1440 全显示；1024 与 861 都是右栏无、汉堡有）——861 正是旧断点漏掉的那段
 *   B 抽屉搜索（≤1024）：克隆在导航列表之后、位于 panel 内、不复制 id、
 *     内联 onclick 已摘、输入框可聚焦且 Tab 序列包含它
 *   C 搜索提交：回车与点按钮两条路都要「写回原输入框 + 点原按钮」，
 *     不能自己拼 URL（园方可能是谷歌、可能是 zzk，读者也可能换过）
 *   D 公告折叠块：只在文章页、默认收起、内容与侧栏一致、剔除 #profile_block、
 *     桌面不显示、列表页不生成、notice.show=false 不生成、公告为空不生成
 *   E 暗色：折叠块走变量，暗色下底色是深色卡（不是写死白底）
 *
 * 假页用「页首字段前半段 + 本地 dist」拼，测的是读者那条链路。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const FIELD_PRE = read('dist/author/页首-我的站.html').split('<!-- 4) 样式与脚本')[0];
const CSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');
const SRC_CSS = read('css/theme-v7.css');

const PARA = '这是一段用来凑字数的正文，讨论的是窄屏下右栏内容的去处。'.repeat(8);

/* 侧栏：公告（主题渲染的 #qb-notice）+ 园方搜索框（含一个会写回 window.__q 的按钮） */
const SIDEBAR = `<div id="sideBar"><div id="sideBarMain">
<div id="sidebar_news" class="newsItem"><h3 class="catListTitle">公告</h3>
<div id="blog-news" class="sidebar-news" style="display:none"><div id="sidebar_news_container">
<div id="profile_block">昵称：<a href="#">测试站</a><br>园龄：3年</div></div></div>
<div class="sidebar-news" id="qb-notice">
<p>我是 <b>测试站</b></p><p>记录笔记。<br>欢迎交流</p>
<p class="qb-notice-tip">转载请注明出处</p>
<p class="qb-notice-links"><a href="#">GitHub</a><a href="#">RSS</a></p></div>
</div>
<div id="leftcontentcontainer"><div id="blog-sidecolumn">
<div id="sidebar_search" class="sidebar-block"><div class="mySearch my-search">
<h3 class="catListTitle">搜索</h3>
<div id="sidebar_search_box"><div id="widget_my_google" class="div_my_zzk">
<input type="text" name="google_q" id="google_q" class="input_my_zzk">&nbsp;
<input type="button" value="谷歌搜索" class="btn_my_zzk"
 onclick="window.__q=document.getElementById('google_q').value;window.__hits=(window.__hits||0)+1">
</div></div></div></div>
</div></div></div></div>`;

const POST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div id="post_detail"><div id="topics"><div class="post">
<h1 class="postTitle"><a id="cb_post_title_url" href="https://www.cnblogs.com/zhangshuaiyin/p/fake.html"><span>窄屏替代入口</span></a></h1>
<div class="postBody"><div id="cnblogs_post_body" class="blogpost-body"><p>${PARA}</p><h2>小节一</h2><p>${PARA}</p></div></div>
<div class="postDesc">posted @ 2026-11-26</div>
</div></div></div></div></div>`;

/* 公告为空：只有园方的 #blog-news（里面是个人资料），没有 #qb-notice */
const SIDEBAR_NO_NOTICE = SIDEBAR.replace(/<div class="sidebar-news" id="qb-notice">[\s\S]*?<\/p><\/div>/, '');

/* 列表页：没有 #post_detail，只有 .day / .postTitle */
const LIST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div class="day"><div class="dayTitle"><a href="#">2026年11月</a></div>
<div class="postTitle"><a class="postTitle2" href="#">一篇文章</a></div>
<div class="postCon"><div class="c_b_p_desc">摘要</div></div></div>
</div></div>`;

function page(body, pre, extra) {
  return `<!doctype html><html><head><meta charset="utf-8">
<title>窄屏替代入口 - 我的博客 - 博客园</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css"></head><body>
${pre}${body}${extra || ''}</body></html>`;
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
function has(label, text, needle) {
  const ok = text.indexOf(needle) >= 0;
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}: ${ok ? '有' : '缺 ' + JSON.stringify(needle)}`);
}

async function open(browser, o = {}) {
  const ctx = await browser.newContext({
    viewport: o.viewport || { width: 1440, height: 900 },
    colorScheme: o.scheme || 'light',
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });

  const html = page(o.body == null ? POST + SIDEBAR : o.body, o.pre == null ? FIELD_PRE : o.pre, o.extra);
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (u.endsWith('/theme.css')) return route.fulfill({ contentType: 'text/css', body: o.css || CSS });
    if (u.endsWith('/document-theme.js')) {
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });

  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/fake.html', { waitUntil: 'load' });
  if (o.bundle !== false) {
    await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
    await p.waitForTimeout(520);
  }
  return { ctx, p, errs };
}

/* 一屏之内的关键状态 */
const probe = (p) => p.evaluate(() => {
  const disp = (s) => {
    const e = document.querySelector(s);
    return e ? getComputedStyle(e).display : 'missing';
  };
  const fold = document.getElementById('qb-notice-fold');
  return {
    side: disp('#sideBarMain'),
    burger: disp('.qb-burger'),
    links: disp('.qb-links'),
    fold: fold ? getComputedStyle(fold).display : 'missing',
    open: fold ? fold.open : null,
    summary: fold ? fold.querySelector('summary').textContent.trim() : '',
  };
});

(async () => {
  const browser = await chromium.launch();

  console.log('\n[A] 断点对齐：右栏消失处就是汉堡出现处');
  for (const [w, want] of [[1440, 'flex/none'], [1024, 'none/flex'], [861, 'none/flex'], [768, 'none/flex']]) {
    const { ctx, p } = await open(browser, { viewport: { width: w, height: 860 } });
    const s = await probe(p);
    expect(`${w}px 右栏/汉堡`, `${s.side}/${s.burger}`, want);
    if (w !== 1440) expect(`${w}px 菜单让位`, s.links, 'none');
    /* v7.63：桌面连 DOM 都不建（不再靠 CSS display:none 藏），所以是 missing */
    if (w === 1440) expect('1440px 桌面不生成折叠块', s.fold, 'missing');
    else expect(`${w}px 折叠块显示`, s.fold, 'block');
    await ctx.close();
  }

  console.log('\n[B] 抽屉里的搜索（1024 与 768 都要有）');
  for (const w of [1024, 768]) {
    const { ctx, p, errs } = await open(browser, { viewport: { width: w, height: 860 } });
    const s = await p.evaluate(() => {
      const box = document.querySelector('#qb-mmenu .qb-mmenu-panel .qb-mmenu-search');
      if (!box) return { has: false };
      const panel = document.querySelector('#qb-mmenu .qb-mmenu-panel');
      const kids = [].slice.call(panel.children).map((c) => c.className);
      const input = box.querySelector('input[type="text"], input:not([type])');
      return {
        has: true,
        kids,
        afterList: kids.indexOf('qb-mmenu-search') === kids.length - 1 && kids.indexOf('qb-mmenu-list') >= 0,
        sameNode: input === document.getElementById('google_q'),
        idCount: document.querySelectorAll('#google_q').length,
        inline: box.innerHTML.indexOf('onclick') >= 0,
        label: input ? input.getAttribute('aria-label') : '',
        inTrap: !!input && !!input.getClientRects().length,
      };
    });
    expect(`${w}px 有搜索区`, s.has, true);
    expect(`${w}px 在导航列表之后`, s.afterList, true);
    expect(`${w}px 输入框不是原节点`, s.sameNode, false);
    expect(`${w}px 没有重复 id`, s.idCount, 1);
    expect(`${w}px 内联 onclick 已摘`, s.inline, false);
    expect(`${w}px 输入框有名称`, s.label, '搜索本站');
    expect(`${w}px 输入框可聚焦`, s.inTrap, true);
    expect(`${w}px 无脚本异常`, errs.join('|'), '');
    await ctx.close();
  }

  console.log('\n[C] 搜索提交：写回原输入框再点原按钮');
  {
    const { ctx, p } = await open(browser, { viewport: { width: 390, height: 780 } });
    await p.click('#qb-burger');
    await p.waitForTimeout(320);
    await p.fill('.qb-mmenu-search input', '三栏布局');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(200);
    expect('回车：原按钮被点了一次', await p.evaluate(() => window.__hits), 1);
    expect('回车：原输入框拿到值', await p.evaluate(() => document.getElementById('google_q').value), '三栏布局');
    expect('回车：原按钮读到同一个值', await p.evaluate(() => window.__q), '三栏布局');

    /* 点克隆按钮走同一条路 */
    await p.evaluate(() => { window.__hits = 0; });
    await p.fill('.qb-mmenu-search input', '懒加载');
    await p.click('.qb-mmenu-search input[type="button"]');
    await p.waitForTimeout(200);
    expect('点按钮：同样写回', await p.evaluate(() => window.__q), '懒加载');
    expect('点按钮：只触发一次', await p.evaluate(() => window.__hits), 1);

    /* 空值不该提交，也不该把原框清空 */
    await p.evaluate(() => { window.__hits = 0; });
    await p.fill('.qb-mmenu-search input', '   ');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    expect('空值不提交', await p.evaluate(() => window.__hits), 0);
    await ctx.close();
  }

  console.log('\n[D] 公告折叠块');
  {
    const { ctx, p } = await open(browser, { viewport: { width: 768, height: 860 } });
    const d = await p.evaluate(() => {
      const f = document.getElementById('qb-notice-fold');
      const body = f ? f.querySelector('.qb-notice-fold-body') : null;
      const host = f ? f.parentNode : null;
      return {
        exists: !!f,
        tag: f ? f.tagName : '',
        open: f ? f.open : null,
        summary: f ? f.querySelector('summary').textContent.trim() : '',
        summaryAria: f ? (f.querySelector('summary').getAttribute('aria-label') || '') : '',
        hasNote: !!body && body.textContent.indexOf('记录笔记') >= 0,
        hasProfile: !!body && !!body.querySelector('#profile_block'),
        profileText: !!body && body.textContent.indexOf('园龄') >= 0,
        ids: body ? body.querySelectorAll('[id]').length : -1,
        beforeBody: host ? host.querySelector('.postBody') !== null &&
          (f.compareDocumentPosition(host.querySelector('.postBody')) & Node.DOCUMENT_POSITION_FOLLOWING) > 0 : false,
      };
    });
    expect('文章页生成折叠块', d.exists, true);
    expect('是 details', d.tag, 'DETAILS');
    expect('默认收起', d.open, false);
    /* v7.72 起作者站 notice.title=false：标题不再写「公告」两个字，
       改显示名片上的名字（现在是「Ep流苏」形态），读屏名称仍是「公告」。 */
    truthy('标题有名字（title:false 时用昵称）', d.summary.length > 0);
    expect('读屏名称仍是「公告」', d.summaryAria, '公告');
    expect('内容与侧栏一致', d.hasNote, true);
    expect('剔除个人资料', d.hasProfile, false);
    expect('不残留「园龄」', d.profileText, false);
    expect('克隆内无 id', d.ids, 0);
    expect('位置在正文之前', d.beforeBody, true);
    await ctx.close();
  }
  {
    /* 列表页：不加 */
    const { ctx, p } = await open(browser, { viewport: { width: 768, height: 860 }, body: LIST + SIDEBAR });
    expect('列表页不生成', await p.evaluate(() => !!document.getElementById('qb-notice-fold')), false);
    await ctx.close();
  }
  {
    /* notice.show=false：跟着关掉 */
    const { ctx, p } = await open(browser, {
      viewport: { width: 768, height: 860 },
      pre: FIELD_PRE + '<script>window.LS_CONFIG.notice.show=false;</script>',
    });
    expect('notice.show=false 不生成', await p.evaluate(() => !!document.getElementById('qb-notice-fold')), false);
    await ctx.close();
  }
  {
    /* 公告正文为空：#blog-news 里只剩 profile_block —— 不该拿「关于我」当公告。
       v7.71 起作者站是「纯名片」（notice.text=false），正文清空不代表整块不要：
       头像/名字/签名还要在手机上看得见，所以折叠块照建，只是里面是名片。
       这里同时钉住「即便走名片分支，也不许把 profile_block 带进来」。 */
    const { ctx, p } = await open(browser, {
      viewport: { width: 768, height: 860 },
      body: POST + SIDEBAR_NO_NOTICE,
      pre: FIELD_PRE + '<script>window.LS_CONFIG.notice.html="";</script>',
    });
    const has = await p.evaluate(() => {
      const f = document.getElementById('qb-notice-fold');
      return {
        exists: !!f,
        bare: f ? !!f.querySelector('.qb-notice-bare') : false,
        profile: f ? !!f.querySelector('#profile_block') : false,
      };
    });
    expect('正文为空时名片仍建折叠块', has.exists, true);
    truthy('折叠块里是名片形态', has.bare);
    expect('仍不拿「关于我」当内容', has.profile, false);
    await ctx.close();
  }

  console.log('\n[E] 暗色与键盘');
  {
    const { ctx, p } = await open(browser, {
      viewport: { width: 768, height: 860 }, scheme: 'dark',
    });
    const dark = await p.evaluate(() => {
      const f = document.getElementById('qb-notice-fold');
      const hd = f.querySelector('.qb-notice-fold-hd');
      hd.focus();
      const cs = getComputedStyle(f);
      const hs = getComputedStyle(hd);
      return {
        bg: cs.backgroundColor,
        color: hs.color,
        fv: hd.matches(':focus-visible'),
        outline: getComputedStyle(hd).outlineStyle,
      };
    });
    /* 暗色卡是 #161b22 = rgb(22, 27, 34)，写死白底就会是 rgb(255, 255, 255) */
    expect('暗色下是深色卡', dark.bg, 'rgb(22, 27, 34)');
    truthy('暗色下文字不是黑', dark.color !== 'rgb(31, 35, 41)');
    expect('summary 键盘聚焦', dark.fv, true);
    expect('summary 有焦点环', dark.outline, 'solid');

    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    expect('回车展开', await p.evaluate(() => document.getElementById('qb-notice-fold').open), true);
    await p.keyboard.press('Space');
    await p.waitForTimeout(150);
    expect('空格收起', await p.evaluate(() => document.getElementById('qb-notice-fold').open), false);
    await ctx.close();
  }
  {
    /* 抽屉里 Tab 能到搜索框：从最后一个导航项按 Tab */
    const { ctx, p } = await open(browser, { viewport: { width: 390, height: 780 } });
    await p.click('#qb-burger');
    await p.waitForTimeout(320);
    const reach = await p.evaluate(() => {
      const panel = document.querySelector('.qb-mmenu-panel');
      const items = [].slice.call(panel.querySelectorAll('a, input, button'));
      const input = panel.querySelector('.qb-mmenu-search input');
      return { count: items.length, idx: items.indexOf(input), last: items.indexOf(items[items.length - 1]) };
    });
    truthy('搜索框在抽屉的焦点序列里', reach.idx >= 0);
    expect('搜索框不是第一项（导航优先）', reach.idx > 0, true);
    await ctx.close();
  }

  console.log('\n[F] 静态产物');
  has('CSS 里汉堡断点是 1024', SRC_CSS, 'html.qb-mnav .qb-burger');
  {
    /* 1024 块里必须有汉堡规则，860 块里必须没有 —— 否则就是又错位了 */
    const at1024 = SRC_CSS.slice(SRC_CSS.indexOf('@media screen and (max-width: 1024px)'),
      SRC_CSS.indexOf('@media screen and (max-width: 860px)'));
    has('1024 块含汉堡显示', at1024, 'html.qb-mnav .qb-burger');
    has('1024 块含菜单让位', at1024, 'html.qb-mnav .qb-links');
    const at860 = SRC_CSS.slice(SRC_CSS.indexOf('@media screen and (max-width: 860px)'),
      SRC_CSS.indexOf('/* ---------- 11. 移动端目录抽屉'));
    const dup = at860.indexOf('html.qb-mnav .qb-burger') >= 0;
    expect('860 块不再重复汉堡规则', dup, false);
    has('产物里有折叠块样式', CSS, '.qb-notice-fold');
    has('产物里有抽屉搜索样式', CSS, '.qb-mmenu-search');
    has('脚本里有折叠块构建', BUNDLE, 'qb-notice-fold');
    /* v7.63 三道防线：尺寸规则在全局、SVG 自带属性、脚本有窄屏守卫与跨断点监听 */
    const before1024 = SRC_CSS.slice(0, SRC_CSS.indexOf('@media screen and (max-width: 1024px)'));
    has('chevron 尺寸规则在全局（不只在窄屏媒体查询里）', before1024, '.qb-notice-fold-hd svg');
    has('脚本里 chevron 自带 width/height', BUNDLE, 'width="14" height="14"');
    has('脚本里有窄屏守卫', BUNDLE, 'foldIsNarrow');
    has('脚本里有跨断点监听', BUNDLE, 'FOLD_MQ');
  }

  console.log('\n[G] 版本错位：JS 新版 + CSS 里没有折叠块规则（模拟 v7.44 回源）');
  /* 把 CSS 里所有 qb-notice-fold 选择器改名 = 旧版那份根本没有这套规则。
     v7.62 及以前的脚本在桌面也建折叠块，chevron 只有 viewBox、尺寸又只写在
     ≤1024px 媒体查询里 —— 于是桌面 SVG 撑满容器，正文被推下几百像素。
     实测事故：chevron 被撑到约 440×280px，正文下移约 700px。 */
  const OLD_CSS = CSS.split('qb-notice-fold').join('qb-notice-fold-old');
  {
    const base = await open(browser, { viewport: { width: 1440, height: 900 } });
    const baseTop = await base.p.evaluate(() =>
      Math.round(document.querySelector('.postBody').getBoundingClientRect().top));
    await base.ctx.close();

    const mis = await open(browser, { viewport: { width: 1440, height: 900 }, css: OLD_CSS });
    const s = await mis.p.evaluate(() => {
      const big = [].slice.call(document.querySelectorAll('svg')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 60 || r.height > 60;
      }).map((el) => ({
        w: Math.round(el.getBoundingClientRect().width),
        h: Math.round(el.getBoundingClientRect().height),
      }));
      return {
        fold: !!document.getElementById('qb-notice-fold'),
        big,
        top: Math.round(document.querySelector('.postBody').getBoundingClientRect().top),
      };
    });
    expect('错位时桌面不建折叠块 DOM', s.fold, false);
    expect('错位时没有超大 SVG', s.big.length, 0);
    truthy('正文位置与正常一致（未被推下）', Math.abs(s.top - baseTop) < 10);
    expect('错位时无脚本异常', mis.errs.join('|'), '');
    await mis.ctx.close();
  }
  {
    /* 第二道防线：即使 CSS 完全没有尺寸规则，窄屏 chevron 也该是 14px（inline 属性兜底） */
    const { ctx, p } = await open(browser, { viewport: { width: 768, height: 860 }, css: OLD_CSS });
    const svg = await p.evaluate(() => {
      const el = document.querySelector('#qb-notice-fold .qb-notice-fold-hd svg');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        w: Math.round(r.width), h: Math.round(r.height),
        aw: el.getAttribute('width'), ah: el.getAttribute('height'),
      };
    });
    expect('旧 CSS 下窄屏 chevron 有 inline width', svg && svg.aw, '14');
    expect('旧 CSS 下窄屏 chevron 有 inline height', svg && svg.ah, '14');
    expect('旧 CSS 下窄屏 chevron 渲染宽 14', svg && svg.w, 14);
    expect('旧 CSS 下窄屏 chevron 渲染高 14', svg && svg.h, 14);
    await ctx.close();
  }

  console.log('\n[H] 跨断点：桌面↔窄屏自动增删折叠块');
  {
    const { ctx, p, errs } = await open(browser, { viewport: { width: 1440, height: 900 } });
    expect('桌面起始无折叠块', await p.evaluate(() => !!document.getElementById('qb-notice-fold')), false);
    await p.setViewportSize({ width: 768, height: 860 });
    await p.waitForTimeout(260);
    expect('桌面→窄屏 自动补建', await p.evaluate(() => !!document.getElementById('qb-notice-fold')), true);
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.waitForTimeout(260);
    expect('窄屏→桌面 自动移除', await p.evaluate(() => !!document.getElementById('qb-notice-fold')), false);
    expect('跨断点无脚本异常', errs.join('|'), '');
    await ctx.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\n全部通过' : `\n${bad} 条未通过`);
  process.exit(bad === 0 ? 0 : 1);
})();
