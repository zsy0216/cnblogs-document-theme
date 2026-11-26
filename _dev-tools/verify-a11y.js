/**
 * v7.52 专项验证：暗色开关的交互语义（P1-9 第 1 条）。
 *
 * 检查项：
 *   A 静态产物：两份页首 + 手写兜底 + 两个 CSS 产物，都是 <button>，
 *     不再有 href="javascript:void(0)"，aria-pressed / aria-label / 焦点环都在
 *   B 预渲染期（jsDelivr 全挂）：按钮已经是 button，NAV_FIXUP 会按 <html> 上的类补正
 *     aria-pressed —— 暗色读者不会先被念一遍「未按下」
 *   C 脚本接管后：renderNav 重建的仍是 button，点击时类与 aria-pressed 同步翻转
 *   D 键盘：Tab 可达、空格/回车都能切、键盘焦点有可见焦点环、鼠标点完不留环
 *   E 深链与系统偏好：localStorage=1 首帧即 true；系统暗色跟随；手动选过不被顶掉
 *   F nav.dark:false：按钮被移除且不报错
 *
 * 假页用的是「页首字段」的真实前半段（配置 + 首帧暗色 + 静态顶栏 + NAV_FIXUP），
 * CSS/JS 走本地 dist —— 测的就是读者那条链路，不是另写一份理想结构。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const FIELD_AUTHOR = read('dist/paste/页首-我的站.html');
const FIELD_GENERIC = read('dist/paste/页首.html');
const FIELD_CSS = read('dist/paste/样式.min.css');
const CSS = read('css/theme-v7.min.css');
const BUNDLE = read('dist/document-theme.js');
const HAND = read('snippets/head-nav-v7.html');
const SRC = read('snippets/footer-script-v7.html');

/* 页首字段的前半段 = 配置 + 首帧暗色 + 静态顶栏 + NAV_FIXUP。
   后半段是资源加载器，本测试用路由接管，不跑它（免得测到 CDN）。 */
const FIELD_PRE = FIELD_AUTHOR.split('<!-- 4) 样式与脚本')[0];

const PARA = '这是一段用来凑字数的正文，讨论的是暗色开关的语义。'.repeat(8);

const SKELETON = `<div id="page_begin_html"></div>
<div id="main"><div id="mainContent"><div class="forFlow">
<div id="post_detail"><div id="topics"><div class="post">
<h1 class="postTitle"><a id="cb_post_title_url" href="https://www.cnblogs.com/zhangshuaiyin/p/fake.html"><span>暗色开关语义</span></a></h1>
<div class="postBody"><div id="cnblogs_post_body" class="blogpost-body"><p>${PARA}</p><h2>小节</h2><p>${PARA}</p></div></div>
<div class="postDesc">posted @ <span id="post-date" data-date-updated="2026-11-26 20:00">2026-11-26 20:00</span>&nbsp;
<a href="https://www.cnblogs.com/zhangshuaiyin">Ep流苏</a>&nbsp;阅读(<span id="post_view_count">1</span>)</div>
</div></div></div></div></div>
<div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer"></div></div></div>
<div id="footer"></div>`;

function page(pre) {
  return `<!doctype html><html><head><meta charset="utf-8">
<title>暗色开关语义 - 我的博客 - 博客园</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css"></head><body>
${pre}${SKELETON}</body></html>`;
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
function lacks(label, text, needle) {
  const ok = text.indexOf(needle) < 0;
  if (!ok) bad++;
  console.log(`  ${ok ? '✓' : '✗'} ${label}: ${ok ? '无' : '仍有 ' + JSON.stringify(needle)}`);
}

/**
 * @param {object} o  pre（页首前半段）/ bundle（是否注入脚本）/ dark（localStorage）/
 *                   scheme（系统配色）/ init（额外注入脚本）
 */
async function open(browser, o = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: o.scheme || 'light',
  });
  if (o.dark != null) {
    await ctx.addInitScript((v) => localStorage.setItem('qb-dark', v), o.dark);
  }
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });

  const html = page(o.pre == null ? FIELD_PRE : o.pre);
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

  await p.goto('https://www.cnblogs.com/zhangshuaiyin/p/fake.html', { waitUntil: 'load' });
  /* 预渲染态就在这里取；要测脚本接管就继续注入 */
  const pre = await state(p);
  if (o.bundle !== false) {
    await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
    await p.waitForTimeout(500);
  }
  return { ctx, p, errs, pre };
}

function state(p) {
  return p.evaluate(() => {
    const b = document.getElementById('qb-dark-toggle');
    if (!b) return { missing: true };
    const cs = getComputedStyle(b);
    return {
      tag: b.tagName, type: b.getAttribute('type'),
      pressed: b.getAttribute('aria-pressed'),
      label: b.getAttribute('aria-label'),
      href: b.getAttribute('href'),
      cls: document.documentElement.classList.contains('qb-dark'),
      iconHidden: (b.querySelector('i') || {}).getAttribute
        ? b.querySelector('i').getAttribute('aria-hidden') : null,
      icon: (b.querySelector('i') || {}).textContent,
      w: cs.width, h: cs.height, radius: cs.borderRadius,
      border: cs.borderTopWidth, bg: cs.backgroundColor,
      font: cs.fontSize,
      ls: localStorage.getItem('qb-dark'),
    };
  });
}

(async () => {
  const browser = await chromium.launch();

  /* ---------- A. 静态产物 ---------- */
  console.log('\n[A] 静态产物只有一种写法');
  {
    for (const [name, text] of [['页首.html', FIELD_GENERIC], ['页首-我的站.html', FIELD_AUTHOR],
                                ['head-nav-v7.html', HAND]]) {
      has(name + ' 是 button', text, '<button type="button"');
      has(name + ' 带 aria-pressed', text, 'aria-pressed="false"');
      has(name + ' 带 aria-label', text, 'aria-label="切换暗色模式"');
      has(name + ' 图标被 aria-hidden', text, 'id="qb-dark-icon" aria-hidden="true"');
      lacks(name + ' 没有 javascript: 链接', text, 'href="javascript:void(0)"');
      lacks(name + ' 没有把 id 挂在 a 上', text, '<a id="qb-dark-toggle"');
      lacks(name + ' 没有 rel=nofollow', text, 'rel="nofollow noopener"><i id="qb-dark-icon"');
    }
    has('脚本源码建 button', SRC, "mk('button', 'qb-dark-btn')");
    lacks('脚本源码不再写 href', SRC, "btn.href = 'javascript:void(0)'");
    has('样式含焦点环', CSS, '#qb-dark-toggle:focus-visible');
    has('字段 CSS 含焦点环', FIELD_CSS, '#qb-dark-toggle:focus-visible');
    has('字段 CSS 复位按钮外观', FIELD_CSS, 'padding:0;border:0');
    lacks('打包产物无 javascript:void', BUNDLE, 'javascript:void');
  }

  /* ---------- B. 预渲染期（脚本全挂） ---------- */
  console.log('\n[B] 预渲染期：只有页首字段，没有 document-theme.js');
  {
    const light = await open(browser, { bundle: false });
    const b = light.pre;
    expect('节点是 BUTTON', b.tag, 'BUTTON');
    expect('type=button', b.type, 'button');
    expect('浅色下 aria-pressed', b.pressed, 'false');
    expect('有无障碍名称', b.label, '切换暗色模式');
    expect('没有 href', b.href, null);
    expect('图标不进名称', b.iconHidden, 'true');
    expect('图标还是月亮', b.icon, '🌙');
    expect('36×36 圆形', b.w + ' / ' + b.h + ' / ' + b.radius, '36px / 36px / 50%');
    expect('按钮边框被清掉', b.border, '0px');
    expect('按钮底色被清掉', b.bg, 'rgba(0, 0, 0, 0)');
    expect('字号 16px', b.font, '16px');

    /* 暗色读者：静态 HTML 只能写 false，靠 NAV_FIXUP 当场补正 */
    const dark = await open(browser, { bundle: false, dark: '1' });
    const d = dark.pre;
    expect('暗色下类已挂上', d.cls, true);
    expect('暗色下 aria-pressed 被补正', d.pressed, 'true');
    expect('暗色下图标换成太阳', d.icon, '☀️');
  }

  /* ---------- C. 脚本接管 ---------- */
  console.log('\n[C] 脚本接管：点击切换');
  {
    const { p } = await open(browser);
    const s = await state(p);
    expect('接管后仍是 BUTTON', s.tag, 'BUTTON');
    expect('接管后 aria-pressed 对齐类', s.pressed, String(s.cls));

    await p.click('#qb-dark-toggle');
    await p.waitForTimeout(120);
    const on = await state(p);
    expect('点亮后类为暗', on.cls, true);
    expect('点亮后 aria-pressed', on.pressed, 'true');
    expect('点亮后图标是太阳', on.icon, '☀️');
    expect('点亮后写入 localStorage', on.ls, '1');

    /* 角色 + 名称 + 状态一起查：aria-label 若被 emoji 污染，exact 匹配会落空 */
    const onBtn = await p.getByRole('button', { name: '切换暗色模式', exact: true, pressed: true }).count();
    expect('无障碍树里是「按下」状态的同名按钮', onBtn, 1);

    await p.click('#qb-dark-toggle');
    await p.waitForTimeout(120);
    const off = await state(p);
    expect('再点回到浅色', off.cls, false);
    expect('再点 aria-pressed', off.pressed, 'false');
    expect('再点写入 0', off.ls, '0');
  }

  /* ---------- D. 键盘 ---------- */
  console.log('\n[D] 键盘可达且焦点可见');
  {
    const { p } = await open(browser);
    /* 从头按 Tab，直到落在开关上（品牌 1 + 菜单 9 + 主题色 1 + 开关） */
    let hit = '';
    for (let i = 0; i < 30; i++) {
      await p.keyboard.press('Tab');
      hit = await p.evaluate(() => (document.activeElement && document.activeElement.id) || '');
      if (hit === 'qb-dark-toggle') break;
    }
    expect('Tab 能到达开关', hit, 'qb-dark-toggle');

    const ring = await p.evaluate(() => {
      const b = document.activeElement;
      const cs = getComputedStyle(b);
      return {
        fv: b.matches(':focus-visible'),
        style: cs.outlineStyle, w: cs.outlineWidth, color: cs.outlineColor,
      };
    });
    expect('键盘聚焦命中 :focus-visible', ring.fv, true);
    expect('焦点环是实线', ring.style, 'solid');
    truthy('焦点环宽度 ≥2px: ' + ring.w, parseFloat(ring.w) >= 2);

    /* 空格：原生 button 的默认激活键 */
    await p.keyboard.press('Space');
    await p.waitForTimeout(120);
    const sp = await state(p);
    expect('空格切到暗色', sp.cls, true);
    expect('空格后 aria-pressed', sp.pressed, 'true');

    /* 回车 */
    await p.keyboard.press('Enter');
    await p.waitForTimeout(120);
    const en = await state(p);
    expect('回车切回浅色', en.cls, false);
    expect('回车后 aria-pressed', en.pressed, 'false');

    /* 鼠标点击不该留焦点环，否则每次点完都挂一圈彩边。
       先把焦点移开再点：Chromium 的焦点没发生转移时不会重新判定模态，
       一直按着 Tab 聚焦的按钮再点一下，:focus-visible 会保持着 —— 那不是样式的问题。 */
    await p.click('#cnblogs_post_body h2');
    await p.click('#qb-dark-toggle');
    await p.waitForTimeout(120);
    const mouse = await p.evaluate(() => {
      const b = document.getElementById('qb-dark-toggle');
      const cs = getComputedStyle(b);
      return { fv: b.matches(':focus-visible'), style: cs.outlineStyle, w: cs.outlineWidth };
    });
    expect('鼠标点击不算 focus-visible', mouse.fv, false);
    /* 判 outline-style 而不是宽度：Chromium 对未生效的 outline 仍把 outline-width
       报成指定值（这里 3px），只有 style:none 才代表「没有环」。 */
    expect('鼠标点击后没有焦点环', mouse.style, 'none');
  }

  /* ---------- E. 深链与系统偏好 ---------- */
  console.log('\n[E] 首帧状态随存储与系统偏好');
  {
    const link = await open(browser, { dark: '1' });
    expect('存过 qb-dark=1：预渲染即按下', link.pre.pressed, 'true');
    expect('存过 qb-dark=1：接管后仍按下', (await state(link.p)).pressed, 'true');

    const sys = await open(browser, { scheme: 'dark' });
    expect('系统暗色：预渲染即按下', sys.pre.pressed, 'true');
    expect('系统暗色：接管后仍按下', (await state(sys.p)).pressed, 'true');

    const manual = await open(browser, { scheme: 'dark', dark: '0' });
    expect('系统暗色但手动选过浅色', manual.pre.pressed, 'false');
    expect('系统暗色但手动选过浅色（接管后）', (await state(manual.p)).pressed, 'false');
  }

  /* ---------- F. 关掉开关 ---------- */
  console.log('\n[F] nav.dark:false');
  {
    const pre = FIELD_PRE.replace('<div class="qb-nav"',
      '<script>window.LS_CONFIG.nav.dark=false;</script><div class="qb-nav"');
    const { p, errs } = await open(browser, { pre });
    expect('按钮被移除', await p.evaluate(() => !!document.getElementById('qb-dark-toggle')), false);
    expect('不报错', errs.join('|'), '');
    /* 没有按钮时点别处不该抛错：主题色面板还能开 */
    await p.click('#qb-theme-toggle');
    await p.waitForTimeout(120);
    expect('其余顶栏交互照常', await p.evaluate(() => !document.getElementById('qb-theme-pop').hidden), true);
  }

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 条未通过` : '\n✓ 全部通过');
  process.exit(bad ? 1 : 0);
})();
