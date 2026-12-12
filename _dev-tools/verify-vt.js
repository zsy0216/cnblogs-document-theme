// 跨页视图过渡（v7.79 最终方案）：新页快照不显示，过渡只让旧页多停 140ms。
//
// 背景：CSS 字段 @view-transition 会在换页时抓新页快照，而抓的那一刻正文还在闸门后
// （opacity:0），抓到的是纯白空页 —— 淡入就是白闪。waitUntil 挡不住（实测过渡
// 200~350ms 照走）。所以最终方案是：
//   ① CSS：old(root) 不动、new(root) 始终 transparent、group 时长 140ms
//   ② 页首：pagereveal 置 __qbVTnav，闸门据此跳过右栏卡片/归档时间线两项等待
//   ③ reduce-motion：skipTransition，退化成普通跳转
// 这里盯三件事：静态接线在不在、两份页首一不一致、运行时行为对不对。
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let bad = 0;
function ck(name, cond, extra) {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || extra === undefined ? '' : '  → ' + JSON.stringify(extra)));
  if (!cond) bad++;
}

const CSS_FIELD = fs.readFileSync(path.join(ROOT, 'dist/paste/样式.min.css'), 'utf8');
const HEAD_AUTHOR = fs.readFileSync(path.join(ROOT, 'dist/author/页首-我的站.html'), 'utf8');
const HEAD_GENERIC = fs.readFileSync(path.join(ROOT, 'dist/paste/页首.html'), 'utf8');
const BUNDLE = fs.readFileSync(path.join(ROOT, 'dist/document-theme.js'), 'utf8');

/* 页首里有多个内联 script，只取含 __qbVTnav 的那个 */
function pickVT(head) {
  return (head.split('<script>').map((x) => x.split('</script>')[0]).find((x) => x.indexOf('__qbVTnav') >= 0) || '');
}

(async () => {
  console.log('[1] CSS 字段：过渡只剩「旧页多停 140ms」');
  ck('有 @view-transition{navigation:auto}', /@view-transition\s*\{\s*navigation\s*:\s*auto/.test(CSS_FIELD));
  ck('顶栏单独命名，避免整条被淡入淡出', /\.qb-nav\s*\{[^}]*view-transition-name\s*:\s*qb-nav/.test(CSS_FIELD));
  /* v7.81：新页顶栏快照不出镜。它不是「和旧页一模一样」—— 选中项底色由脚本加、
     样式在外链里，抓快照那一刻常常「类有了、底色没到」，两张对不上就是底色闪一下。 */
  const oldNav = (CSS_FIELD.match(/::view-transition-old\(qb-nav\)\{[^}]*\}/) || [''])[0];
  const newNav = (CSS_FIELD.match(/::view-transition-new\(qb-nav\)\{[^}]*\}/) || [''])[0];
  ck('old(qb-nav) 原地保持（animation:none + opacity:1）', /animation\s*:\s*none/.test(oldNav) && /opacity\s*:\s*1/.test(oldNav), oldNav);
  ck('new(qb-nav) 不出镜（animation:none + opacity:0）', /animation\s*:\s*none/.test(newNav) && /opacity\s*:\s*0/.test(newNav), newNav);
  ck('选中项底色随页首内联下发（不等外链）', /\.qb-links a\.on\{background:var\(--accent-soft/.test(HEAD_AUTHOR) && /\.qb-links a\.on\{background:var\(--accent-soft/.test(CSS_FIELD));
  const oldRoot = (CSS_FIELD.match(/::view-transition-old\(root\)\{[^}]*\}/) || [''])[0];
  ck('old(root) 不淡出（animation:none + opacity:1）', /animation\s*:\s*none/.test(oldRoot) && /opacity\s*:\s*1/.test(oldRoot), oldRoot);
  const newRoot = (CSS_FIELD.match(/::view-transition-new\(root\)\{[^}]*\}/) || [''])[0];
  ck('new(root) 全程不显示（animation:none + opacity:0）', /animation\s*:\s*none/.test(newRoot) && /opacity\s*:\s*0/.test(newRoot), newRoot);
  ck('不再给新页做淡入（qb-vt-in 已移除）', !/qb-vt-in/.test(CSS_FIELD));
  const grp = (CSS_FIELD.match(/::view-transition-group\(root\)\{[^}]*\}/) || [''])[0];
  ck('group(root) 时长 .14s', /animation-duration\s*:\s*\.?14s/.test(grp), grp);
  ck('减少动效时压成零时长', /prefers-reduced-motion[\s\S]{0,240}animation-duration\s*:\s*0s/.test(CSS_FIELD));

  console.log('[2] 页首：协调段在位（作者版 + 通用版）');
  const vtAuthor = pickVT(HEAD_AUTHOR);
  const vtGeneric = pickVT(HEAD_GENERIC);
  ck('作者版含 __qbVTnav', !!vtAuthor);
  ck('通用版含 __qbVTnav', !!vtGeneric);
  ck('两份内容一致', vtAuthor === vtGeneric);
  ck('监听了 pagereveal', /addEventListener\('pagereveal'/.test(vtAuthor));
  ck('置 __qbVTnav = true', /__qbVTnav\s*=\s*true/.test(vtAuthor));
  ck('给 html 加 qb-vt-nav 类', /classList\.add\('qb-vt-nav'\)/.test(vtAuthor));
  ck('reduce-motion 时 skipTransition', /prefers-reduced-motion[\s\S]{0,160}skipTransition/.test(vtAuthor));
  ck('不再用 waitUntil（已废弃方案）', !/\bvt\.waitUntil\(/.test(vtAuthor.replace(/\/\*[\s\S]*?\*\//g, '')));

  console.log('[3] bundle：闸门读 __qbVTnav，只跳过不推正文的两项');
  ck('bundle 里引用了 __qbVTnav', /__qbVTnav/.test(BUNDLE));
  ck('归档时间线等待被 !vtNav 门控', /arcPending\s*&&\s*!vtNav\s*&&\s*n\s*<\s*60/.test(BUNDLE));
  ck('右栏卡片等待被 !vtNav 门控', /colPending\s*&&\s*!vtNav\s*&&\s*n\s*<\s*30/.test(BUNDLE));
  ck('分类名单仍然要等（没被门控）', /TAXO\.pending\s*&&\s*n\s*<\s*54/.test(BUNDLE) && !/TAXO\.pending\s*&&\s*!vtNav/.test(BUNDLE));

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const VT_JS = vtAuthor;

  async function open(pre, body) {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>vt</title></head><body>
${pre || ''}
<script>${VT_JS}</script>
${body || ''}
</body></html>`;
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
    await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(html), { waitUntil: 'load' });
    return { ctx, page, errs };
  }

  const REVEAL = `<script>
window.__r = { skip: false };
var fake = { skipTransition: function () { window.__r.skip = true; } };
var ev = new Event('pagereveal');
Object.defineProperty(ev, 'viewTransition', { value: fake });
window.dispatchEvent(ev);
</script>`;

  console.log('[4] 运行时：过渡换页 → 置标记 + 加类');
  {
    const { ctx, page, errs } = await open('', REVEAL);
    await page.waitForTimeout(80);
    const r = await page.evaluate(() => ({
      flag: window.__qbVTnav,
      cls: document.documentElement.className,
      skip: window.__r.skip,
    }));
    ck('__qbVTnav 置为 true', r.flag === true, r);
    ck('html 上出现 qb-vt-nav', /\bqb-vt-nav\b/.test(r.cls), r.cls);
    ck('未开 reduce 时不取消过渡', r.skip === false, r);
    ck('无脚本异常', errs.join('|') === '', errs);
    await ctx.close();
  }

  console.log('[5] 运行时：reduce-motion → 取消过渡');
  {
    const PRE = `<script>
window.matchMedia = function (q) { return { matches: /prefers-reduced-motion/.test(q), addEventListener: function () {}, addListener: function () {} }; };
</script>`;
    const { ctx, page, errs } = await open(PRE, REVEAL);
    await page.waitForTimeout(80);
    const r = await page.evaluate(() => ({ flag: window.__qbVTnav, skip: window.__r.skip }));
    ck('仍然置了 __qbVTnav（标记与降级独立）', r.flag === true, r);
    ck('调用了 skipTransition', r.skip === true, r);
    ck('无脚本异常', errs.join('|') === '', errs);
    await ctx.close();
  }

  console.log('[6] 运行时：普通导航（无 viewTransition）什么都不做');
  {
    const { ctx, page, errs } = await open('', `<script>
window.__r = { threw: null };
var ev = new Event('pagereveal');
Object.defineProperty(ev, 'viewTransition', { value: null });
try { window.dispatchEvent(ev); } catch (e) { window.__r.threw = String(e); }
</script>`);
    await page.waitForTimeout(80);
    const r = await page.evaluate(() => ({
      flag: window.__qbVTnav,
      cls: document.documentElement.className,
      threw: window.__r.threw,
    }));
    ck('__qbVTnav 保持 false', r.flag === false, r);
    ck('不加 qb-vt-nav', !/\bqb-vt-nav\b/.test(r.cls), r.cls);
    ck('不抛异常', !r.threw, r.threw);
    await page.waitForTimeout(60);
    ck('无脚本异常', errs.join('|') === '', errs);
    await ctx.close();
  }

  await browser.close();
  console.log(bad ? `\n✗ ${bad} 条未通过` : `\n✓ 全部通过`);
  process.exit(bad ? 1 : 0);
})();
