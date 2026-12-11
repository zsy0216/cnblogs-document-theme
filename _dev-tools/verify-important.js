/* !important 清理的对拍验证
   ------------------------------------------------------------
   改一层 !important，最怕的是「在假页上看着一样，到园方页面上被原生样式
   盖回去」。所以这里的基准页不是自造的空壳，而是：
     1) 线上文章页的真实 body（curl 下来、剥掉脚本与样式引用）；
     2) 园方真实的 blog-common.min.css（首次运行下载并缓存到 .cache/）；
     3) 页面上再插一组主题自建组件的 fixture（目录 / 分类条 / 归档时间线 /
        分页 / 分类标签 / 页脚署名）—— 这些是这次动过的节点，静态页里没有。

   两份主题 CSS 跑同一个 DOM：
     A = 改动前（默认取 git HEAD 的 css/theme-v7.css）
     B = 当前工作区
   逐个元素比 computed style 与几何位置。任何一条不同都算不通过 ——
   「去掉 !important 但渲染没变」正是这一步要的结论。

   用法：
     node _dev-tools/verify-important.js              亮色 + 暗色各跑一轮
     node _dev-tools/verify-important.js --before x.css
*/
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CACHE = path.join(__dirname, '.cache');
const VENDOR = path.join(CACHE, 'blog-common.min.css');
const SNAP = path.join(CACHE, 'post.html');
const AFTER = path.join(ROOT, 'css', 'theme-v7.css');

const argv = process.argv.slice(2);
const bi = argv.indexOf('--before');
const BEFORE = bi >= 0 ? argv[bi + 1] : path.join(CACHE, 'theme-before.css');
/* 颜色单独判：去 !important 的验收看的是「布局与命中的规则有没有变」，
   而配色会被有意改动（v7.51 就把 --meta/--num 调深了）。
   默认颜色差异只列出、不判失败；要严格比颜色加 --strict-color。 */
const STRICT_COLOR = argv.includes('--strict-color');

const COLOR_PROPS = ['color', 'background-color', 'border-top-color', 'border-bottom-color'];
/* 这三类只影响观感、不移动盒子的（fixture 里 @rect 完全没变，实测）：
   有意改配色/字重/透明度是常事，默认逐条列出而不判死。
   要严格比，加 --strict-color。 */
const VISUAL_PROPS = COLOR_PROPS.concat(['font-weight', 'opacity']);
const PROPS = [
  'display', 'position', 'float', 'width', 'height',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  ...COLOR_PROPS, 'font-size', 'font-weight', 'line-height',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-style', 'border-bottom-style',
  'border-radius', 'box-shadow', 'text-decoration-line', 'opacity', 'visibility',
  'top', 'left', 'z-index', 'max-height', 'overflow-x', 'overflow-y',
];

/* 自建组件 fixture：结构照页脚脚本实际产出的来 */
const FIXTURE = `
<div id="qb-fixture" style="max-width:760px;margin:0 auto">
  <div class="qb-catbar">
    <a href="#" class="on">全部</a><a href="#">随笔</a><a href="#" class="qb-cat-more">更多</a>
  </div>
  <ul class="qb-toc-list">
    <li class="qb-lv2"><a href="#" class="on">一级标题</a></li>
    <li class="qb-lv3"><a href="#">1.1 二级</a></li>
    <li class="qb-lv4"><a href="#">1.1.1 三级</a></li>
    <li class="qb-lv3 qb-nonum"><a href="#">自带编号的标题</a></li>
  </ul>
  <div class="qb-archive">
    <div class="qb-arc-hd"><span class="qb-arc-title">全部归档</span><span class="qb-arc-meta">120 篇</span></div>
    <div class="qb-arc-yhd"><span class="qb-arc-yname">2026</span><span class="qb-arc-ytotal">88</span></div>
    <div class="qb-arc-mo qb-arc-cur">
      <div class="qb-arc-mhd"><a class="qb-arc-mname" href="#">11 月</a><span class="qb-arc-mcount">6 篇</span><span class="qb-arc-mline"></span></div>
      <ul class="qb-arc-list">
        <li class="qb-arc-item"><a class="qb-arc-link" href="#"><span class="qb-arc-d">11-26</span><span class="qb-arc-t">正文图片加载优先级</span><span class="qb-arc-r">12</span></a></li>
        <li class="qb-arc-item qb-arc-pend">·····</li>
      </ul>
      <div class="qb-arc-tip">这段没抓到，<a class="qb-arc-jump" href="#">打开该月 ↗</a></div>
    </div>
    <div class="qb-arc-cap"><span class="qb-arc-cap-t">以下月份只给入口</span></div>
    <div class="qb-arc-idx">
      <div class="qb-arc-idx-row"><span class="qb-arc-idx-y">2026</span>
        <div class="qb-arc-idx-ms">
          <a class="qb-arc-idx-m on" href="#">11 <i>6</i></a>
          <a class="qb-arc-idx-m" href="#">10 <i>9</i></a>
        </div>
      </div>
    </div>
  </div>
  <div class="qb-pager-bar qb-pager-top"><div class="pager"><a href="#">上一页</a></div></div>
  <div class="qb-pager-bar">
    <div class="qb-pager">
      <span class="qb-dis qb-prev">上一页</span>
      <a href="#">1</a><span class="qb-cur">2</span><a href="#">3</a>
      <a href="#" class="qb-next">下一页</a>
    </div>
  </div>
  <div class="qb-pager-bar" data-qb-empty><div class="pager"></div></div>
  <div class="qb-tax">
    <a class="qb-tax-cat" href="#"><i class="qb-tax-dot"></i>前端</a>
    <a href="#">CSS</a><a href="#">性能</a><button class="qb-tax-more">+2</button>
  </div>
</div>`;

const CREDIT = `<div class="qb-credit">© 2026 <a href="#">流苏</a> · <span class="qb-credit-name">cnblogs-document-theme</span></div>`;

function ensure() {
  fs.mkdirSync(CACHE, { recursive: true });
  if (!fs.existsSync(VENDOR)) {
    console.log('· 首次运行，下载园方 blog-common.min.css …');
    execSync('curl -s -A "Mozilla/5.0" "https://www.cnblogs.com/css/blog-common.min.css" -o "' + VENDOR + '"');
  }
  if (!fs.existsSync(SNAP)) {
    console.log('· 首次运行，抓一页真实文章页作 DOM 基准 …');
    execSync('curl -s -A "Mozilla/5.0" "https://www.cnblogs.com/zhangshuaiyin/p/23587183" -o "' + SNAP + '"');
  }
  /* 基准要跟 HEAD 走：只在文件不存在时写一次的话，提交之后仍拿上一版比，
     每次都是「有差异」，门禁形同虚设。用 sha 记一下，HEAD 变了就刷新。 */
  const sha = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();
  const stamp = BEFORE + '.sha';
  const cached = fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').trim() : '';
  if (!fs.existsSync(BEFORE) || cached !== sha) {
    console.log('· 取 git HEAD 的 CSS 作为改动前基准 …');
    const head = execSync('git show HEAD:css/theme-v7.css', { cwd: ROOT, maxBuffer: 8 << 20 }).toString();
    fs.writeFileSync(BEFORE, head);
    fs.writeFileSync(stamp, sha);
  }
}

/* 真实 body + fixture；剥掉所有脚本与样式引用（样式由我们按顺序注入） */
function buildHtml() {
  const raw = fs.readFileSync(SNAP, 'utf8');
  const m = /<body[^>]*>([\s\S]*)<\/body>/i.exec(raw);
  if (!m) throw new Error('快照里没找到 body');
  let body = m[1]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<link[^>]*>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  if (body.indexOf('id="footer"') >= 0) {
    body = body.replace(/(<div id="footer"[^>]*>)/i, '$1' + CREDIT);
  } else {
    body += CREDIT;
  }
  body += FIXTURE;
  return '<!doctype html><html class="qb-ready"><head><meta charset="utf-8">'
    + '<title>对拍</title></head><body>' + body + '</body></html>';
}

const COLLECT = (props) => {
  const out = [];
  const all = document.querySelectorAll('body *');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'link' || tag === 'meta') continue;
    const cs = getComputedStyle(el);
    const o = {};
    props.forEach((p) => (o[p] = cs.getPropertyValue(p)));
    const r = el.getBoundingClientRect();
    o['@rect'] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 2) / 2).join(',');
    out.push({
      key: tag + '#' + (el.id || '-') + '.' + (el.className && el.className.baseVal === undefined
        ? String(el.className).trim().replace(/\s+/g, '.') : '-'),
      idx: i,
      s: o,
    });
  }
  return out;
};

async function snap(browser, html, cssList, dark) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  /* 外链字体/图片一律掐掉：A、B 是两次独立渲染，任何「谁先加载完」的差异
     都会算成布局差异。曾经因为中文字体回落时机不同，同一条规则被误判成
     「#main 矮了 856px」，重跑一次又全绿 —— 假红比漏报更浪费人。 */
  await p.route('**/*', (route) => {
    const t = route.request().resourceType();
    if (t === 'image' || t === 'font' || t === 'media') return route.abort();
    return route.continue();
  });
  await p.setContent(html, { waitUntil: 'load' });
  for (const f of cssList) await p.addStyleTag({ path: f });
  if (dark) await p.evaluate(() => document.body.classList.add('qb-dark', 'has-navbar'));
  // 关掉动画：否则 fade-in 的中间帧会让 opacity 差一点
  await p.addStyleTag({ content: '*,*::before,*::after{animation:none !important;transition:none !important}' });
  await p.evaluate(() => (document.fonts ? document.fonts.ready : null));
  await p.waitForTimeout(180);
  const data = await p.evaluate(COLLECT, PROPS);
  await ctx.close();
  return data;
}

function diff(a, b) {
  const layout = [];
  const color = [];
  /* v7.75：标题行改 flex 才能把「复制链接」摆到右侧，a 由 inline 变 flex 项
     （display/width/height/@rect 随之变化）。这是有意的布局改动，不是 !important 被盖回去。
     只接受标题行这两个元素；其它任何元素的几何变化仍然严格比对。 */
  const ACCEPTED_LAYOUT = [/^h1#.*\.postTitle$/, /^a#cb_post_title_url/];
  const accepted = [];
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i], y = b[i];
    if (x.key !== y.key) { layout.push('元素序列错位：' + x.key + ' vs ' + y.key); break; }
    for (const p of PROPS.concat(['@rect'])) {
      if (x.s[p] === y.s[p]) continue;
      const line = x.key + ' 的 ' + p + '：' + x.s[p] + ' → ' + y.s[p];
      const ok = ACCEPTED_LAYOUT.some((re) => re.test(x.key));
      if (ok) accepted.push(line);
      else (VISUAL_PROPS.includes(p) ? color : layout).push(line);
    }
  }
  if (a.length !== b.length) layout.push('元素数量 ' + a.length + ' → ' + b.length);
  return { layout, color, accepted };
}

(async () => {
  ensure();
  const html = buildHtml();
  const browser = await chromium.launch({ channel: 'chrome' });
  let bad = 0;

  for (const dark of [false, true]) {
    const A = await snap(browser, html, [VENDOR, BEFORE], dark);
    const B = await snap(browser, html, [VENDOR, AFTER], dark);
    const d = diff(A, B);
    const tag = dark ? '[暗色]' : '[亮色]';
    if (d.layout.length) {
      bad += d.layout.length;
      console.log('✗ ' + tag + ' ' + d.layout.length + ' 处布局差异（前 12 条）：');
      d.layout.slice(0, 12).forEach((x) => console.log('   ' + x));
    } else {
      console.log('✓ ' + tag + ' ' + A.length + ' 个元素 × ' + (PROPS.length + 1 - VISUAL_PROPS.length)
        + ' 项布局/几何计算样式完全一致');
    }
    if (d.accepted && d.accepted.length) {
      console.log('· ' + tag + ' ' + d.accepted.length + ' 处已接受的布局差异（v7.75 标题行改 flex，按钮就该占位）：');
      d.accepted.slice(0, 6).forEach((x) => console.log('   ' + x));
    }
    if (d.color.length) {
      if (STRICT_COLOR) bad += d.color.length;
      console.log((STRICT_COLOR ? '✗ ' : '· ') + tag + ' ' + d.color.length + ' 处观感差异'
        + (STRICT_COLOR ? '（--strict-color）' : '（颜色/字重/透明度，有意改动属正常，逐条列出）'));
      d.color.slice(0, 6).forEach((x) => console.log('   ' + x));
    }
  }

  await browser.close();
  console.log(bad ? '\n✗ 对拍不通过：布局/几何被改变了' : '\n✓ 布局与几何未变（颜色差异见上表）');
  process.exit(bad ? 1 : 0);
})();
