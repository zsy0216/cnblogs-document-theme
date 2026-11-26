/**
 * 生成「配置项对照手册」用的对比图：每个配置项一对截图（默认 / 配置后），
 * 再合成一张左右并排的 PNG，落在 docs/images/config/。
 *
 *   node _dev-tools/shot-config.js              # 全量
 *   node _dev-tools/shot-config.js --only catbar # 只跑某一组
 *
 * 为什么在线上页面拍、把 js 换成本地包：
 *   配置项的效果依赖真实文章、真实分类、真实侧栏（本地 preview 是静态 DOM 合成的，
 *   改 LS_CONFIG 不会重新渲染）。这里把 jsDelivr 的 document-theme.js 与 theme-v7.min.css
 *   都拦下来换成本地产物，再在脚本开头把 LS_CONFIG 改成要演示的那一版 ——
 *   拍出来的就是「当前工作区源码 + 这组配置」的样子，不是几版之前的线上图。
 *
 * 注入方式：把补充配置拼在 bundle 之前。页首字段里那段 window.LS_CONFIG 先执行，
 * 我们在 bundle 读取配置之前用 Object.assign 盖掉要演示的键；delete 用来回到「未配置」
 * 状态（作者本站的页首是写死 9 条菜单的，不 delete 拍不到默认顶栏）。
 *
 * 合成而不是并排贴两张图：并排图在 README / 博客园里一行放得下，宽度固定，
 * 手机上点开也能左右对照；两张独立图片在正文里会被折成上下两段，高的那张要滚两屏。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, '_tmp', 'cfgshot', 'raw');
const OUT = path.join(ROOT, 'docs', 'images', 'config');
const BUNDLE = fs.readFileSync(path.join(ROOT, 'dist', 'document-theme.js'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'css', 'theme-v7.min.css'), 'utf8');

const ORIGIN = 'https://www.cnblogs.com';
const SITE = ORIGIN + '/zhangshuaiyin';
const PAGE = {
  home: SITE + '/',
  post: SITE + '/p/23744844',              // 含 4 个代码块，最长的 295px
  archive: SITE + '/p/archive/2026/11',
};
const VIEW = { width: 1280, height: 900 };

const AUTHOR_LOGO = ('https://images.cnblogs.com/cnblogs_com/blogs/477677/galleries/1560097/' +
  't_261107102128_QQ%E5%9B%BE%E7%89%8720201122102348.jpg');

/* 默认顶栏的 5 条菜单，与脚本里的 CFG.nav.links 一致。
   演示 nav 的子项时必须整块替换（Object.assign 是浅合并，写一半会把菜单清空）。 */
function navOf(over) {
  const base = {
    brand: 'Ep流苏',
    home: SITE + '/',
    logo: '',
    links: [
      { t: '首页', h: SITE + '/' },
      { t: '归档', h: SITE + '/p/archive/{ym}' },
      { t: '分类', h: SITE + '/categories' },
      { t: '标签', h: SITE + '/tag' },
      { t: 'RSS', h: SITE + '/rss', b: 1 },
    ],
  };
  return Object.assign(base, over);
}

const NOTICE_HTML = '<p>你好，我是 <b>EP流苏</b></p><p>记录 Java 后端、中间件与工具排错的笔记。</p>';

/* 每一项：
     id      文件名，也是文档里的锚点
     page    用哪个页面拍（home / post / archive）
     a / b   两个状态：{cfg, del} —— del 里的键会先从 LS_CONFIG 删掉
     la / lb 两个状态的标签
     clip    截图区域：{sel, pad, max} 按元素算，或 {box:[x,y,w,h]} 写死
     scroll  先滚到哪：数字 = scrollY；'bottom' = 页面底部；{sel:'center'} = 元素居中
     early   只在 DCL 之后 ms 毫秒抓一帧（闸门演示用），同时把这些请求拖慢 */
const ITEMS = [
  /* ---------- 配色 ---------- */
  {
    id: 'accent', page: 'home', group: '配色',
    a: { del: ['accent'] }, la: '默认（紫）',
    b: { cfg: { accent: '#0ea5e9' } }, lb: "accent: '#0ea5e9'",
    clip: { box: [296, 0, 660, 152] },
  },
  {
    id: 'dark', page: 'home', group: '配色',
    a: { cfg: { dark: 'off' } }, la: "dark: 'off'",
    b: { cfg: { dark: 'on' } }, lb: "dark: 'on'",
    clip: { box: [260, 40, 620, 520] },
  },

  /* ---------- 加载 ---------- */
  {
    id: 'gate', page: 'home', group: '加载',
    a: { cfg: { gate: true } }, la: 'gate: true（默认）',
    b: { cfg: { gate: false } }, lb: 'gate: false',
    clip: { box: [260, 40, 620, 520] },
    early: 120,
  },

  /* ---------- 页面加工 ---------- */
  {
    id: 'backToTop', page: 'home', group: '页面加工',
    a: { cfg: { backToTop: false } }, la: 'backToTop: false',
    b: { del: ['backToTop'] }, lb: 'backToTop: true（默认）',
    scroll: 1400, clip: { box: [1169, 796, 110, 110] },
  },
  {
    id: 'pager', page: 'home', group: '页面加工',
    a: { cfg: { pager: false } }, la: 'pager: false',
    b: { del: ['pager'] }, lb: 'pager: true（默认）',
    scroll: 'bottom', clip: { sel: '.topicListFooter', x: -10, y: -46, pad: 10, max: 150, maxw: 650 },
  },
  {
    id: 'archive', page: 'archive', group: '页面加工',
    a: { cfg: { archive: false } }, la: 'archive: false',
    b: { del: ['archive'] }, lb: 'archive: true（默认）',
    clip: { box: [296, 56, 650, 520] },
  },
  {
    id: 'archive-max', page: 'archive', group: '页面加工',
    a: { cfg: { archiveMaxMonths: 1 } }, la: 'archiveMaxMonths: 1',
    b: { del: ['archiveMaxMonths'] }, lb: 'archiveMaxMonths: 36（默认）',
    /* 最新月有 15 篇，分界线落在 700px 左右：往下滚一点，正好把
       「分界线 + 下个月的打开该月」一起收进画面 */
    scroll: 70,
    clip: { box: [296, 56, 650, 800] },
  },

  /* ---------- 代码块 ---------- */
  {
    id: 'code-lineNumbers', page: 'post', group: '代码块',
    a: { cfg: { code: { lineNumbers: false, copy: true } } }, la: 'lineNumbers: false',
    b: { cfg: { code: { lineNumbers: true, copy: true } } }, lb: 'lineNumbers: true（默认）',
    scroll: { sel: '.qb-code', pick: 'tallest' },
    clip: { sel: '.qb-code', pick: 'tallest', x: -12, y: -44, pad: 0, max: 380, maxw: 650 },
  },
  {
    id: 'code-copy', page: 'post', group: '代码块',
    a: { cfg: { code: { lineNumbers: true, copy: false } } }, la: 'copy: false',
    b: { cfg: { code: { lineNumbers: true, copy: true } } }, lb: 'copy: true（默认）',
    scroll: { sel: '.qb-code', pick: 'tallest' },
    clip: { sel: '.qb-code', pick: 'tallest', x: -12, y: -44, pad: 0, max: 120, maxw: 650 },
  },

  /* ---------- 顶栏 ---------- */
  {
    id: 'nav-brand', page: 'home', group: '顶栏',
    a: { del: ['nav'] }, la: '未配置（取页面标题里的博客名）',
    b: { cfg: { nav: navOf({ brand: '我的博客' }) } }, lb: "brand: '我的博客'",
    clip: { box: [0, 0, 700, 66] },
  },
  {
    id: 'nav-logo', page: 'home', group: '顶栏',
    a: { cfg: { nav: navOf({ logo: '' }) } }, la: "logo: ''（画十字标记）",
    b: { cfg: { nav: navOf({ logo: AUTHOR_LOGO }) } }, lb: 'logo: 头像地址',
    clip: { box: [0, 0, 430, 66] },
  },
  {
    id: 'nav-mark', page: 'home', group: '顶栏',
    a: { cfg: { nav: navOf({ logo: '', mark: false }) } }, la: 'mark: false',
    b: { cfg: { nav: navOf({ logo: '', mark: true }) } }, lb: 'mark: true',
    clip: { box: [0, 0, 430, 66] },
  },
  {
    id: 'nav-dark', page: 'home', group: '顶栏',
    a: { cfg: { nav: navOf({ dark: false }) } }, la: 'dark: false',
    b: { del: ['nav'] }, lb: 'dark: true（默认）',
    clip: { box: [975, 0, 305, 66] },
  },
  {
    id: 'nav-links', page: 'home', group: '顶栏',
    a: { del: ['nav'] }, la: '未配置（自动 5 条）',
    b: {
      cfg: {
        nav: navOf({
          links: [
            { t: '首页', h: SITE + '/' },
            { t: '归档', h: SITE + '/p/archive/{ym}' },
            { t: 'GitHub', h: 'https://github.com/zsy0216', b: 1 },
          ],
        }),
      },
    },
    lb: 'links: 3 条（整体替换）',
    clip: { box: [0, 0, 660, 66] },
  },

  /* ---------- 公告 ---------- */
  {
    id: 'notice-show', page: 'home', group: '公告',
    a: { cfg: { notice: { show: false, title: '公告', html: NOTICE_HTML } } }, la: 'show: false',
    b: { cfg: { notice: { show: true, title: '公告', html: '<p>这段文案由 <b>notice.html</b> 提供。</p>' } } }, lb: 'show: true',
    clip: { box: [928, 66, 360, 330] },
  },
  {
    id: 'notice-title', page: 'home', group: '公告',
    a: { cfg: { notice: { show: true, title: '公告', html: NOTICE_HTML } } }, la: "title: '公告'",
    b: { cfg: { notice: { show: true, title: '关于本站', html: NOTICE_HTML } } }, lb: "title: '关于本站'",
    clip: { box: [928, 66, 360, 170] },
  },
  {
    id: 'notice-html', page: 'home', group: '公告',
    a: { del: ['notice'] }, la: "html: ''（用后台公告字段）",
    b: { cfg: { notice: { show: true, title: '公告', html: NOTICE_HTML } } }, lb: 'html: 自定义（支持标签）',
    clip: { box: [928, 66, 360, 330] },
  },

  /* ---------- 分类条 ---------- */
  {
    id: 'catbar-show', page: 'home', group: '分类条',
    a: { cfg: { catbar: { show: false } } }, la: 'show: false',
    b: { del: ['catbar'] }, lb: 'show: true（默认）',
    clip: { box: [296, 56, 650, 150] },
  },
  {
    id: 'catbar-mode', page: 'home', group: '分类条',
    a: { del: ['catbar'] }, la: "mode: 'auto'（默认，全站分类）",
    b: { cfg: { catbar: { mode: 'pick', list: ['后端', '英语'] } } }, lb: "mode: 'pick' + list 两项",
    clip: { box: [296, 56, 650, 150] },
  },
  {
    id: 'catbar-hide', page: 'home', group: '分类条',
    a: { del: ['catbar'] }, la: '未配置',
    b: { cfg: { catbar: { hide: ['Linux'] } } }, lb: "hide: ['Linux']",
    clip: { box: [296, 56, 650, 150] },
  },
  {
    id: 'catbar-count', page: 'home', group: '分类条',
    a: { del: ['catbar'] }, la: 'count: true（默认）',
    b: { cfg: { catbar: { count: false } } }, lb: 'count: false',
    clip: { box: [296, 56, 650, 150] },
  },
  {
    id: 'catbar-all', page: 'home', group: '分类条',
    a: { del: ['catbar'] }, la: 'all: true（默认，带「全部」）',
    b: { cfg: { catbar: { all: false } } }, lb: 'all: false',
    clip: { box: [296, 56, 650, 150] },
  },
  {
    id: 'catbar-max', page: 'home', group: '分类条',
    a: { del: ['catbar'] }, la: 'max: 0（默认，全显示）',
    b: { cfg: { catbar: { max: 3 } } }, lb: 'max: 3（补「更多 ›」）',
    clip: { box: [296, 56, 650, 150] },
  },
];

/* 抓一帧。返回 PNG 的 Buffer 与裁剪尺寸。 */
async function shoot(browser, item, state, tag) {
  const ctx = await browser.newContext({
    viewport: VIEW, locale: 'zh-CN', colorScheme: 'light', deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  const pre = '(function(){var c=window.LS_CONFIG||(window.LS_CONFIG={});' +
    (state.del || []).map((k) => 'delete c.' + k + ';').join('') +
    'Object.assign(c,' + JSON.stringify(state.cfg || {}) + ');})();';

  await page.route('**/*', async (route) => {
    const u = route.request().url();
    /* 闸门演示：侧栏那几路 XHR 拖住，才能同时拍到「等结构」与「边解析边显示」 */
    if (item.early && /\/ajax\/(blog-stats|GetPostStat|news|calendar|sidebar-lists|blog-accessories|sideColumnAd)/.test(u)) {
      await new Promise((r) => setTimeout(r, 3000));
      return route.continue();
    }
    if (/jsdelivr\.net.*document-theme\.js/.test(u)) {
      return route.fulfill({ contentType: 'application/javascript', body: pre + '\n' + BUNDLE });
    }
    if (/jsdelivr\.net.*theme-v7(\.min)?\.css/.test(u)) {
      return route.fulfill({ contentType: 'text/css', body: CSS });
    }
    if (u.includes('blog-static.cnblogs.com')) return route.fulfill({ status: 404, body: '' });
    return route.continue();
  });

  await page.goto(PAGE[item.page], { waitUntil: 'domcontentloaded', timeout: 60000 });

  if (item.early) {
    await page.waitForTimeout(item.early);
    const s = await page.evaluate(() => {
      const home = document.getElementById('home');
      return {
        ready: document.documentElement.classList.contains('qb-ready'),
        op: home ? getComputedStyle(home).opacity : 'no#home',
      };
    });
    console.log('  [early %s/%s] ready=%s op=%s', item.id, tag, s.ready, s.op);
  } else {
    try {
      await page.waitForFunction(() => document.documentElement.classList.contains('qb-ready'),
        null, { timeout: 12000 });
    } catch (e) { console.warn('  ! %s/%s 未等到 qb-ready', item.id, tag); }
    /* 侧栏卡片是 XHR 填的，给一点稳定时间；过渡也在这段时间里走完 */
    await page.waitForTimeout(1000);
  }

  if (item.scroll === 'bottom') {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  } else if (typeof item.scroll === 'number') {
    await page.evaluate((y) => window.scrollTo(0, y), item.scroll);
  } else if (item.scroll && item.scroll.sel) {
    await page.evaluate(({ sel, pick }) => {
      const list = [...document.querySelectorAll(sel)];
      const el = pick === 'tallest'
        ? list.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0]
        : list[0];
      if (el) el.scrollIntoView({ block: 'center' });
    }, item.scroll);
  }
  /* 早帧（闸门）不能等：该状态只存在约 500ms（settle 的 30 帧上限），
     多等 400ms 就拍到放行后的样子，两张开成一样的。 */
  if (!item.early) await page.waitForTimeout(400);

  const clip = await page.evaluate((spec) => {
    if (spec.box) {
      return { x: spec.box[0], y: spec.box[1], width: spec.box[2], height: spec.box[3] };
    }
    const list = [...document.querySelectorAll(spec.sel)];
    const el = spec.pick === 'tallest'
      ? list.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0]
      : list[0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const pad = spec.pad || 0;
    const x = Math.max(0, Math.round(r.x + (spec.x || 0) - pad));
    const y = Math.max(0, Math.round(r.y + (spec.y || 0) - pad));
    const w0 = Math.round(r.width + pad * 2);
    const w = Math.min(spec.maxw ? Math.min(spec.maxw, w0) : w0, 1280 - x);
    const h = Math.min(spec.max || Math.round(r.height + pad * 2), 900 - y);
    return { x, y, width: w, height: h };
  }, item.clip);

  if (!clip) {
    await ctx.close();
    throw new Error('没找到裁剪目标：' + JSON.stringify(item.clip));
  }

  const buf = await page.screenshot({ clip });
  await ctx.close();
  return { buf, w: clip.width, h: clip.height };
}

/* 两张图合成一张：左「默认」，右「配置后」，各自带标题条。
   用浏览器渲染合成页，省掉 sharp/canvas 这类依赖，字距与字号也好统一。 */
async function compose(browser, item, a, b) {
  const b64 = (x) => 'data:image/png;base64,' + x.toString('base64');
  const html = `<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}
    body{margin:0;padding:14px;width:max-content;background:#fff;font:13px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;color:#3f4753}
    .row{display:flex;gap:14px;align-items:flex-start}
    .col{flex:1 1 0;min-width:0}
    .tag{display:inline-block;padding:2px 9px;margin-bottom:7px;border-radius:999px;
         background:#f1f2f5;color:#4b5563;font-size:12px;font-weight:600;letter-spacing:.01em}
    .col.b .tag{background:#f3ecfd;color:#7c3aed}
    .shot{border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;background:#fff;
          box-shadow:0 1px 2px rgba(15,23,42,.05)}
    img{display:block;width:100%;height:auto}
  </style>
  <div class="row">
    <div class="col a"><span class="tag">${item.la}</span><div class="shot">
      <img src="${b64(a.buf)}" width="${a.w}" height="${a.h}"></div></div>
    <div class="col b"><span class="tag">${item.lb}</span><div class="shot">
      <img src="${b64(b.buf)}" width="${b.w}" height="${b.h}"></div></div>
  </div>`;
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 400 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  const el = await page.$('.row');
  const box = await el.boundingBox();
  await page.setViewportSize({ width: 1400, height: Math.ceil(box.height + 28) + 6 });
  await page.waitForTimeout(120);
  const buf = await page.screenshot({ fullPage: true });
  await ctx.close();
  return buf;
}

(async () => {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  const list = ITEMS.filter((it) => !only || it.id.includes(only) || it.group === only);
  fs.mkdirSync(RAW, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch();
  for (const item of list) {
    process.stdout.write('· ' + item.id + ' … ');
    const t0 = Date.now();
    const a = await shoot(browser, item, item.a, 'a');
    const b = await shoot(browser, item, item.b, 'b');
    fs.writeFileSync(path.join(RAW, item.id + '-a.png'), a.buf);
    fs.writeFileSync(path.join(RAW, item.id + '-b.png'), b.buf);
    const png = await compose(browser, item, a, b);
    fs.writeFileSync(path.join(OUT, item.id + '.png'), png);
    console.log('%s KB  %ss', (png.length / 1024).toFixed(0), ((Date.now() - t0) / 1000).toFixed(1));
  }
  await browser.close();
  console.log('\n输出：%s', path.relative(ROOT, OUT));
})();
