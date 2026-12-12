/* 流苏主题 v7.84 · 2026-12-12 · document-theme.js 合并版（样式 + 脚本，托管分发用）
   由 _dev-tools/gen-bundle.py 生成，不要直接编辑。
   来源：css/theme-v7.min.css（70694 B） + snippets/footer-script-v7.min.html（114139 B）
   用法：先可选地赋值 window.LS_CONFIG，再引入本文件，例如
     window.LS_CONFIG = { accent: "#d05ce8", dark: "auto" };
   内联粘贴版（两个后台字段）与本文件共用同一份源码，行为一致。 */
(function () {
  /* 只负责把样式送进文档，不解锁首帧闸门（qb-ready）。
     解锁时机由页脚逻辑的 unlock() 统一决定：顶栏、目录、右栏、公告全部就位之后。
     早先这里顺手加 qb-ready，实测会让闸门在 529ms 就打开（结构 613ms 才齐），
     于是又出现「正文先到、右栏半秒后补」的闪动。 */
  /* 优先认「页面定制 CSS 代码」字段里的标记：
       --qb-field:1 = 完整样式就在字段里（内联/混合版）→ 直接不用管；
       --qb-field:2 = 字段只放了闸门，样式在页首写的那个 <link> 里（v7.31 起）。 */
  var f = getComputedStyle(document.documentElement).getPropertyValue("--qb-field");
  f = f ? f.trim() : "";
  if (f === "1") return;
  /* 外链模式：页首在失败时会把 __qbCssDead 置 1（已换备源）或 2（两个源全挂）。
     只有在确认全挂时才自己补一份内嵌样式；还在下载中就等它，不要重复塞 54KB。 */
  if (f === "2" && window.__qbCssDead !== 2) return;
  /* 老页首没写标记时，也认一下 <link> 是否已加载成功。 */
  var l = document.querySelector('link[href*="theme-v7.min.css"]');
  if (l && l.sheet) return;
  if (document.getElementById("qb-theme-style")) return;
  var st = document.createElement("style");
  st.id = "qb-theme-style";
  st.textContent = "/* 流苏主题 v7.84 · 2026-12-12 · 压缩版，源码见 theme-v7.css */\nhtml{--qb-css:1}顶栏、文章目录、公告全部由脚本生成，DOM 顺序又是「正文在前、侧栏在后」， 放任浏览器随时绘制就必然出现「正文已就位、右栏半秒后冒出一块」。 闸门让主体在结构齐之前保持透明，脚本建完才加 qb-ready 解锁。 为什么必须是「CSS 字段」而不是本文件、也不是页首字段 —— 两处都实测过： · 放进本文件 = 托管形态下这段 CSS 是脚本注入的，脚本晚到闸门就晚到， 那之前浏览器已经按博客园原生皮肤画了一整页（实测 293ms 那一帧 op=1）。 · 放进页首字段 = 它在 body 里约 8.7KB 处才被解析，body 从 5KB 处就开始， 生效前同样已经画了一帧。 · 放进 CSS 字段 = 博客园编译成 head 里的 custom.css，阻塞渲染， 首绘前生效。实测第一帧起 op 一直是 0，直到结构齐才放开。 注意不能用 visibility:hidden：那会让 offsetParent 变 null，建目录时的 可见性过滤会把所有标题判为不可见，目录直接建不出来（实测踩过）。 兜底 1.5 秒：脚本被拦、报错、无 JS 都不会留白。时长必须晚于脚本里那个 1.2 秒的强制解锁，否则 JS 还在等结构时这条纯 CSS 规则先把页面放出来了。 为什么不更长：这条规则只在「脚本压根没跑起来」时生效，那时等 2.5 秒纯属白等； 而正常路径（含单个模块报错）都由脚本自己在结构齐时放行，通常 300~600ms。 */ @view-transition{navigation:auto}.qb-nav{view-transition-name:qb-nav}::view-transition-group(qb-nav){animation-duration:.18s}::view-transition-old(qb-nav){animation:none;opacity:1}::view-transition-new(qb-nav){animation:none;opacity:0}::view-transition-old(root){animation:none;opacity:1}::view-transition-new(root){animation:none;opacity:0}::view-transition-group(root){animation-duration:.14s}@media (prefers-reduced-motion: reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation-duration:0s !important}}@supports not (view-transition-name: qb-nav){@media (prefers-reduced-motion: no-preference){#mainContent{animation:qb-fade-in .14s ease-out both}}}:root{--bg:#f4f5f7;--card:#fff;--line:#ecedf0;--ink:#1f2329;--body:#3f4753;--meta:#5f6b7a;--accent:#d05ce8;--accent-soft:rgba(208, 92, 232, .10);--accent-deep:#b843d0;--radius:12px;--radius-sm:8px;--shadow:0 1px 3px rgba(16, 24, 40, .04),0 6px 18px rgba(16, 24, 40, .05);--shadow-hover:0 4px 10px rgba(16, 24, 40, .08),0 12px 28px rgba(16, 24, 40, .08);--font:-apple-system,BlinkMacSystemFont,\"PingFang SC\",\"Microsoft YaHei\",\"Segoe UI\",Roboto,sans-serif;--code-bg:#f3f4f6;--code-ink:#cf222e;--pre-bg:#161b22;--pre-ink:#e6edf3;--pre-line:#30363d;--pre-num:#7d8590;--pre-hover:#1c2129;--num:#66717f;--note-sign:#374151;--note-cast:0 2px 8px rgba(0, 0, 0, .12)}html.qb-dark,body.qb-dark{--bg:#0d1117;--card:#161b22;--line:#30363d;--ink:#e6edf3;--body:#c9d1d9;--meta:#8b949e;--accent:#58a6ff;--accent-soft:rgba(56, 139, 253, .15);--accent-deep:#79c0ff;--shadow:0 1px 3px rgba(1, 4, 9, .6),0 6px 18px rgba(1, 4, 9, .45);--shadow-hover:0 4px 10px rgba(1, 4, 9, .7),0 12px 28px rgba(1, 4, 9, .55);--code-bg:rgba(110, 118, 129, .4);--code-ink:#e6edf3;--pre-bg:#161b22;--pre-ink:#e6edf3;--pre-line:#30363d;--num:#818a94;--note-sign:#c2ccd8;--note-cast:0 2px 8px rgba(0, 0, 0, .45);color-scheme:dark}html,body{background:var(--bg) !important;font-family:var(--font) !important;color:var(--body);font-size:14px;line-height:1.75;margin:0 !important;padding:0 !important;-webkit-font-smoothing:antialiased}html{scroll-padding-top:74px}@media (min-width: 1024px){html{overflow-y:scroll;scrollbar-gutter:stable}html:not(.qb-sb){scrollbar-color:transparent transparent}}#home{background:transparent !important}a{text-decoration:none;transition:color .18s ease}#top_nav{display:none !important}body.has-navbar{padding-top:0 !important;margin-top:0 !important}#header{display:none !important}.qb-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0;color:var(--ink)}#cnblogs_c1,#cnblogs_c2,#ad_t2,#under_post_news,#under_post_kb,#under_post_card1,#under_post_card2,#under_post_card3,#comment_cache,#right_zhbs,#blog_post_info_block,#green_channel{display:none !important}#qb-dark-toggle,.qb-dark-btn{display:flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;background:none;font:inherit;font-size:16px;border-radius:50%;color:var(--body);cursor:pointer;transition:background .2s ease,color .2s ease}#qb-dark-toggle:hover,.qb-dark-btn:hover{background:var(--accent-soft);color:var(--accent-deep)}#qb-dark-toggle:focus-visible,.qb-dark-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}body.qb-dark #qb-dark-toggle,body.qb-dark .qb-dark-btn{color:var(--accent-deep)}body.qb-dark #qb-dark-toggle:hover,body.qb-dark .qb-dark-btn:hover{background:var(--accent-soft)}.qb-actions{display:flex;align-items:center;gap:2px;flex:0 0 auto}.qb-theme{position:relative;display:flex;align-items:center;flex:0 0 auto}.qb-theme-btn{display:flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:none;color:var(--body);cursor:pointer;transition:background .2s ease,color .2s ease}.qb-theme-btn svg{width:18px;height:18px;display:block}.qb-theme-btn:hover,.qb-theme-btn[aria-expanded=\"true\"]{background:var(--accent-soft);color:var(--accent-deep)}body.qb-dark .qb-theme-btn{color:var(--accent-deep)}.qb-theme-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.qb-theme-pop{position:absolute;top:calc(100% + 13px);right:0;z-index:1000;display:flex;align-items:center;gap:9px;padding:10px 12px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow-hover)}.qb-theme-pop[hidden]{display:none}.qb-theme-dot{width:20px;height:20px;padding:0;border:0;border-radius:50%;background:var(--d);box-shadow:inset 0 0 0 1px rgba(15, 23, 42, .12);cursor:pointer;transition:transform .15s ease,box-shadow .15s ease}body.qb-dark .qb-theme-dot{background:var(--d2);box-shadow:inset 0 0 0 1px rgba(255, 255, 255, .16)}.qb-theme-dot:hover{transform:scale(1.14)}.qb-theme-dot.on{box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--d)}body.qb-dark .qb-theme-dot.on{box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--d2)}.qb-theme-dot:focus-visible{outline:2px solid var(--ink);outline-offset:4px}.qb-nav{position:sticky;top:0;z-index:999;background:var(--card);border-bottom:1px solid var(--line);min-height:58px}.qb-nav-inner{max-width:1320px;margin:0 auto;height:58px;padding:0 24px;display:flex;align-items:center;justify-content:space-between;box-sizing:border-box}.qb-brand{display:inline-flex;align-items:center;gap:9px;flex:0 0 auto;font-size:17px;font-weight:700;color:var(--ink);letter-spacing:.01em;white-space:nowrap}.qb-brand:hover{color:var(--accent-deep)}.qb-brand-text:empty{display:none}.qb-logo{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;flex:0 0 30px}.qb-logo svg{width:100%;height:100%;display:block}.qb-logo img{width:100%;height:100%;object-fit:contain;display:block;border-radius:6px;box-shadow:0 0 0 1px rgba(15, 23, 42, .08)}body.qb-dark .qb-logo img{box-shadow:0 0 0 1px rgba(255, 255, 255, .14)}.qb-logo .qb-logo-dot{fill:#ff5f3d}body.qb-dark .qb-logo .qb-logo-dot{fill:#ff7a5c}.qb-links{display:flex;align-items:center;gap:4px}.qb-links a{font-size:14px;font-weight:500;color:var(--body);padding:6px 12px;border-radius:8px;white-space:nowrap}.qb-links a:hover{background:var(--accent-soft);color:var(--accent-deep)}.qb-links a.on{background:var(--accent-soft);color:var(--accent-deep);font-weight:600}#main{display:grid !important;grid-template-columns:260px minmax(0, 1fr) 292px;gap:22px;align-items:start;max-width:1360px;margin:0 auto;padding:24px 24px 8px;box-sizing:border-box;float:none !important;width:auto !important}@media screen and (min-width: 1221px){#main:has(#post_detail){grid-template-columns:224px minmax(0, 1fr) 256px;gap:20px}}#sideBar{display:contents !important}#sideBarMain{grid-column:3;grid-row:1;display:flex;flex-direction:column;gap:16px;min-width:0;width:auto !important;float:none !important;margin:0 !important;padding:0 !important;background:none !important;border:0 !important}#mainContent{grid-column:2;grid-row:1;min-width:0;width:auto !important;float:none !important;margin:0 !important;padding:0 !important}#qb-left{grid-column:1;grid-row:1;min-width:0;display:flex;flex-direction:column;gap:16px;position:sticky;top:74px;max-height:calc(100vh - 96px);overflow-y:auto;overflow-x:hidden;padding-right:2px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}#qb-left::-webkit-scrollbar{width:4px}#qb-left::-webkit-scrollbar-thumb{background:var(--line);border-radius:4px}#leftcontentcontainer{display:flex;flex-direction:column;gap:16px;min-width:0;width:auto !important;float:none !important;margin:0 !important;padding:0 !important;position:static;max-height:none;overflow:visible}#sidebar_news{min-width:0}#sidebar_recentposts,#sidebar_shortcut,#sidebar_toptags,#sidebar_categories{display:none !important}#blog-calendar{display:none !important}html.qb-arc-page #mainContent .entrylist{visibility:hidden;animation:qb-arc-unlock 0s linear 1.5s forwards}@keyframes qb-arc-unlock{to{visibility:visible}}.qb-archive{animation:qb-fade-in .18s ease-out both}#blog-sidecolumn,#sidebar_news,#blog-calendar,#post_detail,#blog-comments-placeholder,.commentform,.day{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);box-sizing:border-box}.qb-catbar-ph{margin:0 0 14px;padding:9px 12px;border:1px solid transparent;min-height:27px}.qb-catbar{display:flex;align-items:center;gap:4px;margin:0 0 14px;padding:9px 12px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch}.qb-catbar::-webkit-scrollbar{display:none}.qb-catbar a{flex:none;padding:4px 11px;border-radius:20px;background:var(--bg);font-size:12.5px;line-height:1.5;color:var(--body);text-decoration:none;white-space:nowrap}.qb-catbar a:hover{background:var(--accent-soft);color:var(--accent-deep)}.qb-catbar a.on{background:var(--accent-soft);color:var(--accent-deep);font-weight:600}.qb-catbar a.qb-cat-more{padding:3px 9px;background:transparent;border:1px dashed var(--meta);color:var(--meta)}.qb-catbar a.qb-cat-more::after{content:'›';margin-left:4px}.qb-catbar a.qb-cat-more:hover{border-color:var(--accent);color:var(--accent-deep)}.qb-catbar.qb-fade-r{-webkit-mask-image:linear-gradient(to right, #000 calc(100% - 26px),transparent);mask-image:linear-gradient(to right, #000 calc(100% - 26px),transparent)}#blog-sidecolumn{animation:qb-fade-in .16s ease-out both}#blog-sidecolumn{display:flex;flex-direction:column;gap:16px;padding:0;background:none !important;border:0 !important;box-shadow:none !important}#blog-sidecolumn>div{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:16px 16px 14px}#blog-sidecolumn h3,#sidebar_news h3,#blog-calendar h3,.catListTitle{font-size:13px !important;font-weight:600 !important;color:var(--ink) !important;letter-spacing:.02em;margin:0 0 12px !important;padding:0 0 10px !important;border-bottom:1px solid var(--line) !important;background:none !important}#blog-sidecolumn ul{list-style:none;margin:0;padding:0}.qb-panel{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:15px 14px 12px;box-sizing:border-box;flex:0 0 auto}@keyframes qb-fade-in{from{opacity:0}to{opacity:1}}.qb-panel{animation:qb-fade-in .16s ease-out both}#sideBarMain{animation:qb-fade-in .18s ease-out both}.qb-panel-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px;padding:0 3px 10px;border-bottom:1px solid var(--line);font-size:13px;font-weight:600;color:var(--ink);letter-spacing:.02em}.qb-panel-hd .qb-panel-title{flex:1 1 auto}.qb-panel-hd .qb-count{flex:0 0 auto;font-size:11.5px;font-weight:500;color:var(--meta);letter-spacing:0;font-variant-numeric:tabular-nums}.qb-toc-list{list-style:none;margin:0;padding:0 3px 0 0;counter-reset:qbtoc}.qb-toc-list li{margin:0;counter-increment:qbtoc}.qb-toc-list a{position:relative;display:block;padding:6px 8px 6px 32px;border-radius:6px;font-size:13px;line-height:1.55;color:var(--body);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .16s ease,color .16s ease}.qb-toc-list a::before{content:counter(qbtoc) \".\";position:absolute;left:2px;top:6px;width:24px;text-align:right;color:var(--num);font-weight:600;font-size:12px;font-variant-numeric:tabular-nums}.qb-toc-list a:hover{background:var(--accent-soft);color:var(--accent-deep)}.qb-toc-list a:hover::before{color:var(--accent)}.qb-toc-list a.on{background:var(--accent-soft);color:var(--accent-deep);font-weight:600}.qb-toc-list a.on::before{color:var(--accent)}.qb-toc-list .qb-lv3 a{padding-left:42px;font-size:12.5px}.qb-toc-list .qb-lv4 a{padding-left:52px;font-size:12.5px;color:var(--meta)}.qb-toc-list .qb-lv3 a::before{left:12px;width:24px;font-size:11.5px;color:var(--num)}.qb-toc-list .qb-lv4 a::before{left:22px;width:24px;font-size:11px;color:var(--num)}.qb-toc-list .qb-lv2 a{padding-left:32px;font-weight:500}.qb-toc-list li.qb-nonum a{padding-left:10px}.qb-toc-list li.qb-nonum a::before{content:none}.qb-toc-list li.qb-nonum.qb-lv3 a{padding-left:20px}.qb-toc-list li.qb-nonum.qb-lv4 a{padding-left:30px}.qb-toc-list.qb-scroll{-webkit-mask-image:linear-gradient(to bottom, #000 calc(100% - 18px),transparent 100%);mask-image:linear-gradient(to bottom, #000 calc(100% - 18px),transparent 100%)}#sidebar_categories{position:static;display:flex;flex-direction:column;max-height:none;overflow:visible}#sidebar_categories .catListTitle{font-size:0 !important;display:flex;align-items:center;gap:7px;flex:0 0 auto}#sidebar_categories .catListTitle::before{content:\"分类导航\";font-size:13px;font-weight:600;color:var(--ink);letter-spacing:.02em}#sidebar_postarchive .catListTitle::before{content:\"随笔档案\"}#sidebar_categories [id^=\"sidebar_links\"] .catListTitle::before{content:\"站点\"}#sidebar_categories .catListTitle::after{content:\"\";flex:1;height:1px;background:var(--line)}#sidebar_categories ul{counter-reset:navitem;overflow:visible;margin:0;padding-right:0}#sidebar_categories ul::-webkit-scrollbar{width:4px}#sidebar_categories ul::-webkit-scrollbar-thumb{background:var(--line);border-radius:4px}#sidebar_categories ul li{counter-increment:navitem;margin:0}#sideBar #sidebar_categories ul li a{position:relative;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding:7px 8px 7px 24px;border-radius:6px;color:var(--body) !important;font-size:13px;line-height:1.5}#sideBar #sidebar_categories ul li a::before{content:counter(navitem) \".\";position:absolute;left:5px;top:7px;width:17px;color:var(--num);font-weight:600;font-size:12.5px;font-variant-numeric:tabular-nums}#sideBar #sidebar_categories ul li a:hover{background:var(--accent-soft);color:var(--accent-deep) !important}#sideBar #sidebar_categories ul li a:hover::before{color:var(--accent)}#sideBar #sidebar_categories ul li a.current,#sideBar #sidebar_categories ul li a.active,#sideBar #sidebar_categories ul li a[style*=\"color\"]{color:var(--accent-deep) !important;background:var(--accent-soft);font-weight:600}#sideBar #sidebar_categories ul li a.current::before,#sideBar #sidebar_categories ul li a.active::before{color:var(--accent)}#blog-sidecolumn ul li{margin:0 0 2px;line-height:1.6}#blog-sidecolumn ul li a{display:block;padding:4px 9px;border-radius:var(--radius-sm);color:var(--body) !important;font-size:13px;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}#blog-sidecolumn ul li a:hover{background:var(--accent-soft);color:var(--accent-deep) !important}#blog-sidecolumn ul li a span,#blog-sidecolumn ul li a .small{color:var(--meta) !important;font-size:11.5px;font-weight:500}#blog-sidecolumn .mySearch{display:flex;flex-wrap:wrap;gap:8px}#blog-sidecolumn .mySearch .catListTitle,#blog-sidecolumn .mySearch h3{flex:0 0 100%;width:100% !important;margin:0 0 8px !important}#blog-sidecolumn #q,#blog-sidecolumn input[type=\"text\"]{flex:1 1 auto;min-width:0;height:34px;padding:0 10px;box-sizing:border-box;font-size:13px;color:var(--body);background:var(--bg);border:1px solid var(--line);border-radius:var(--radius-sm);outline:none}#blog-sidecolumn #q:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}#blog-sidecolumn #btnZzk,#blog-sidecolumn input[type=\"button\"]{height:34px;padding:0 14px;font-size:13px;color:#fff;background:var(--accent);border:0;border-radius:var(--radius-sm);cursor:pointer}#sidebar_news{padding:18px}#sidebar_news .sidebar-news,#sidebar_news_container{font-size:13px;color:var(--body);line-height:1.75;max-height:none;overflow:visible;text-wrap:pretty}#sidebar_news_container p{margin:0 0 8px}#sidebar_news_container p:last-child{margin-bottom:0}#sidebar_news_container blockquote{margin:10px 0;padding:8px 12px;background:var(--accent-soft);border-left:2px solid var(--accent);border-radius:var(--radius-sm);color:var(--body)}#sidebar_news_container img{max-width:100%;border-radius:var(--radius-sm)}#qb-notice,.qb-notice-fold-body{font-size:13px;line-height:1.85;color:var(--body)}#qb-notice p,.qb-notice-fold-body p{margin:0 0 10px}#qb-notice p:last-child,.qb-notice-fold-body p:last-child{margin-bottom:0}#qb-notice b,.qb-notice-fold-body b,#qb-notice strong,.qb-notice-fold-body strong{color:var(--ink);font-weight:600}#qb-notice a,.qb-notice-fold-body a{color:var(--accent);text-decoration:none}#qb-notice a:hover,.qb-notice-fold-body a:hover{color:var(--accent-deep);text-decoration:underline}#qb-notice .qb-notice-tip,.qb-notice-fold-body .qb-notice-tip{padding:10px 12px;background:var(--accent-soft);border-radius:var(--radius-sm);color:var(--body)}#qb-notice .qb-notice-links,.qb-notice-fold-body .qb-notice-links{margin:0;padding-top:10px;border-top:1px solid var(--line);font-size:12.5px}#qb-notice .qb-notice-links a,.qb-notice-fold-body .qb-notice-links a{margin-right:12px}.qb-notice-fold{display:none}.qb-notice-fold-hd svg{width:14px;height:14px;flex:0 0 14px}@media screen and (max-width: 1024px){.qb-notice-fold{display:block;margin:0 0 14px;border:1px solid var(--line);border-radius:var(--radius);background:var(--card)}.qb-notice-fold-hd{display:flex;align-items:center;gap:8px;padding:11px 14px;font-size:13px;font-weight:600;color:var(--ink);cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent}.qb-notice-fold-hd::-webkit-details-marker{display:none}.qb-notice-fold-hd svg{margin-left:auto;color:var(--meta);transition:transform .18s ease}.qb-notice-fold[open] .qb-notice-fold-hd svg{transform:rotate(180deg)}.qb-notice-fold-hd:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:var(--radius)}.qb-notice-fold-body{padding:12px 14px 13px;border-top:1px solid var(--line)}.qb-notice-fold-body img{max-width:100%;height:auto;border-radius:var(--radius-sm)}}@media print{.qb-notice-fold{display:none}}.qb-panel>#qb-notice{padding:2px 2px 2px}#sidebar_news a{color:var(--accent-deep)}#sidebar_news #profile_block{margin-top:12px;font-size:12.5px;line-height:1.9;color:var(--meta)}#sidebar_news #profile_block a{color:var(--accent-deep);font-weight:500}#sidebar_news #profile_block .follow-tip{margin-top:4px}#sidebar_news br+br{display:none}.qb-note-head{display:flex;flex-direction:column;align-items:center;margin:2px 0 12px}.qb-note-av{position:relative;display:block;width:56px;height:56px;border-radius:50%;overflow:hidden;background:var(--accent-soft);box-shadow:0 0 0 3px var(--card),var(--note-cast),inset 0 0 0 1px var(--line)}.qb-note-av-ph{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:600;line-height:1;color:var(--ink);user-select:none}.qb-note-av img{position:absolute;top:0;left:0;display:block;width:100%;height:100%;object-fit:cover}.qb-note-name{margin-top:9px;font-size:14px;font-weight:600;line-height:1.4;letter-spacing:.02em;color:var(--ink);text-align:center;word-break:break-word}.qb-note-sign{align-self:stretch;height:20px;margin:0 -8px 12px;overflow:hidden;font-family:Georgia,\"Songti SC\",\"Songti SC Regular\",\"Times New Roman\",serif;font-size:13px;line-height:20px;color:var(--accent-deep);text-align:center}.qb-note-sign-t{display:block;overflow:hidden;white-space:nowrap;text-align:center;transition:opacity .24s ease}.qb-note-sign.qb-note-sign-wrap{height:40px}.qb-note-sign.qb-note-sign-wrap .qb-note-sign-t{height:40px;white-space:normal;word-break:break-word}.qb-note-sign-t::after{content:'▌';display:inline-block;width:0;overflow:visible;color:var(--accent);opacity:0}.qb-note-sign.qb-typing .qb-note-sign-t::after{animation:qb-caret 1s steps(1) infinite}.qb-note-sign.qb-measuring .qb-note-sign-t::after{content:none}@keyframes qb-caret{0%,100%{opacity:1}50%{opacity:0}}@media (prefers-reduced-motion: reduce){.qb-note-sign.qb-typing .qb-note-sign-t::after{animation:none;opacity:0}.qb-note-sign-t{transition:none}}.qb-notice-fold-body .qb-note-head{margin-top:0}.qb-notice-bare .qb-note-name{margin-top:13px;font-size:15px}.qb-notice-bare .qb-note-name::after{content:'';display:block;width:24px;height:2px;margin:8px auto 0;border-radius:1px;background:var(--accent)}.qb-notice-bare .qb-note-sign{margin-top:8px;margin-bottom:0}#qb-notice.qb-notice-bare{padding:8px 0 4px}#qb-notice.qb-notice-bare .qb-note-head{margin:0;padding:6px 0 2px}.qb-notice-fold-body.qb-notice-bare{padding-top:16px;padding-bottom:16px}#qb-notice.qb-notice-notitle{padding-top:14px}#qb-notice.qb-notice-bare.qb-notice-notitle{padding:0}#qb-notice.qb-notice-bare.qb-notice-notitle .qb-note-head{padding:0}.qb-panel>#qb-notice.qb-notice-notitle{padding:4px 2px 6px}.qb-notice-fold.qb-notice-notitle .qb-notice-fold-hd{justify-content:flex-start;padding:8px 14px;font-size:13px;font-weight:500;line-height:18px;color:var(--meta)}.qb-notice-fold.qb-notice-notitle .qb-notice-fold-hd span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#blog-calendar{padding:16px}#blog-calendar table{width:100%;font-size:12px;border-collapse:collapse}#blog-calendar th,#blog-calendar td{text-align:center;padding:3px 0;color:var(--body);border:0}#blog-calendar td a{color:var(--accent-deep) !important;font-weight:600}#mainContent .forFlow{padding:0 !important}.day,.post,#taglist_main,.category-block{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);box-sizing:border-box;padding:20px 22px 16px;margin:0 0 16px}.day:hover{box-shadow:var(--shadow-hover);transform:translateY(-1px)}.dayTitle{display:none}.entrylistItem{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);box-sizing:border-box;padding:20px 22px 16px;margin:0 0 16px}.entrylistTitle{font-size:20px !important;font-weight:600 !important;color:var(--ink) !important;margin:0 0 16px !important}.entrylistItemTitle{font-size:16px !important;font-weight:600 !important;color:var(--ink) !important;line-height:1.5}.entrylistItemTitle:hover{color:var(--accent-deep) !important}.entrylistPostSummary{margin:10px 0 !important}.entrylistItemPostDesc{font-size:12.5px !important;color:var(--meta) !important}.entrylistItemPostDesc a{color:var(--meta) !important}.entrylistItemPostDesc a:hover{color:var(--accent-deep) !important}.qb-archive{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);box-sizing:border-box;padding:20px 22px 14px;margin:0 0 16px}.qb-arc-hd{display:flex;align-items:baseline;flex-wrap:wrap;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--line)}.qb-arc-title{font-size:18px;font-weight:700;color:var(--ink);letter-spacing:.01em}.qb-arc-meta{font-size:12.5px;color:var(--meta);font-variant-numeric:tabular-nums}.qb-arc-yhd{display:flex;align-items:center;gap:10px;margin:20px 0 2px;font-size:14px;font-weight:700;color:var(--ink);letter-spacing:.06em;font-variant-numeric:tabular-nums}.qb-arc-yname{color:var(--ink)}.qb-arc-ytotal{font-size:11.5px;font-weight:500;color:var(--meta);letter-spacing:0;background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:1px 7px}.qb-arc-yhd::after{content:\"\";flex:1;height:1px;background:var(--line)}.qb-arc-mo{padding:8px 0 2px;scroll-margin-top:74px}.qb-arc-mhd{display:flex;align-items:center;gap:9px;margin:0 0 4px}.qb-arc-mname{font-size:13px;font-weight:600;color:var(--body);font-variant-numeric:tabular-nums;text-decoration:none;border-bottom:1px dotted transparent;transition:color .16s ease,border-color .16s ease}.qb-arc-mname:hover{color:var(--accent-deep);border-bottom-color:var(--accent)}.qb-arc-mcount{font-size:11.5px;font-weight:500;color:var(--meta);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:1px 7px;font-variant-numeric:tabular-nums}.qb-arc-mline{flex:1;height:1px;background:var(--line);opacity:.7}.qb-arc-mo.qb-arc-cur .qb-arc-mname{color:var(--accent-deep)}.qb-arc-mo.qb-arc-cur .qb-arc-mcount{color:var(--accent-deep);border-color:var(--accent)}.qb-arc-list{list-style:none;margin:0;padding:0}.qb-arc-item{margin:0}.qb-arc-link{display:flex;align-items:baseline;gap:12px;padding:6px 10px;border-radius:var(--radius-sm);text-decoration:none;transition:background .16s ease}.qb-arc-link:hover{background:var(--accent-soft)}.qb-arc-d{flex:0 0 86px;width:86px;font-size:11.5px;font-weight:500;color:var(--num);font-variant-numeric:tabular-nums;white-space:nowrap}.qb-arc-t{flex:1;min-width:0;font-size:13.5px;color:var(--body);line-height:1.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qb-arc-link:hover .qb-arc-t{color:var(--accent-deep)}.qb-arc-r{flex:0 0 auto;font-size:11px;font-weight:500;color:var(--meta);font-variant-numeric:tabular-nums}.qb-arc-r::after{content:\" 阅\";font-size:10px}.qb-arc-tip{font-size:12.5px;color:var(--meta);padding:7px 10px;list-style:none}.qb-arc-jump{color:var(--accent-deep);text-decoration:none;border-bottom:1px dotted var(--accent)}.qb-arc-jump:hover{color:var(--accent)}.qb-arc-cap{margin:22px 0 4px;padding-top:12px;border-top:1px dashed var(--line)}.qb-arc-cap-t{font-size:12px;color:var(--meta);letter-spacing:.01em}.qb-arc-more-wrap{margin:22px 0 4px;padding-top:14px;border-top:1px dashed var(--line)}.qb-arc-more{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:11px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--card);color:var(--body);font-family:inherit;font-size:13px;line-height:1.5;text-align:left;cursor:pointer;transition:border-color .16s ease,background .16s ease,color .16s ease}.qb-arc-more:hover{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-deep)}.qb-arc-more:active{transform:translateY(1px)}.qb-arc-more:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.qb-arc-more-n{flex:0 0 auto;font-size:11.5px;color:var(--num);font-variant-numeric:tabular-nums}.qb-arc-pend{letter-spacing:.2em;opacity:.45;padding:6px 10px}.qb-arc-wait{font-size:12.5px;line-height:1.7;color:var(--meta);padding:4px 2px 2px}.qb-arc-idx{padding:2px 0 2px}.qb-arc-idx-row{display:flex;gap:10px;padding:9px 0;border-top:1px dashed var(--line)}.qb-arc-idx-row:first-child{border-top:0;padding-top:4px}.qb-arc-idx-y{flex:0 0 36px;font-size:12.5px;font-weight:700;color:var(--ink);padding-top:5px;font-variant-numeric:tabular-nums}.qb-arc-idx-ms{display:flex;flex-wrap:wrap;gap:6px}.qb-arc-idx-m{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:999px;background:var(--bg);border:1px solid var(--line);font-size:12px;line-height:1.4;color:var(--body);text-decoration:none;transition:background .16s ease,border-color .16s ease,color .16s ease}.qb-arc-idx-m i{font-style:normal;font-size:10.5px;font-weight:500;color:var(--meta);font-variant-numeric:tabular-nums}.qb-arc-idx-m:hover{background:var(--accent-soft);border-color:var(--accent);color:var(--accent-deep)}.qb-arc-idx-m.on{background:var(--accent-deep);border-color:var(--accent-deep);color:#fff}.qb-arc-idx-m.on i{color:rgba(255, 255, 255, .82)}body.qb-dark .qb-arc-idx-m.on{background:var(--accent);border-color:var(--accent);color:#0d1117}body.qb-dark .qb-arc-idx-m.on i{color:rgba(13, 17, 23, .7)}.PostList{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);box-sizing:border-box;padding:20px 22px 16px;margin:0 0 16px}.PostListTitle{font-size:20px !important;font-weight:600 !important;color:var(--ink) !important;margin:0 0 16px !important}.postTitl2 a{font-size:16px !important;font-weight:600 !important;color:var(--ink) !important;line-height:1.5;display:block}.postTitl2 a:hover{color:var(--accent-deep) !important}.postDesc2{font-size:12.5px !important;color:var(--meta) !important;margin:12px 0 0 !important}.postDesc2 a{color:var(--meta) !important}.postDesc2 a:hover{color:var(--accent-deep) !important}.postText2{margin:12px 0 0 !important;color:var(--body) !important;font-size:13.5px !important}#taglist_main{padding:20px 22px 18px}#taglist{background:none;border:0;box-shadow:none;padding:0;margin:0}#taglist_title_wrap{margin:0 0 14px}#taglist_title{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;font-size:15px !important;font-weight:600 !important;color:var(--ink) !important;letter-spacing:.02em;line-height:1.6;margin:0 !important;padding:0 0 10px;border-bottom:1px solid var(--line)}#taglist_title small{float:none !important;margin:0 0 0 auto !important;font-size:12.5px !important;font-weight:400 !important;color:var(--meta);white-space:nowrap}#taglist_title small a{color:var(--meta) !important;transition:color .16s ease}#taglist_title small a:hover{color:var(--accent-deep) !important}#taglist_main table,#MyTag1_dtTagList{width:100% !important;max-width:100%;border-collapse:separate;border-spacing:0;margin:0}#MyTag1_dtTagList{display:block}#MyTag1_dtTagList tbody{display:grid;grid-template-columns:repeat(4, minmax(0, 1fr));gap:8px;width:100%}#MyTag1_dtTagList tr{display:contents}#MyTag1_dtTagList td{display:flex;align-items:baseline;gap:2px;min-width:0;margin:0;padding:8px 10px;background:var(--bg);border:0;border-radius:var(--radius-sm);color:var(--body);font-size:13.5px;line-height:1.45;transition:background .16s ease}#MyTag1_dtTagList td:hover{background:var(--accent-soft)}#MyTag1_dtTagList td a{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0;margin:0;background:none;border-radius:0;color:var(--body) !important;font-size:13.5px;transition:color .16s ease}#MyTag1_dtTagList td:hover a{color:var(--accent-deep) !important}#MyTag1_dtTagList td .small,#MyTag1_dtTagList td span{flex:0 0 auto;color:var(--meta) !important;font-size:11.5px;font-weight:500;font-variant-numeric:tabular-nums}#taglist a{color:var(--body) !important}#taglist a:hover{color:var(--accent-deep) !important}.category-block-title{font-size:15px !important;font-weight:600 !important;color:var(--ink) !important;letter-spacing:.02em;margin:0 0 12px !important;padding:0 0 10px;border-bottom:1px solid var(--line)}.category-block-list{padding:0 !important}.category-list-item a{display:block;padding:8px 10px;margin:6px 0;border-radius:var(--radius-sm);background:var(--bg);color:var(--body) !important;font-size:13.5px;line-height:1.5;transition:background .16s ease,color .16s ease}.category-list-item a:hover{background:var(--accent-soft);color:var(--accent-deep) !important}.category-list-item a span,.category-list-item .small{color:var(--meta) !important;font-size:11.5px;font-weight:500;float:right}.day .postTitle{margin:0 0 8px !important;padding:0 !important;font-size:17.5px !important;font-weight:600 !important;line-height:1.5;border:0 !important}.day .postTitle a{color:var(--ink) !important;font-weight:600}.day .postTitle a:hover{color:var(--accent-deep) !important}.day .postCon{padding:0 !important}.day .c_b_p_desc{font-size:13.5px !important;line-height:1.8 !important;color:var(--body) !important;margin:0 !important}.day .c_b_p_desc a{color:var(--accent-deep) !important;font-weight:500}.day .c_b_p_desc_readmore{position:relative}.day .c_b_p_desc_readmore::after{content:'';position:absolute;inset:-5px -4px}.day .postDesc{margin:12px 0 0 !important;padding:10px 0 0 !important;border-top:1px solid var(--line) !important;border-bottom:0 !important;background:none !important;font-size:12.5px !important;color:var(--meta) !important;text-align:left !important}.day .postDesc a{color:var(--meta) !important}.day .postDesc a:hover{color:var(--accent-deep) !important}.pinned-post-mark{display:inline-block;background:var(--accent);color:#fff !important;font-size:11px;font-weight:500;line-height:1;padding:3px 7px;border-radius:4px;margin-right:6px;vertical-align:2px}.qb-pager-top{display:none}.qb-pager-bar{margin:10px 0 0;padding:22px 0 28px;border-top:1px solid var(--line);text-align:center}.qb-pager-bar[data-qb-empty]{display:none}.qb-pager{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;margin:0;padding:0;font-size:13px;line-height:1;color:var(--meta)}#nav_next_page.qb-pager{padding:0;margin:0}.qb-pager a,.qb-pager .qb-cur,.qb-pager .qb-dis{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:34px;height:34px;padding:0 11px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--card);color:var(--body);font-size:13px;line-height:1;text-decoration:none;box-shadow:0 1px 2px rgba(16, 24, 40, .04);transition:border-color .15s ease,color .15s ease,box-shadow .15s ease,transform .15s ease}.qb-pager a:hover{border-color:var(--accent);color:var(--accent-deep);transform:translateY(-1px);box-shadow:0 3px 10px rgba(208, 92, 232, .16)}.qb-pager a:active{transform:translateY(0);box-shadow:none}.qb-pager .qb-cur{border-color:var(--accent);background:var(--accent);color:#fff;font-weight:600;box-shadow:0 2px 8px rgba(208, 92, 232, .26)}.qb-pager .qb-dis{border-color:transparent;background:transparent;color:var(--meta);opacity:.5;cursor:default}.qb-pager .qb-prev::before,.qb-pager .qb-next::after{font-size:14px;line-height:0;opacity:.8}.qb-pager .qb-prev::before{content:'‹';margin-right:5px}.qb-pager .qb-next::after{content:'›';margin-left:5px}@media (max-width: 640px){.qb-pager{gap:5px}.qb-pager a,.qb-pager .qb-cur,.qb-pager .qb-dis{min-width:30px;height:30px;padding:0 9px;font-size:12.5px}.qb-pager-bar{padding:18px 0 22px}}#post_detail{padding:30px 32px 24px;margin:0 0 18px}#post_detail .post{padding:0;margin:0;background:none;border:0;box-shadow:none}#post_detail .postTitle{margin:0 0 14px !important;padding:0 !important;border:0 !important;font-size:26px !important;font-weight:700 !important;line-height:1.42;color:var(--ink)}#post_detail .postTitle a{color:var(--ink) !important}#post_detail .postTitle{display:flex;align-items:flex-start;gap:10px}#post_detail .postTitle>a{flex:1 1 auto;min-width:0}#post_detail .qb-copy{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:26px;margin:5px 0 0;padding:5px 9px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--meta);font-family:inherit;font-size:12px;line-height:1;cursor:pointer;transition:color .15s ease,border-color .15s ease,background .15s ease}#post_detail .qb-copy:hover{color:var(--accent-deep);border-color:var(--accent);background:var(--accent-soft)}#post_detail .qb-copy:focus-visible{outline:2px solid var(--accent);outline-offset:2px}#post_detail .qb-copy svg{display:block}#post_detail .qb-copy-ok{color:var(--accent-deep);border-color:var(--accent);background:var(--accent-soft)}#post_detail .qb-copy-err{color:#b3261e;border-color:#b3261e}body.qb-dark #post_detail .qb-copy-err{color:#f85149;border-color:#f85149}#post_detail .postDesc{font-size:12.5px !important;color:var(--meta) !important;margin:0 0 22px !important;padding:0 0 16px !important;border-bottom:1px solid var(--line) !important;text-align:left !important}#post_detail .postDesc a{color:var(--meta) !important}#cnblogs_post_body{font-size:15px !important;line-height:1.9;color:var(--body)}#cnblogs_post_body p{margin:0 0 1.05em}#cnblogs_post_body h1{font-size:22px;margin:1.5em 0 .6em;color:var(--ink)}#cnblogs_post_body h2{font-size:19px;font-weight:600;color:var(--ink);margin:1.6em 0 .7em;padding-left:12px;border-left:4px solid var(--accent);line-height:1.5}#cnblogs_post_body h3{font-size:16.5px;font-weight:600;color:var(--ink);margin:1.4em 0 .6em}#cnblogs_post_body h4{font-size:15px;color:var(--ink);margin:1.2em 0 .5em}#cnblogs_post_body img{max-width:100%;height:auto;border-radius:var(--radius-sm)}#cnblogs_post_body blockquote{margin:1.2em 0;padding:12px 18px;background:var(--bg);border-left:3px solid var(--line);border-radius:0 var(--radius-sm) var(--radius-sm) 0;color:var(--meta)}#cnblogs_post_body code{background:var(--code-bg);padding:2px 6px;border-radius:4px;font-size:.9em;color:var(--code-ink);font-family:ui-monospace,\"Cascadia Code\",Consolas,Monaco,monospace}#cnblogs_post_body pre{background:var(--pre-bg) !important;color:var(--pre-ink) !important;padding:16px 18px !important;border:0 !important;border-radius:10px !important;overflow-x:auto;font-size:13px;line-height:1.7}#cnblogs_post_body pre code{background:none;color:inherit;padding:0}#cnblogs_post_body .qb-code{margin:1.35em 0;border:1px solid var(--pre-line);border-radius:var(--radius-sm);background:var(--pre-bg);overflow:hidden}#cnblogs_post_body .qb-code>pre{margin:0 !important;padding:14px 0 16px !important;border:0 !important;border-radius:0 !important;background:transparent !important;position:relative;scrollbar-width:thin;scrollbar-color:#3b434d transparent}#cnblogs_post_body .qb-code>pre.line-numbers{padding-left:3.8em !important}#cnblogs_post_body .qb-code .line-numbers-rows{border-right:1px solid var(--pre-line);color:var(--pre-num)}#cnblogs_post_body .qb-code .line-numbers-rows>span::before{color:var(--pre-num)}#cnblogs_post_body .qb-code.no-line-numbers>pre.line-numbers{padding-left:0 !important}#cnblogs_post_body .qb-code.no-line-numbers .line-numbers-rows{display:none}#cnblogs_post_body .qb-code>pre::-webkit-scrollbar{height:9px}#cnblogs_post_body .qb-code>pre::-webkit-scrollbar-track{background:transparent}#cnblogs_post_body .qb-code>pre::-webkit-scrollbar-thumb{background:#3b434d;border-radius:9px}#cnblogs_post_body .qb-code>pre::-webkit-scrollbar-thumb:hover{background:#4b545f}#cnblogs_post_body .qb-code-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:5px 10px 5px 14px;border-bottom:1px solid var(--pre-line);background:rgba(255, 255, 255, .035);font-family:ui-monospace,\"Cascadia Code\",Consolas,Monaco,monospace;font-size:12px;line-height:1.5;color:var(--pre-num)}#cnblogs_post_body .qb-code-lang{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--pre-num)}#cnblogs_post_body .qb-code-copy{appearance:none;min-height:26px;padding:3px 9px;border:0;border-radius:5px;background:transparent;font:inherit;color:var(--pre-num);cursor:pointer;transition:background .15s,color .15s}#cnblogs_post_body .qb-code-copy:hover{background:rgba(255, 255, 255, .09);color:var(--pre-ink)}#cnblogs_post_body .qb-code-copy.done{color:#3fb950}#cnblogs_post_body .qb-code>pre>code{display:block;counter-reset:qb-ln;background:none;color:var(--pre-ink);padding:0}#cnblogs_post_body .qb-cl{display:block;min-height:1.7em;padding-right:18px}#cnblogs_post_body .qb-cl::before{counter-increment:qb-ln;content:counter(qb-ln);position:sticky;left:0;display:inline-block;box-sizing:content-box;width:var(--qb-ln-w, 2ch);margin-right:.9em;padding:0 .7em 0 14px;text-align:right;color:var(--pre-num);background:var(--pre-bg);user-select:none;-webkit-user-select:none}#cnblogs_post_body .qb-cl:hover{background:rgba(110, 118, 129, .10)}#cnblogs_post_body .qb-cl:hover::before{background:var(--pre-hover)}#cnblogs_post_body .qb-code.no-line-numbers .qb-cl{padding-left:18px}#cnblogs_post_body .qb-code.no-line-numbers .qb-cl::before{display:none}#cnblogs_post_body .qb-code.qb-folded>pre{max-height:500px;overflow-y:hidden}#cnblogs_post_body .qb-code-more{position:relative;display:block;width:100%;margin:0;padding:9px 12px;border:0;border-top:1px solid var(--pre-line);background:rgba(255, 255, 255, .035);font-family:ui-monospace,\"Cascadia Code\",Consolas,Monaco,monospace;font-size:12px;line-height:1.4;color:var(--pre-num);cursor:pointer;transition:background .15s,color .15s}#cnblogs_post_body .qb-code-more::before{content:'';position:absolute;left:0;right:0;bottom:100%;height:64px;background:linear-gradient(to bottom, rgba(22, 27, 34, 0),var(--pre-bg) 78%);pointer-events:none}#cnblogs_post_body .qb-code-more:hover{background:rgba(255, 255, 255, .09);color:var(--pre-ink)}#post_detail .qb-readtime{display:flex;align-items:center;gap:7px;margin:-2px 0 20px;font-size:12.5px;color:var(--meta);letter-spacing:.01em}#post_detail .qb-readtime .qb-rt-sep{color:var(--line)}#post_detail .qb-readtime .qb-rt-date{color:var(--body);font-weight:500;font-variant-numeric:tabular-nums}#post_detail .qb-readtime .qb-rt-upd{color:var(--meta)}#cnblogs_post_body h2,#cnblogs_post_body h3{position:relative}#cnblogs_post_body .qb-hanchor{margin-left:8px;font-weight:400;color:var(--meta);text-decoration:none;opacity:0;transition:opacity .15s ease,color .15s ease}#cnblogs_post_body .qb-hanchor::before{content:'#'}#cnblogs_post_body h2:hover .qb-hanchor,#cnblogs_post_body h3:hover .qb-hanchor,#cnblogs_post_body .qb-hanchor:focus-visible{opacity:.5}#cnblogs_post_body .qb-hanchor:hover{opacity:1;color:var(--accent-deep)}@media (hover: none){#cnblogs_post_body .qb-hanchor{opacity:.38}}#cnblogs_post_body .qb-copyright{margin:2.4em 0 0;padding:15px 18px 14px;border:1px dashed rgba(31, 35, 41, .16);border-radius:var(--radius-sm);background:var(--bg);font-size:12.5px;line-height:1.95;color:var(--meta)}#cnblogs_post_body .qb-copyright p{margin:0}#cnblogs_post_body .qb-copyright .qb-cr-h{margin-bottom:3px;font-weight:600;color:var(--body);letter-spacing:.02em}#cnblogs_post_body .qb-copyright a{color:var(--body);text-decoration:none;border-bottom:1px dotted var(--line);word-break:break-all}#cnblogs_post_body .qb-copyright a:hover{color:var(--accent-deep);border-bottom-color:var(--accent)}#cnblogs_post_body .qb-copyright .qb-cr-tip{color:var(--meta)}body.qb-dark #cnblogs_post_body .qb-copyright{border-color:rgba(255, 255, 255, .16)}#cnblogs_post_body .qb-postnav{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:2.2em 0 0}#cnblogs_post_body .qb-postnav[data-n=\"1\"]{grid-template-columns:1fr}#cnblogs_post_body .qb-pn{display:flex;flex-direction:column;gap:4px;min-width:0;padding:11px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg);text-decoration:none;transition:border-color .15s ease,background .15s ease}#cnblogs_post_body .qb-pn:hover{border-color:var(--accent);background:var(--card)}#cnblogs_post_body .qb-pn-dir{font-size:11.5px;letter-spacing:.02em;color:var(--meta)}#cnblogs_post_body .qb-pn:hover .qb-pn-dir{color:var(--accent-deep)}#cnblogs_post_body .qb-pn-t{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:13.5px;font-weight:500;line-height:1.5;color:var(--ink)}#cnblogs_post_body .qb-related{margin:1.6em 0 0;padding:13px 0 0;border-top:1px solid var(--line)}#cnblogs_post_body .qb-related-hd{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:7px}#cnblogs_post_body .qb-related-h{font-size:12.5px;font-weight:600;letter-spacing:.04em;color:var(--meta)}#cnblogs_post_body .qb-related-more{position:relative;font-size:12px;color:var(--meta);text-decoration:none}#cnblogs_post_body .qb-related-more::after{content:'';position:absolute;inset:-6px}#cnblogs_post_body .qb-related-more:hover{color:var(--accent-deep)}#cnblogs_post_body .qb-related-list{margin:0;padding:0;list-style:none}#cnblogs_post_body .qb-related-list li{margin:0;padding:0}#cnblogs_post_body .qb-related-list li+li{margin-top:2px}#cnblogs_post_body .qb-related-list a{display:block;padding:2px 0;overflow:hidden;font-size:13.5px;line-height:1.55;color:var(--body);text-decoration:none;text-overflow:ellipsis;white-space:nowrap}#cnblogs_post_body .qb-related-list a:hover{color:var(--accent-deep)}@media (max-width: 600px){#cnblogs_post_body .qb-postnav{grid-template-columns:1fr}#post_detail .qb-copy{margin-top:3px;padding:5px 8px;font-size:11.5px}}#cnblogs_post_body .cnblogs-toc-button{display:none !important}#cnblogs_post_body table{width:100%;border-collapse:collapse;margin:1.2em 0;font-size:13.5px}#cnblogs_post_body th,#cnblogs_post_body td{border:1px solid var(--line);padding:8px 12px;text-align:left}#cnblogs_post_body th{background:var(--bg);font-weight:600;color:var(--ink)}#cnblogs_post_body .qb-table-wrap{margin:1.2em 0;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch}#cnblogs_post_body .qb-table-wrap table{margin:0}#cnblogs_post_body .qb-table-wrap th,#cnblogs_post_body .qb-table-wrap td{min-width:92px}#cnblogs_post_body .qb-table-wrap.qb-x th:first-child,#cnblogs_post_body .qb-table-wrap.qb-x td:first-child{position:sticky;left:0;z-index:2;background:var(--card);box-shadow:1px 0 0 var(--line)}#cnblogs_post_body .qb-table-wrap.qb-x th:first-child{background:var(--bg)}@media (hover: none){#cnblogs_post_body .qb-table-wrap.qb-x{-webkit-mask-image:linear-gradient(to right, #000 calc(100% - 26px),transparent);mask-image:linear-gradient(to right, #000 calc(100% - 26px),transparent)}}#cnblogs_post_body hr{height:0;margin:2.2em 0;border:0;border-top:1px solid var(--line)}#cnblogs_post_body kbd{display:inline-block;min-width:1.7em;padding:1px 6px;border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;background:var(--card);box-shadow:0 1px 0 var(--line);font-family:ui-monospace,\"Cascadia Code\",Consolas,Monaco,monospace;font-size:.82em;line-height:1.55;text-align:center;color:var(--ink);vertical-align:1px}#cnblogs_post_body mark{padding:0 2px;border-radius:2px;background:rgba(255, 214, 102, .55);color:inherit}body.qb-dark #cnblogs_post_body mark{background:rgba(187, 128, 9, .40);color:#f0e6d2}#cnblogs_post_body details{margin:1.2em 0;padding:0;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--card);overflow:hidden}#cnblogs_post_body summary{padding:9px 14px;font-weight:600;color:var(--ink);cursor:pointer;list-style:none;user-select:none}#cnblogs_post_body summary::-webkit-details-marker{display:none}#cnblogs_post_body summary::before{content:'▸';display:inline-block;width:1.2em;color:var(--meta);transition:transform .15s}#cnblogs_post_body details[open]>summary::before{transform:rotate(90deg)}#cnblogs_post_body details[open]>summary{border-bottom:1px solid var(--line)}#cnblogs_post_body details>*:not(summary){margin-left:14px;margin-right:14px}#cnblogs_post_body details>*:last-child{margin-bottom:12px}#cnblogs_post_body .qb-tasklist{padding-left:1.4em}#cnblogs_post_body .qb-task{list-style:none}#cnblogs_post_body .qb-task>input[type=\"checkbox\"]{margin:0 .5em 0 -1.3em;vertical-align:-1px;accent-color:var(--accent)}#cnblogs_post_body sup a{padding:0 2px;font-size:.78em;text-decoration:none;color:var(--accent-deep)}#cnblogs_post_body .footnotes{margin-top:2em;padding-top:.9em;border-top:1px solid var(--line);font-size:13px;color:var(--meta)}#cnblogs_post_body figure{margin:1.4em 0}#cnblogs_post_body figcaption{margin-top:6px;font-size:12.5px;line-height:1.7;text-align:center;color:var(--meta)}#cnblogs_post_body dl{margin:1.1em 0}#cnblogs_post_body dt{margin-top:.7em;font-weight:600;color:var(--ink)}#cnblogs_post_body dd{margin:.2em 0 0 1.4em}#cnblogs_post_body abbr[title]{text-decoration:underline dotted var(--meta);cursor:help}#EntryTag{margin:20px 0 8px !important;font-size:0}#EntryTag a{display:inline-block;font-size:12px;padding:4px 11px;margin:0 6px 8px 0;border-radius:20px;background:var(--bg);color:var(--body) !important}#EntryTag a:hover{background:var(--accent-soft);color:var(--accent-deep) !important}.qb-tax{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 22px;font-size:12px;line-height:1.5}.qb-tax a{display:inline-block;padding:3px 10px;border-radius:20px;background:var(--bg);color:var(--body);text-decoration:none}.qb-tax a:hover{background:var(--accent-soft);color:var(--accent-deep)}.qb-tax .qb-tax-cat{display:inline-flex;align-items:center;gap:6px;background:var(--accent-soft);color:var(--accent-deep);font-weight:600}.qb-tax .qb-tax-cat:hover{background:var(--accent);color:#fff}.qb-tax-dot{flex:none;width:5px;height:5px;border-radius:50%;background:currentColor}.qb-tax-more{padding:3px 8px;border:0;border-radius:20px;background:transparent;color:var(--meta);font:inherit;font-size:12px;line-height:1.5;cursor:pointer}.qb-tax-more:hover{background:var(--accent-soft);color:var(--accent-deep)}#post_next_prev{font-size:13px !important;color:var(--meta);line-height:1.9;margin:18px 0 0 !important;padding:14px 0 0 !important;border-top:1px solid var(--line);text-align:left !important}#post_next_prev a{color:var(--accent-deep) !important}#blog-comments-placeholder{padding:22px 24px;margin:0 0 18px}#blog-comments-placeholder .qb-cmt-loading{margin:26px 0;padding:18px 20px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg);color:var(--meta);font-size:13px;font-weight:400;text-align:center}#blog-comments-placeholder .qb-cmt-error{margin:22px 0;padding:14px 16px;border:1px solid var(--line);border-left:3px solid #cf222e;border-radius:var(--radius-sm);background:var(--bg);color:var(--body);font-size:13px;font-weight:400}.qb-cmt-empty{margin:6px 0 2px;padding:28px 20px;border:1px dashed var(--line);border-radius:var(--radius);background:var(--bg);text-align:center}.qb-cmt-empty-t{font-size:14px;font-weight:600;color:var(--ink)}.qb-cmt-empty-d{margin-top:6px;font-size:12.5px;color:var(--meta)}.qb-cmt-nav{margin:4px 0 14px;padding:10px 2px;border-bottom:1px solid var(--line);font-size:12.5px;color:var(--meta)}.qb-cmt-nav a{display:inline-block;margin:2px 4px 2px 0;padding:4px 10px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--body);font-size:12.5px;line-height:1.6;text-decoration:none;transition:border-color .16s ease,background .16s ease,color .16s ease}.qb-cmt-nav a:hover{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-deep)}.qb-cmt-nav .active,.qb-cmt-nav .on,.qb-cmt-nav .current{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-deep);font-weight:600}#blog-comments-placeholder .feedback_area_title,#blog-comments-placeholder h4{font-size:15px;font-weight:600;color:var(--ink);margin:0 0 14px;padding-bottom:10px;border-bottom:1px solid var(--line)}.commentform{padding:22px 24px;margin:0 0 18px}.commentform .comment_textarea,.commentform textarea{width:100% !important;box-sizing:border-box;border:1px solid var(--line) !important;border-radius:var(--radius-sm) !important;padding:10px 12px !important;font-size:13.5px;outline:none}.commentform .comment_textarea:focus,.commentform textarea:focus{border-color:var(--accent) !important;box-shadow:0 0 0 3px var(--accent-soft)}#footer{max-width:1320px;margin:8px auto 0;padding:22px 24px 34px;text-align:center;font-size:12.5px;color:var(--meta);line-height:2;background:none !important;border-top:1px solid var(--line)}#footer a{color:var(--meta) !important}#footer a:hover{color:var(--accent-deep) !important}#footer img{vertical-align:-3px;height:14px}#footer .qb-credit{margin-top:6px;font-size:12px;line-height:1.9;transition:color .15s}#footer .qb-credit a{color:var(--meta);text-decoration:none;border-bottom:1px dashed transparent}#footer .qb-credit a::after{content:'↗';margin-left:2px;font-size:.92em;opacity:.8}#footer .qb-credit .qb-credit-name{white-space:nowrap}#footer .qb-credit a:hover{color:var(--accent-deep);border-bottom-color:currentColor}#footer .qb-credit .qb-credit-ver{margin-left:8px;font-size:11px;color:var(--meta);white-space:nowrap;font-variant-numeric:tabular-nums}#footer .qb-credit .qb-credit-ver::before{content:'·';margin-right:8px}#qb-top{position:fixed;right:24px;bottom:32px;z-index:1000;width:44px;height:44px;padding:0;border-radius:50%;background:var(--card);border:1px solid var(--line);box-shadow:var(--shadow);cursor:pointer;opacity:0;visibility:hidden;transform:translateY(10px) scale(.96);transition:opacity .18s ease,transform .18s ease,visibility .18s ease,box-shadow .2s ease,border-color .2s ease,color .2s ease;display:flex;align-items:center;justify-content:center;color:var(--ink);-webkit-tap-highlight-color:transparent}#qb-top.show{opacity:1;visibility:visible;transform:translateY(0) scale(1)}#qb-top:hover{color:var(--accent-deep);transform:translateY(-2px);box-shadow:var(--shadow-hover)}#qb-top:active{transform:translateY(0) scale(.94)}#qb-top:focus-visible{outline:2px solid var(--accent);outline-offset:3px}#qb-top .qb-top-ico{position:relative;z-index:1;width:18px;height:18px;transition:transform .2s ease}#qb-top:hover .qb-top-ico{transform:translateY(-1.5px)}#qb-top .qb-top-ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);pointer-events:none}#qb-top .qb-top-ring circle{fill:none;stroke-width:2;stroke-linecap:round}#qb-top .qb-top-ring-bg{stroke:var(--line)}#qb-top .qb-top-ring-fg{stroke:var(--accent);stroke-dasharray:116.2;stroke-dashoffset:116.2;transition:stroke-dashoffset .12s linear}@media (max-width: 640px){#qb-top{right:16px;bottom:20px}}@media (prefers-reduced-motion: reduce){#qb-top,#qb-top .qb-top-ico,#qb-top .qb-top-ring-fg{transition:none}#qb-top.show{transform:none}#qb-top:hover{transform:none}#qb-top:hover .qb-top-ico{transform:none}.qb-panel,#sideBarMain{animation:none}}body.qb-dark,body.qb-dark #home,body.qb-dark #main{background:var(--bg) !important}html:has(> body.qb-dark){background:#0d1117 !important}body.qb-dark #cnblogs_post_body a:not(.qb-pn):not(.qb-related-more):not(.qb-rl),body.qb-dark #sidebar_news a,body.qb-dark #blog-comments-placeholder a,body.qb-dark .commentform a{color:var(--accent) !important}body.qb-dark #cnblogs_post_body a:not(.qb-pn):not(.qb-related-more):not(.qb-rl):hover,body.qb-dark #sidebar_news a:hover{color:var(--accent-deep) !important}body.qb-dark #cnblogs_post_body blockquote{background:#161b22;border-left-color:#3b434b;color:var(--meta)}body.qb-dark #cnblogs_post_body code{background:rgba(110, 118, 129, .4);color:#e6edf3;border:0}body.qb-dark #cnblogs_post_body pre,body.qb-dark .cnblogs_code,body.qb-dark .cnblogs_code pre{background:#161b22 !important;color:#e6edf3 !important;border:1px solid var(--line) !important;border-radius:10px !important}body.qb-dark .cnblogs_code_toolbar,body.qb-dark .cnblogs_code_collapse{background:transparent !important;border-color:var(--line) !important}body.qb-dark .cnblogs_code_toolbar a,body.qb-dark .cnblogs_code_collapse{color:var(--meta) !important}body.qb-dark #cnblogs_post_body table{border-color:var(--line)}body.qb-dark #cnblogs_post_body th{background:#161b22;color:var(--ink);border-color:var(--line)}body.qb-dark #cnblogs_post_body td{border-color:var(--line)}body.qb-dark #cnblogs_post_body hr{border-color:var(--line)}body.qb-dark #cnblogs_post_body img{background:transparent}body.qb-dark .commentform textarea,body.qb-dark #tbCommentBody,body.qb-dark .comment_textarea{background:#0d1117 !important;color:var(--body) !important;border-color:var(--line) !important}body.qb-dark .comment_btn,body.qb-dark #btn_comment_submit{background:#21262d !important;color:var(--ink) !important;border:1px solid var(--line) !important;border-radius:6px !important}body.qb-dark .feedbackItem,body.qb-dark .blog_comment_body,body.qb-dark #blog-comments-placeholder .comment_item{background:transparent !important;color:var(--body) !important;border-color:var(--line) !important}body.qb-dark .feedbackCon,body.qb-dark .comment_vote{background:transparent !important}body.qb-dark #sidebar_news_container [style*=\"background\"],body.qb-dark #blog-news [style*=\"background\"]{background:rgba(255, 255, 255, .04) !important;color:var(--body) !important}body.qb-dark #sidebar_news_container [style*=\"color\"],body.qb-dark #blog-news [style*=\"color\"]{color:var(--body) !important}body.qb-dark #sidebar_news_container [style*=\"border-top\"],body.qb-dark #blog-news [style*=\"border-top\"]{border-top-color:var(--line) !important}body.qb-dark .qb-pager a{box-shadow:none}body.qb-dark .qb-pager a:hover,body.qb-dark .qb-pager .qb-cur{box-shadow:none}body.qb-dark #qb-top{background:var(--card);border-color:var(--line)}body.qb-dark #qb-top .qb-top-ring-bg{stroke:var(--line)}body.qb-dark #blog-sidecolumn #q,body.qb-dark #blog-sidecolumn input[type=\"text\"],body.qb-dark #blog-sidecolumn input[type=\"button\"]{color:var(--body)}body.qb-dark #blog-calendar td,body.qb-dark #blog-calendar th{color:var(--body)}body.qb-dark #post_detail img,body.qb-dark #cnblogs_post_body img,body.qb-dark #sidebar_news_container img{filter:brightness(.9)}body.qb-dark #post_detail img:hover,body.qb-dark #cnblogs_post_body img:hover{filter:none}@media screen and (max-width: 1220px){#main{grid-template-columns:216px minmax(0, 1fr) 236px;gap:16px;padding:20px 16px 8px}}@media screen and (max-width: 1024px){#main{grid-template-columns:220px minmax(0, 1fr);gap:16px}#mainContent{grid-column:2}#sideBarMain,#blog-calendar{display:none !important}.qb-links{flex:1 1 auto;min-width:0;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none}.qb-links::-webkit-scrollbar{display:none}html.qb-mnav .qb-links{display:none}html.qb-mnav .qb-burger{flex:0 0 36px;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);cursor:pointer}.qb-burger svg{width:18px;height:18px}#qb-dark-toggle{flex:0 0 36px}#qb-theme-toggle{flex:0 0 36px}.qb-theme{flex:0 0 36px}.qb-theme-pop{right:-4px;gap:8px;padding:9px 11px}}@media screen and (max-width: 860px){#main{display:flex !important;flex-direction:column;grid-template-columns:none;padding:14px 14px 4px;gap:14px;align-items:stretch}#mainContent,#qb-left,#sideBarMain,#blog-calendar{grid-column:auto;grid-row:auto;width:100%;max-width:100%}#sideBar,#sideBarMain{display:block !important}#sideBar,#qb-left,#sideBarMain{display:none !important}#blog-calendar{display:none}#post_detail{padding:20px 18px}#post_detail .postTitle{font-size:21px !important}#cnblogs_post_body .qb-code>pre{font-size:12px !important}#cnblogs_post_body .qb-cl::before{padding:0 .45em 0 10px}#cnblogs_post_body .qb-cl{padding-right:12px}#cnblogs_post_body .qb-code-bar{padding:4px 8px 4px 10px}.day{padding:16px 16px 12px}#taglist_main{padding:16px 16px 12px}.qb-nav-inner{padding:0 14px;height:52px;gap:10px}.qb-nav{min-height:52px}.qb-brand{gap:7px;font-size:15px}.qb-logo{width:24px;height:24px;flex:0 0 24px}}.qb-mtoc-fab{display:none}.qb-mtoc{position:fixed;inset:0;z-index:1200;visibility:hidden;pointer-events:none}.qb-mtoc.open{visibility:visible;pointer-events:auto}.qb-mtoc-mask{position:absolute;inset:0;background:rgba(9, 12, 17, .44);opacity:0;transition:opacity .22s ease}.qb-mtoc.open .qb-mtoc-mask{opacity:1}.qb-mtoc-sheet{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;max-height:76vh;padding-bottom:env(safe-area-inset-bottom);border-radius:16px 16px 0 0;background:var(--card);box-shadow:0 -8px 32px rgba(16, 24, 40, .22);transform:translateY(100%);transition:transform .26s cubic-bezier(.22, .61, .36, 1)}.qb-mtoc.open .qb-mtoc-sheet{transform:none}.qb-mtoc-hd{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:13px 14px 10px;border-bottom:1px solid var(--line)}.qb-mtoc-title{font-size:14px;font-weight:600;color:var(--ink)}.qb-mtoc-n{padding:1px 7px;border-radius:10px;background:var(--bg);font-size:11.5px;font-weight:500;color:var(--meta)}.qb-mtoc-x{display:flex;align-items:center;justify-content:center;width:32px;height:32px;margin-left:auto;padding:0;border:0;border-radius:8px;background:transparent;color:var(--meta);cursor:pointer}.qb-mtoc-x:hover{background:var(--bg);color:var(--ink)}.qb-mtoc-x svg{width:16px;height:16px}.qb-mtoc-list{flex:1 1 auto;margin:0;padding:8px 10px 14px;list-style:none;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.qb-mtoc-list li{margin:0}.qb-mtoc-list a{display:block;padding:8px 12px;border-radius:8px;font-size:13.5px;line-height:1.65;color:var(--body);text-decoration:none}.qb-mtoc-list a.on{background:var(--accent-soft);color:var(--accent-deep);font-weight:600}html.qb-mtoc-lock,html.qb-mtoc-lock body{overflow:hidden !important}.qb-burger{display:none}.qb-mmenu{position:fixed;inset:0;z-index:1400;visibility:hidden;pointer-events:none}.qb-mmenu.open{visibility:visible;pointer-events:auto}.qb-mmenu-mask{position:absolute;inset:0;background:rgba(16, 24, 40, .42);opacity:0;transition:opacity .22s ease}.qb-mmenu.open .qb-mmenu-mask{opacity:1}.qb-mmenu-panel{position:absolute;top:0;right:0;bottom:0;width:76%;max-width:300px;display:flex;flex-direction:column;box-sizing:border-box;padding-top:env(safe-area-inset-top, 0);padding-bottom:env(safe-area-inset-bottom, 0);background:var(--card);border-left:1px solid var(--line);box-shadow:-8px 0 28px rgba(16, 24, 40, .14);transform:translateX(102%);transition:transform .24s cubic-bezier(.22, .61, .36, 1)}.qb-mmenu.open .qb-mmenu-panel{transform:none}.qb-mmenu-hd{display:flex;align-items:center;gap:10px;flex:0 0 auto;padding:14px 12px 12px 16px;border-bottom:1px solid var(--line)}.qb-mmenu-title{flex:1 1 auto;font-size:14px;font-weight:600;color:var(--ink)}.qb-mmenu-x{flex:0 0 32px;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--meta);cursor:pointer;transition:background .16s,color .16s}.qb-mmenu-x:hover{background:var(--bg);color:var(--ink)}.qb-mmenu-x svg{width:16px;height:16px}.qb-mmenu-list{flex:1 1 auto;margin:0;padding:8px;list-style:none;overflow-y:auto;-webkit-overflow-scrolling:touch}.qb-mmenu-list li{margin:0}.qb-mmenu-list a{display:block;padding:12px 14px;border-radius:8px;color:var(--body);font-size:15px;line-height:1.4;text-decoration:none}.qb-mmenu-list a.on{background:var(--accent-soft);color:var(--accent-deep);font-weight:600}.qb-mmenu-search{flex:0 0 auto;padding:10px 12px calc(12px + env(safe-area-inset-bottom, 0));border-top:1px solid var(--line)}.qb-mmenu-search-in{display:flex;align-items:center;gap:8px}.qb-mmenu-search-in input[type=\"text\"],.qb-mmenu-search-in input[type=\"search\"],.qb-mmenu-search-in input:not([type]){flex:1 1 auto;width:auto;min-width:0;height:34px;box-sizing:border-box;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);font-family:var(--font);font-size:13px;color:var(--ink)}.qb-mmenu-search-in input[type=\"text\"]:focus,.qb-mmenu-search-in input[type=\"search\"]:focus,.qb-mmenu-search-in input:not([type]):focus{border-color:var(--accent);outline:none}.qb-mmenu-search-in input[type=\"text\"]:focus-visible,.qb-mmenu-search-in input[type=\"search\"]:focus-visible,.qb-mmenu-search-in input:not([type]):focus-visible{outline:2px solid var(--accent);outline-offset:1px}.qb-mmenu-search-in input[type=\"button\"],.qb-mmenu-search-in input[type=\"submit\"],.qb-mmenu-search-in button,.qb-mmenu-search-in a{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;height:34px;padding:0 12px;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;background:var(--accent-soft);font-family:var(--font);font-size:13px;font-weight:600;color:var(--accent-deep);text-decoration:none;max-width:46%;overflow:hidden;white-space:nowrap;cursor:pointer}.qb-mmenu-search-in input[type=\"button\"]:hover,.qb-mmenu-search-in input[type=\"submit\"]:hover,.qb-mmenu-search-in button:hover,.qb-mmenu-search-in a:hover{border-color:var(--accent);color:var(--accent)}html.qb-mmenu-lock,html.qb-mmenu-lock body{overflow:hidden !important}.qb-mtoc-list a:focus-visible,.qb-mmenu-list a:focus-visible,.qb-mtoc-x:focus-visible,.qb-mmenu-x:focus-visible,.qb-mtoc-fab:focus-visible,.qb-burger:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.qb-toast{position:fixed;left:50%;bottom:26px;z-index:1300;display:flex;align-items:center;gap:10px;max-width:calc(100vw - 32px);box-sizing:border-box;padding:9px 12px 9px 15px;border:1px solid var(--line);border-radius:22px;background:var(--card);box-shadow:var(--shadow-hover);font-size:13px;color:var(--body);opacity:0;transform:translate(-50%, 12px);transition:opacity .22s ease,transform .22s ease}.qb-toast.show{opacity:1;transform:translate(-50%, 0)}.qb-toast-t{white-space:nowrap}.qb-toast-a{flex:0 0 auto;padding:2px 8px;border:0;border-radius:6px;background:var(--accent-soft);font:inherit;color:var(--accent-deep);cursor:pointer}.qb-toast-a:hover{background:var(--accent);color:#fff}.qb-toast-x{flex:0 0 auto;width:22px;height:22px;padding:0;border:0;border-radius:50%;background:transparent;font-size:15px;line-height:1;color:var(--meta);cursor:pointer}.qb-toast-x:hover{background:var(--bg);color:var(--ink)}@media screen and (max-width: 860px){.qb-mtoc-fab{position:fixed;left:14px;bottom:calc(20px + env(safe-area-inset-bottom));z-index:1001;display:flex;align-items:center;gap:5px;height:44px;padding:0 14px 0 12px;border:1px solid var(--line);border-radius:22px;background:var(--card);box-shadow:var(--shadow);font-family:var(--font);font-size:12.5px;color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent}.qb-mtoc-fab svg{width:16px;height:16px}.qb-mtoc-fab:active{transform:scale(.97)}#qb-top{bottom:calc(20px + env(safe-area-inset-bottom))}.qb-toast{bottom:calc(78px + env(safe-area-inset-bottom));font-size:12.5px}#cnblogs_post_body .qb-table-wrap th,#cnblogs_post_body .qb-table-wrap td{min-width:84px;padding:7px 9px;font-size:12.5px}#cnblogs_post_body .qb-code.qb-folded>pre{max-height:360px}.qb-arc-d{flex:0 0 52px}.qb-arc-link{padding:7px 10px}}@media screen and (max-width: 640px){#MyTag1_dtTagList tbody{grid-template-columns:repeat(2, minmax(0, 1fr));gap:7px}#MyTag1_dtTagList td{padding:8px 9px}#taglist_title{font-size:14.5px !important;gap:2px 10px}#taglist_title small{font-size:12px !important}}@media screen and (max-width: 480px){#main{padding:10px 10px 4px;gap:10px}#post_detail{padding:18px 15px 16px}#post_detail .postTitle{font-size:20px !important;line-height:1.42}#post_detail .postDesc{margin-bottom:18px !important;font-size:12px !important}#cnblogs_post_body{font-size:16px !important;line-height:1.85}#cnblogs_post_body h2{font-size:18px;padding-left:10px;border-left-width:3px}#cnblogs_post_body h3{font-size:16px}#cnblogs_post_body blockquote{margin:1em 0;padding:10px 14px}#cnblogs_post_body .qb-code{margin:1em 0}#cnblogs_post_body .qb-code-bar{font-size:11px}.day{padding:14px 14px 10px}#taglist_main{padding:14px 14px 10px}.day .postTitle{font-size:18px}#post_detail .qb-readtime{margin-bottom:16px}#cnblogs_post_body .qb-copyright{padding:12px 13px 11px;line-height:1.85}#post_detail .qb-hanchor{display:none}}@media print{@page{margin:16mm 14mm}:root,html.qb-dark,body.qb-dark{--bg:#fff;--card:#fff;--line:#d7d7d7;--ink:#000;--body:#1a1a1a;--meta:#555;--accent:#000;--accent-deep:#000;--accent-soft:#f0f0f0;--code-bg:#f3f3f3;--code-ink:#111;--pre-bg:#f6f6f6;--pre-ink:#111;--pre-line:#ddd;--pre-num:#888;--shadow:none;--shadow-hover:none}html,body{background:#fff !important;color:#111 !important;font-size:11.5pt}#qb-nav,.qb-nav,#qb-left,#sideBar,#sideBarMain,#qb-top,.qb-mtoc,.qb-mtoc-fab,.qb-toast,.qb-code-bar,.qb-code-more,.qb-hanchor,#blog-comments-placeholder,.commentform,#footer,#blog_post_info_block,#post_next_prev,#EntryTag,#post_detail .qb-copy,#cnblogs_post_body .qb-postnav,#cnblogs_post_body .qb-related,.qb-catbar,.qb-arc-idx,#cnblogs_post_body .cnblogs-toc-button{display:none !important}#main{display:block !important;max-width:none;margin:0;padding:0;gap:0}#mainContent{width:100% !important;max-width:none}#post_detail,.day{margin:0 !important;padding:0 !important;border:0 !important;background:#fff !important;box-shadow:none !important}#post_detail .postTitle{font-size:20pt !important;margin-bottom:8pt !important}#post_detail .postDesc{border-bottom:1px solid #ddd !important}#cnblogs_post_body{font-size:11pt !important;line-height:1.72;color:#111 !important}#cnblogs_post_body h2,#cnblogs_post_body h3{break-after:avoid;page-break-after:avoid}#cnblogs_post_body h2{border-left-color:#000}#cnblogs_post_body p{orphans:3;widows:3}#cnblogs_post_body img{max-width:100% !important;page-break-inside:avoid;break-inside:avoid;filter:none !important}#cnblogs_post_body blockquote,#cnblogs_post_body .qb-copyright{background:#fff !important;border-color:#ccc !important}#cnblogs_post_body a{color:#000 !important;text-decoration:underline}#cnblogs_post_body .qb-code.qb-folded>pre{max-height:none !important;overflow:visible !important}#cnblogs_post_body .qb-code>pre{padding-left:0 !important;overflow:visible !important;white-space:pre-wrap !important;word-break:break-word;border:1px solid #ddd !important}#cnblogs_post_body .qb-code .line-numbers-rows{display:none !important}#cnblogs_post_body .qb-code>pre.line-numbers{padding-left:14px !important}#cnblogs_post_body .qb-code pre,#cnblogs_post_body .qb-code pre *{color:#111 !important}#cnblogs_post_body .qb-cl{background:transparent !important}#cnblogs_post_body .qb-cl::before{background:#f6f6f6 !important;color:#888 !important}#cnblogs_post_body .qb-code{border-color:#ddd !important;background:#f6f6f6 !important}#cnblogs_post_body .qb-table-wrap{overflow:visible !important;-webkit-mask-image:none !important;mask-image:none !important}#cnblogs_post_body .qb-table-wrap th,#cnblogs_post_body .qb-table-wrap td{min-width:0 !important;font-size:9.5pt}#cnblogs_post_body .qb-table-wrap th:first-child,#cnblogs_post_body .qb-table-wrap td:first-child{position:static;box-shadow:none;background:transparent !important}#cnblogs_post_body th{background:#f3f3f3 !important}#cnblogs_post_body th,#cnblogs_post_body td{border-color:#ccc !important}}";
  (document.head || document.documentElement).appendChild(st);
})();
(function () {
'use strict';
var RESERVED = { p: 1, categories: 1, tag: 1, rss: 1, archive: 1, admin: 1, sitemap: 1 };
var APP = (function () {
var seg = String(location.pathname || '/').split('/').filter(Boolean);
if (!seg.length) return '';
return RESERVED[seg[0].toLowerCase()] ? '' : seg[0];
})();
var HOME = location.origin + '/' + (APP ? APP + '/' : '');
var SITE_NAME = (function () {
var parts = String(document.title || '').split(' - ').map(function (s) { return s.trim(); });
while (parts.length && /^博客园$/.test(parts[parts.length - 1])) parts.pop();
return parts.length ? parts[parts.length - 1] : '';
})();
var REPO = 'https://github.com/zsy0216/cnblogs-document-theme';
var QB_VER = 'v7.84';
var NOW = new Date();
function resolveHref(h) {
return String(h == null ? '' : h).replace(/\{(ym|y|m)\}/g, function (_, k) {
if (k === 'y') return String(NOW.getFullYear());
if (k === 'm') return String(NOW.getMonth() + 1);
return NOW.getFullYear() + '/' + (NOW.getMonth() + 1);
});
}
var CFG = (function () {
var d = {
accent: '',
dark: 'auto',
backToTop: true,
pager: true,
archive: true,
archiveTtl: 24,
archiveMode: 'lazy',
archiveMaxMonths: 36,
archiveConcurrency: 3,
gate: true,
code: {
lineNumbers: true,
copy: true
},
nav: {
brand: SITE_NAME,
home: HOME,
logo: '',
mark: null,
dark: true,
links: [
{ t: '首页', h: HOME },
{ t: '归档', h: HOME + 'p/archive/{ym}' },
{ t: '分类', h: HOME + 'categories' },
{ t: '标签', h: HOME + 'tag' },
{ t: 'RSS', h: HOME + 'rss', b: 1 }
]
},
notice: {
show: true,
title: '公告',
html: '',
text: true,
avatar: '',
name: '',
signs: []
},
catbar: {
show: true,
mode: 'auto',
list: [],
hide: [],
count: true,
all: true,
max: 0
}
};
var u = {};
[window.QB_CONFIG, window.LS_CONFIG].forEach(function (src) {
if (!src || typeof src !== 'object') return;
for (var k in src) {
if (Object.prototype.hasOwnProperty.call(src, k)) u[k] = src[k];
}
});
(function merge(dst, src, depth) {
for (var k in dst) {
if (!Object.prototype.hasOwnProperty.call(dst, k)) continue;
var sv = src ? src[k] : undefined;
if (sv === undefined || sv === null) continue;
var dv = dst[k];
if (depth < 2 && dv && typeof dv === 'object' && !(dv instanceof Array) &&
sv && typeof sv === 'object' && !(sv instanceof Array)) {
merge(dv, sv, depth + 1);
} else {
dst[k] = sv;
}
}
})(d, u, 0);
var hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(d.accent || '').trim());
if (hex) {
var h = hex[1];
if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
var r = parseInt(h.slice(0, 2), 16);
var g = parseInt(h.slice(2, 4), 16);
var b = parseInt(h.slice(4, 6), 16);
var deep = '#' + [r, g, b].map(function (v) {
return ('0' + Math.max(0, Math.round(v * 0.82)).toString(16)).slice(-2);
}).join('');
try {
var st = document.createElement('style');
st.id = 'qb-cfg-accent';
st.textContent = ':root,html.qb-dark,body.qb-dark{--accent:#' + h +
' !important;--accent-deep:' + deep + ' !important;--accent-soft:rgba(' +
r + ',' + g + ',' + b + ',.13) !important}';
(document.head || document.documentElement).appendChild(st);
} catch (e) { }
}
return d;
})();
function mk(tag, cls, text) {
var d = document.createElement(tag);
if (cls) d.className = cls;
if (text != null) d.textContent = text;
return d;
}
function makePanel(title, extra) {
var panel = mk('div', 'qb-panel');
var hd = mk('div', 'qb-panel-hd');
hd.appendChild(mk('span', 'qb-panel-title', title));
if (extra) hd.appendChild(mk('span', 'qb-count', extra));
panel.appendChild(hd);
return panel;
}
var onScroll = (function () {
var old = window.__QB_SCROLL__;
if (old && old.add) return old.add;
var fns = [], names = [], queued = false, bound = false;
function snap() {
var y = window.pageYOffset;
var vh = window.innerHeight;
var max = Math.max(0, document.documentElement.scrollHeight - vh);
return {
y: y,
vh: vh,
max: max,
p: max > 0 ? Math.min(1, Math.max(0, y / max)) : 0
};
}
function flush() {
queued = false;
var s = snap();
for (var i = 0; i < fns.length; i++) {
try {
fns[i](s);
} catch (e) {
pr(names[i], e);
}
}
}
function pr(name, e) {
var q = window.__QB_ERR__ || (window.__QB_ERR__ = []);
if (q.indexOf(name) < 0) q.push(name);
try { console.warn('[qb] 滚动回调 ' + name + ' 失败（已跳过）', e); } catch (_) {}
}
function add(fn, name) {
if (typeof fn !== 'function' || fns.indexOf(fn) > -1) return;
fns.push(fn);
names.push(name || ('scroll#' + fns.length));
if (bound) return;
bound = true;
window.addEventListener('scroll', function () {
if (queued) return;
queued = true;
requestAnimationFrame(flush);
}, { passive: true });
}
window.__QB_SCROLL__ = { add: add, snap: snap, list: fns, names: names };
return add;
})();
var scrollSnap = window.__QB_SCROLL__.snap;
var LOGO_SVG =
'<svg width="30" height="30" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">' +
'<g fill="none" stroke="currentColor" stroke-width="7.4" stroke-linecap="round">' +
'<path d="M9.8 9.8 L22.2 22.2"/><path d="M22.2 9.8 L9.8 22.2"/></g>' +
'<circle class="qb-logo-dot" cx="4.9" cy="27.1" r="3.1"/></svg>';
function renderNav() {
if (!document.body) return null;
var explicit = !!((window.LS_CONFIG && window.LS_CONFIG.nav) ||
(window.QB_CONFIG && window.QB_CONFIG.nav));
var nav = document.querySelector('.qb-nav');
var shell = !!nav && !nav.querySelector('.qb-brand');
if (nav && !shell && !explicit && nav.getAttribute('data-qb-pre') !== '1') return nav;
var dup = document.querySelectorAll('.qb-nav');
for (var j = dup.length - 1; j >= 0; j--) {
if (dup[j] !== nav && dup[j].parentNode) dup[j].parentNode.removeChild(dup[j]);
}
if (!nav) {
nav = mk('div', 'qb-nav');
nav.id = 'qb-nav';
document.body.insertBefore(nav, document.body.firstChild);
} else {
nav.innerHTML = '';
if (nav.parentNode !== document.body) document.body.insertBefore(nav, document.body.firstChild);
}
var n = CFG.nav || {};
var links = n.links instanceof Array ? n.links : [];
var brand = n.brand || '';
var inner = mk('div', 'qb-nav-inner');
var brandA = mk('a', 'qb-brand');
brandA.href = resolveHref(n.home || '/');
if (n.logo) {
var lbox = mk('span', 'qb-logo');
var img = document.createElement('img');
img.src = n.logo;
img.alt = brand;
img.width = 30;
img.height = 30;
lbox.appendChild(img);
brandA.appendChild(lbox);
}
if (brand) brandA.appendChild(mk('span', 'qb-brand-text', brand));
var markOn = (n.mark === false) ? false : (n.mark === true ? true : !n.logo);
if (markOn) {
var mbox = mk('span', 'qb-logo');
mbox.setAttribute('aria-hidden', 'true');
mbox.innerHTML = LOGO_SVG;
brandA.appendChild(mbox);
}
inner.appendChild(brandA);
if (links.length) {
var wrap = mk('nav', 'qb-links');
links.forEach(function (it) {
if (!it) return;
var txt = it.t || it.text;
if (!txt) return;
var a = mk('a', it.on ? 'on' : null, txt);
if (it.on) a.setAttribute('data-qb-on', '1');
a.href = resolveHref(it.h || it.href || '#');
if (it.b || it.blank) {
a.target = '_blank';
a.rel = 'noopener';
}
wrap.appendChild(a);
});
markLinks(wrap);
inner.appendChild(wrap);
}
var actions = mk('div', 'qb-actions');
renderThemeUi(actions);
if (n.dark !== false) {
var btn = mk('button', 'qb-dark-btn');
btn.id = 'qb-dark-toggle';
btn.type = 'button';
btn.title = '切换暗色模式';
btn.setAttribute('aria-label', '切换暗色模式');
btn.setAttribute('aria-pressed',
document.documentElement.classList.contains('qb-dark') ? 'true' : 'false');
var icon = mk('i', null, '🌙');
icon.id = 'qb-dark-icon';
icon.setAttribute('aria-hidden', 'true');
btn.appendChild(icon);
actions.appendChild(btn);
}
if (actions.children.length) inner.appendChild(actions);
nav.appendChild(inner);
if (document.body.firstElementChild !== nav) {
document.body.insertBefore(nav, document.body.firstElementChild);
}
markNav();
return nav;
}
function noticeHtmlSafe(html) {
if (!html) return false;
var s = String(html);
if (/<\s*script\b/i.test(s)) return false;
if (/\son[a-z0-9_]*\s*=/i.test(s)) return false;
return true;
}
function oneLine(s) {
return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}
function signLines(c) {
var arr = c && c.signs;
if (typeof arr === 'string') arr = [arr];
if (!arr || !arr.length) return [];
var out = [];
for (var i = 0; i < arr.length; i++) {
var s = oneLine(arr[i]);
if (s) out.push(s);
}
return out;
}
function noticeName(c) {
var n = oneLine(c && c.name);
if (n) return n;
var a = document.querySelector('#blog-news #profile_block a[href*="home.cnblogs.com"]');
if (a) n = oneLine(a.textContent);
if (n) return n;
var raw = document.getElementById('Header1_HeaderTitle');
if (raw) n = oneLine(raw.textContent);
return n || SITE_NAME;
}
function noticeAvatar(c) {
var s = oneLine(c && c.avatar);
if (s) return s;
s = oneLine(CFG.nav && CFG.nav.logo);
if (s) return s;
var im = document.querySelector('#blog-news #profile_block img');
return im ? (im.getAttribute('src') || '') : '';
}
function initialOf(name) {
if (!name) return '·';
var c0 = name.charCodeAt(0);
if (c0 >= 0xd800 && c0 <= 0xdbff) return name.slice(0, 2);
return name.charAt(0);
}
function fillAvatar(head, url) {
var av = head.querySelector('.qb-note-av');
if (!av) return;
var img = av.querySelector('img');
if (!url) {
if (img && img.parentNode) img.parentNode.removeChild(img);
return;
}
if (img && img.getAttribute('data-src') === url) return;
if (!img) {
img = document.createElement('img');
img.alt = '';
img.decoding = 'async';
img.addEventListener('error', function () {
if (img.parentNode) img.parentNode.removeChild(img);
});
av.appendChild(img);
}
img.setAttribute('data-src', url);
img.src = url;
}
function fillName(head, name) {
var ph = head.querySelector('.qb-note-av-ph');
if (ph) ph.textContent = initialOf(name);
var el = head.querySelector('.qb-note-name');
if (!name) {
if (el && el.parentNode) el.parentNode.removeChild(el);
return;
}
if (!el) {
el = mk('div', 'qb-note-name');
head.appendChild(el);
}
if (el.textContent !== name) el.textContent = name;
}
var SIGN = (function () {
var TYPE_MS = 120;
var HOLD_MS = 1600;
var DEL_MS = 55;
var GAP_MS = 350;
var SIZES = [13, 12.5, 12, 11.5];
var items = [], raf = 0, last = 0, bound = false;
function reduced() {
return !!(window.matchMedia &&
window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function show(it, txt) {
if (it.el.textContent !== txt) it.el.textContent = txt;
}
function fit(it) {
var sign = it.sign, t = it.el, avail = sign.clientWidth;
if (!avail || !it.cur) return false;
var save = t.textContent;
sign.classList.remove('qb-note-sign-wrap');
sign.classList.add('qb-measuring');
t.textContent = it.cur;
var fs = SIZES[SIZES.length - 1], wrap = true;
for (var k = 0; k < SIZES.length; k++) {
t.style.fontSize = SIZES[k] + 'px';
if (t.scrollWidth <= avail) { fs = SIZES[k]; wrap = false; break; }
}
t.style.fontSize = fs + 'px';
if (wrap) sign.classList.add('qb-note-sign-wrap');
t.textContent = save;
sign.classList.remove('qb-measuring');
it.fitted = true;
return true;
}
function nextLine(it) {
it.i = (it.i + 1) % it.lines.length;
it.cur = it.lines[it.i];
it.sign.classList.remove('qb-note-sign-wrap');
it.el.textContent = it.cur;
fit(it);
it.el.textContent = '';
it.n = 0;
it.phase = 'type';
it.t = 0;
}
function step(it, dt) {
it.t += dt;
if (it.phase === 'show') {
if (it.t >= HOLD_MS) { it.phase = 'del'; it.t = 0; }
} else if (it.phase === 'del') {
var full = it.cur.length;
var left = full - Math.floor(it.t / DEL_MS);
if (left < 0) left = 0;
if (left < it.n) { it.n = left; show(it, it.cur.slice(0, left)); }
if (it.n <= 0) { it.phase = 'gap'; it.t = 0; }
} else if (it.phase === 'gap') {
if (it.t >= GAP_MS) nextLine(it);
} else if (it.phase === 'type') {
var len = it.cur.length;
var k = Math.min(len, Math.floor(it.t / TYPE_MS));
if (k > it.n) { it.n = k; show(it, it.cur.slice(0, k)); }
if (it.n >= len) { it.phase = 'show'; it.t = 0; }
}
}
function frame(now) {
raf = 0;
if (document.hidden || reduced()) return;
var dt = last ? Math.min(now - last, 120) : 16;
last = now;
var live = false;
for (var i = 0; i < items.length; i++) {
var it = items[i];
if (it.el.offsetParent === null) continue;
if (!it.fitted) {
if (!fit(it) && it.tries++ < 180) live = true;
}
if (it.phase === 'done') continue;
live = true;
step(it, dt);
}
if (live) raf = requestAnimationFrame(frame);
else last = 0;
}
function kick() {
last = 0;
if (!raf && !document.hidden && !reduced()) raf = requestAnimationFrame(frame);
}
function settle() {
for (var i = 0; i < items.length; i++) {
var it = items[i];
it.sign.classList.remove('qb-typing');
it.el.style.opacity = '1';
show(it, it.lines[0]);
it.phase = 'done';
}
if (raf) { cancelAnimationFrame(raf); raf = 0; }
last = 0;
}
function restart() {
for (var i = 0; i < items.length; i++) {
var it = items[i];
it.i = 0;
it.cur = it.lines[0];
it.n = it.lines[0].length;
it.t = 0;
it.fitted = false;
it.phase = it.lines.length > 1 ? 'show' : 'done';
it.el.style.opacity = '1';
it.sign.classList.remove('qb-typing');
if (it.lines.length > 1) it.sign.classList.add('qb-typing');
show(it, it.lines[0]);
}
kick();
}
function onVis() {
if (document.hidden) {
if (raf) { cancelAnimationFrame(raf); raf = 0; }
} else {
kick();
}
}
function bind() {
if (bound) return;
bound = true;
document.addEventListener('visibilitychange', onVis);
if (!window.matchMedia) return;
var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
var onMq = function () {
if (reduced()) {
if (raf) { cancelAnimationFrame(raf); raf = 0; }
settle();
} else {
restart();
}
};
if (mq.addEventListener) mq.addEventListener('change', onMq);
else if (mq.addListener) mq.addListener(onMq);
}
function mount(box, lines) {
if (!box || !lines || !lines.length) return;
if (box.getAttribute('data-qb-sign-on')) return;
box.setAttribute('data-qb-sign-on', '1');
var el = box.querySelector('.qb-note-sign-t');
if (!el) return;
bind();
var it = {
sign: box, el: el, lines: lines, i: 0,
n: lines[0].length,
t: 0,
tries: 0,
phase: lines.length > 1 ? 'show' : 'done',
cur: lines[0],
fitted: false
};
show(it, lines[0]);
items.push(it);
if (reduced()) return;
if (lines.length > 1) it.sign.classList.add('qb-typing');
fit(it);
if (it.phase !== 'done' || !it.fitted) kick();
}
return { mount: mount };
})();
function buildNoteHead(c) {
var head = mk('div', 'qb-note-head');
var av = mk('span', 'qb-note-av');
var ph = mk('span', 'qb-note-av-ph', '·');
ph.setAttribute('aria-hidden', 'true');
av.appendChild(ph);
head.appendChild(av);
var name = noticeName(c);
fillName(head, name);
fillAvatar(head, noticeAvatar(c));
var lines = signLines(c);
if (lines.length) {
var sign = mk('div', 'qb-note-sign');
sign.appendChild(mk('span', 'qb-sr-only', lines.join('；')));
var t = mk('span', 'qb-note-sign-t');
t.setAttribute('aria-hidden', 'true');
sign.appendChild(t);
head.appendChild(sign);
SIGN.mount(sign, lines);
}
return head;
}
function syncNote(hostEl, c) {
var head = hostEl.querySelector('.qb-note-head');
if (!head) return;
fillName(head, noticeName(c));
fillAvatar(head, noticeAvatar(c));
}
function renderNotice() {
var c = CFG.notice;
if (!c || c.show === false) return;
var html = c.html || '';
var bare = c.text === false;
var noTitle = c.title === false;
if (html && !noticeHtmlSafe(html)) return;
var host = document.getElementById('sidebar_news');
if (host) {
var h3 = host.querySelector('h3');
if (h3) {
if (noTitle) h3.style.display = 'none';
else if (c.title) h3.textContent = c.title;
}
var box = document.getElementById('qb-notice');
if (html || bare) {
if (!box) {
box = mk('div', 'sidebar-news');
box.id = 'qb-notice';
if (html && !bare) box.innerHTML = html;
host.appendChild(box);
}
box.className = (bare ? 'sidebar-news qb-notice-bare' : 'sidebar-news')
+ (noTitle ? ' qb-notice-notitle' : '');
var native = document.getElementById('blog-news');
if (native) native.style.display = 'none';
if (!box.querySelector('.qb-note-head')) {
box.insertBefore(buildNoteHead(c), box.firstChild);
} else {
syncNote(box, c);
}
return;
}
var news = document.getElementById('blog-news');
if (!news) return;
if (!news.querySelector('.qb-note-head')) {
news.insertBefore(buildNoteHead(c), news.firstChild);
} else {
syncNote(news, c);
}
return;
}
if (!html && !bare) return;
var right = document.getElementById('sideBarMain');
if (!right || right.querySelector('#qb-notice')) return;
var panel = noTitle ? mk('div', 'qb-panel') : makePanel(c.title || '公告');
var bd = mk('div', null);
bd.id = 'qb-notice';
bd.className = [bare ? 'qb-notice-bare' : '', noTitle ? 'qb-notice-notitle' : '']
.join(' ').replace(/^\s+|\s+$/g, '');
if (!bare) bd.innerHTML = html;
bd.insertBefore(buildNoteHead(c), bd.firstChild);
panel.appendChild(bd);
right.insertBefore(panel, right.firstChild);
}
var FOLD_MQ = '(max-width: 1024px)';
function foldIsNarrow() {
return window.matchMedia ? window.matchMedia(FOLD_MQ).matches
: window.innerWidth <= 1024;
}
function dropNoticeFold() {
var old = document.getElementById('qb-notice-fold');
if (old && old.parentNode) old.parentNode.removeChild(old);
}
var foldMqBound = false;
function bindNoticeFoldMq() {
if (foldMqBound || !window.matchMedia) return;
var mq = window.matchMedia(FOLD_MQ);
if (!mq.addEventListener && !mq.addListener) return;
var onChange = function () { safe('fold', initNoticeFold); };
if (mq.addEventListener) mq.addEventListener('change', onChange);
else mq.addListener(onChange);
foldMqBound = true;
}
function initNoticeFold() {
bindNoticeFoldMq();
if (!foldIsNarrow()) { dropNoticeFold(); return; }
if (document.getElementById('qb-notice-fold')) return;
if (CFG.notice && CFG.notice.show === false) return;
var detail = document.getElementById('post_detail');
if (!detail) return;
var body = detail.querySelector('.postBody');
if (!body || !body.parentNode) return;
var src = document.getElementById('qb-notice') || document.getElementById('blog-news');
if (!src) return;
var clone = src.cloneNode(true);
clone.removeAttribute('id');
var junk = clone.querySelectorAll('#profile_block, script, .follow-tip');
for (var i = 0; i < junk.length; i++) {
if (junk[i].parentNode) junk[i].parentNode.removeChild(junk[i]);
}
var ids = clone.querySelectorAll('[id]');
for (var k = 0; k < ids.length; k++) ids[k].removeAttribute('id');
var bareCard = !!(CFG.notice && CFG.notice.text === false);
if (!bareCard) {
var probe = clone.cloneNode(true);
var mark = probe.querySelectorAll('.qb-note-head, .qb-note-sign');
for (var m = 0; m < mark.length; m++) {
if (mark[m].parentNode) mark[m].parentNode.removeChild(mark[m]);
}
if (!probe.textContent.replace(/\s/g, '') && !probe.querySelector('img')) return;
}
var cav = clone.querySelector('.qb-note-av');
var cimg = cav ? cav.querySelector('img') : null;
if (cimg && cimg.parentNode) cimg.parentNode.removeChild(cimg);
var sign = clone.querySelector('.qb-note-sign');
if (sign) {
sign.removeAttribute('data-qb-sign-on');
var st = sign.querySelector('.qb-note-sign-t');
if (st) st.textContent = '';
}
var fold = document.createElement('details');
fold.className = 'qb-notice-fold';
fold.id = 'qb-notice-fold';
var sum = document.createElement('summary');
sum.className = 'qb-notice-fold-hd';
var noTitle = !!(CFG.notice && CFG.notice.title === false);
if (noTitle) {
fold.className += ' qb-notice-notitle';
sum.setAttribute('aria-label', '公告');
}
var span = document.createElement('span');
span.textContent = noTitle ? noticeName(CFG.notice || {})
: ((CFG.notice && CFG.notice.title) || '公告');
sum.appendChild(span);
sum.insertAdjacentHTML('beforeend',
'<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" ' +
'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
'<path d="M4 6l4 4 4-4"/></svg>');
var box = document.createElement('div');
box.className = bareCard ? 'qb-notice-fold-body qb-notice-bare' : 'qb-notice-fold-body';
while (clone.firstChild) box.appendChild(clone.firstChild);
fold.appendChild(sum);
fold.appendChild(box);
body.parentNode.insertBefore(fold, body);
safe('fold.note', function () {
syncNote(box, CFG.notice || {});
if (sign) SIGN.mount(sign, signLines(CFG.notice || {}));
});
}
function hasContentH1() {
var hs = document.getElementsByTagName('h1');
var head = document.getElementById('header');
for (var i = 0; i < hs.length; i++) {
if (hs[i].id === 'qb-page-h1') continue;
if (head && head.contains(hs[i])) continue;
return true;
}
return false;
}
function ensurePageH1() {
if (document.getElementById('qb-page-h1')) return;
if (document.readyState === 'loading') return;
if (hasContentH1()) return;
var mc = document.getElementById('mainContent');
if (!mc || !mc.parentNode) return;
var name = '';
var raw = document.getElementById('Header1_HeaderTitle');
if (raw) name = String(raw.textContent || '').replace(/\s+/g, ' ').trim();
if (!name) name = (CFG.nav && CFG.nav.brand) || SITE_NAME;
if (!name) return;
var h1 = mk('h1', 'qb-sr-only', name);
h1.id = 'qb-page-h1';
var main = mc.parentNode;
main.insertBefore(h1, main.firstChild);
}
var NUM_HEAD = /^(\d+(?:\.\d+)*\s*[.、)）]|[（(][一二三四五六七八九十百\d]+[)）]|[一二三四五六七八九十]+\s*[、.]|第[一二三四五六七八九十百\d]+[章节部篇]|(?:step|chapter|part)\s*\d)/i;
function keepVisible(el, scroller, smooth) {
if (!el || !scroller) return;
var er = el.getBoundingClientRect(), sr = scroller.getBoundingClientRect();
var pad = 6;
if (er.top >= sr.top + pad && er.bottom <= sr.bottom - pad) return;
var delta = (er.top - sr.top) - scroller.clientHeight / 2 + er.height / 2;
var top = Math.max(0, scroller.scrollTop + delta);
if (smooth) scroller.scrollTo({ top: top, behavior: 'smooth' });
else scroller.scrollTop = top;
}
function buildToc(body, left) {
var heads = [].slice.call(body.querySelectorAll('h1, h2, h3, h4')).filter(function (h) {
var t = (h.textContent || '').trim();
return t.length > 1 && h.offsetParent !== null;
});
if (!(heads.length > 1)) return false;
var panel = makePanel('文章目录', heads.length + ' 节');
var list = mk('ul', 'qb-toc-list');
heads.forEach(function (h, i) {
if (!h.id) h.id = 'qb-h-' + i;
var lv = h.tagName === 'H1' ? 2 : (h.tagName === 'H2' ? 2 : (h.tagName === 'H3' ? 3 : 4));
var txt = (h.textContent || '').trim();
var li = mk('li', 'qb-lv' + lv + (NUM_HEAD.test(txt) ? ' qb-nonum' : ''));
var a = mk('a');
a.href = '#' + h.id;
a.title = txt;
a.textContent = txt;
a.setAttribute('data-t', h.id);
li.appendChild(a);
list.appendChild(li);
});
panel.appendChild(list);
left.insertBefore(panel, left.firstChild);
list.addEventListener('click', function (e) {
var a = e.target.closest ? e.target.closest('a') : null;
if (!a) return;
var t = document.getElementById(a.getAttribute('data-t'));
if (!t) return;
e.preventDefault();
window.scrollTo({ top: t.getBoundingClientRect().top + window.pageYOffset - 72, behavior: 'smooth' });
history.replaceState(null, '', a.getAttribute('href'));
});
var links = [].slice.call(list.querySelectorAll('a'));
var byId = {};
links.forEach(function (a) { byId[a.getAttribute('data-t')] = a; });
var box = left;
var lastOn = null;
function spy() {
var line = 120, cur = links[0];
heads.forEach(function (h) {
if (line >= h.getBoundingClientRect().top) cur = byId[h.id];
});
if (window.innerHeight + window.pageYOffset >= document.body.scrollHeight - 60) {
cur = links[links.length - 1];
}
if (!cur || cur === lastOn) return;
lastOn = cur;
links.forEach(function (a) {
if (a === cur) { a.classList.add('on'); } else { a.classList.remove('on'); }
});
keepVisible(cur, box, true);
}
onScroll(spy, 'toc');
spy();
return true;
}
function buildPostList(left) {
var posts = [].slice.call(document.querySelectorAll(
'#mainContent .day .postTitle a,' +
'#mainContent .PostList .postTitl2 a,' +
'#mainContent .entrylistItemTitle,' +
'#mainContent .category-list-item a'
));
if (!posts.length) { return false; }
var isCatList = !!document.querySelector('#mainContent .category-list-item');
var panel = makePanel(isCatList ? '分类' : '文章列表', '');
var list = mk('ul', 'qb-toc-list');
posts.forEach(function (src) {
var txt = (src.textContent || '').replace(/\[\s*置顶\s*\]/g, '').replace(/\s+/g, ' ').trim();
if (!txt) return;
var li = mk('li', 'qb-lv2');
var a = mk('a');
a.href = src.href;
a.textContent = txt;
a.title = txt;
var day = src.closest ? src.closest('.day') : null;
var dt = day ? day.querySelector('.dayTitle') : null;
if (dt) a.title = (dt.textContent || '').replace(/\s+/g, ' ').trim() + ' · ' + txt;
li.appendChild(a);
list.appendChild(li);
});
if (!list.children.length) return false;
panel.appendChild(list);
var n = list.children.length;
list.style.overflowY = 'auto';
list.style.overscrollBehavior = 'contain';
panel.children[0].appendChild(mk('span', 'qb-count', n + (isCatList ? ' 个' : ' 篇')));
left.insertBefore(panel, left.firstChild);
fitPostList(list, panel);
watchOverflow(list, function () { fitPostList(list, panel); });
return true;
}
function fitPostList(list, panel) {
var left = document.getElementById('qb-left');
if (!left || !panel) return;
var mh = parseFloat(getComputedStyle(left).maxHeight);
if (!mh || isNaN(mh)) mh = window.innerHeight - 96;
list.style.maxHeight = '';
var chrome = panel.offsetHeight - list.offsetHeight;
var avail = Math.floor(mh - chrome);
if (avail >= 260 && list.scrollHeight > avail) list.style.maxHeight = avail + 'px';
}
function watchOverflow(el, extra) {
function upd() {
if (extra) extra();
var over = el.scrollHeight - el.clientHeight > 4;
if (over) { el.classList.add('qb-scroll'); } else { el.classList.remove('qb-scroll'); }
}
upd();
requestAnimationFrame(upd);
window.addEventListener('resize', upd);
window.addEventListener('load', upd);
}
function moveSideWidgets() {}
function watchSideColumn() {}
var lazyIdx = 0, lazyMo = null;
function tagImg(img, eager) {
if (img.getAttribute('data-qb-lz')) return false;
img.setAttribute('data-qb-lz', eager ? 'e' : 'l');
img.setAttribute('loading', eager ? 'eager' : 'lazy');
img.setAttribute('decoding', 'async');
return true;
}
function takeImgs(list) {
for (var i = 0; i < list.length; i++) {
if (tagImg(list[i], lazyIdx < 2)) lazyIdx++;
}
}
function lazyImages() {
var body = document.getElementById('cnblogs_post_body');
if (!body) return;
takeImgs(body.querySelectorAll('img'));
if (lazyMo || !window.MutationObserver) return;
lazyMo = new MutationObserver(function (ents) {
for (var i = 0; i < ents.length; i++) {
var added = ents[i].addedNodes;
for (var j = 0; j < added.length; j++) {
var n = added[j];
if (n.nodeType !== 1) continue;
if (n.tagName === 'IMG') { takeImgs([n]); continue; }
var inner = n.getElementsByTagName && n.getElementsByTagName('img');
if (inner && inner.length) takeImgs(inner);
}
}
});
lazyMo.observe(body, { childList: true, subtree: true });
}
function markNav() { markLinks(document); }
function markLinks(scope) {
var links = scope.querySelectorAll('.qb-links a');
if (!links.length) return;
var here = location.href.replace(/[?#].*$/, '').replace(/\/$/, '');
links.forEach(function (a) {
var raw = a.getAttribute('href');
if (!raw || raw === '#' || raw.charAt(0) === '#') return;
var t = a.href.replace(/[?#].*$/, '').replace(/\/$/, '');
if (t === here) { a.classList.add('on'); }
else if (!a.hasAttribute('data-qb-on')) { a.classList.remove('on'); }
});
if (location.pathname.indexOf('/p/archive/') > -1) {
var arc = (scope === document)
? document.querySelector('.qb-nav a[href*="/p/archive/"]')
: scope.querySelector('a[href*="/p/archive/"]');
if (arc) arc.classList.add('on');
}
}
function hoistNav() {
var nav = document.querySelector('.qb-nav');
if (!nav || !document.body) return;
if (nav.parentNode === document.body) return;
document.body.insertBefore(nav, document.body.firstChild);
}
function splitDayGroups() {
[].forEach.call(document.querySelectorAll('#mainContent .day'), function (day) {
if (day.getAttribute('data-qb-split')) return;
var seps = 0;
[].forEach.call(day.children, function (c) {
if (c.classList && c.classList.contains('postSeparator')) seps++;
});
if (!seps) return;
var groups = [[]];
[].slice.call(day.childNodes).forEach(function (n) {
if (n.nodeType === 1 && n.classList && n.classList.contains('postSeparator')) {
groups.push([]);
return;
}
groups[groups.length - 1].push(n);
});
var valid = groups.filter(function (g) {
return g.some(function (n) {
return n.nodeType === 1 && n.classList && n.classList.contains('postTitle');
});
});
if (valid.length < 2) return;
var anchor = day;
valid.forEach(function (g) {
var box = document.createElement('div');
box.className = day.className;
box.setAttribute('data-qb-split', '1');
g.forEach(function (n) { box.appendChild(n); });
anchor.parentNode.insertBefore(box, anchor.nextSibling);
anchor = box;
});
if (day.parentNode) day.parentNode.removeChild(day);
});
}
function enhancePager() {
var main = document.getElementById('mainContent');
if (!main) return;
var firstArt = main.querySelector('.day, .entrylistItem, .PostList');
[].forEach.call(main.querySelectorAll('.pager, #nav_next_page'), function (unit) {
if (unit.getAttribute('data-qb-pg')) return;
unit.setAttribute('data-qb-pg', '1');
var bar = unit.parentNode;
if (bar && bar.classList && bar.classList.contains('topicListFooter')) {
bar.classList.add('qb-pager-bar');
}
if (!(unit.textContent || '').replace(/\s+/g, '')) {
unit.style.display = 'none';
return;
}
if (firstArt && firstArt !== unit && !unit.contains(firstArt)) {
var rel = firstArt.compareDocumentPosition(unit);
if (!(rel & 4)) {
unit.classList.add('qb-pager-top');
return;
}
}
unit.classList.add('qb-pager');
[].forEach.call(unit.querySelectorAll('a'), function (a) {
var t = (a.textContent || '').replace(/\s+/g, '');
if (t === '上一页') a.classList.add('qb-prev');
else if (t === '下一页') a.classList.add('qb-next');
});
[].slice.call(unit.childNodes).forEach(function (n) {
if (n.nodeType === 3 && n.nodeValue.replace(/\s+/g, '')) {
unit.replaceChild(mk('span', 'qb-cur', n.nodeValue.replace(/\s+/g, '')), n);
}
});
var hasNext = unit.querySelector('.qb-next');
if (!unit.querySelector('.qb-cur')) {
var cur = mk('span', 'qb-cur', '1');
if (hasNext) unit.insertBefore(cur, hasNext);
else unit.appendChild(cur);
}
if (!unit.querySelector('.qb-prev')) {
unit.insertBefore(mk('span', 'qb-dis qb-prev', '上一页'), unit.firstChild);
}
if (!unit.querySelector('.qb-next')) {
unit.appendChild(mk('span', 'qb-dis qb-next', '下一页'));
}
});
[].forEach.call(main.querySelectorAll('.qb-pager-bar'), function (bar) {
var vis = [].slice.call(bar.querySelectorAll('.pager, #nav_next_page')).filter(function (u) {
return u.style.display !== 'none' && !u.classList.contains('qb-pager-top');
});
if (!vis.length) bar.setAttribute('data-qb-empty', '1');
});
}
var LANG_RE = /(?:^|\s)(?:language|lang)-([\w+#.-]+)/i;
var FOLD_LINES = 34;
var CODE_PENDING = [];
function legacyCopy(t) {
var ta = document.createElement('textarea');
ta.value = t;
ta.setAttribute('readonly', '');
ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
document.body.appendChild(ta);
ta.select();
var ok = false;
try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
document.body.removeChild(ta);
return ok;
}
function copyText(t) {
if (navigator.clipboard && navigator.clipboard.writeText) {
return navigator.clipboard.writeText(t).catch(function () {
return legacyCopy(t) ? null : Promise.reject(new Error('copy'));
});
}
return legacyCopy(t) ? Promise.resolve() : Promise.reject(new Error('copy'));
}
function enhanceCode() {
var opt = (CFG.code && typeof CFG.code === 'object') ? CFG.code : {};
var wantNo = opt.lineNumbers !== false;
var wantCopy = opt.copy !== false;
var body = document.getElementById('cnblogs_post_body');
if (!body || !body.querySelectorAll) return;
var pres = body.querySelectorAll('pre');
for (var i = 0; i < pres.length; i++) {
var pre = pres[i];
if (pre.getAttribute('data-qb-code')) continue;
if (pre.closest && pre.closest('.cnblogs_code')) continue;
var code = pre.querySelector('code');
if (!code) continue;
var raw = code.textContent.replace(/\r\n?/g, '\n');
if (!raw.trim()) continue;
raw = raw.replace(/\n+$/, '');
var lines = raw.split('\n');
var m = LANG_RE.exec(code.className || '');
var lang = m ? m[1].toLowerCase() : '';
pre.setAttribute('data-qb-code', '1');
var wrap = document.createElement('div');
wrap.className = 'qb-code' + (wantNo ? '' : ' no-line-numbers');
pre.parentNode.insertBefore(wrap, pre);
wrap.appendChild(pre);
if (wantNo) CODE_PENDING.push({ pre: pre, code: code, raw: raw, lines: lines });
var bar = document.createElement('div');
bar.className = 'qb-code-bar';
var tag = document.createElement('span');
tag.className = 'qb-code-lang';
tag.textContent = lang || 'code';
bar.appendChild(tag);
if (wantCopy) {
var btn = document.createElement('button');
btn.type = 'button';
btn.className = 'qb-code-copy';
btn.textContent = '复制';
btn.setAttribute('aria-label', '复制代码');
(function (b, txt) {
b.addEventListener('click', function () {
copyText(txt).then(function () {
b.textContent = '已复制';
b.className = 'qb-code-copy done';
}, function () {
b.textContent = '复制失败';
b.className = 'qb-code-copy';
}).then(function () {
setTimeout(function () {
b.textContent = '复制';
b.className = 'qb-code-copy';
}, 1400);
});
});
})(btn, raw);
bar.appendChild(btn);
}
wrap.insertBefore(bar, pre);
if (lines.length > FOLD_LINES) {
wrap.className += ' qb-folded';
var more = document.createElement('button');
more.type = 'button';
more.className = 'qb-code-more';
more.setAttribute('aria-expanded', 'false');
more.textContent = '展开全部（共 ' + lines.length + ' 行）';
(function (w, b, n) {
b.addEventListener('click', function () {
var back = w.classList.toggle('qb-folded');
b.setAttribute('aria-expanded', back ? 'false' : 'true');
b.textContent = back ? '展开全部（共 ' + n + ' 行）' : '收起';
if (back && w.getBoundingClientRect().top < 60) {
window.scrollTo({
top: w.getBoundingClientRect().top + window.pageYOffset - 80,
behavior: 'smooth'
});
}
});
})(wrap, more, lines.length);
wrap.appendChild(more);
}
}
}
function settleCode() {
var pend = CODE_PENDING;
CODE_PENDING = [];
for (var i = 0; i < pend.length; i++) {
var it = pend[i];
var wrap = it.pre.parentNode;
if (!wrap || !wrap.classList || !wrap.classList.contains('qb-code')) continue;
if (wrap.classList.contains('no-line-numbers')) continue;
if (it.pre.querySelector('.line-numbers-rows')) continue;
if (it.code.children.length) continue;
it.code.textContent = '';
var frag = document.createDocumentFragment();
for (var j = 0; j < it.lines.length; j++) {
var ln = document.createElement('span');
ln.className = 'qb-cl';
ln.textContent = it.lines[j];
frag.appendChild(ln);
}
it.code.appendChild(frag);
it.code.style.setProperty('--qb-ln-w', Math.max(2, String(it.lines.length).length) + 'ch');
}
}
if (document.readyState === 'complete') {
setTimeout(settleCode, 0);
} else {
window.addEventListener('load', function () { setTimeout(settleCode, 350); });
}
function initFavicon() {
var head = document.head || document.querySelector('head');
if (!head) return;
var src = document.getElementById('page_begin_html');
if (!src) return;
var ICON_SEL = 'link[rel="shortcut icon"], link[rel="icon"]';
var BODY_SEL = 'body link[rel="shortcut icon"], body link[rel="icon"]';
function iconType(href) {
var p = href.split('?')[0].split('#')[0].toLowerCase();
if (p.slice(-4) === '.png') return 'image/png';
if (p.slice(-4) === '.svg') return 'image/svg+xml';
if (p.slice(-5) === '.jpeg') return 'image/jpeg';
if (p.slice(-4) === '.jpg') return 'image/jpeg';
if (p.slice(-4) === '.gif') return 'image/gif';
if (p.slice(-4) === '.webp') return 'image/webp';
if (p.slice(-4) === '.ico') return 'image/x-icon';
return '';
}
var userHrefs = [];
[].forEach.call(src.querySelectorAll(ICON_SEL), function (el) {
var h = el.getAttribute('href') || el.href;
if (h && userHrefs.indexOf(h) === -1) userHrefs.push(h);
});
if (!userHrefs.length) return;
function isIconLink(el) {
if (!el || el.nodeName !== 'LINK') return false;
var rel = (el.getAttribute('rel') || '').toLowerCase();
return rel === 'icon' || rel === 'shortcut icon';
}
var FAV_VER = '6.20';
function bust(href) {
if (/[?&]v=/.test(href)) return href;
return href + (href.indexOf('?') === -1 ? '?' : '&') + 'v=' + FAV_VER;
}
var desired = [];
userHrefs.forEach(function (h) {
var b = bust(h);
if (desired.indexOf(b) === -1) desired.push(b);
});
var bodyDirty = true;
function stripBody() {
if (!bodyDirty) return;
if (!document.body) return;
[].forEach.call(document.querySelectorAll(BODY_SEL), function (el) {
if (el.parentNode) el.parentNode.removeChild(el);
});
bodyDirty = false;
}
function alreadyOK() {
var cur = head.querySelectorAll(ICON_SEL);
if (cur.length !== desired.length) return false;
for (var i = 0; i < cur.length; i++) {
if (desired.indexOf(cur[i].getAttribute('href')) === -1) return false;
}
return true;
}
function apply() {
stripBody();
if (alreadyOK()) return;
[].forEach.call(head.querySelectorAll(ICON_SEL), function (el) {
if (el.parentNode) el.parentNode.removeChild(el);
});
desired.forEach(function (href) {
var link = document.createElement('link');
link.setAttribute('rel', 'icon');
var t = iconType(href);
if (t) link.setAttribute('type', t);
link.setAttribute('href', href);
head.appendChild(link);
});
var touch = head.querySelector('link[rel="apple-touch-icon"]');
if (touch) touch.setAttribute('href', desired[0]);
}
apply();
try {
new MutationObserver(function (ms) {
var dirty = false;
for (var i = 0; i < ms.length; i++) {
var m = ms[i], j;
for (j = 0; j < m.addedNodes.length; j++) {
var n = m.addedNodes[j];
if (!isIconLink(n)) continue;
var h = n.getAttribute('href');
if (h && desired.indexOf(h) !== -1) continue;
if (n.parentNode) n.parentNode.removeChild(n);
dirty = true;
}
for (j = 0; j < m.removedNodes.length; j++) {
if (isIconLink(m.removedNodes[j])) dirty = true;
}
}
if (dirty) apply();
}).observe(head, { childList: true });
} catch (e) { }
function tick() {
try { apply(); } catch (e) { }
}
function checks() {
setTimeout(tick, 0);
setTimeout(tick, 1000);
setTimeout(tick, 3000);
}
if (document.readyState === 'complete') checks();
else window.addEventListener('load', checks, { once: true });
}
function syncDarkClass(on) {
var root = document.documentElement;
var body = document.body;
if (on) {
root.classList.add('qb-dark');
root.classList.remove('qb-light');
if (body) { body.classList.add('qb-dark'); body.classList.remove('qb-light'); }
} else {
root.classList.remove('qb-dark');
root.classList.add('qb-light');
if (body) { body.classList.remove('qb-dark'); body.classList.add('qb-light'); }
}
var btn = document.getElementById('qb-dark-toggle');
if (btn && btn.tagName === 'BUTTON') {
btn.setAttribute('aria-pressed', on ? 'true' : 'false');
}
}
function manualDark() {
var v = null;
try { v = localStorage && localStorage.getItem('qb-dark'); } catch (e) { }
return (v === '1' || v === '0') ? v : null;
}
function darkPref() {
var v = manualDark();
if (v === '1') return true;
if (v === '0') return false;
if (CFG.dark === 'on') return true;
if (CFG.dark === 'off') return false;
return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
function initDarkMode() {
var btn = document.getElementById('qb-dark-toggle');
var icon = document.getElementById('qb-dark-icon');
if (!btn) return;
var on = darkPref();
syncDarkClass(on);
if (icon) icon.textContent = on ? '☀️' : '🌙';
btn.addEventListener('click', function (e) {
if (btn.tagName === 'A') e.preventDefault();
on = !on;
syncDarkClass(on);
if (icon) icon.textContent = on ? '☀️' : '🌙';
if (localStorage) localStorage.setItem('qb-dark', on ? '1' : '0');
});
if (window.matchMedia) {
var mq = window.matchMedia('(prefers-color-scheme: dark)');
var onChange = function () {
if (manualDark() !== null) return;
on = darkPref();
syncDarkClass(on);
if (icon) icon.textContent = on ? '☀️' : '🌙';
};
if (mq.addEventListener) mq.addEventListener('change', onChange);
else if (mq.addListener) mq.addListener(onChange);
}
}
var THEMES = [
{ k: 'purple', n: '紫（默认）', l: '#d05ce8', d: '#d98bf0' },
{ k: 'blue', n: '蓝', l: '#3b82f6', d: '#58a6ff' },
{ k: 'teal', n: '青', l: '#0d9488', d: '#2dd4bf' },
{ k: 'orange', n: '橙', l: '#ea580c', d: '#fb923c' },
{ k: 'green', n: '绿', l: '#16a34a', d: '#4ade80' },
{ k: 'rose', n: '玫红', l: '#e11d48', d: '#fb7185' }
];
var PALETTE_SVG =
'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
'stroke-width="1.9" stroke-linejoin="round">' +
'<path d="M12 3.4c3.5 3.7 6.1 6.7 6.1 9.9a6.1 6.1 0 0 1-12.2 0c0-3.2 2.6-6.2 6.1-9.9z"/>' +
'<path d="M9.3 13.4a2.7 2.7 0 0 0 2.7 2.7" stroke-linecap="round"/></svg>';
function themePref() {
var v = null;
try { v = localStorage && localStorage.getItem('qb-theme'); } catch (e) { }
for (var i = 0; i < THEMES.length; i++) {
if (THEMES[i].k === v) return v;
}
return 'purple';
}
function rgbOf(h) {
var m = /^#?([0-9a-f]{6})$/i.exec(h);
if (!m) return [0, 0, 0];
var v = m[1];
return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
function shade(h, f) {
return '#' + rgbOf(h).map(function (v) {
return ('0' + Math.max(0, Math.min(255, Math.round(v * f))).toString(16)).slice(-2);
}).join('');
}
function tint(h, f) {
return '#' + rgbOf(h).map(function (v) {
return ('0' + Math.max(0, Math.min(255, Math.round(v + (255 - v) * f))).toString(16)).slice(-2);
}).join('');
}
function applyTheme(k) {
var t = null, i;
for (i = 0; i < THEMES.length; i++) {
if (THEMES[i].k === k) t = THEMES[i];
}
var old = document.getElementById('qb-theme-sel');
if (old && old.parentNode) old.parentNode.removeChild(old);
if (!t || t.k === 'purple') return;
var lr = rgbOf(t.l).join(','), dr = rgbOf(t.d).join(',');
try {
var st = document.createElement('style');
st.id = 'qb-theme-sel';
st.textContent =
':root{--accent:' + t.l + ' !important;--accent-deep:' + shade(t.l, .82) +
' !important;--accent-soft:rgba(' + lr + ',.11) !important}' +
'html.qb-dark,body.qb-dark{--accent:' + t.d + ' !important;--accent-deep:' +
tint(t.d, .2) + ' !important;--accent-soft:rgba(' + dr + ',.16) !important}';
(document.head || document.documentElement).appendChild(st);
} catch (e) { }
}
function renderThemeUi(inner) {
var wrap = mk('div', 'qb-theme');
var btn = mk('button', 'qb-theme-btn');
btn.type = 'button';
btn.id = 'qb-theme-toggle';
btn.title = '主题色';
btn.setAttribute('aria-label', '主题色');
btn.setAttribute('aria-expanded', 'false');
btn.setAttribute('aria-controls', 'qb-theme-pop');
btn.innerHTML = PALETTE_SVG;
var pop = mk('div', 'qb-theme-pop');
pop.id = 'qb-theme-pop';
pop.setAttribute('role', 'radiogroup');
pop.setAttribute('aria-label', '主题色');
pop.setAttribute('aria-orientation', 'horizontal');
pop.hidden = true;
var pre = themePref();
THEMES.forEach(function (t) {
var d = mk('button', 'qb-theme-dot');
d.type = 'button';
d.setAttribute('role', 'radio');
d.setAttribute('data-theme', t.k);
d.setAttribute('aria-label', t.n);
d.title = t.n;
d.tabIndex = t.k === pre ? 0 : -1;
d.style.setProperty('--d', t.l);
d.style.setProperty('--d2', t.d);
pop.appendChild(d);
});
wrap.appendChild(btn);
wrap.appendChild(pop);
inner.appendChild(wrap);
return wrap;
}
function markTheme(k) {
var dots = document.querySelectorAll('.qb-theme-dot');
var hit = false;
for (var i = 0; i < dots.length; i++) {
var on = dots[i].getAttribute('data-theme') === k;
if (on) { dots[i].classList.add('on'); hit = true; } else { dots[i].classList.remove('on'); }
dots[i].setAttribute('aria-checked', on ? 'true' : 'false');
dots[i].tabIndex = on ? 0 : -1;
}
if (!hit && dots.length) dots[0].tabIndex = 0;
}
function initTheme() {
var btn = document.getElementById('qb-theme-toggle');
var pop = document.getElementById('qb-theme-pop');
if (!btn || !pop) return;
markTheme(themePref());
function dots() { return pop.querySelectorAll('.qb-theme-dot'); }
function close(toBtn) {
pop.hidden = true;
btn.setAttribute('aria-expanded', 'false');
if (toBtn) btn.focus();
}
function focusDot(k) {
var all = dots();
for (var i = 0; i < all.length; i++) {
if (all[i].getAttribute('data-theme') === k) { all[i].focus(); return; }
}
if (all.length) all[0].focus();
}
function open() {
markTheme(themePref());
pop.hidden = false;
btn.setAttribute('aria-expanded', 'true');
focusDot(themePref());
}
function choose(k, keepOpen) {
applyTheme(k);
try { if (localStorage) localStorage.setItem('qb-theme', k); } catch (err) { }
markTheme(k);
if (!keepOpen) close(true);
}
btn.addEventListener('click', function (e) {
e.preventDefault();
e.stopPropagation();
if (pop.hidden) { open(); } else { close(true); }
});
pop.addEventListener('click', function (e) {
var d = e.target.closest ? e.target.closest('.qb-theme-dot') : null;
if (!d) return;
e.preventDefault();
choose(d.getAttribute('data-theme'), false);
});
pop.addEventListener('keydown', function (e) {
if (pop.hidden) return;
var all = dots();
if (!all.length) return;
var cur = Array.prototype.indexOf.call(all, document.activeElement);
var next = -1;
if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
next = cur < 0 ? 0 : (cur + 1) % all.length;
} else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
next = cur < 0 ? all.length - 1 : (cur - 1 + all.length) % all.length;
} else if (e.key === 'Home') {
next = 0;
} else if (e.key === 'End') {
next = all.length - 1;
} else {
return;
}
e.preventDefault();
choose(all[next].getAttribute('data-theme'), true);
all[next].focus();
});
document.addEventListener('click', function (e) {
if (pop.hidden) return;
if (pop.contains(e.target) || btn.contains(e.target)) return;
close(false);
});
var wrap = btn.parentNode;
if (wrap && wrap.addEventListener) {
wrap.addEventListener('focusout', function (e) {
if (pop.hidden) return;
var to = e.relatedTarget;
if (to && wrap.contains(to)) return;
close(false);
});
}
document.addEventListener('keydown', function (e) {
if (e.key !== 'Escape' || pop.hidden) return;
close(true);
});
}
var CJK_RE = /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/g;
function postChars(body) {
var c = body.cloneNode(true);
var junk = c.querySelectorAll('script, style, .qb-copyright, .qb-readtime, .qb-code-bar');
for (var i = 0; i < junk.length; i++) junk[i].parentNode.removeChild(junk[i]);
var t = (c.textContent || '').replace(/\s+/g, '');
var cjk = (t.match(CJK_RE) || []).length;
var other = t.length - cjk;
return { chars: t.length, units: cjk + Math.round(other / 6) };
}
function fmtNum(n) {
var s = String(n), out = '';
for (var i = 0; i < s.length; i++) {
if (i && (s.length - i) % 3 === 0) out += ',';
out += s.charAt(i);
}
return out;
}
function pad2(n) { return String(n).length < 2 ? '0' + n : String(n); }
function postDateInfo() {
var el = document.getElementById('post-date');
if (!el) return null;
var m = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec((el.textContent || '').replace(/\s+/g, ' '));
if (!m) return null;
var iso = m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
var upd = el.getAttribute('data-date-updated') || '';
var mu = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(upd);
var updIso = mu ? mu[1] + '-' + pad2(mu[2]) + '-' + pad2(mu[3]) : '';
if (updIso === iso) updIso = '';
return { iso: iso, upd: updIso };
}
function buildPostMeta(body) {
if (document.querySelector('.qb-readtime')) return;
var st = postChars(body);
var d = postDateInfo();
var showRT = st.chars >= 80;
if (!showRT && !d) return;
var el = mk('div', 'qb-readtime');
if (d) {
var t = mk('time', 'qb-rt-date', d.iso);
t.setAttribute('datetime', d.iso);
t.title = '发布于 ' + d.iso;
el.appendChild(t);
if (showRT) el.appendChild(mk('span', 'qb-rt-sep', '·'));
}
if (showRT) {
var min = Math.max(1, Math.round(st.units / 350));
el.appendChild(mk('span', 'qb-rt-min', '约 ' + min + ' 分钟'));
el.appendChild(mk('span', 'qb-rt-sep', '·'));
el.appendChild(mk('span', 'qb-rt-word', fmtNum(st.chars) + ' 字'));
}
if (d && d.upd) {
var u = mk('time', 'qb-rt-upd', '更新 ' + d.upd);
u.setAttribute('datetime', d.upd);
u.title = '最后修改于 ' + d.upd;
el.appendChild(mk('span', 'qb-rt-sep', '·'));
el.appendChild(u);
}
var pb = body.parentNode;
if (pb && pb.parentNode) pb.parentNode.insertBefore(el, pb);
}
function buildAnchors(body) {
var hs = body.querySelectorAll('h2, h3');
for (var i = 0; i < hs.length; i++) {
var h = hs[i];
if (h.querySelector('.qb-hanchor')) continue;
if (!h.id) h.id = 'qb-sec-' + i;
var a = mk('a', 'qb-hanchor');
a.href = '#' + h.id;
a.title = '本节链接';
a.setAttribute('aria-label', '本节链接');
h.appendChild(a);
}
}
function buildCopyright(body) {
if (document.querySelector('.qb-copyright')) return;
var author = '';
var pa = document.querySelector('#post_detail .postDesc a[href^="http"]');
if (pa && pa.textContent && pa.textContent.trim().length < 24) author = pa.textContent.trim();
if (!author) author = SITE_NAME || '博主';
var dateEl = document.getElementById('post-date');
var date = dateEl ? (dateEl.textContent || '').trim().split(/\s+/)[0] : '';
var url = location.origin + location.pathname;
var box = mk('div', 'qb-copyright');
box.appendChild(mk('p', 'qb-cr-h', '版权声明'));
var p1 = mk('p', 'qb-cr-line');
p1.appendChild(mk('span', null, '本文作者：'));
var aa = mk('a', null, author);
aa.href = HOME;
p1.appendChild(aa);
if (date) {
p1.appendChild(mk('span', null, '　首发：' + date));
}
box.appendChild(p1);
var p2 = mk('p', 'qb-cr-line');
p2.appendChild(mk('span', null, '原文链接：'));
var al = mk('a', null, url);
al.href = url;
p2.appendChild(al);
box.appendChild(p2);
box.appendChild(mk('p', 'qb-cr-tip', '文章均为个人实践总结，转载请注明作者与原文链接。'));
body.appendChild(box);
}
function absHref(h) {
if (!h) return '';
if (/^https?:/i.test(h)) return h;
if (h.charAt(0) === '/') return location.origin + h;
return h;
}
function insertBeforeCopyright(body, el) {
var cr = body.querySelector('.qb-copyright');
if (cr) body.insertBefore(el, cr); else body.appendChild(el);
}
function catSegs(name, allowSplit) {
var raw = String(name || '').replace(/\s+/g, ' ').trim();
var out = [raw];
if (!allowSplit || raw.indexOf('/') < 0) return out;
var list = TAXO.list || [];
function inList(t) {
for (var j = 0; j < list.length; j++) if (list[j].n === t) return true;
return false;
}
if (!/\s\/|\/\s/.test(raw) && !inList(raw.split(/\s*\/\s*/)[0])) return out;
raw.split(/\s*\/\s*/).forEach(function (s) {
s = s.replace(/\s+/g, ' ').trim();
if (s && out.indexOf(s) < 0) out.push(s);
});
return out;
}
function findCat(name, allowSplit) {
var list = TAXO.list || [];
var segs = catSegs(name, allowSplit);
var i, j;
for (i = 0; i < segs.length; i++) {
for (j = 0; j < list.length; j++) {
if (list[j].n === segs[i]) return list[j];
}
}
return null;
}
function currentCat() {
var toks = postKeywords();
var i, hit;
for (i = toks.length - 1; i >= 0; i--) {
hit = findCat(toks[i], i === toks.length - 1);
if (hit) return { n: hit.n, u: absHref(hit.u) };
}
var pill = document.querySelector('.qb-tax-cat');
var name = pill ? (pill.textContent || '').replace(/\s+/g, ' ').trim() : '';
var href = pill ? (pill.getAttribute('href') || '') : '';
if (name && /\/category\//.test(href)) return { n: name, u: absHref(href) };
if (!name) return null;
var cands = document.querySelectorAll(
'#blog-sidecolumn a[href*="/category/"], #sidebar_news a[href*="/category/"]'
);
for (i = 0; i < cands.length; i++) {
var tx = (cands[i].textContent || '').replace(/\s+/g, ' ').trim();
var k = tx.indexOf('(');
if ((k > 0 ? tx.slice(0, k) : tx).trim() === name) {
return { n: name, u: absHref(cands[i].getAttribute('href')) };
}
}
return null;
}
function parseCatPosts(html) {
var doc = new DOMParser().parseFromString(html, 'text/html');
var ns = doc.querySelectorAll('.entrylistItemTitle');
var out = [];
for (var i = 0; i < ns.length; i++) {
var t = (ns[i].textContent || '').replace(/\s+/g, ' ').trim();
var h = ns[i].getAttribute('href') || '';
if (t && h) out.push({ t: t, h: absHref(h) });
}
return out;
}
function fetchCatPosts(cat, cb) {
var path = cat.u.replace(/^https?:\/\/[^/]+/, '');
var key = CATPOST_KEY + location.host + path;
var hit = STORE.get(key);
if (hit instanceof Array && hit.length) { cb(hit); return; }
if (!window.fetch || !window.DOMParser) { cb(null); return; }
fetch(cat.u, { credentials: 'same-origin' })
.then(function (r) { return r.ok ? r.text() : ''; })
.then(function (html) {
var list = html ? parseCatPosts(html) : null;
if (list && list.length) { STORE.set(key, list); cb(list); } else { cb(null); }
})
.catch(function () { cb(null); });
}
function readNativeNav() {
var out = { prev: null, next: null };
var np = document.getElementById('post_next_prev');
if (!np) return out;
var links = np.querySelectorAll('a[href*="/p/"]');
for (var i = 0; i < links.length; i++) {
var a = links[i];
if (/p_n_p_prefix/.test(a.className || '')) continue;
var t = (a.textContent || '').replace(/\s+/g, ' ').trim();
if (!t) continue;
var ctx = '', n = a.previousSibling;
while (n) {
if (n.nodeType === 1 && /^(A|BR)$/i.test(n.tagName)) break;
ctx = (n.textContent || '') + ctx;
n = n.previousSibling;
}
var dir = /上一篇/.test(ctx) ? 'prev' : (/下一篇/.test(ctx) ? 'next' : '');
if (dir && !out[dir]) out[dir] = { t: t, h: absHref(a.getAttribute('href')) };
}
return out;
}
function navCard(dir, item) {
var a = mk('a', 'qb-pn');
a.href = absHref(item.h);
a.title = dir + '：' + item.t;
a.appendChild(mk('span', 'qb-pn-dir', dir));
a.appendChild(mk('span', 'qb-pn-t', item.t));
return a;
}
function renderRelated(body, list, cur, cat, skip) {
if (document.querySelector('.qb-related')) return;
var skipH = {};
if (skip) {
for (var s = 0; s < skip.length; s++) {
if (skip[s] && skip[s].h) skipH[absHref(skip[s].h)] = 1;
}
}
var picks = [];
for (var i = 0; i < list.length && picks.length < 3; i++) {
var h = absHref(list[i].h);
if (h === cur || skipH[h]) continue;
picks.push(list[i]);
}
if (!picks.length) return;
if (picks.length < 2) return;
var box = mk('aside', 'qb-related');
var hd = mk('div', 'qb-related-hd');
hd.appendChild(mk('span', 'qb-related-h', '同分类推荐'));
var more = mk('a', 'qb-related-more', cat.n + ' ›');
more.href = cat.u;
more.title = '查看「' + cat.n + '」全部文章';
hd.appendChild(more);
box.appendChild(hd);
var ul = mk('ul', 'qb-related-list');
picks.forEach(function (p) {
var li = mk('li');
var a = mk('a', 'qb-rl', p.t);
a.href = absHref(p.h);
a.title = p.t;
li.appendChild(a);
ul.appendChild(li);
});
box.appendChild(ul);
insertBeforeCopyright(body, box);
}
function buildPostNav(body) {
var nat = readNativeNav();
var cur = location.origin + location.pathname;
var nav = null;
function drawNav(prev, next) {
if (!prev && !next) return;
if (!nav) {
nav = body.querySelector('.qb-postnav');
if (!nav) {
nav = mk('nav', 'qb-postnav');
nav.setAttribute('aria-label', '文章导航');
insertBeforeCopyright(body, nav);
}
}
nav.textContent = '';
if (prev) nav.appendChild(navCard('上一篇', prev));
if (next) nav.appendChild(navCard('下一篇', next));
nav.setAttribute('data-n', prev && next ? '2' : '1');
}
if (nat.prev || nat.next) drawNav(nat.prev, nat.next);
function start() {
var cat = currentCat();
if (!cat) return;
fetchCatPosts(cat, function (list) {
if (!list) return;
var prev = nat.prev, next = nat.next;
var idx = -1;
for (var i = 0; i < list.length; i++) {
if (absHref(list[i].h) === cur) { idx = i; break; }
}
if (idx > -1) {
if (!next && idx > 0) next = list[idx - 1];
if (!prev && idx + 1 < list.length) prev = list[idx + 1];
}
drawNav(prev, next);
renderRelated(body, list, cur, cat, [prev, next]);
});
}
if (TAXO.done) start(); else loadCats(start);
}
var ICON_LINK = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" ' +
'focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" ' +
'stroke-linecap="round"><path d="M6.6 9.4a2.9 2.9 0 0 0 4.1 0l2-2a2.9 2.9 0 0 0-4.1-4.1l-.9.9"/>' +
'<path d="M9.4 6.6a2.9 2.9 0 0 0-4.1 0l-2 2a2.9 2.9 0 0 0 4.1 4.1l.9-.9"/></svg>';
function legacyCopy(text) {
try {
var ta = document.createElement('textarea');
ta.value = text;
ta.setAttribute('readonly', '');
ta.style.cssText = 'position:fixed;top:-9999px;left:0;opacity:0';
document.body.appendChild(ta);
ta.select();
var ok = document.execCommand('copy');
document.body.removeChild(ta);
return ok;
} catch (e) { return false; }
}
function copyText(text) {
if (navigator.clipboard && navigator.clipboard.writeText) {
return navigator.clipboard.writeText(text).then(
function () { return true; },
function () { return legacyCopy(text); }
);
}
return Promise.resolve(legacyCopy(text));
}
function buildCopyBtn() {
var title = document.querySelector('#post_detail .postTitle');
if (!title || title.querySelector('.qb-copy')) return;
var a = title.querySelector('#cb_post_title_url');
var url = (a && /^https?:/i.test(a.getAttribute('href') || '') ? a.getAttribute('href') : location.href)
.split('#')[0].split('?')[0];
var b = mk('button', 'qb-copy');
b.type = 'button';
b.title = '复制本文链接';
b.setAttribute('aria-label', '复制本文链接');
b.innerHTML = ICON_LINK;
var lab = mk('span', 'qb-copy-t', '复制');
b.appendChild(lab);
var timer = 0;
function flash(ok) {
lab.textContent = ok ? '已复制' : '复制失败';
b.classList.toggle('qb-copy-ok', ok);
b.classList.toggle('qb-copy-err', !ok);
b.setAttribute('aria-label', ok ? '链接已复制' : '复制失败，请手动复制地址栏');
clearTimeout(timer);
timer = setTimeout(function () {
lab.textContent = '复制';
b.classList.remove('qb-copy-ok', 'qb-copy-err');
b.setAttribute('aria-label', '复制本文链接');
}, 1600);
}
b.addEventListener('click', function () {
copyText(url).then(flash);
});
title.appendChild(b);
}
function enhancePost() {
var body = document.getElementById('cnblogs_post_body');
if (!body) return;
buildPostMeta(body);
buildAnchors(body);
buildCopyBtn();
buildPostNav(body);
buildCopyright(body);
}
var STORE_VER = 1;
var STORE = {
reg: {},
register: function (prefix, ver, ttl) {
STORE.reg[prefix] = { ver: ver, ttl: ttl };
return prefix;
},
set: function (key, data) {
var info = STORE.matchInfo(key);
try {
localStorage.setItem(key, JSON.stringify({
v: info ? info.ver : STORE_VER,
t: Date.now(),
d: data
}));
} catch (e) { }
},
get: function (key) {
var o = null;
try { o = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { o = null; }
if (!o || !o.t) return null;
var info = STORE.matchInfo(key);
if (info && (Date.now() - o.t > info.ttl || Date.now() - o.t < 0)) {
try { localStorage.removeItem(key); } catch (e) {}
return null;
}
return o.d;
},
del: function (key) {
try { localStorage.removeItem(key); } catch (e) {}
},
matchInfo: function (key) {
for (var p in STORE.reg) {
if (Object.prototype.hasOwnProperty.call(STORE.reg, p) && key.indexOf(p) === 0) {
return STORE.reg[p];
}
}
return null;
}
};
var STORE_GCCED = false;
function gcStore() {
if (STORE_GCCED) return;
STORE_GCCED = true;
try {
var i, k;
for (i = localStorage.length - 1; i >= 0; i--) {
k = localStorage.key(i);
if (!k || k.indexOf('qb-') !== 0) continue;
var info = STORE.matchInfo(k);
if (!info) continue;
var o = null;
try { o = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { o = null; }
if (!o || !o.t) { STORE.del(k); continue; }
if (Date.now() - o.t > info.ttl || Date.now() - o.t < 0) STORE.del(k);
}
var deadPrefix = ['qb-cats-v1:', 'qb-cats-fail-v1:'];
for (i = localStorage.length - 1; i >= 0; i--) {
k = localStorage.key(i);
if (!k) continue;
for (var j = 0; j < deadPrefix.length; j++) {
if (k.indexOf(deadPrefix[j]) === 0) STORE.del(k);
}
}
} catch (e) { }
}
var CAT_KEY = STORE.register('qb-cats-v2:', 2, 7 * 24 * 3600 * 1000);
var CATPOST_KEY = STORE.register('qb-catposts-v1:', 1, 6 * 3600 * 1000);
var CAT_FAIL_KEY = 'qb-cats-fail-v2:';
var CAT_TTL = 7 * 24 * 3600 * 1000;
var CAT_FAIL_TTL = 3600 * 1000;
var TAXO = { list: null, pending: false, done: false, waiters: [] };
function catStoreKey() {
return CAT_KEY + location.host + (APP ? '/' + APP : '');
}
function catFailKey() {
return CAT_FAIL_KEY + location.host + (APP ? '/' + APP : '');
}
function readCats() {
var list = STORE.get(catStoreKey());
if (!(list instanceof Array) || !list.length) return null;
return list;
}
function writeCats(list) {
STORE.set(catStoreKey(), list);
}
function catFailAge() {
try {
var t = +localStorage.getItem(catFailKey()) || 0;
if (!t) return 0;
var age = Date.now() - t;
if (age < 0 || age >= CAT_FAIL_TTL) { localStorage.removeItem(catFailKey()); return 0; }
return age;
} catch (e) { return 0; }
}
function markCatFail() {
try { localStorage.setItem(catFailKey(), String(Date.now())); } catch (e) { }
}
function clearCatFail() {
try { localStorage.removeItem(catFailKey()); } catch (e) { }
}
function setCatState(s) { window.__qbCats = s; }
function flushCats() {
var q = TAXO.waiters;
TAXO.waiters = [];
q.forEach(function (fn) {
try { fn(); } catch (e) { try { console.warn('[qb] 分类名单回调失败', e); } catch (_) {} }
});
}
function parseCats(html) {
var doc = new DOMParser().parseFromString(html, 'text/html');
var nodes = doc.querySelectorAll('.category-list-item a');
var out = [], seen = {};
[].forEach.call(nodes, function (a) {
var t = (a.textContent || '').replace(/\s+/g, ' ').trim();
var m = t.match(/^(.*?)\s*[（(]\s*(\d+)\s*[)）]\s*$/);
var name = (m ? m[1] : t).trim();
var href = a.getAttribute('href') || '';
if (!name || !href || seen[name]) return;
seen[name] = 1;
out.push({ n: name, u: href, c: m ? parseInt(m[2], 10) : 0 });
});
return out;
}
function loadCats(cb) {
if (cb) TAXO.waiters.push(cb);
var hit = readCats();
if (hit) {
TAXO.list = hit; TAXO.done = true; setCatState('cache');
flushCats(); return;
}
if (TAXO.done || TAXO.pending) return;
if (!window.fetch) { TAXO.done = true; setCatState('none'); flushCats(); return; }
if (catFailAge()) {
TAXO.done = true; setCatState('neg');
flushCats(); return;
}
TAXO.pending = true;
setCatState('load');
fetch(HOME + 'categories', { credentials: 'same-origin' })
.then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
.then(function (h) {
var list = parseCats(h);
if (!list.length) throw new Error('empty');
TAXO.list = list;
writeCats(list);
clearCatFail();
setCatState('ok');
})
.catch(function (e) {
if (!navigator || navigator.onLine !== false) markCatFail();
setCatState('fail');
try { if (window.console && console.debug) console.debug('[qb] 分类名单取不到，降级', e && e.message); } catch (_) {}
})
.then(function () {
TAXO.pending = false; TAXO.done = true;
flushCats();
});
}
function postKeywords() {
var m = document.querySelector('meta[name="keywords"]');
if (!m) return [];
var out = [], seen = {};
String(m.getAttribute('content') || '').split(/[,，]/).forEach(function (s) {
var t = s.replace(/\s+/g, ' ').trim();
if (!t || seen[t]) return;
seen[t] = 1;
out.push(t);
});
return out;
}
function tagHref(name) {
return HOME + 'tag/' + encodeURIComponent(name);
}
function splitTaxo(toks) {
var list = TAXO.list || [];
var tags = toks.slice();
var cat = null, hit, i;
if (list.length) {
for (i = toks.length - 1; i >= 0; i--) {
hit = findCat(toks[i], i === toks.length - 1);
if (hit) { cat = hit; tags.splice(i, 1); break; }
}
} else if (!TAXO.done && toks.length) {
cat = { n: toks[toks.length - 1], u: HOME + 'categories', c: 0 };
tags.pop();
}
return { cat: cat, tags: tags };
}
function paintTax(box, toks) {
var parts = splitTaxo(toks);
box.textContent = '';
if (parts.cat) {
var c = mk('a', 'qb-tax-cat');
c.href = parts.cat.u || (HOME + 'categories');
c.title = '分类：' + parts.cat.n;
c.appendChild(mk('span', 'qb-tax-dot'));
c.appendChild(mk('span', null, parts.cat.n));
box.appendChild(c);
}
var MAX = 4;
var all = box.getAttribute('data-open') === '1';
var shown = all ? parts.tags.length : Math.min(parts.tags.length, MAX);
for (var i = 0; i < shown; i++) {
var a = mk('a', 'qb-tax-tag', parts.tags[i]);
a.href = tagHref(parts.tags[i]);
a.title = '标签：' + parts.tags[i];
box.appendChild(a);
}
var rest = parts.tags.length - shown;
if (rest > 0) {
var b = mk('button', 'qb-tax-more', '+' + rest);
b.type = 'button';
b.title = '展开其余 ' + rest + ' 个标签';
b.addEventListener('click', function () {
box.setAttribute('data-open', '1');
paintTax(box, box._qbToks || toks);
});
box.appendChild(b);
}
if (!box.children.length && box.parentNode) box.parentNode.removeChild(box);
}
function initPostTax() {
var title = document.querySelector('#post_detail .postTitle');
if (!title || !title.parentNode) return null;
var box = document.querySelector('.qb-tax');
var toks = postKeywords();
if (!toks.length) {
if (box && box.parentNode) box.parentNode.removeChild(box);
return null;
}
if (!box) {
box = mk('div', 'qb-tax');
box.setAttribute('role', 'group');
box.setAttribute('aria-label', '文章分类与标签');
title.parentNode.insertBefore(box, title.nextSibling);
}
box._qbToks = toks;
paintTax(box, toks);
return box;
}
function watchCatFade(bar) {
function upd() {
var more = bar.scrollWidth - bar.clientWidth - bar.scrollLeft > 4;
if (more) { bar.classList.add('qb-fade-r'); } else { bar.classList.remove('qb-fade-r'); }
}
bar._qbFadeUpd = upd;
upd();
requestAnimationFrame(upd);
bar.addEventListener('scroll', upd, { passive: true });
window.addEventListener('resize', upd);
window.addEventListener('load', upd);
}
function catbarCfg() {
var c = (CFG && CFG.catbar) || {};
function names(v) {
if (v == null) return [];
var arr = v instanceof Array ? v : String(v).split(/[,，]/);
var out = [], seen = {};
arr.forEach(function (x) {
var n = (x && typeof x === 'object')
? (x.n != null ? x.n : (x.name != null ? x.name : x.t))
: x;
n = String(n == null ? '' : n).replace(/\s+/g, ' ').trim();
if (!n || seen[n]) return;
seen[n] = 1;
out.push(n);
});
return out;
}
var max = parseInt(c.max, 10);
return {
show: c.show !== false,
mode: c.mode === 'pick' ? 'pick' : 'auto',
list: names(c.list),
hide: names(c.hide),
count: c.count !== false,
all: c.all !== false,
max: max > 0 ? max : 0
};
}
function pickCats(cfg) {
var src = (TAXO.list || []).slice();
var byName = {};
src.forEach(function (c) { byName[c.n] = c; });
var out = [], used = {};
cfg.list.forEach(function (n) {
var c = byName[n];
if (!c || used[n]) return;
used[n] = 1;
out.push(c);
});
if (cfg.mode === 'pick' && !out.length) {
out = src.slice();
} else if (cfg.mode === 'auto') {
src.forEach(function (c) { if (!used[c.n]) out.push(c); });
}
if (cfg.hide.length) {
out = out.filter(function (c) { return cfg.hide.indexOf(c.n) < 0; });
}
var more = 0;
if (cfg.max && out.length > cfg.max) {
more = out.length - cfg.max;
out = out.slice(0, cfg.max);
}
return { list: out, more: more };
}
function catBarWanted(flow) {
if (!flow) return false;
if (!catbarCfg().show) return false;
if (flow.querySelector('.day')) return true;
return /\/category\/\d+\.html$/.test(location.pathname);
}
function catBarHold(flow) {
var ph = flow.querySelector('.qb-catbar-ph');
var hasBar = !!flow.querySelector('.qb-catbar');
if (hasBar || !catBarWanted(flow)) {
if (ph && ph.parentNode) ph.parentNode.removeChild(ph);
return null;
}
if (!ph) {
ph = mk('div', 'qb-catbar-ph');
ph.setAttribute('aria-hidden', 'true');
flow.insertBefore(ph, flow.firstChild);
setTimeout(function () {
if (ph.parentNode) ph.parentNode.removeChild(ph);
}, 8000);
}
return ph;
}
function initCatBar() {
var flow = document.querySelector('#mainContent .forFlow');
var cfg = catbarCfg();
var old = document.querySelector('.qb-catbar');
var ph = flow ? catBarHold(flow) : null;
if (!flow || !TAXO.list || !TAXO.list.length || !cfg.show) {
if (old && old.parentNode) old.parentNode.removeChild(old);
return null;
}
var isHome = !!flow.querySelector('.day');
var m = location.pathname.match(/\/category\/(\d+)\.html$/);
if (!isHome && !m) {
if (ph && ph.parentNode) ph.parentNode.removeChild(ph);
return null;
}
var picked = pickCats(cfg);
if (!picked.list.length && !cfg.all) {
if (old && old.parentNode) old.parentNode.removeChild(old);
if (ph && ph.parentNode) ph.parentNode.removeChild(ph);
return null;
}
var bar = old;
if (!bar) {
bar = mk('nav', 'qb-catbar');
bar.setAttribute('aria-label', '文章分类');
bar.setAttribute('data-qb-catbar', '1');
if (ph && ph.parentNode) {
flow.insertBefore(bar, ph);
ph.parentNode.removeChild(ph);
} else {
flow.insertBefore(bar, flow.firstChild);
}
watchCatFade(bar);
}
var stale = flow.querySelector('.qb-catbar-ph');
if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
bar.textContent = '';
var cur = m ? location.pathname : '';
if (cfg.all) {
var all = mk('a', 'qb-cat', '全部');
all.href = HOME;
if (!cur) all.className += ' on';
bar.appendChild(all);
}
picked.list.forEach(function (c) {
var a = mk('a', 'qb-cat', cfg.count && c.c ? c.n + ' ' + c.c : c.n);
a.href = c.u;
a.title = '分类：' + c.n + (c.c ? '（' + c.c + ' 篇）' : '');
var path = String(c.u).replace(/^https?:\/\/[^/]+/, '');
if (cur && path === cur) a.className += ' on';
bar.appendChild(a);
});
if (picked.more > 0) {
var more = mk('a', 'qb-cat qb-cat-more', '更多');
more.href = HOME + 'categories';
more.title = '还有 ' + picked.more + ' 个分类，去分类页看全部';
bar.appendChild(more);
}
if (bar._qbFadeUpd) bar._qbFadeUpd();
return bar;
}
function initTaxonomy() {
if (!TAXO.list) {
var hit = readCats();
if (hit) { TAXO.list = hit; TAXO.done = true; }
}
var box = initPostTax();
initCatBar();
if (TAXO.list) return;
loadCats(function () {
if (box && box._qbToks && box.getAttribute('data-open') !== '1') paintTax(box, box._qbToks);
initCatBar();
});
}
function enhanceTables() {
var body = document.getElementById('cnblogs_post_body');
if (!body) return;
var tables = [].slice.call(body.querySelectorAll('table'));
tables.forEach(function (t) {
var host = t.parentNode;
if (host && host.classList && host.classList.contains('qb-table-wrap')) return;
var wrap = mk('div', 'qb-table-wrap');
host.insertBefore(wrap, t);
wrap.appendChild(t);
function upd() {
var over = wrap.scrollWidth - wrap.clientWidth > 2;
if (over) { wrap.classList.add('qb-x'); } else { wrap.classList.remove('qb-x'); }
}
upd();
requestAnimationFrame(upd);
window.addEventListener('resize', upd);
window.addEventListener('load', upd);
if ('ResizeObserver' in window) {
try { new ResizeObserver(upd).observe(t); } catch (e) { }
}
});
}
function enhanceMarkdown() {
var body = document.getElementById('cnblogs_post_body');
if (!body) return;
var boxes = body.querySelectorAll('li > input[type="checkbox"]');
for (var i = 0; i < boxes.length; i++) {
var li = boxes[i].parentNode;
if (li && li.tagName === 'LI') li.classList.add('qb-task');
var ul = li && li.parentNode;
if (ul && /^(UL|OL)$/.test(ul.tagName)) ul.classList.add('qb-tasklist');
}
}
var HAS_INERT = typeof HTMLElement !== 'undefined' && 'inert' in HTMLElement.prototype;
var FOCUS_SEL = 'a[href],area[href],button:not([disabled]),input:not([disabled]),' +
'select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
function focusables(box) {
var all = box.querySelectorAll(FOCUS_SEL), out = [];
for (var i = 0; i < all.length; i++) {
if (all[i].getClientRects().length) out.push(all[i]);
}
return out;
}
function canFocus(el) {
return !!(el && typeof el.focus === 'function' && el.getClientRects &&
el.getClientRects().length);
}
function makeDrawer(root, trigger) {
var opener = null;
function isOpen() { return root.classList.contains('open'); }
var api = {
isOpen: isOpen,
enter: function (prefer) {
var act = document.activeElement;
opener = (act && act !== document.body && act !== document.documentElement) ? act : null;
if (HAS_INERT) root.removeAttribute('inert');
root.classList.add('open');
if (canFocus(prefer)) { prefer.focus(); return; }
var list = focusables(root), first = null;
for (var i = 0; i < list.length; i++) {
if (list[i].tagName === 'A') { first = list[i]; break; }
}
var t = first || list[0];
if (t) t.focus();
},
leave: function (opt) {
if (!isOpen()) return;
var back = (opt && opt.to === null) ? null
: (opt && opt.to) || opener || trigger;
root.classList.remove('open');
if (canFocus(back)) back.focus();
if (HAS_INERT) root.setAttribute('inert', '');
opener = null;
},
onKeydown: function (e) {
if (e.key !== 'Tab' || !isOpen()) return;
var list = focusables(root);
if (!list.length) { e.preventDefault(); return; }
var first = list[0], last = list[list.length - 1];
var inside = root.contains(document.activeElement);
if (e.shiftKey) {
if (!inside || document.activeElement === first) { e.preventDefault(); last.focus(); }
} else if (!inside || document.activeElement === last) {
e.preventDefault(); first.focus();
}
}
};
return api;
}
var MTOC_MQ = window.matchMedia ? window.matchMedia('(max-width: 860px)') : null;
function initMobileToc() {
var src = document.querySelector('#qb-left .qb-toc-list');
if (!src) return;
if (document.getElementById('qb-mtoc')) return;
var items = [].slice.call(src.querySelectorAll('a[data-t]'));
if (items.length < 2) return;
var fab = mk('button', 'qb-mtoc-fab');
fab.type = 'button';
fab.id = 'qb-mtoc-fab';
fab.setAttribute('aria-label', '打开文章目录');
fab.setAttribute('aria-expanded', 'false');
fab.innerHTML =
'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
'stroke-width="2" stroke-linecap="round"><path d="M4 6h16"/><path d="M4 12h11"/>' +
'<path d="M4 18h7"/></svg><span>目录</span>';
document.body.appendChild(fab);
var root = mk('div', 'qb-mtoc');
root.id = 'qb-mtoc';
var dr = makeDrawer(root, fab);
if (HAS_INERT) root.setAttribute('inert', '');
var mask = mk('div', 'qb-mtoc-mask');
var sheet = mk('div', 'qb-mtoc-sheet');
sheet.setAttribute('role', 'dialog');
sheet.setAttribute('aria-modal', 'true');
sheet.setAttribute('aria-label', '文章目录');
var hd = mk('div', 'qb-mtoc-hd');
hd.appendChild(mk('span', 'qb-mtoc-title', '文章目录'));
hd.appendChild(mk('span', 'qb-mtoc-n', items.length + ' 节'));
var x = mk('button', 'qb-mtoc-x');
x.type = 'button';
x.setAttribute('aria-label', '关闭目录');
x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
'stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>';
hd.appendChild(x);
var list = mk('ul', 'qb-mtoc-list');
var links = [];
items.forEach(function (it) {
var li = mk('li');
var a = mk('a', null, (it.textContent || '').trim());
a.href = it.getAttribute('href');
a.setAttribute('data-t', it.getAttribute('data-t'));
li.appendChild(a);
list.appendChild(li);
links.push(a);
});
sheet.appendChild(hd);
sheet.appendChild(list);
root.appendChild(mask);
root.appendChild(sheet);
document.body.appendChild(root);
function close(opt) {
if (!root.classList.contains('open')) return;
dr.leave(opt);
fab.setAttribute('aria-expanded', 'false');
document.documentElement.classList.remove('qb-mtoc-lock');
}
function open() {
fab.setAttribute('aria-expanded', 'true');
document.documentElement.classList.add('qb-mtoc-lock');
dr.enter(spy(true) || null);
}
fab.addEventListener('click', function () {
if (root.classList.contains('open')) { close(); } else { open(); }
});
mask.addEventListener('click', function () { close(); });
x.addEventListener('click', function () { close(); });
root.addEventListener('keydown', dr.onKeydown);
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape') close();
});
if (MTOC_MQ && MTOC_MQ.addEventListener) {
MTOC_MQ.addEventListener('change', function (e) {
if (!e.matches) close({ to: null });
});
}
list.addEventListener('click', function (e) {
var a = e.target.closest ? e.target.closest('a') : null;
if (!a) return;
var t = document.getElementById(a.getAttribute('data-t'));
if (!t) return;
e.preventDefault();
if (e.detail === 0) {
if (t.tabIndex < 0 && !t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
close({ to: t });
} else {
close({ to: null });
}
window.scrollTo({
top: t.getBoundingClientRect().top + window.pageYOffset - 64,
behavior: 'smooth'
});
history.replaceState(null, '', a.getAttribute('href'));
});
var heads = [];
links.forEach(function (a) {
var h = document.getElementById(a.getAttribute('data-t'));
if (h) heads.push({ h: h, a: a });
});
var lastOn = null;
function spy(force) {
if (!heads.length) return null;
var line = 110, cur = heads[0].a;
heads.forEach(function (it) {
if (line >= it.h.getBoundingClientRect().top) cur = it.a;
});
if (window.innerHeight + window.pageYOffset >= document.body.scrollHeight - 60) {
cur = heads[heads.length - 1].a;
}
if (cur && (force || cur !== lastOn)) {
lastOn = cur;
links.forEach(function (a) {
if (a === cur) { a.classList.add('on'); } else { a.classList.remove('on'); }
});
keepVisible(cur, list, false);
}
return cur;
}
onScroll(function () { spy(false); }, 'toc-drawer');
}
function searchSource() {
var box = document.getElementById('sidebar_search_box');
if (!box) return null;
var input = box.querySelector('input[type="text"], input[type="search"], input:not([type])');
if (!input) return null;
return { box: box, input: input };
}
function attachDrawerSearch() {
var panel = document.querySelector('#qb-mmenu .qb-mmenu-panel');
if (!panel || panel.querySelector('.qb-mmenu-search')) return;
var src = searchSource();
if (!src) return;
var wrap = mk('div', 'qb-mmenu-search');
var row = mk('div', 'qb-mmenu-search-in');
var clone = src.box.cloneNode(true);
clone.removeAttribute('id');
var tagged = clone.querySelectorAll('[id]');
for (var i = 0; i < tagged.length; i++) tagged[i].removeAttribute('id');
var ev = clone.querySelectorAll('[onclick],[onkeydown],[onkeypress],[onkeyup]');
for (var j = 0; j < ev.length; j++) {
ev[j].removeAttribute('onclick');
ev[j].removeAttribute('onkeydown');
ev[j].removeAttribute('onkeypress');
ev[j].removeAttribute('onkeyup');
}
while (clone.firstChild) {
var nd = clone.firstChild;
if (nd.nodeType === 3 && !nd.nodeValue.replace(/\s|&nbsp;/g, '')) {
clone.removeChild(nd);
continue;
}
row.appendChild(nd);
}
var input = row.querySelector('input[type="text"], input[type="search"], input:not([type])');
if (!input) return;
input.setAttribute('aria-label', '搜索本站');
if (!input.getAttribute('placeholder')) input.setAttribute('placeholder', '搜索本站…');
var btn = row.querySelector('input[type="button"], input[type="submit"], button, a');
var origBtn = src.box.querySelector('input[type="button"], input[type="submit"], button, a[onclick]');
function go(e) {
if (e) e.preventDefault();
var q = (input.value || '').replace(/^\s+|\s+$/g, '');
if (!q) { try { input.focus(); } catch (err) {} return; }
src.input.value = q;
if (origBtn) { origBtn.click(); return; }
if (typeof window.google_go === 'function') { window.google_go(); return; }
try {
var kd = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
try {
Object.defineProperty(kd, 'keyCode', { get: function () { return 13; } });
Object.defineProperty(kd, 'which', { get: function () { return 13; } });
} catch (err2) { }
src.input.dispatchEvent(kd);
} catch (err3) {
try { src.input.focus(); } catch (err4) {}
}
}
input.addEventListener('keydown', function (e) {
if (e.key === 'Enter' || e.keyCode === 13) go(e);
});
if (btn) btn.addEventListener('click', go);
var f = row.querySelector('form');
if (f) f.addEventListener('submit', function (e) { e.preventDefault(); go(); });
wrap.appendChild(row);
panel.appendChild(wrap);
}
function initMobileMenu() {
var links = document.querySelector('.qb-links');
var inner = document.querySelector('.qb-nav-inner');
var actions = document.querySelector('.qb-actions');
if (!inner || document.getElementById('qb-mmenu')) return;
var items = links ? [].slice.call(links.querySelectorAll('a')) : [];
if (!items.length && !searchSource()) return;
var btn = mk('button', 'qb-burger');
btn.type = 'button';
btn.id = 'qb-burger';
btn.setAttribute('aria-label', items.length ? '打开导航菜单' : '打开搜索');
btn.setAttribute('aria-expanded', 'false');
btn.innerHTML =
'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
'stroke-width="2" stroke-linecap="round"><path d="M4 7h16"/><path d="M4 12h16"/>' +
'<path d="M4 17h16"/></svg>';
(actions || inner).appendChild(btn);
var root = mk('div', 'qb-mmenu');
root.id = 'qb-mmenu';
var dr = makeDrawer(root, btn);
if (HAS_INERT) root.setAttribute('inert', '');
var mask = mk('div', 'qb-mmenu-mask');
var panel = mk('div', 'qb-mmenu-panel');
panel.setAttribute('role', 'dialog');
panel.setAttribute('aria-modal', 'true');
panel.setAttribute('aria-label', items.length ? '站点导航' : '搜索');
var hd = mk('div', 'qb-mmenu-hd');
hd.appendChild(mk('span', 'qb-mmenu-title', '导航'));
var x = mk('button', 'qb-mmenu-x');
x.type = 'button';
x.setAttribute('aria-label', '关闭导航');
x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" ' +
'stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>';
hd.appendChild(x);
var list = null;
if (items.length) {
list = mk('ul', 'qb-mmenu-list');
items.forEach(function (src) {
var li = mk('li');
var a = mk('a', src.className || null, src.textContent);
a.href = src.href;
if (src.target) { a.target = src.target; a.rel = 'noopener'; }
li.appendChild(a);
list.appendChild(li);
});
}
panel.appendChild(hd);
if (list) panel.appendChild(list);
root.appendChild(mask);
root.appendChild(panel);
document.body.appendChild(root);
attachDrawerSearch();
function open() {
btn.setAttribute('aria-expanded', 'true');
document.documentElement.classList.add('qb-mmenu-lock');
dr.enter(null);
}
function close(opt) {
if (!root.classList.contains('open')) return;
dr.leave(opt);
btn.setAttribute('aria-expanded', 'false');
document.documentElement.classList.remove('qb-mmenu-lock');
}
btn.addEventListener('click', function () {
if (root.classList.contains('open')) close(); else open();
});
mask.addEventListener('click', function () { close(); });
x.addEventListener('click', function () { close(); });
root.addEventListener('keydown', dr.onKeydown);
if (list) list.addEventListener('click', function (e) {
var a = e.target.closest ? e.target.closest('a') : null;
if (!a) return;
var href = a.getAttribute('href') || '';
var same = (e.detail === 0 && href.charAt(0) === '#')
? document.getElementById(href.slice(1)) : null;
if (same && same.tabIndex < 0 && !same.hasAttribute('tabindex')) {
same.setAttribute('tabindex', '-1');
}
close({ to: same });
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape') close();
});
var mq = window.matchMedia('(max-width: 1024px)');
var onMq = function () { if (!mq.matches) close({ to: null }); };
if (mq.addEventListener) mq.addEventListener('change', onMq);
else if (mq.addListener) mq.addListener(onMq);
document.documentElement.classList.add('qb-mnav');
}
var POS_PREFIX = STORE.register('qb-pos:', 1, 7 * 864e5);
function posKey() { return 'qb-pos:' + location.pathname; }
var posPruned = false;
function prunePos() {
if (posPruned) return;
posPruned = true;
try {
var keys = [], i, k;
for (i = 0; i < localStorage.length; i++) {
k = localStorage.key(i);
if (k && k.indexOf('qb-pos:') === 0) keys.push(k);
}
if (keys.length <= 60) return;
keys.map(function (key) {
var t = 0;
try { t = (JSON.parse(localStorage.getItem(key)) || {}).t || 0; } catch (e) { t = 0; }
return { k: key, t: t };
}).sort(function (a, b) { return a.t - b.t; })
.slice(0, keys.length - 40)
.forEach(function (it) { STORE.del(it.k); });
} catch (e) { }
}
function savePos() {
if (!document.getElementById('cnblogs_post_body')) return;
try {
var max = document.documentElement.scrollHeight - window.innerHeight;
if (max < 1200) return;
var y = window.pageYOffset;
if (y < 300) { STORE.del(posKey()); return; }
STORE.set(posKey(), { y: Math.round(y), h: Math.round(max) });
prunePos();
} catch (e) { }
}
function initResume() {
if (!document.getElementById('cnblogs_post_body')) return;
var timer = null;
onScroll(function () {
if (timer) return;
timer = setTimeout(function () { timer = null; savePos(); }, 450);
}, 'resume');
window.addEventListener('pagehide', savePos);
document.addEventListener('visibilitychange', function () {
if (document.visibilityState === 'hidden') savePos();
});
if (location.hash) return;
var d = STORE.get(posKey());
if (!d || !d.y) return;
if (d.y < 500) return;
function restore() {
if (window.pageYOffset > 120) return;
var max = document.documentElement.scrollHeight - window.innerHeight;
if (max < 700) return;
var y = Math.min(d.y, max - 40);
if (y < 400) return;
window.scrollTo(0, y);
showToast('已回到上次阅读的位置', '回到开头', function () {
window.scrollTo({ top: 0, behavior: 'smooth' });
STORE.del(posKey());
});
}
if (document.readyState === 'complete') {
setTimeout(restore, 60);
} else {
window.addEventListener('load', function () { setTimeout(restore, 60); });
}
}
function showToast(text, actionText, onAction) {
var old = document.getElementById('qb-toast');
if (old && old.parentNode) old.parentNode.removeChild(old);
var box = mk('div', 'qb-toast');
box.id = 'qb-toast';
box.setAttribute('role', 'status');
box.appendChild(mk('span', 'qb-toast-t', text));
var t = null;
function hide() {
if (t) { clearTimeout(t); t = null; }
box.classList.remove('show');
setTimeout(function () {
if (box.parentNode) box.parentNode.removeChild(box);
}, 260);
}
if (actionText) {
var b = mk('button', 'qb-toast-a', actionText);
b.type = 'button';
b.addEventListener('click', function () {
if (onAction) onAction();
hide();
});
box.appendChild(b);
}
var x = mk('button', 'qb-toast-x');
x.type = 'button';
x.setAttribute('aria-label', '关闭提示');
x.textContent = '×';
x.addEventListener('click', hide);
box.appendChild(x);
document.body.appendChild(box);
requestAnimationFrame(function () { box.classList.add('show'); });
t = setTimeout(hide, 7000);
}
function initCommentTheme() {
var box = document.getElementById('blog-comments-placeholder');
if (!box) return;
function tagTips() {
for (var i = 0; i < box.children.length; i++) {
var el = box.children[i];
var cls = el.className || '';
if (cls.indexOf('qb-cmt-') === 0) continue;
var txt = (el.textContent || '').replace(/\s+/g, '');
if (txt.indexOf('努力加载评论中') === 0) {
el.style.color = '';
el.style.margin = '';
el.style.fontWeight = '';
el.classList.add('qb-cmt-loading');
} else if (txt.indexOf('抱歉！发生了错误') === 0) {
el.style.color = '';
el.style.margin = '';
el.style.fontWeight = '';
el.classList.add('qb-cmt-error');
}
}
}
function hasContent() {
for (var i = 0; i < box.children.length; i++) {
var el = box.children[i];
if (el.classList.contains('qb-cmt-empty')) continue;
if (el.classList.contains('qb-cmt-loading')) continue;
if ((el.textContent || '').trim() || el.querySelector('img')) return true;
}
return false;
}
function loaded() {
var f = document.getElementById('comment_form_container');
var formReady = !!(f && f.children.length);
var listReady = box.children.length > 0 && !box.querySelector('.qb-cmt-loading');
return formReady || listReady;
}
function syncEmpty() {
var cnt = document.getElementById('post_comment_count');
var n = cnt ? parseInt(String(cnt.textContent).replace(/[^\d]/g, ''), 10) : NaN;
var tip = box.querySelector('.qb-cmt-empty');
var empty = loaded() && n === 0 && !hasContent();
if (empty && !tip) {
var d = mk('div', 'qb-cmt-empty');
d.appendChild(mk('div', 'qb-cmt-empty-t', '还没有评论'));
d.appendChild(mk('div', 'qb-cmt-empty-d', '在下面写下第一条，或者先去别的文章逛逛。'));
box.appendChild(d);
} else if (!empty && tip) {
tip.parentNode.removeChild(tip);
}
}
function run() { tagTips(); syncEmpty(); }
if (window.MutationObserver) {
new MutationObserver(run).observe(box, { childList: true });
}
run();
var tries = 0;
var timer = setInterval(function () {
run();
if (++tries > 30 || loaded()) clearInterval(timer);
}, 500);
var nav = document.getElementById('comment_nav');
if (nav) nav.classList.add('qb-cmt-nav');
}
function initCredit() {
if (!document.querySelector('meta[name="generator"]')) {
var gen = mk('meta');
gen.setAttribute('name', 'generator');
gen.setAttribute('content', 'cnblogs-document-theme ' + QB_VER);
(document.head || document.documentElement).appendChild(gen);
}
var ft = document.getElementById('footer');
if (!ft || ft.querySelector('.qb-credit')) return;
var bar = mk('div', 'qb-credit');
var a = mk('a', null, '');
a.appendChild(document.createTextNode('Theme powered by '));
a.appendChild(mk('span', 'qb-credit-name', 'cnblogs-document-theme'));
a.href = REPO;
a.target = '_blank';
a.rel = 'noopener';
a.title = 'cnblogs-document-theme · 博客园文档风主题 · MIT';
bar.appendChild(a);
var ver = mk('span', 'qb-credit-ver', QB_VER);
ver.setAttribute('title', '当前页面运行的主题版本');
bar.appendChild(ver);
ft.appendChild(bar);
}
var TOP_ARROW_SVG =
'<svg class="qb-top-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" ' +
'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
'<path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>' +
'<svg class="qb-top-ring" viewBox="0 0 44 44" aria-hidden="true">' +
'<circle class="qb-top-ring-bg" cx="22" cy="22" r="18.5"/>' +
'<circle class="qb-top-ring-fg" cx="22" cy="22" r="18.5"/></svg>';
function createBackToTop() {
var btn = document.getElementById('qb-top');
if (!btn) {
btn = document.createElement('button');
btn.type = 'button';
btn.id = 'qb-top';
btn.className = 'qb-top';
document.body.appendChild(btn);
}
if (!btn.querySelector('.qb-top-ico')) btn.innerHTML = TOP_ARROW_SVG;
if (btn.tagName !== 'BUTTON') {
btn.setAttribute('role', 'button');
btn.setAttribute('tabindex', '0');
}
if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', '回到顶部');
btn.setAttribute('title', '回到顶部');
var ring = btn.querySelector('.qb-top-ring-fg');
var CIRC = 2 * Math.PI * (ring ? parseFloat(ring.getAttribute('r')) || 18.5 : 18.5);
if (ring) {
ring.style.strokeDasharray = CIRC;
ring.style.strokeDashoffset = CIRC;
}
var isHidden = true;
function paint(s) {
s = s || scrollSnap();
var p = s.p;
if (ring) ring.style.strokeDashoffset = String(CIRC * (1 - p));
var show = s.y > 300;
if (show === isHidden) {
isHidden = !show;
if (show) btn.classList.add('show'); else btn.classList.remove('show');
}
}
paint();
onScroll(paint, 'top');
var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var lock = false;
function toTop() {
if (lock) return;
lock = true;
window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
setTimeout(function () { lock = false; }, 800);
}
btn.addEventListener('click', toTop);
btn.addEventListener('keydown', function (e) {
if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
e.preventDefault();
toTop();
}
});
}
function readArchiveMonths() {
var out = [], seen = {};
[].forEach.call(document.querySelectorAll('#sidebar_postarchive a'), function (a) {
var m = (a.textContent || '').replace(/\s+/g, ' ')
.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*[（(]\s*(\d+)/);
if (!m) return;
var key = m[1] + '-' + ('0' + m[2]).slice(-2);
if (seen[key]) return;
seen[key] = 1;
out.push({ key: key, y: +m[1], m: +m[2], n: +m[3], url: a.href.split('#')[0] });
});
out.sort(function (a, b) { return a.key < b.key ? 1 : -1; });
return out;
}
function parseMonthPage(html, mo) {
var doc = new DOMParser().parseFromString(html, 'text/html');
var items = [].slice.call(doc.querySelectorAll('.entrylistItem')).map(function (it) {
var a = it.querySelector('.entrylistItemTitle');
var desc = (it.querySelector('.entrylistItemPostDesc') || {}).textContent || '';
var d = desc.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/);
var r = desc.match(/阅读\s*[（(]\s*(\d+)/);
return {
t: ((a ? a.textContent : '') || '').replace(/\s+/g, ' ').trim() || '(无标题)',
u: a ? a.href : mo.url,
d: d ? d[1] + '-' + d[2] + '-' + d[3] : mo.key + '-01',
hm: d ? d[4] : '',
r: r ? +r[1] : 0
};
});
return { key: mo.key, y: mo.y, m: mo.m, n: mo.n, url: mo.url, items: items };
}
var ARC_TTL = (CFG.archiveTtl || 24) * 3600 * 1000;
var ARC_PREFIX = 'qb-arc-v4:';
function arcSiteKey() {
return location.pathname.split('/p/')[0];
}
function arcCacheKey(key) {
return ARC_PREFIX + arcSiteKey() + ':' + key;
}
function readArcCache(key, expect) {
try {
var c = JSON.parse(localStorage.getItem(arcCacheKey(key)) || 'null');
if (!c || c.v !== 4 || !c.t || Date.now() - c.t >= ARC_TTL || !c.d || !c.d.length) return null;
if (expect && c.n !== expect) return null;
return c.d;
} catch (e) { }
return null;
}
function writeArcCache(key, items, expect) {
if (!items || !items.length) return;
if (expect && items.length < expect) return;
try { localStorage.setItem(arcCacheKey(key), JSON.stringify({ v: 4, t: Date.now(), n: items.length, d: items })); }
catch (e) { }
}
function clearArcCacheOld() {
try {
var site = arcSiteKey();
var dead = ['qb-arc-v1:' + site, 'qb-arc-v2:' + site, 'qb-arc-v3:' + site];
Object.keys(localStorage).forEach(function (k) {
if (dead.indexOf(k) >= 0) { localStorage.removeItem(k); return; }
if (/^qb-arc-v[123]:/.test(k) && k.indexOf(':' + site + ':') > 0) localStorage.removeItem(k);
});
} catch (e) { }
}
function fetchArchiveMonth(mo, signal) {
var hit = readArcCache(mo.key, mo.n);
if (hit) return Promise.resolve(hit);
function once() {
return fetch(mo.url, {
credentials: 'same-origin',
cache: 'no-cache',
signal: signal
}).then(function (r) {
if (!r.ok) throw new Error('HTTP ' + r.status);
return r.text();
}).then(function (h) {
var items = parseMonthPage(h, mo).items;
writeArcCache(mo.key, items, mo.n);
return items;
});
}
return once().catch(function (e) {
if (e && e.name === 'AbortError') throw e;
return once();
});
}
function arcQueue(max) {
var q = [], running = 0, ctl = null, dead = false;
function sig() {
if (!('AbortController' in window)) return undefined;
if (!ctl) ctl = new AbortController();
return ctl.signal;
}
function pump() {
while (!dead && running < max && q.length) {
var job = q.shift();
running += 1;
var fin = function () { running -= 1; pump(); };
Promise.resolve().then(function () { return job.fn(sig()); })
.then(job.ok, job.bad).then(fin, fin);
}
}
return {
push: function (fn, ok, bad) {
if (dead) { if (bad) bad({ name: 'AbortError' }); return; }
q.push({ fn: fn, ok: ok, bad: bad });
pump();
},
abort: function () {
dead = true;
q.length = 0;
if (ctl) { try { ctl.abort(); } catch (e) { } ctl = null; }
},
reset: function () { dead = false; ctl = null; },
busy: function () { return running > 0 || q.length > 0; }
};
}
function buildArchiveShell(box, months, curKey, batchSize, onBatch) {
var map = {}, lastY = 0, shown = 0;
var batch = Math.max(1, batchSize || 36);
var more = mk('div', 'qb-arc-more-wrap');
box.appendChild(more);
function addOne(mo) {
if (mo.y !== lastY) {
lastY = mo.y;
var yTotal = 0;
months.forEach(function (x) { if (x.y === mo.y) { yTotal += x.n; } });
var yh = mk('div', 'qb-arc-yhd');
yh.appendChild(mk('span', 'qb-arc-yname', String(mo.y)));
yh.appendChild(mk('span', 'qb-arc-ytotal', yTotal + ' 篇'));
box.insertBefore(yh, more);
}
var sec = mk('section', 'qb-arc-mo' + (mo.key === curKey ? ' qb-arc-cur' : ''));
sec.id = 'qb-arc-' + mo.key;
var hd = mk('div', 'qb-arc-mhd');
var name = mk('a', 'qb-arc-mname', mo.m + ' 月');
name.href = mo.url;
name.title = '打开 ' + mo.y + ' 年 ' + mo.m + ' 月的归档页';
hd.appendChild(name);
hd.appendChild(mk('span', 'qb-arc-mcount', mo.n + ' 篇'));
hd.appendChild(mk('span', 'qb-arc-mline'));
sec.appendChild(hd);
var ul = mk('ul', 'qb-arc-list');
ul.style.minHeight = (mo.n * 30 + 6) + 'px';
ul.appendChild(mk('li', 'qb-arc-tip qb-arc-pend', '· · ·'));
sec.appendChild(ul);
box.insertBefore(sec, more);
map[mo.key] = ul;
}
function syncMore() {
var rest = months.length - shown;
more.innerHTML = '';
if (rest <= 0) {
if (more.parentNode) more.parentNode.removeChild(more);
return;
}
var btn = mk('button', 'qb-arc-more');
btn.type = 'button';
btn.appendChild(document.createTextNode('加载更早的 ' + Math.min(batch, rest) + ' 个月'));
btn.appendChild(mk('span', 'qb-arc-more-n', '还剩 ' + rest + ' 个月'));
btn.addEventListener('click', function () {
var added = renderNext();
if (!added.length) return;
var first = document.getElementById('qb-arc-' + added[0]);
if (first) {
window.scrollTo({
top: first.getBoundingClientRect().top + window.pageYOffset - 84,
behavior: 'smooth'
});
}
});
more.appendChild(btn);
if (!more.parentNode) box.appendChild(more);
}
function renderNext() {
var end = Math.min(months.length, shown + batch);
var added = [];
for (var i = shown; i < end; i++) { addOne(months[i]); added.push(months[i].key); }
shown = end;
syncMore();
if (added.length && onBatch) onBatch(added);
return added;
}
return { map: map, add: renderNext };
}
function fillArchiveMonth(ul, mo, items) {
ul.innerHTML = '';
ul.style.minHeight = '';
if (!items || !items.length) {
var li0 = mk('li', 'qb-arc-tip');
var a0 = mk('a', 'qb-arc-jump', '打开该月 · ' + mo.n + ' 篇 ↗');
a0.href = mo.url;
li0.appendChild(a0);
ul.appendChild(li0);
return;
}
items.forEach(function (it) {
var li = mk('li', 'qb-arc-item');
var a = mk('a', 'qb-arc-link');
a.href = it.u;
a.title = it.d + (it.hm ? ' ' + it.hm : '') + ' · ' + it.t;
a.appendChild(mk('span', 'qb-arc-d', it.d.slice(5) + (it.hm ? ' ' + it.hm : '')));
a.appendChild(mk('span', 'qb-arc-t', it.t));
if (it.r) a.appendChild(mk('span', 'qb-arc-r', String(it.r)));
li.appendChild(a);
ul.appendChild(li);
});
if (mo.n && items.length < mo.n) {
var miss = mk('li', 'qb-arc-tip');
var am = mk('a', 'qb-arc-jump',
'另有 ' + (mo.n - items.length) + ' 篇未取到 · 打开该月 ↗');
am.href = mo.url;
miss.appendChild(am);
ul.appendChild(miss);
}
}
function renderArchiveIndex(panel, months, curKey, onJump) {
var total = 0, years = [];
months.forEach(function (mo) {
total += mo.n;
var y = years[years.length - 1];
if (!y || y.y !== mo.y) { y = { y: mo.y, ms: [] }; years.push(y); }
y.ms.push(mo);
});
var cnt = panel.querySelector('.qb-count');
if (cnt) cnt.textContent = total + ' 篇';
var wrap = mk('div', 'qb-arc-idx');
years.forEach(function (y) {
var row = mk('div', 'qb-arc-idx-row');
row.appendChild(mk('span', 'qb-arc-idx-y', String(y.y)));
var ms = mk('div', 'qb-arc-idx-ms');
y.ms.forEach(function (mo) {
var a = mk('a', 'qb-arc-idx-m' + (mo.key === curKey ? ' on' : ''));
a.href = '#qb-arc-' + mo.key;
a.setAttribute('data-t', 'qb-arc-' + mo.key);
a.setAttribute('data-key', mo.key);
a.title = mo.y + ' 年 ' + mo.m + ' 月 · ' + mo.n + ' 篇';
a.appendChild(document.createTextNode(mo.m + '月'));
a.appendChild(mk('i', 'qb-arc-idx-n', String(mo.n)));
ms.appendChild(a);
});
row.appendChild(ms);
wrap.appendChild(row);
});
panel.appendChild(wrap);
wrap.addEventListener('click', function (e) {
var a = e.target.closest ? e.target.closest('a') : null;
if (!a) return;
e.preventDefault();
[].forEach.call(wrap.querySelectorAll('.qb-arc-idx-m'), function (x) { x.classList.remove('on'); });
a.classList.add('on');
if (onJump) onJump(a.getAttribute('data-key'));
var t = document.getElementById(a.getAttribute('data-t'));
if (!t) return;
window.scrollTo({
top: t.getBoundingClientRect().top + window.pageYOffset - 72,
behavior: 'smooth'
});
history.replaceState(null, '', a.getAttribute('href'));
});
}
function normalizeArchiveUrl(months) {
var latest = months && months[0];
if (!latest) return;
try {
var u = new URL(latest.url, location.href);
u.search = '?view=all';
u.hash = '';
if (u.pathname + u.search !== location.pathname + location.search) {
history.replaceState(null, '', u.pathname + u.search);
}
} catch (e) { }
var site = (document.querySelector('.qb-brand-text') || {}).textContent || '';
site = site.replace(/\s+/g, ' ').trim();
if (site) document.title = '全部归档 - ' + site;
}
var ARC_WAITING = 0;
function retryFullArchive(left) {
if (!CFG.archive || CFG.archiveMode === 'off') return false;
if (!left || document.querySelector('.qb-archive')) return false;
if (!/\/p\/archive\/\d{4}\/\d{1,2}/.test(location.pathname)) return false;
if (readArchiveMonths().length < 2) return false;
if (!document.querySelector('#mainContent .entrylist')) return false;
[].forEach.call(left.querySelectorAll('.qb-panel'), function (p) {
if (p.parentNode) p.parentNode.removeChild(p);
});
buildFullArchive(left);
return !!document.querySelector('.qb-archive');
}
function waitArchiveReady(left) {
if (ARC_WAITING) return 'wait';
ARC_WAITING = 1;
if (!left.querySelector('.qb-panel')) {
var ph = makePanel('全部归档', '读取中');
ph.appendChild(mk('div', 'qb-arc-wait', '正在读取月份索引…'));
left.insertBefore(ph, left.firstChild);
}
var tries = 0, timer = null, mo = null;
function isReady() {
return !!(document.querySelector('#mainContent .entrylist') && readArchiveMonths().length >= 2);
}
function stop() {
if (timer) { clearInterval(timer); timer = null; }
if (mo) { mo.disconnect(); mo = null; }
ARC_WAITING = 0;
}
function done() {
if (document.querySelector('.qb-archive')) { stop(); return true; }
if (!isReady()) return false;
stop();
retryFullArchive(left);
syncArchiveNav();
return true;
}
if ('MutationObserver' in window) {
mo = new MutationObserver(function () { done(); });
mo.observe(document.documentElement, { childList: true, subtree: true });
}
timer = setInterval(function () {
tries += 1;
if (done()) return;
if (tries >= 60) {
stop();
if (document.querySelector('.qb-archive')) return;
[].forEach.call(left.querySelectorAll('.qb-panel'), function (p) {
if (p.parentNode) p.parentNode.removeChild(p);
});
buildPostList(left);
}
}, 200);
return 'wait';
}
function buildFullArchive(left) {
if (!/\/p\/archive\/\d{4}\/\d{1,2}/.test(location.pathname)) return false;
if (!CFG.archive || CFG.archiveMode === 'off') return false;
if (document.querySelector('.qb-archive')) return true;
var entry = document.querySelector('#mainContent .entrylist');
var months = readArchiveMonths();
if (!entry || !months.length) return waitArchiveReady(left);
if (months.length < 2) return false;
var curKey = months[0].key;
var total = 0;
months.forEach(function (mo) { total += mo.n; });
var staleWait = left.querySelector('.qb-arc-wait');
if (staleWait) {
var stalePanel = staleWait.closest ? staleWait.closest('.qb-panel') : null;
(stalePanel || staleWait).parentNode.removeChild(stalePanel || staleWait);
}
var panel = makePanel('全部归档', total + ' 篇');
left.insertBefore(panel, left.firstChild);
var maxMonths = parseInt(CFG.archiveMaxMonths, 10);
if (!(maxMonths > 0)) maxMonths = 36;
maxMonths = Math.min(maxMonths, months.length);
var conc = parseInt(CFG.archiveConcurrency, 10);
if (!(conc > 0)) conc = 3;
conc = Math.min(conc, 6);
var box = mk('div', 'qb-archive');
var hd = mk('div', 'qb-arc-hd');
hd.appendChild(mk('span', 'qb-arc-title', '全部归档'));
hd.appendChild(mk('span', 'qb-arc-meta',
total + ' 篇 · ' + months.length + ' 个月' +
(maxMonths < months.length ? '（首批展开最近 ' + maxMonths + ' 个，更早的可继续加载）' : '') + ' · ' +
months[months.length - 1].key + ' → ' + months[0].key));
box.appendChild(hd);
var bodyBox = mk('div', 'qb-arc-body');
box.appendChild(bodyBox);
entry.parentNode.insertBefore(box, entry);
entry.style.display = 'none';
var byKey = {}, ord = {}, state = {};
months.forEach(function (mo, i) {
byKey[mo.key] = mo;
ord[mo.key] = i;
});
var queue = arcQueue(conc);
var stuck = {};
function loadMonth(key) {
var mo = byKey[key];
if (!mo || state[key]) return false;
state[key] = 'load';
var ul = map[key];
if (ul) { ul.innerHTML = ''; ul.appendChild(mk('li', 'qb-arc-tip', '加载中…')); }
queue.push(function (signal) { return fetchArchiveMonth(mo, signal); }, function (items) {
state[key] = 'ok';
fillArchiveMonth(ul, mo, items);
}, function (err) {
if (err && err.name === 'AbortError') {
delete state[key];
stuck[key] = 1;
if (ul) {
ul.innerHTML = '';
ul.style.minHeight = (mo.n * 30 + 6) + 'px';
ul.appendChild(mk('li', 'qb-arc-tip qb-arc-pend', '· · ·'));
}
return;
}
delete state[key];
fillArchiveMonth(ul, mo, null);
});
return true;
}
var io = null;
if (CFG.archiveMode !== 'full' && 'IntersectionObserver' in window) {
var near = {}, nearT = 0, BATCH = 3;
function pumpNear() {
nearT = 0;
var keys = Object.keys(near).filter(function (k) { return !state[k]; });
if (!keys.length) return;
keys.sort(function (a, b) { return ord[a] - ord[b]; });
keys.slice(0, BATCH).forEach(function (k) { delete near[k]; loadMonth(k); });
}
function schedulePump() {
if (nearT) clearTimeout(nearT);
nearT = setTimeout(pumpNear, 90);
}
io = new IntersectionObserver(function (ents) {
ents.forEach(function (en) {
var k = en.target.getAttribute('data-arc-key');
if (!k) return;
if (en.isIntersecting) near[k] = 1;
else delete near[k];
});
schedulePump();
}, { rootMargin: '250px 0px' });
onScroll(function () {
for (var k in near) { schedulePump(); return; }
}, 'archive');
}
function observeBatch(added) {
added.forEach(function (key) {
var sec = document.getElementById('qb-arc-' + key);
if (sec && io) {
sec.setAttribute('data-arc-key', key);
io.observe(sec);
} else if (!io) {
loadMonth(key);
}
});
}
var shell = buildArchiveShell(bodyBox, months, curKey, maxMonths, observeBatch);
var map = shell.map;
shell.add();
function ensureShown(key) {
var guard = 0;
while (!document.getElementById('qb-arc-' + key) && guard++ < 400) {
if (!shell.add().length) break;
}
loadMonth(key);
}
window.addEventListener('pagehide', function () { queue.abort(); });
window.addEventListener('pageshow', function (e) {
if (!e.persisted) return;
queue.reset();
Object.keys(stuck).forEach(function (k) { delete stuck[k]; loadMonth(k); });
});
renderArchiveIndex(panel, months, curKey, ensureShown);
clearArcCacheOld();
normalizeArchiveUrl(months);
return true;
}
function syncArchiveNav() {
var link = document.querySelector('.qb-nav a[href*="/p/archive/"]');
if (!link) return;
var months = readArchiveMonths();
if (!months.length) return;
link.href = months[0].url;
if (location.pathname.indexOf('/p/archive/') > -1) link.classList.add('on');
}
function dropLoading() {
var l = document.getElementById('loading');
if (!l) return;
l.style.transition = 'opacity .3s';
l.style.opacity = '0';
setTimeout(function () {
if (l.parentNode) l.parentNode.removeChild(l);
}, 350);
}
function syncSide(left) {
splitDayGroups();
if (CFG.pager) enhancePager();
moveSideWidgets();
watchSideColumn();
renderNotice();
safe('fold', initNoticeFold);
safe('msearch', attachDrawerSearch);
retryFullArchive(left);
syncArchiveNav();
}
function sideReady() {
return !!(document.getElementById('main') &&
document.getElementById('mainContent') &&
document.getElementById('leftcontentcontainer'));
}
function leftBox() {
var box = document.getElementById('qb-left');
if (box) return box;
var main = document.getElementById('main');
if (!main) return null;
box = mk('div', 'qb-left');
box.id = 'qb-left';
var mc = document.getElementById('mainContent');
if (mc && mc.parentNode === main) main.insertBefore(box, mc);
else main.insertBefore(box, main.firstChild);
return box;
}
var unlocked = false;
var gateHold = true;
var HAS_PERF = !!(window.performance && window.performance.now);
var nowMs = HAS_PERF ? function () { return window.performance.now(); }
: function () { return Date.now(); };
var SETTLE_T0 = null;
var SETTLE_MAX_MS = 1200;
var GATE_ABS_MAX_MS = 1500;
var CSS_WAIT_MS = 3200;
function cssReady() {
var c = window.__qbCss;
return !c || c.state !== 0;
}
function unlock(force) {
if (unlocked || !document.documentElement) return;
if (gateHold && !force) return;
unlocked = true;
var de = document.documentElement;
if (de.className.indexOf('qb-arc-page') >= 0 && !document.querySelector('.qb-archive')) {
de.className = de.className.replace(/\s*qb-arc-page\b/, '');
}
if (de.classList) de.classList.add('qb-ready');
else de.className += ' qb-ready';
}
var SBB_QUIET = 900, SBB_CAP = 2000, sbShown = false, sbT0 = 0, sbLast = -1, sbChange = 0;
function showSb() {
if (sbShown || !document.documentElement) return;
sbShown = true;
var de = document.documentElement;
if (de.classList) de.classList.add('qb-sb');
else de.className += ' qb-sb';
}
function armSb() {
if (sbShown) return;
var t = nowMs();
if (!sbT0) { sbT0 = t; sbChange = t; }
var de = document.documentElement;
if (!de) return;
var h = de.scrollHeight;
if (h !== sbLast) { sbLast = h; sbChange = t; }
if (t - sbChange >= SBB_QUIET || t - sbT0 >= SBB_CAP) { showSb(); return; }
setTimeout(armSb, 100);
}
try {
if (document.documentElement) armSb();
else document.addEventListener('DOMContentLoaded', armSb);
var sbEvts = ['wheel', 'touchstart', 'keydown', 'mousedown'];
for (var sbi = 0; sbi < sbEvts.length; sbi++) {
window.addEventListener(sbEvts[sbi], showSb, { passive: true, once: true });
}
} catch (e) { qbFail('sb', e); }
var leftDone = false;
function buildLeft() {
if (leftDone) return true;
var left = leftBox();
if (!left) return false;
var body = document.getElementById('cnblogs_post_body');
if (body) {
if (body.querySelectorAll('h1, h2, h3, h4').length < 2 &&
document.readyState === 'loading') return false;
if (buildToc(body, left)) { leftDone = true; return true; }
}
if (CFG.archive && buildFullArchive(left)) { leftDone = true; return true; }
if (buildPostList(left)) { leftDone = true; return true; }
return false;
}
function settle(left, n) {
var ok = false;
try { ok = sideReady() && buildLeft(); } catch (e) { qbFail('settle.structure', e); }
if (ok) safe('settle.side', function () { syncSide(left); });
var now = nowMs();
if (SETTLE_T0 == null) SETTLE_T0 = now;
var deadline = SETTLE_T0 + SETTLE_MAX_MS;
if (HAS_PERF) deadline = Math.min(deadline, GATE_ABS_MAX_MS);
var timedOut = now >= deadline;
var de = document.documentElement;
var readyToShow = ok || n >= 12 || document.readyState !== 'loading';
var arcBox = document.querySelector('.qb-archive');
var arcPending = de.className.indexOf('qb-arc-page') >= 0 &&
(!arcBox || !arcBox.querySelector('li:not(.qb-arc-tip)'));
var col = document.getElementById('blog-sidecolumn');
var colPending = !col || !col.children.length;
var vtNav = !!window.__qbVTnav;
if (!timedOut && ((arcPending && !vtNav && n < 60) ||
(colPending && !vtNav && n < 30) ||
(TAXO.pending && n < 54))) {
requestAnimationFrame(function () { settle(left, n + 1); });
return;
}
if (!cssReady() && now < CSS_WAIT_MS) {
requestAnimationFrame(function () { settle(left, n + 1); });
return;
}
if (readyToShow || timedOut) {
gateHold = false;
unlock(timedOut);
return;
}
requestAnimationFrame(function () { settle(left, n + 1); });
}
var QERR = window.__QB_ERR__ || (window.__QB_ERR__ = []);
function qbFail(name, e) {
if (QERR.indexOf(name) < 0) QERR.push(name);
try { console.warn('[qb] ' + name + ' 初始化失败（已跳过，页面照常放行）', e); } catch (_) {}
}
function safe(name, fn) {
try { return fn(); } catch (e) { qbFail(name, e); return undefined; }
}
function cleanHeadSlot() {
var box = document.getElementById('page_begin_html');
if (!box) return;
var n = 0;
for (var i = box.childNodes.length - 1; i >= 0; i--) {
var k = box.childNodes[i];
if (k.nodeType !== 3) continue;
var t = (k.textContent || '').trim();
if (!t) continue;
if (!/[\w\u00c0-\uffff]/.test(t)) {
box.removeChild(k);
n++;
}
}
if (n) window.__qbHeadJunk = (window.__qbHeadJunk || 0) + n;
}
function boot() {
safe('store.gc', gcStore);
safe('headslot', cleanHeadSlot);
window.addEventListener('load', function () { safe('headslot', cleanHeadSlot); });
safe('nav', hoistNav);
safe('h1', ensurePageH1);
safe('split', splitDayGroups);
if (CFG.pager) safe('pager', enhancePager);
safe('left', buildLeft);
var left = document.getElementById('qb-left');
safe('side', function () { syncSide(left); });
if (CFG.code) safe('code', enhanceCode);
safe('tables', enhanceTables);
safe('markdown', enhanceMarkdown);
safe('post', enhancePost);
safe('lazy', lazyImages);
safe('taxo', initTaxonomy);
safe('mtoc', initMobileToc);
safe('mark', markNav);
safe('mmenu', initMobileMenu);
safe('favicon', initFavicon);
safe('dark', initDarkMode);
safe('theme', initTheme);
safe('credit', initCredit);
safe('comments', initCommentTheme);
if (CFG.backToTop) safe('top', createBackToTop);
safe('resume', initResume);
try {
settle(left, 0);
} catch (e) {
qbFail('settle', e);
gateHold = false;
unlock(true);
}
var tries = 0;
var timer = setInterval(function () {
tries += 1;
safe('side.tick', function () { syncSide(left); });
if (tries > 12) clearInterval(timer);
}, 500);
safe('loading', dropLoading);
}
if (document.body) safe('nav.parse', renderNav);
safe('dark.parse', function () { syncDarkClass(darkPref()); });
safe('theme.parse', function () { applyTheme(themePref()); });
if (CFG.gate === false) { gateHold = false; unlock(); }
window.__QB_READY__ = true;
var booted = false;
function bootOnce() {
if (booted) return true;
if (!document.getElementById('mainContent')) return false;
if (document.readyState === 'loading' && !sideReady()) return false;
booted = true;
try {
boot();
} catch (e) {
qbFail('boot', e);
gateHold = false;
unlock(true);
}
return true;
}
if (!bootOnce()) {
var mo = new MutationObserver(function () {
if (bootOnce()) mo.disconnect();
});
mo.observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('DOMContentLoaded', function () {
if (bootOnce()) mo.disconnect();
});
setTimeout(function () { bootOnce(); mo.disconnect(); }, 1000);
}
document.addEventListener('DOMContentLoaded', function () {
if (!booted) return;
if (!leftDone) safe('dcl.left', buildLeft);
safe('dcl.tables', enhanceTables);
safe('dcl.markdown', enhanceMarkdown);
safe('dcl.post', enhancePost);
safe('dcl.lazy', lazyImages);
safe('dcl.taxo', initTaxonomy);
safe('dcl.credit', initCredit);
safe('dcl.mtoc', initMobileToc);
safe('dcl.mmenu', initMobileMenu);
var lc = document.getElementById('qb-left');
safe('dcl.side', function () { syncSide(lc); });
try {
settle(lc, 12);
} catch (e) {
qbFail('dcl.settle', e);
gateHold = false;
unlock(true);
}
});
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', function () {
try { ensurePageH1(); } catch (e) { qbFail('h1.dcl', e); }
});
} else {
try { ensurePageH1(); } catch (e) { qbFail('h1.dcl', e); }
}
if (document.readyState === 'loading') {
document.addEventListener('DOMContentLoaded', function () { bootOnce(); });
} else {
bootOnce();
}
window.addEventListener('load', function () { bootOnce(); });
function gateFuse() {
if (cssReady() || nowMs() > CSS_WAIT_MS + 400) { unlock(true); return; }
setTimeout(gateFuse, 150);
}
setTimeout(gateFuse, 1200);
})();
