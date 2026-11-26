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
 *   G 主题色面板（v7.53）：radiogroup / radio 角色、漫游 tabindex、打开即聚焦选中项、
 *     方向键（含首尾循环）切换并当场生效、Home/End、Esc 与 Tab 离开收起并回焦
 *   H 移动端抽屉（v7.54）：隐藏态是 inert 而非 aria-hidden、inert 下链接拿不到焦点、
 *     打开后焦点进入抽屉、Tab/Shift+Tab 在抽屉内循环不外溢、Esc 与遮罩关闭都回焦触发按钮
 *
 * 假页用的是「页首字段」的真实前半段（配置 + 首帧暗色 + 静态顶栏 + NAV_FIXUP），
 * CSS/JS 走本地 dist —— 测的就是读者那条链路，不是另写一份理想结构。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const FIELD_AUTHOR = read('dist/author/页首-我的站.html');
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
<div class="postBody"><div id="cnblogs_post_body" class="blogpost-body"><p>${PARA}</p><h2>小节一</h2><p>${PARA}</p>
<h2>小节二</h2><p>${PARA}</p><h3>小节三</h3><p>${PARA}</p></div></div>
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
    viewport: o.viewport || { width: 1440, height: 900 },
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

  /* ---------- G. 主题色面板：radiogroup 语义与键盘 ---------- */
  console.log('\n[G] 主题色面板：单选组语义 + 焦点管理');
  {
    const { p, errs } = await open(browser);

    const sem = await p.evaluate(() => {
      const pop = document.getElementById('qb-theme-pop');
      const btn = document.getElementById('qb-theme-toggle');
      const dots = [].slice.call(pop.querySelectorAll('.qb-theme-dot'));
      const checked = dots.filter((d) => d.getAttribute('aria-checked') === 'true');
      const zero = dots.filter((d) => d.tabIndex === 0);
      return {
        popRole: pop.getAttribute('role'),
        popLabel: pop.getAttribute('aria-label'),
        orient: pop.getAttribute('aria-orientation'),
        roles: dots.map((d) => d.getAttribute('role')).join(','),
        checkedN: checked.length,
        checkedKey: checked[0] && checked[0].dataset.theme,
        zeroN: zero.length,
        zeroKey: zero[0] && zero[0].dataset.theme,
        haspopup: btn.getAttribute('aria-haspopup'),
        expanded: btn.getAttribute('aria-expanded'),
        controls: btn.getAttribute('aria-controls'),
        btnLabel: btn.getAttribute('aria-label'),
        dotTag: dots[0].tagName,
      };
    });
    expect('面板是 radiogroup', sem.popRole, 'radiogroup');
    expect('组有可读名称', sem.popLabel, '主题色');
    expect('组是横向', sem.orient, 'horizontal');
    expect('色点全是 radio', sem.roles, new Array(6).fill('radio').join(','));
    expect('色点底层仍是 button', sem.dotTag, 'BUTTON');
    expect('恰好一个 aria-checked=true', sem.checkedN, 1);
    expect('默认选中紫', sem.checkedKey, 'purple');
    expect('整组只占一个 Tab 站', sem.zeroN, 1);
    expect('Tab 位落在选中项上', sem.zeroKey, 'purple');
    /* 面板已经不是菜单了，aria-haspopup=true（= menu）会误导读屏 */
    expect('没有 aria-haspopup', sem.haspopup, null);
    expect('aria-expanded 初值', sem.expanded, 'false');
    expect('aria-controls 指向面板', sem.controls, 'qb-theme-pop');
    expect('按钮名称不随状态变', sem.btnLabel, '主题色');

    /* 打开：焦点必须落到当前选中那颗 */
    await p.click('#qb-theme-toggle');
    await p.waitForTimeout(120);
    const opened = await p.evaluate(() => ({
      hidden: document.getElementById('qb-theme-pop').hidden,
      expanded: document.getElementById('qb-theme-toggle').getAttribute('aria-expanded'),
      key: document.activeElement.dataset ? document.activeElement.dataset.theme : null,
    }));
    expect('点按钮展开', opened.hidden, false);
    expect('aria-expanded 同步为 true', opened.expanded, 'true');
    expect('焦点落在选中色点', opened.key, 'purple');

    /* 角色查询：AT 走的就是这条路径（收起时 display:none 不在无障碍树里，所以要打开后查） */
    expect('无障碍树里 6 个 radio', await p.getByRole('radio').count(), 6);
    expect('「紫（默认）」是已选中的那个',
      await p.getByRole('radio', { name: '紫（默认）', checked: true }).count(), 1);
    expect('组本身可被按角色找到',
      await p.getByRole('radiogroup', { name: '主题色' }).count(), 1);

    /* 方向键：焦点与选中一起走，面板不关 */
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(120);
    const right = await p.evaluate(() => ({
      key: document.activeElement.dataset.theme,
      checked: document.querySelector('.qb-theme-dot[aria-checked="true"]').dataset.theme,
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      ls: localStorage.getItem('qb-theme'),
      hidden: document.getElementById('qb-theme-pop').hidden,
      zero: document.querySelectorAll('.qb-theme-dot[tabindex="0"]').length,
      zeroKey: document.querySelector('.qb-theme-dot[tabindex="0"]').dataset.theme,
    }));
    expect('→ 焦点到蓝', right.key, 'blue');
    expect('→ 选中跟着走', right.checked, 'blue');
    expect('→ 配色当场生效', right.accent, '#3b82f6');
    expect('→ 写入 localStorage', right.ls, 'blue');
    expect('方向键不关面板', right.hidden, false);
    expect('Tab 位跟着移动到蓝', right.zero + ':' + right.zeroKey, '1:blue');

    /* 首尾循环：末项 → 第一项 → 末项（方向键在组内转圈，不跳出去） */
    await p.keyboard.press('End');
    await p.waitForTimeout(80);
    expect('End 到末项', await p.evaluate(() => document.activeElement.dataset.theme), 'rose');
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(100);
    expect('末位 → 绕回第一项', await p.evaluate(() => document.activeElement.dataset.theme), 'purple');
    await p.keyboard.press('ArrowLeft');
    await p.waitForTimeout(100);
    const wrap = await p.evaluate(() => ({
      key: document.activeElement.dataset.theme,
      checked: document.querySelector('.qb-theme-dot[aria-checked="true"]').dataset.theme,
    }));
    expect('首位 ← 绕回末项', wrap.key, 'rose');
    expect('绕回时选中同步', wrap.checked, 'rose');

    /* Home / End */
    await p.keyboard.press('Home');
    await p.waitForTimeout(80);
    expect('Home 到第一项', await p.evaluate(() => document.activeElement.dataset.theme), 'purple');

    /* Esc：收起 + 焦点回到触发按钮 */
    await p.keyboard.press('Escape');
    await p.waitForTimeout(100);
    const esc = await p.evaluate(() => ({
      hidden: document.getElementById('qb-theme-pop').hidden,
      expanded: document.getElementById('qb-theme-toggle').getAttribute('aria-expanded'),
      active: document.activeElement.id,
    }));
    expect('Esc 收起面板', esc.hidden, true);
    expect('Esc 后 aria-expanded', esc.expanded, 'false');
    expect('Esc 后焦点回到触发按钮', esc.active, 'qb-theme-toggle');

    /* 纯键盘选色：回车打开 → 焦点在选中项 → 方向键 → 回车确认 → 收起并回焦 */
    await p.keyboard.press('Enter');
    await p.waitForTimeout(120);
    expect('回车展开', await p.evaluate(() => !document.getElementById('qb-theme-pop').hidden), true);
    await p.keyboard.press('ArrowRight');       /* 紫 → 蓝 */
    await p.keyboard.press('Enter');            /* 确认 */
    await p.waitForTimeout(120);
    const kbd = await p.evaluate(() => ({
      hidden: document.getElementById('qb-theme-pop').hidden,
      active: document.activeElement.id,
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      checked: document.querySelector('.qb-theme-dot[aria-checked="true"]').dataset.theme,
      focusVisible: document.getElementById('qb-theme-toggle').matches(':focus-visible'),
    }));
    expect('回车确认后收起', kbd.hidden, true);
    expect('回车确认后回焦', kbd.active, 'qb-theme-toggle');
    expect('选中项即回车前那颗', kbd.checked, 'blue');
    expect('配色随键盘选择生效', kbd.accent, '#3b82f6');
    expect('回焦的按钮是键盘态（有焦点环）', kbd.focusVisible, true);

    /* Tab 离开面板：收起，焦点不被抢回 */
    await p.click('#qb-theme-toggle');
    await p.waitForTimeout(100);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(120);
    const tabOut = await p.evaluate(() => ({
      hidden: document.getElementById('qb-theme-pop').hidden,
      active: document.activeElement.id,
      expanded: document.getElementById('qb-theme-toggle').getAttribute('aria-expanded'),
    }));
    expect('Tab 离开即收起', tabOut.hidden, true);
    expect('Tab 后焦点留在下一个按钮', tabOut.active, 'qb-dark-toggle');
    expect('Tab 收起后 aria-expanded', tabOut.expanded, 'false');

    /* 鼠标点色点：照旧收起 + 回焦 */
    await p.click('#qb-theme-toggle');
    await p.click('.qb-theme-dot[data-theme="teal"]');
    await p.waitForTimeout(120);
    const mouse = await p.evaluate(() => ({
      hidden: document.getElementById('qb-theme-pop').hidden,
      active: document.activeElement.id,
      checked: document.querySelector('.qb-theme-dot[aria-checked="true"]').dataset.theme,
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    }));
    expect('点色点收起', mouse.hidden, true);
    expect('点色点回焦', mouse.active, 'qb-theme-toggle');
    expect('点色点选中态', mouse.checked, 'teal');
    expect('点色点生效', mouse.accent, '#0d9488');
    expect('无脚本异常', errs.join('|'), '');
    await p.context().close();
  }

  /* ---------- H. 移动端抽屉：inert + 焦点陷阱 ---------- */
  console.log('\n[H] 移动端抽屉：inert 取代 aria-hidden，Tab 在抽屉内循环');
  {
    const { p, errs } = await open(browser, { viewport: { width: 390, height: 760 } });

    const shut = await p.evaluate(() => {
      const g = (id) => {
        const r = document.getElementById(id);
        return {
          exists: !!r,
          inert: r.hasAttribute('inert'),
          aria: r.getAttribute('aria-hidden'),
          vis: getComputedStyle(r).visibility,
        };
      };
      return { mtoc: g('qb-mtoc'), mmenu: g('qb-mmenu') };
    });
    truthy('目录抽屉已建', shut.mtoc.exists);
    truthy('导航抽屉已建', shut.mmenu.exists);
    expect('目录抽屉隐藏态是 inert', shut.mtoc.inert, true);
    expect('导航抽屉隐藏态是 inert', shut.mmenu.inert, true);
    /* aria-hidden 与 inert 双写没有意义，留着反而容易在打开时忘删 */
    expect('目录抽屉不再写 aria-hidden', shut.mtoc.aria, null);
    expect('导航抽屉不再写 aria-hidden', shut.mmenu.aria, null);
    /* 老浏览器降级靠这条：inert 不被支持时它是唯一把节点移出 tab 序的机制 */
    expect('降级仍有 visibility:hidden', shut.mtoc.vis, 'hidden');

    /* inert 的核心承诺：装在里面也拿不到焦点。若只写了属性没生效，这条会红 */
    const grabbed = await p.evaluate(() => {
      const a = document.querySelector('#qb-mtoc .qb-mtoc-list a');
      a.focus();
      const m = document.querySelector('#qb-mmenu .qb-mmenu-list a');
      m.focus();
      return { toc: document.activeElement === a, menu: document.activeElement === m };
    });
    expect('inert 下目录链接拿不到焦点', grabbed.toc, false);
    expect('inert 下导航链接拿不到焦点', grabbed.menu, false);

    /* ---- 目录抽屉 ---- */
    await p.focus('#qb-mtoc-fab');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(320);
    const tocOpen = await p.evaluate(() => {
      const root = document.getElementById('qb-mtoc');
      const links = [].slice.call(root.querySelectorAll('.qb-mtoc-list a'));
      const act = document.activeElement;
      return {
        open: root.classList.contains('open'),
        inert: root.hasAttribute('inert'),
        expanded: document.getElementById('qb-mtoc-fab').getAttribute('aria-expanded'),
        inDrawer: root.contains(act),
        onLink: links.indexOf(act),
        isCurrent: act.classList.contains('on'),
        checked: links.filter((a) => a.classList.contains('on')).length,
      };
    });
    expect('回车打开目录抽屉', tocOpen.open, true);
    expect('打开时解掉 inert', tocOpen.inert, false);
    expect('aria-expanded=true', tocOpen.expanded, 'true');
    expect('焦点进入抽屉', tocOpen.inDrawer, true);
    /* 落点是「当前节」而不是固定第一项：spy 会把当前节滚进视口，
       焦点若停在顶上，键盘读者的焦点环就在视口外 */
    expect('焦点落在目录链接上', tocOpen.onLink >= 0, true);
    expect('落在当前高亮的节', tocOpen.isCurrent, true);
    expect('高亮只一条', tocOpen.checked, 1);

    /* Tab 循环：连按 8 次（条目 3 + 关闭 1，够绕两圈）都不该跑出抽屉 */
    const stay = [];
    for (let i = 0; i < 8; i++) {
      await p.keyboard.press('Tab');
      stay.push(await p.evaluate(() => {
        const root = document.getElementById('qb-mtoc');
        return root.contains(document.activeElement);
      }));
    }
    expect('Tab 8 次都没跑出抽屉', stay.every(Boolean), true);

    /* Shift+Tab 同理，反向也不漏 */
    const back = [];
    for (let i = 0; i < 6; i++) {
      await p.keyboard.press('Shift+Tab');
      back.push(await p.evaluate(() => {
        const root = document.getElementById('qb-mtoc');
        return root.contains(document.activeElement);
      }));
    }
    expect('Shift+Tab 6 次都没跑出抽屉', back.every(Boolean), true);

    /* 首尾互跳：在最后一项上 Tab 应回到第一个可聚焦元素（关闭按钮） */
    const wrap = await p.evaluate(() => {
      const root = document.getElementById('qb-mtoc');
      const links = [].slice.call(root.querySelectorAll('.qb-mtoc-list a'));
      links[links.length - 1].focus();
      return document.activeElement === links[links.length - 1];
    });
    expect('先落到末项', wrap, true);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(60);
    const toFirst = await p.evaluate(() => {
      const root = document.getElementById('qb-mtoc');
      const first = root.querySelector('.qb-mtoc-x');
      return { isClose: document.activeElement === first, inDrawer: root.contains(document.activeElement) };
    });
    expect('末项 Tab 回绕到抽屉第一个控件（关闭）', toFirst.isClose + '/' + toFirst.inDrawer, 'true/true');

    /* Esc：收起 + 焦点回触发按钮 + 重新 inert */
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    const tocClosed = await p.evaluate(() => ({
      open: document.getElementById('qb-mtoc').classList.contains('open'),
      inert: document.getElementById('qb-mtoc').hasAttribute('inert'),
      active: document.activeElement.id,
      expanded: document.getElementById('qb-mtoc-fab').getAttribute('aria-expanded'),
      lock: document.documentElement.classList.contains('qb-mtoc-lock'),
    }));
    expect('Esc 收起', tocClosed.open, false);
    expect('收起后重新 inert', tocClosed.inert, true);
    expect('Esc 后焦点回到悬浮按钮', tocClosed.active, 'qb-mtoc-fab');
    expect('aria-expanded 归位', tocClosed.expanded, 'false');
    expect('滚动锁已解', tocClosed.lock, false);

    /* 键盘回车选一条：跳转后焦点必须跟着到目标标题，而不是掉回 body */
    await p.keyboard.press('Enter');
    await p.waitForTimeout(320);
    const hit = await p.evaluate(() => {
      const a = document.querySelectorAll('.qb-mtoc-list a')[1];
      a.focus();
      return a.getAttribute('data-t');
    });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
    const jumped = await p.evaluate((id) => {
      const act = document.activeElement;
      return {
        open: document.getElementById('qb-mtoc').classList.contains('open'),
        id: act && act.id,
        tag: act && act.tagName,
        tabindex: act && act.getAttribute('tabindex'),
      };
    }, hit);
    expect('键盘选条后收起', jumped.open, false);
    expect('焦点落到目标标题', jumped.id, hit);
    expect('落点是标题元素', jumped.tag, 'H2');
    expect('标题临时可聚焦', jumped.tabindex, '-1');

    /* ---- 导航抽屉 ---- */
    await p.focus('#qb-burger');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(320);
    const menuOpen = await p.evaluate(() => {
      const root = document.getElementById('qb-mmenu');
      const links = [].slice.call(root.querySelectorAll('.qb-mmenu-list a'));
      return {
        open: root.classList.contains('open'),
        inert: root.hasAttribute('inert'),
        inDrawer: root.contains(document.activeElement),
        idx: links.indexOf(document.activeElement),
      };
    });
    expect('回车打开导航抽屉', menuOpen.open, true);
    expect('打开时解掉 inert', menuOpen.inert, false);
    expect('焦点进入抽屉', menuOpen.inDrawer, true);
    expect('落点是第一个导航链接', menuOpen.idx, 0);

    const stay2 = [];
    for (let i = 0; i < 10; i++) {
      await p.keyboard.press('Tab');
      stay2.push(await p.evaluate(() => document.getElementById('qb-mmenu').contains(document.activeElement)));
    }
    expect('Tab 10 次都没跑出导航抽屉', stay2.every(Boolean), true);

    /* 遮罩关闭：焦点同样要回汉堡按钮 */
    await p.click('.qb-mmenu-mask', { position: { x: 20, y: 400 } });
    await p.waitForTimeout(260);
    const menuClosed = await p.evaluate(() => ({
      open: document.getElementById('qb-mmenu').classList.contains('open'),
      inert: document.getElementById('qb-mmenu').hasAttribute('inert'),
      active: document.activeElement.id,
      lock: document.documentElement.classList.contains('qb-mmenu-lock'),
    }));
    expect('点遮罩收起', menuClosed.open, false);
    expect('收起后重新 inert', menuClosed.inert, true);
    expect('点遮罩后焦点回汉堡按钮', menuClosed.active, 'qb-burger');
    expect('滚动锁已解', menuClosed.lock, false);

    /* 关着的时候，从紧邻抽屉的元素按下 Tab 也不会落进抽屉。
       inert 的「不可聚焦」与「Tab 跳过」是同一机制，上面两条编程聚焦已证明；
       这里再补一次真实键盘路径，防的是「属性写了但没生效」这种假阳性 */
    await p.focus('#qb-mtoc-fab');
    await p.keyboard.press('Tab');
    await p.waitForTimeout(80);
    const stray = await p.evaluate(() => ({
      inToc: document.getElementById('qb-mtoc').contains(document.activeElement),
      inMenu: document.getElementById('qb-mmenu').contains(document.activeElement),
      active: document.activeElement.tagName + '#' + (document.activeElement.id || ''),
    }));
    expect('从悬浮按钮 Tab 不进目录抽屉', stray.inToc, false);
    expect('也不进导航抽屉', stray.inMenu, false);
    expect('无脚本异常', errs.join('|'), '');
    await p.context().close();
  }

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 条未通过` : '\n✓ 全部通过');
  process.exit(bad ? 1 : 0);
})();
