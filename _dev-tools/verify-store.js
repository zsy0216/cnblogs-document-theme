/**
 * v7.60 专项验证：localStorage 统一存储工具。
 *
 * 背景：主题散落多类 localStorage 键（暗色/主题色/分类缓存/续读/归档），各自写过期判断，
 * 过期了还不一定删。v7.60 收一个统一入口 STORE，新键带「版本 + 时间戳 + 数据」三件套，
 * 读时过期自动删，启动时 gcStore() 统一清过期键 + 旧前缀。
 *
 * 脚本在 IIFE 里，内部函数（STORE / gcStore / readCats）不暴露到 window，
 * 所以这里全部走「seed → 加载页面（boot 里自动 gc）→ 断言 localStorage 最终状态」
 * 这条真实读者链路，不直接调内部函数。
 *
 * 检查项：
 *   A 启动 gc 清掉已登记前缀（qb-cats-v2:）下的过期键，保留未过期的
 *   B 未来时间戳（脏记录）同样被清
 *   C 旧前缀死键（qb-cats-v1: / qb-cats-fail-v1:）被清，新 v2 保留
 *   D 用户偏好键（qb-dark / qb-theme）不被 gc 碰
 *   E 续读键（qb-pos:）过期被 gc 清，未过期保留
 *   F 负缓存（qb-cats-fail-v2:）裸时间戳不被 gc 误删
 *   G 分类缓存读写仍是有效 JSON（统一三件套结构，数据在 d 字段）—— seed 一份合法 v2，
 *     加载后结构未被破坏（readCats 读得到）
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

let pass = 0, fail = 0;
const ok = (name, got, want) => {
  const hit = got === want;
  hit ? pass++ : fail++;
  console.log(`${hit ? '✓' : '✗'} ${name}${hit ? '' : `  → 期望 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`}`);
};

const LIST = `<div id="main"><div id="mainContent"><div class="forFlow">
<div class="day"><div class="postTitle"><a href="#">一篇文章</a></div></div>
</div></div></div>
<div id="sideBarMain"><div id="sidebar_news"><h3>公告</h3><div id="blog-news">x</div></div></div>`;

function page() {
  return `<!doctype html><html><head><meta charset="utf-8">
<title>我的博客 - 博客园</title>
<link rel="stylesheet" href="https://www.cnblogs.com/theme.css"></head>
<body class="skin-custom has-navbar">
${FIELD_PRE}
${LIST}
</body></html>`;
}

/* seed 在脚本加载前写入 localStorage；加载后 boot 里 gcStore 会自动跑一次清理 */
async function run(browser, seed) {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.endsWith('/theme.css')) return r.fulfill({ contentType: 'text/css', body: CSS });
    if (u.endsWith('/document-theme.js')) return r.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: page() });
  });
  await p.goto('https://www.cnblogs.com/zhangshuaiyin/', { waitUntil: 'load' });
  if (seed) await p.evaluate((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, seed);
  await p.addScriptTag({ url: 'https://www.cnblogs.com/document-theme.js' });
  await p.waitForTimeout(500);
  const snapshot = await p.evaluate(() => {
    const keys = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      keys[k] = localStorage.getItem(k);
    }
    return keys;
  });
  await ctx.close();
  return snapshot;
}

(async () => {
  const browser = await chromium.launch();

  /* A + B + C + D + E + F：一次 seed 全部键，加载后看 gc 的分类清理 */
  {
    const seed = {
      // A 过期分类缓存
      'qb-cats-v2:www.cnblogs.com/zhangshuaiyin': JSON.stringify({ v: 2, t: Date.now() - 8 * 864e5, d: ['后端'] }),
      // A 未过期分类缓存
      'qb-cats-v2:www.cnblogs.com/other': JSON.stringify({ v: 2, t: Date.now(), d: ['前端'] }),
      // B 未来时间戳
      'qb-cats-v2:www.cnblogs.com/future': JSON.stringify({ v: 2, t: Date.now() + 864e5, d: ['未来'] }),
      // C 旧前缀
      'qb-cats-v1:www.cnblogs.com/zhangshuaiyin': JSON.stringify({ t: Date.now(), list: ['旧'] }),
      'qb-cats-fail-v1:www.cnblogs.com/zhangshuaiyin': String(Date.now()),
      // D 用户偏好
      'qb-dark': '1',
      'qb-theme': 'blue',
      // E 续读过期
      'qb-pos:/zhangshuaiyin/p/old.html': JSON.stringify({ v: 1, t: Date.now() - 8 * 864e5, d: { y: 999, h: 1000 } }),
      // E 续读未过期
      'qb-pos:/zhangshuaiyin/p/fresh.html': JSON.stringify({ v: 1, t: Date.now(), d: { y: 1234, h: 8000 } }),
      // F 负缓存裸时间戳
      'qb-cats-fail-v2:www.cnblogs.com/zhangshuaiyin': String(Date.now()),
    };
    const s = await run(browser, seed);

    ok('A 过期分类缓存被清', s['qb-cats-v2:www.cnblogs.com/zhangshuaiyin'] === undefined, true);
    ok('A 未过期分类缓存保留', s['qb-cats-v2:www.cnblogs.com/other'] !== undefined, true);
    ok('B 未来时间戳被清', s['qb-cats-v2:www.cnblogs.com/future'] === undefined, true);
    ok('C 旧分类前缀被清', s['qb-cats-v1:www.cnblogs.com/zhangshuaiyin'] === undefined, true);
    ok('C 旧负缓存前缀被清', s['qb-cats-fail-v1:www.cnblogs.com/zhangshuaiyin'] === undefined, true);
    ok('D 暗色偏好键保留', s['qb-dark'], '1');
    ok('D 主题色偏好键保留', s['qb-theme'], 'blue');
    ok('E 续读过期键被清', s['qb-pos:/zhangshuaiyin/p/old.html'] === undefined, true);
    ok('E 续读未过期键保留', s['qb-pos:/zhangshuaiyin/p/fresh.html'] !== undefined, true);
    ok('F 负缓存裸时间戳保留', s['qb-cats-fail-v2:www.cnblogs.com/zhangshuaiyin'] !== undefined, true);
  }

  /* G：合法 v2 分类缓存结构在加载后仍完好（readCats 能读） */
  {
    const seed = {
      'qb-cats-v2:www.cnblogs.com/zhangshuaiyin': JSON.stringify({ v: 2, t: Date.now(), d: ['后端', '前端'] }),
    };
    const s = await run(browser, seed);
    const raw = s['qb-cats-v2:www.cnblogs.com/zhangshuaiyin'];
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) {}
    ok('G 合法 v2 分类缓存加载后仍存在', raw !== undefined, true);
    ok('G 结构是统一三件套（d 是数组）', parsed !== null && parsed.d instanceof Array, true);
    ok('G 数据可读', JSON.stringify(parsed.d), JSON.stringify(['后端', '前端']));
  }

  await browser.close();

  console.log(`\n通过 ${pass} / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
