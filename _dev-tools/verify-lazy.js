/**
 * 正文图片加载优先级的验证（v7.49）。
 *
 * 背景：旧版 lazyImages 只从第 3 张开始设 loading="lazy"，前两张什么也不设。
 * 前两张若本来就带 loading="lazy"（园方模板 / 编辑器批量输出 / 作者抄来的写法），
 * 首屏最关键的图反而要等滚动，等于把首要内容降级；而「只跑一次静态节点」也漏掉了
 * 运行时插入的图。
 *
 * 五条要钉住：
 *   A 全量标注：20 张图全部有 loading / decoding，前 2 张 eager、其余 18 张 lazy
 *   B 覆盖旧值：原本写 loading="lazy" 的第 2 张被改成 eager（旧版会跳过它）
 *   C 不回填宽高：原图带 width/height 的原样保留，没带的一个也不新增
 *   D 动态插入：后加的图（直接 img / 包在 div 里）补标为 lazy + async，重复插入不重复处理
 *   E 没有正文的页面（列表页）不动其它区域的图，也不报错
 */
const fs = require('fs');
const { chromium } = require('playwright-core');

const ROOT = 'E:/Documents/WorkBuddy/2026-10-11-15-08-36/blogcn-nicen-theme/';
const BUNDLE = fs.readFileSync(ROOT + 'dist/document-theme.js', 'utf8');
const HEAD = fs.readFileSync(ROOT + 'dist/paste/页首.html', 'utf8');
const MINCSS = fs.readFileSync(ROOT + 'css/theme-v7.min.css', 'utf8');
const FIELD = fs.readFileSync(ROOT + 'dist/paste/样式.min.css', 'utf8');

/* 1×1 透明 gif：不产生网络请求，也不影响属性断言 */
const PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const IMGS = (() => {
  const out = [];
  for (let i = 1; i <= 20; i++) {
    const attrs = [
      'id="i' + i + '"',
      'src="' + PX + '"',
      'alt="' + i + '"',
      /* 第 2 张：本来就被写成 lazy（旧版会原样放过）；第 3 张：带原始宽高 */
      i === 2 ? 'loading="lazy"' : '',
      i === 3 ? 'width="800" height="450"' : '',
    ].filter(Boolean).join(' ');
    out.push('<img ' + attrs + '>');
  }
  /* 第 4 张包一层 div、第 5 张进 picture：验证「嵌套里也能找到」 */
  return out[0] + out[1] + '<p>' + out[2] + '</p>' +
    '<div class="wrap">' + out[3] + '</div>' +
    '<picture><source srcset="' + PX + '">' + out[4] + '</picture>' +
    out.slice(5).join('');
})();

const BODY = `
<div id="top_nav"></div>
<div id="page_begin_html"><link rel="icon" href="https://images.cnblogs.com/other.ico"></div>
<div id="home"><div id="main">
  <div id="mainContent"><div class="forFlow"><div id="post_detail">
    <h1 class="postTitle">图片加载测试</h1>
    <div id="cnblogs_post_body" class="postBody">${IMGS}</div>
    <div class="postDesc">posted @ 2026-11-26 19:00 测试</div>
  </div></div></div>
  <div id="sideBar"><div id="sideBarMain"><div id="leftcontentcontainer">
    <div id="sidebar_news"><h3>公告</h3><div id="blog-news"><p>公告正文</p></div></div>
    <div id="blog-sidecolumn"><div class="cat-item">分类</div></div>
  </div></div></div>
</div></div>
<div id="footer"></div>`;

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<title>图片加载测试 - 博客园</title><style>${FIELD}</style></head><body>${HEAD}${BODY}</body></html>`;

const BODY_LIST = `
<div id="top_nav"></div>
<div id="page_begin_html"></div>
<div id="home"><div id="main">
  <div id="mainContent"><div class="forFlow">
    <div class="day"><div class="postTitle"><a href="#">列表页文章</a></div>
      <div class="c_b_p_desc"><img id="sum1" src="${PX}" alt="摘要图">摘要</div></div>
  </div></div>
  <div id="sideBar"><div id="sideBarMain"></div></div>
</div></div>
<div id="footer"></div>`;

const PAGE_LIST = `<!doctype html><html><head><meta charset="utf-8">
<title>列表页 - 博客园</title><style>${FIELD}</style></head><body>${HEAD}${BODY_LIST}</body></html>`;

let bad = 0;
function ck(label, ok, got) {
  if (!ok) bad++;
  console.log('  ' + (ok ? '✓' : '✗') + ' ' + label + (ok ? '' : '  → ' + JSON.stringify(got)));
}

async function open(browser, { html, url }) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => { if (!/Permissions policy/i.test(e.message)) errs.push(e.message); });
  await p.route('**/*', (route) => {
    const u = route.request().url();
    if (/jsdelivr\.net/.test(u)) {
      if (/\.css(\?|$)/.test(u)) return route.fulfill({ contentType: 'text/css', body: MINCSS });
      return route.fulfill({ contentType: 'application/javascript', body: BUNDLE });
    }
    if (u.includes('images.cnblogs.com') || u.includes('blog-static')) {
      return route.fulfill({ status: 404, body: '' });
    }
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(500);
  return { ctx, p, errs };
}

/* 读正文全部图片的属性快照（在页面里跑） */
function snapshot() {
  return [].slice.call(document.querySelectorAll('#cnblogs_post_body img')).map((el) => ({
    id: el.id,
    loading: el.getAttribute('loading'),
    decoding: el.getAttribute('decoding'),
    w: el.getAttribute('width'),
    h: el.getAttribute('height'),
    mark: el.getAttribute('data-qb-lz'),
  }));
}

(async () => {
  const browser = await chromium.launch();

  /* ---------- A/B/C 都在同一张详情页上 ---------- */
  console.log('[A] 全量标注：20 张图都有 loading / decoding，前 2 张 eager');
  const { ctx, p, errs } = await open(browser, {
    html: PAGE,
    url: 'https://www.cnblogs.com/zhangshuaiyin/p/lazy.html',
  });

  {
    const st = await p.evaluate(() => {
      const list = [].slice.call(document.querySelectorAll('#cnblogs_post_body img'));
      return {
        n: list.length,
        labels: list.map((x) => x.getAttribute('loading')),
        decs: list.map((x) => x.getAttribute('decoding')),
        marks: list.map((x) => x.getAttribute('data-qb-lz')),
      };
    });
    ck('正文共 20 张图（' + st.n + '）', st.n === 20, st.n);
    ck('前 2 张 eager（' + st.labels.slice(0, 2).join(',') + '）',
      st.labels[0] === 'eager' && st.labels[1] === 'eager', st.labels.slice(0, 2));
    ck('其余 18 张 lazy（' + st.labels.slice(2).filter((x) => x === 'lazy').length + '/18）',
      st.labels.slice(2).every((x) => x === 'lazy'), st.labels.slice(2));
    ck('20 张全是 decoding=async', st.decs.every((x) => x === 'async'), st.decs);
    ck('标记与取值一致（e 2 个 / l 18 个）',
      st.marks.filter((x) => x === 'e').length === 2 && st.marks.filter((x) => x === 'l').length === 18,
      st.marks);
  }

  console.log('\n[B] 原本写 loading="lazy" 的第 2 张被改成 eager');
  {
    const one = await p.evaluate(() => {
      const el = document.getElementById('i2');
      return { loading: el.getAttribute('loading'), html: el.outerHTML.slice(0, 90) };
    });
    ck('i2 现在是 eager（旧版会跳过前两张不动）', one.loading === 'eager', one.loading);
  }

  console.log('\n[C] 不回填宽高：原有的保留，没有的不新增');
  {
    const ps = await p.evaluate(snapshot);
    const all = ps.filter((x) => ['i1', 'i2', 'i3', 'i4', 'i5'].includes(x.id));
    const i3 = all.find((x) => x.id === 'i3');
    const others = all.filter((x) => x.id !== 'i3');
    ck('i3 原始 width=800 / height=450 原样保留',
      i3.w === '800' && i3.h === '450', i3);
    ck('其余 4 张没有被塞进 width / height',
      others.every((x) => x.w === null && x.h === null), others);
    const allNoWH = ps.every((x) => x.w === null || x.id === 'i3');
    ck('全文除 i3 外没有新增宽高属性', allNoWH, ps.filter((x) => x.w !== null).map((x) => x.id));
  }

  console.log('\n[D] 运行时插入的图也补标');
  {
    const st = await p.evaluate(() => {
      const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      const body = document.getElementById('cnblogs_post_body');
      const d = document.createElement('div');
      d.id = 'dyn1';
      d.innerHTML = '<img id="d1" src="' + px + '"><span><img id="d2" src="' + px + '"></span>';
      body.appendChild(d);
      const solo = document.createElement('img');
      solo.id = 'd3';
      solo.src = px;
      body.appendChild(solo);
      return true;
    });
    void st;
    await p.waitForTimeout(150);
    const dyn = await p.evaluate(() => ['d1', 'd2', 'd3'].map((id) => {
      const el = document.getElementById(id);
      return {
        id,
        loading: el.getAttribute('loading'),
        decoding: el.getAttribute('decoding'),
        mark: el.getAttribute('data-qb-lz'),
      };
    }));
    ck('div 里包的两张 + 直接插入的一张都标成 lazy',
      dyn.every((x) => x.loading === 'lazy'), dyn);
    ck('三张都带 decoding=async', dyn.every((x) => x.decoding === 'async'), dyn);
    ck('三张都有处理标记', dyn.every((x) => x.mark === 'l'), dyn);

    /* 同一节点搬走再放回：不该重新处理，也不该改变 eager 计数 */
    await p.evaluate(() => {
      const body = document.getElementById('cnblogs_post_body');
      const d = document.getElementById('dyn1');
      d.remove();
      body.appendChild(d);
    });
    await p.waitForTimeout(120);
    const again = await p.evaluate(() => {
      const list = [].slice.call(document.querySelectorAll('#cnblogs_post_body img'));
      return {
        eager: list.filter((x) => x.getAttribute('loading') === 'eager').length,
        lazy: list.filter((x) => x.getAttribute('loading') === 'lazy').length,
        n: list.length,
      };
    });
    ck('搬回后仍只有 2 张 eager（' + again.eager + '），其余 ' + again.lazy + ' 张 lazy',
      again.eager === 2 && again.lazy === again.n - 2, again);

    /* 往正文塞 50 个非 img 节点：不该给任何图改属性 */
    const before = await p.evaluate(() => [].slice.call(document.querySelectorAll('#cnblogs_post_body img'))
      .map((x) => x.getAttribute('data-qb-lz')).join(''));
    await p.evaluate(() => {
      const body = document.getElementById('cnblogs_post_body');
      for (let i = 0; i < 50; i++) {
        const s = document.createElement('span');
        s.textContent = 'noise' + i;
        body.appendChild(s);
      }
    });
    await p.waitForTimeout(120);
    const after = await p.evaluate(() => [].slice.call(document.querySelectorAll('#cnblogs_post_body img'))
      .map((x) => x.getAttribute('data-qb-lz')).join(''));
    ck('插入 50 个非 img 节点不改变任何图片状态', before === after, [before.length, after.length]);
    ck('无未捕获异常', errs.length === 0, errs);
  }
  await ctx.close();

  /* ---------- E. 没有正文的页面 ---------- */
  console.log('\n[E] 列表页（无 #cnblogs_post_body）：不动摘要图，不报错');
  {
    const l = await open(browser, {
      html: PAGE_LIST,
      url: 'https://www.cnblogs.com/zhangshuaiyin/',
    });
    const st = await l.p.evaluate(() => {
      const el = document.getElementById('sum1');
      const nav = document.querySelectorAll('.qb-nav img, .qb-logo img');
      return {
        sum: { loading: el.getAttribute('loading'), decoding: el.getAttribute('decoding') },
        navImgs: nav.length,
        errs: window.__QB_ERR__ || [],
      };
    });
    ck('摘要图没有被标注（范围仍是文章正文）',
      st.sum.loading === null && st.sum.decoding === null, st.sum);
    ck('无初始化错误（' + st.errs.join(',') + '）', st.errs.length === 0, st.errs);
    ck('无未捕获异常', l.errs.length === 0, l.errs);
    await l.ctx.close();
  }

  await browser.close();
  console.log(bad ? '\n✗ ' + bad + ' 项不通过' : '\n✓ 正文图片加载优先级的五条路径全部通过');
  process.exit(bad ? 1 : 0);
})();
