# -*- coding: utf-8 -*-
"""生成「v7 全托管」的后台粘贴包 —— 后台只需贴两个字段，产物就两份，版本号自动跟随源码。

用法
    python _dev-tools/gen-deploy.py                 输出到 dist/paste（随仓库分发）
    python _dev-tools/gen-deploy.py --out D:/x      指定输出目录
    python _dev-tools/gen-deploy.py --check         只比对，不写盘
    python _dev-tools/gen-deploy.py --pin <ref>     钉版：按 tag/提交重算 sha384，写入 pin.json
    python _dev-tools/gen-deploy.py --no-pin        不生成钉版（默认 pin.json 在就一并生成）
    python _dev-tools/gen-deploy.py --ref v7.66       定版：显式指定本次要打的确定版 tag
    python _dev-tools/gen-deploy.py --follow-master   逃生开关：链接跟随 @master（非正式分发）

产物（全托管 = 后台只填 CSS 与页首两个字段，页脚与公告保持空白；**不需要上传任何文件**）
    落点遵循一条规矩（作者 2026-11-18）：**paste 目录只放要粘贴的文件**，别的一律挪开。
    dist/paste/样式.min.css       = 「页面定制 CSS 代码」字段（压缩成一行，3 KB）
    dist/paste/页首.html          = 「页首 HTML 代码」字段（通用版，发给别人用）：
                                    配置整块留空，脚本按当前站点推导品牌名与站内链接；
                                    js 从 jsDelivr 取，主源 cdn、备源 fastly，都钉在当前确定版 tag。
    dist/author/页首-我的站.html   = 同一套模板，但配置是作者本站的（品牌 / 头像 / 公告 / 菜单）。
                                    只有作者自己贴这一份，单独放 author/ 不进 paste，免得别人误贴。
    dist/paste/pin/              = 钉版那一套（样式 + 通用页首）：引用不可变 + SRI，
                                    按 _dev-tools/pin.json 记录重建；--pin <ref> 重新钉一份。
    dist/author/pin/页首-我的站.html = 钉版的作者自用页首（同上，归到 author/ 下）。
    dist/readable/样式-字段可读版.css = 同内容带注释，只用来读，不往后台贴。
    dist/fallback/样式-内联备份.css   = CDN 全挂或退回内联形态时贴的全量样式（54 KB）。
    页脚、公告两个字段留空即可，不再生成占位文件。

    为什么通用版不能共用作者那份配置：v7.26 之前只有一份，别人照 README 贴完，
    顶栏写着作者的名字、头像是作者的头像、菜单全指向作者博客 —— 那不叫装好了。

    --mode inline / hybrid 是备选形态，仍会生成四份（1-页首 / 2-页脚 / 3-公告 / 4-样式），
    分别落在 dist/paste/inline/ 与 dist/paste/hybrid/；两份都用通用配置。

设计说明
    这些文件是「给博客园后台复制粘贴用的拼装件」，不是主题源码：
    真源永远是 snippets/ + css/ + dist/document-theme.js。改源码后重跑本脚本即可，
    不要手改产物；版本号从 css/theme-v7.css 头部读，避免 ?v= 与产物对不上。

    加载方式的演进（别走回头路）：
      v7.2 用 document.write 在解析期同步插 <script src>，起因是博客园会把页首里的
        外部 <script src> 改写成 defer —— 不这么写，页面就是「先画裸页、再套样式」。
        v7.4 把样式改成 <link>（阻塞渲染），脚本仍用 write，并在脚本里用
        MutationObserver 盯着解析进度，#main 一出现就初始化。
      v7.41 去掉 document.write：顶栏改为静态 HTML 写进字段，样式改为静态 <link>，
        脚本改为 createElement 插入（仍带缓存键）。三个理由：
          ① write 一出现就打断预加载扫描器，后面所有资源的发现都被推迟；
          ② 页面源码里看不到标签本身 —— HTML 校验器、以及「这个字段到底在干什么」
             都读不出来；
          ③ 博客园本来就会给外部 <script src> 加 defer，write 换来的「解析期同步」
             名不副实。真正的首帧保证是 CSS 字段里的闸门
             （html:not(.qb-ready) body{opacity:0}），它跟加载方式无关。
        代价：脚本从「解析期同步」变成「异步、晚几十到几百毫秒」。顶栏与样式都在
        静态 HTML 里，闸门挡到脚本 boot 完再放行，观感仍是「一次性出现」。
"""

import argparse
import base64
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = os.path.join(ROOT, 'css/theme-v7.css')
SNIP = os.path.join(ROOT, 'snippets')
DEFAULT_OUT = os.path.join(ROOT, 'dist', 'paste')

# 全托管模式的落点（作者 2026-11-18 的要求：paste 目录只放「要粘贴的文件」）：
#   paste/    样式.min.css、页首.html            ← 通用版，发给别人就贴这两份
#   author/   页首-我的站.html（作者自用，带本站品牌/头像/公告/菜单）   ← 不进 paste，防误贴
#   readable/ 样式-字段可读版.css   ← 带注释，想读懂这个字段在干什么时看（内容与 min 等价）
#   fallback/ 样式-内联备份.css      ← 应急回滚 / 内联模式要贴的全量样式（54 KB）
AUTHOR_SUBDIR = 'author'
HOSTED_LAYOUT = {
    '样式.css': ('readable', '样式-字段可读版.css'),
    '样式-内联备份.css': ('fallback', '样式-内联备份.css'),
    '页首-我的站.html': (AUTHOR_SUBDIR, '页首-我的站.html'),
}

# 合并版在博客园文件空间的直链。换账号 / 换文件名时改这一行。
# v7.34 起不再当备源：那份文件是手工上传的，发版后很容易停在旧包（实测 v7.32 发布当天
# 该地址仍是上一版），兜底下来会和刚贴的 CSS 版本错配。留作应急手工回滚用。
BUNDLE_URL = 'https://blog-static.cnblogs.com/files/blogs/477677/document-theme.js'
# GitHub 仓库镜像（jsDelivr），页首优先取它。定版只要 push + 打 tag，不必再登后台传文件；
# 中间版本只 bump / push master，锚点沿用上一个确定版 tag。
#
# v7.36：锚点从 @latest（最新 tag）改成 @master（分支）。
#   起因是作者 2026-11-18 的要求：「不用每次都打 tag，大版本的时候才打」。@latest 的语义是
#   「最新 tag」，不打 tag 就永远停在旧版 —— 所以这两件事只能二选一：
#     · @latest + 每次发版打 tag（v7.28~v7.35 的做法，tag 列表成了一本流水账）
#     · @master + 大版本才打 tag（当时选了这个）
#   当时不敢用分支引用的两个理由，后来都堵上了（历史，留着别再走回头路）：
#     ① gcore 会把分支引用缓存两周、且 purge 清不掉 —— gcore 已不用（v7.36 起备源换
#        fastly.jsdelivr.net）。实测 @master 在 cdn / fastly 上都立刻拿到当前 HEAD，
#        且 purge 返回 providers {"CF":true,"FY":true}，两条链路都清得动。
#     ② 浏览器侧 max-age=604800（7 天）—— 跟 @latest 完全一样，靠页首运行时拼的
#        缓存键打散。v7.39~v7.42 拼的是「到小时的时间戳」，等于每小时作废一次这 7 天；
#        v7.43 起改成拼「内容版本」（?v=7.43），只在发版时变，读者靠一次 ~0.3 KB 的
#        版本探测（dist/v.json）换代。见 LOADER_FOLLOW 上方那段账。
#   tag 从此只当里程碑：够得上一个版本节点（v8.0、大改版）时才打；平时 push 就是发布。
#
# v7.66：反转回「钉确定版 tag」（作者 2026-11-27 要求）。上面那条规则和现实越走越远：
#   v7.35 之后一个 tag 都没打、Releases 也是空的，README 却还让人「看 Releases 查新版」，
#   照文档去找必然扑空；更要紧的是 @master 让作者每 push 一次就改动所有线上站，没有发布
#   窗口、没有回滚点，误提交当场生效（v7.63 巨型箭头、v7.64 灰屏都吃过版本错位的亏）。
#   现在的规则：
#     · 只有「确定版」才打 tag（一批改动最终收敛、验证通过后 git tag <版本号>）。中间的
#       版本号照常 bump、照常 push master，但不打 tag —— 所以「不必每个版本都打」。
#     · 链接锚点默认取 git 里**最近一个确定版 tag**（latest_release_tag()，自动推导，
#       不手写数字）：中间版本重建产物时锚点不变，master 怎么推都不影响已发布线上版本。
#       定版时 --ref <新tag> 显式切一次。
#     · MIRROR / FALLBACK / CSS_M / CSS_F / VJSON 五个地址全部钉 @<锚点>，不再用 @master。
#       tag 是不可变路径：作者之后往 master 推多少东西，已发布线上版本的字节都不变。
#     · 升级是显式动作：打新 tag + 重新生成页首 + 重贴「页首 HTML 代码」字段。
#     · --follow-master 是逃生开关：显式生成 @master 链接，给 fork 用户 / 想自动跟随主线的人。
#       用它的产物不作为正式分发提交，bump --check 会判为不一致。
#   代价（必须认）：v7.30 起「装一次、字段永远不用再动」的卖点到此为止 —— 每升一版要重贴
#   页首字段；dist/v.json 也钉在同一 tag 上、恒等于 BOOT，版本探测实际停用（保留代码是为了
#   --follow-master 形态仍能用）。换来的是「已发布版本不会被作者后续 push 改掉」。
#
# 历史（记着别再走回头路）：
#   · v7.30 之前把某个具体 tag 钉进页首，于是每发一版都得重贴页首，与「装一次就不用再管」
#     的初衷相反（作者 2026-11-17 指出）；v7.30 改成 @latest + 当天日期参数。
#   · v7.34 主源从 gcore 换成 cdn，只因可清除性：gcore 会缓存「@latest 解析出的版本」12 小时，
#     而 purge.jsdelivr.net 只覆盖 CF / FY，gcore 不在名单里 —— 发版后 cdn 已是新版、gcore 还
#     停在两版前，换全新查询串也绕不过（它缓存的是解析结果，不是 URL）。
#   · v7.39 把日期参数细到小时（「一天发两版不生效」）；v7.43 又收回来 —— 时间不是版本号，
#     按小时换键的代价是全部读者每小时重下 41 KB（作者 2026-11-26 指出）。
MIRROR_REPO = 'https://cdn.jsdelivr.net/gh/zsy0216/cnblogs-document-theme'
MIRROR_BACKUP = MIRROR_REPO.replace('//cdn.jsdelivr.net', '//fastly.jsdelivr.net')


def mirror_url(anchor):
    """镜像地址：钉在 anchor（最近确定版 tag；--follow-master 时为 master）。
    ?v= 缓存键仍由页首在运行时拼上，见 LOADER_FOLLOW。"""
    return '%s@%s/dist/document-theme.js' % (MIRROR_REPO, anchor)


def css_url(anchor):
    """样式外链：与 js 同一个 anchor，换节点就是备源。"""
    return '%s@%s/css/theme-v7.min.css' % (MIRROR_REPO, anchor)


def ver_json_url(anchor):
    """版本探针：与 js/css 同一个 anchor。钉 tag 时它恒等于 BOOT（探测不会换键），
    保留这段代码是为了 --follow-master 形态仍能自动换代。"""
    return '%s@%s/dist/v.json' % (MIRROR_REPO, anchor)


# v7.84：主源从 jsDelivr 换成博客园自己的静态空间（files.cnblogs.com → 301 到
#   blog-static.cnblogs.com，直连后者省一跳）。理由全是实测：
#   · 2026-12-12 同一网络下 jsDelivr 拉 document-theme.js：4.2s / 12.6s / 19.2s 三次，
#     而 blog-static 是 0.35s / 0.36s / 0.71s，且 MIME 正确（text/javascript, ACAO:*）。
#   · 代价一：Cache-Control 给 90 天，所以文件名必须带版本（-v7.84），否则换代永远拿旧的。
#   · 代价二：对 Referer 只放行 *.cnblogs.com（example.com 实测 403，空 Referer 放行），
#     绑自定义域名的博客会 403 —— 所以 jsDelivr 不能删，降为备源（onerror 切过去）。
#   文件名带版本还有个好处：URL 本身不可变，<link rel=preload> 的地址能和加载器
#   原样对上，不需要再用 ?v= 当缓存键（q() 里对带版本的地址直接跳过）。
SELF_HOST = 'https://blog-static.cnblogs.com/files/blogs/477677'


def self_js(ver):
    """自托管脚本：一次发版一个文件，天然不可变，躲开 90 天强缓存。"""
    return '%s/document-theme-%s.js' % (SELF_HOST, ver)


def self_css(ver):
    """自托管样式：同上。"""
    return '%s/theme-%s.min.css' % (SELF_HOST, ver)


def latest_release_tag():
    """最近一个「确定版 tag」—— 链接锚点的单一真源，直接从 git 推导，不手写数字。

    v7.66：这是「不必每个版本都打 tag」能成立的关键。中间版本照常 bump / push master，
    但只要没打新 tag，这里就一直返回上一个确定版，产物链接不变、线上字节不变。
    找不到 vN.N 形式的 tag 时返回 None，由 main() 决定是否报错。
    """
    import subprocess
    try:
        out = subprocess.check_output(
            ['git', 'tag', '--list', 'v[0-9]*', '--sort=-version:refname'],
            cwd=ROOT, stderr=subprocess.PIPE).decode('utf-8', 'replace').strip()
    except Exception:                                            # noqa: BLE001
        return None
    tags = [x.strip() for x in out.splitlines() if re.match(r'^v\d+\.\d+$', x.strip())]
    return tags[0] if tags else None


def ver_json(ver):
    """探针的内容。真源仍是 css/theme-v7.css 头部那一行 —— 这里只是把它抄成 JSON。"""
    return '{\n  "v": "%s"\n}\n' % ver.lstrip('v')


# v7.31：样式从「内联进 CSS 字段」改成「外链 + 字段只留闸门」。
#
# 上一版的账：js 跟 @latest 走了，但 54KB 样式仍内联在「页面定制 CSS 代码」字段里，
# 于是每次改样式（形态、间距、配色）还是要回后台重贴一次 —— 用户 2026-11-17 追问
# 「每次改版本都要重新贴页首，不就违背更新不再粘贴配置的初衷了吗」，指的正是这个半拉子。
# 现在字段只剩 ~450 字节，样式与脚本都不再需要人碰。
#
# 为什么可以这样改（上一版不敢改的两个理由，逐条消解）：
#   ① 「CSS 挂了连闸门都没有，整站裸奔」→ 闸门留在字段里，外链只负责正文样式。
#      外链失败时页面是「白屏 1.5 秒后放出博客园原样」，不会裸奔到不可用；
#   ② 「首帧会先白一帧再变暗」→ 闸门让 body 全程 opacity:0，首绘前本就是空白，
#      那一眼白由字段里的 prefers-color-scheme 兜（暗色系统直接给 #0d1117 底）。
#   ③ 「CDN 挂掉没有兜底样式」→ document-theme.js 里本来就内嵌了完整样式，且已能
#      识别外链是否成功（见 gen-bundle.py 的 inject）；外链失败它会自己注入一份。
#
# 代价：样式晚一个 RTT 到位。闸门把它藏在白屏期里，与脚本同一时刻开始下载（并行），
# 实测可见时刻不变（见 CHANGELOG v7.31 的实测记录）。
ICON_URL = ('https://images.cnblogs.com/cnblogs_com/blogs/477677/galleries/1560097/'
            't_261107101943_blog-icon.jpeg')

TOKEN = re.compile(r'流苏主题\s+(v\d+\.\d+)')

# 归档页标记。三种形态都要，因为「原生按月列表先露脸、再被时间线替换」这件事
# 跟加载方式无关：原生列表 633ms 就渲染完，时间线 884ms 才建好，中间那一下就是闪。
# 页首里做一次路径判断、给 <html> 挂个类，CSS 的 html.qb-arc-page 规则据此先藏起
# 原生列表；脚本建好时间线后接管，若最终没建成（只有一个月）则在 unlock 时解类。
# 不碰 DOM、不引资源，纯字符串判断，放在页首最前面。
ARC_FLAG = '''<script>
/* 归档页标记：见 CSS 里 html.qb-arc-page 一节 */
if (/\\/(?:p\\/)?archive\\/\\d{4}\\/\\d{1,2}/.test(location.pathname)) {
  document.documentElement.className += ' qb-arc-page';
}
</script>
'''

# 首帧闸门：写进 CSS 字段的最前面。
#
# 位置很关键，这一条踩了整整一轮：
#   放页首字段（body 内 10.9KB 处）→ body 从 5KB 处就开始解析，闸门生效前浏览器
#   已经画了一帧「博客园原生皮肤、无顶栏」的画面，实测 293ms 那一帧 op=1 —— 就是闪。
#   放 CSS 字段（博客园编译成 head 里的 custom.css）→ 阻塞渲染，首绘前就生效，
#   实测第一帧起 op 一直是 0，直到结构齐才放开。
#
# 为什么不能放在 CSS 源文件里再由脚本注入：托管形态下 CSS 是脚本注入的，
# 脚本晚到 = 闸门晚到，那之前照样画了一整页。必须在 head 里、随 HTML 首字节生效。
#
# 兜底 1.5 秒：脚本 404 / 被拦 / 禁 JS 都不会永远白屏（脚本自己在 1.2 秒强制放行）。
# 「页面定制 CSS 代码」字段 = 首帧闸门 +（内联模式下额外的）完整主题样式。
#
# v7.31 起，全托管形态里这个字段只放闸门（约 450 字节），完整样式改由页首外链。
# 之前坚持「必须是完整样式」的理由是首帧观感，但那个前提已经被闸门本身化解：
# body 全程 opacity:0，首帧本来就是空白，不存在「骨架 → 完整样式」的换装；
# 样式晚到只是让空白期稍长，而它和脚本是并行下载的，可见时刻由更慢的脚本决定。
#
# 为什么只贴一次就够：
#   字段里没有样式了，改配色、改卡片、改布局都只动仓库里的 css —— 用户零操作。
#
# html{--qb-field:1|2} 是给 js 的标记：
#   1 = 完整样式在字段里（内联/混合版）→ 跳过注入；
#   2 = 字段只有闸门，样式在外链 → 外链死了才注入内嵌那份（见 gen-bundle.py）。
FIELD_MARK = 'html{--qb-field:1}\n'


def field_css(css):
    """「页面定制 CSS 代码」字段的内容：标记 + 完整主题样式。

    只给零闪版 / 混合版用 —— 那两种形态本来就要求样式内联。
    """
    return FIELD_MARK + css + '\n'


FIELD_MARK_LINK = 'html{--qb-field:2}\n'


def min_css(src):
    """把字段 CSS 压成一行。口径与 gen-min.py 相同：括号内原样保留
    （calc(...) 里的空格、rgba(...) 里的逗号都不能动）。

    为什么单独出一份压缩版（v7.35）：
      字段内容不到 5 KB，压缩只省 2.5 KB，性能上无所谓 —— 真正的理由是「贴进去以后
      后台编辑器里是三百行中文注释 + 缩进」，作者 2026-11-18 直接问「粘贴的 css 没有压缩」。
      压缩版去掉注释、收成一行，视觉上就是一段 CSS；解释性文字在 README / 开发指南里。
    """
    body = re.sub(r'/\*[\s\S]*?\*/', '', src)
    body = body.replace('\r', ' ').replace('\n', ' ').replace('\t', ' ')
    parts = re.split(r'(\([^\)]*\))', body)     # 括号内原样保留
    out = []
    for part in parts:
        if part.startswith('(') and part.endswith(')'):
            out.append(part)
        else:
            part = re.sub(r'\s+', ' ', part)
            part = re.sub(r'\s*([{};:,>~+])\s*', r'\1', part)
            out.append(part)
    body = ''.join(out).strip()
    body = body.replace(';}', '}')                                  # 块尾分号
    body = re.sub(r'(?<![\w#.])0\.(\d+)', r'.\1', body)             # 0.5 -> .5
    body = re.sub(r'(?<![\w.])0px\b', '0', body)                    # 0px -> 0
    return body


def field_css_external(url):
    """全托管形态的「页面定制 CSS 代码」字段：首帧必需的那一段（约 5.0 KB）。

    --qb-field:2 是给脚本的暗号：字段里只有这段，正文样式在外链那儿；
    gen-bundle.py 见到 2 会去看外链死没死，死了才自己注入内嵌的那份。

    为什么不能只剩「body 透明」这一条（v7.31 的失误，v7.32 修）：
      这三段必须早于「新页首绘」生效，放进外链就晚了 ——
      ① @view-transition 晚于首绘 = 跨页过渡整段失效，退回白屏硬切；
      ② 外链未到时 .qb-nav 高度是 0，还带着博客园默认 body margin 8px，
         首帧是「贴在 8px 处的一条线」，落地后才弹回 0 并撑到 59px；
      ③ 藏 body 会让跨页过渡拍到一张空白快照，顶栏同样消失。
      三件事叠加，观感就是用户说的「切页时导航栏跟着跳」。
      代价是本字段从 649 B 涨到 ~5.0 KB（顶栏骨架占了绝大部分，见下面 ①），
      且这几段几乎永不随版本变化。
    """
    return FIELD_MARK_LINK + '''/* 流苏主题 · 样式外链模式（v7.31 起）
   完整样式由页首从 __CSS__ 加载，改配色/布局不需要再回来贴这个字段。
   本字段只保留「必须早于首绘生效」的几段：底色 + 布局零点 + 顶栏骨架、闸门、跨页过渡。
   样式或脚本挂了，1.5 秒纯 CSS 兜底放行，不会白屏。 */
html { background: #fff }
@media (prefers-color-scheme: dark) {
    html { background: #0d1117 }
}
/* 手动选暗色、系统却是浅色时，上面两条都不命中：首帧整屏白底、只有顶栏是暗的，
   要等外链样式到了才变暗 —— 读者看到的就是「闪一下白」。按类补一条，值与
   css/theme-v7.css 的 --bg 一致。反向同理：手动选浅色 + 系统暗色时，@media 那条
   会给深底，用 .qb-light 压回白。两条特异性都是 0,1,1，高于上面的 0,0,1。 */
html.qb-dark, body.qb-dark { background: #0d1117 }
html.qb-light, body.qb-light { background: #fff }

/* 滚动条常驻（与 css/theme-v7.css 同一条，这里必须多一份）。
   右栏那叠卡是博客园 XHR 异步填的，落地瞬间页面从不满一屏涨到两屏；滚动条一出现，
   可用宽度少 17px，顶栏、正文、右栏一起横移一下。写在外链里就晚了一步 —— 外链到达
   之前读者已经看过一屏「没有滚动条」的布局。钉在字段里，首帧就是终态宽度。 */
@media (min-width: 1024px) {
    html { overflow-y: scroll; scrollbar-gutter: stable }
    /* 加载期滑块全透明（v7.80，与 css/theme-v7.css 同一条，这里也必须多一份）。
       槽位常驻之后新页一提交就会画滚动条，而那一刻文档高度还没定：实测一篇文章页
       1.3 秒内 900 → 2889 → 3602 → 3978 → 4202 → 4745，滑块被重画 8 次
       （146px → 几乎消失 → 167 → 140 → … → 83），右边缘就是「一闪一闪」。
       宽度没变，闪的只是滑块，所以别让它在高度定稿前出镜：footer 脚本按
       「高度安静 900ms / 用户开滚 / 2s 兜底」加 .qb-sb，显形时一次画成最终长度。 */
    html:not(.qb-sb) { scrollbar-color: transparent transparent }
}

/* ① 布局零点 + 顶栏。数值与 css/theme-v7.css 的同名规则一致；
      写在这里是为了让首帧的顶栏就已经长成最终样子 —— 跨页过渡会拿
      「新页首绘那一帧」的顶栏去做 morph，晚一帧就是「顶栏跳一下」。 */
html, body { margin: 0 !important; padding: 0 !important }
.qb-nav {
    position: sticky;
    top: 0;
    z-index: 999;
    min-height: 58px;
    background: #fff;
    border-bottom: 1px solid #ecedf0
}
/* 暗色靠 html.qb-dark，类由页首的预判脚本在本样式之后立刻加上（见页首第 2 段）。
   不在这里用 prefers-color-scheme：那会跟「手动选浅色 / 配置里 dark:'off'」打架，
   且媒体查询一旦命中就再也压不住（同特异性下它排在后面）。 */
html.qb-dark .qb-nav,
body.qb-dark .qb-nav { background: #161b22; border-bottom-color: #30363d }

.qb-nav-inner {
    max-width: 1320px;
    margin: 0 auto;
    height: 58px;
    padding: 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box
}
.qb-brand {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    flex: 0 0 auto;
    font-size: 17px;
    font-weight: 700;
    color: #1f2329;
    letter-spacing: .01em;
    white-space: nowrap;
    text-decoration: none
}
.qb-logo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    flex: 0 0 30px
}
.qb-logo svg { width: 100%; height: 100%; display: block }
.qb-logo img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    border-radius: 6px;
    box-shadow: 0 0 0 1px rgba(15, 23, 42, .08)
}
.qb-logo .qb-logo-dot { fill: #ff5f3d }
.qb-links { display: flex; align-items: center; gap: 4px }
.qb-links a {
    font-size: 14px;
    font-weight: 500;
    color: #3f4753;
    padding: 6px 12px;
    border-radius: 8px;
    white-space: nowrap;
    text-decoration: none
}
/* v7.81：选中项底色必须首帧就在。
   主题 CSS（qb-theme-css）是脚本注入的 —— 它在首绘之后才把 href 指到 CDN，
   所以 .qb-links a.on 这条规则一直要到 1.5s 后才生效：期间 nav 上有 .on 类、
   却没有底色，等 CSS 到了才「补」上。切页时旧页是有底色的快照、新页快照没有，
   换页瞬间底色先消失再淡入，就是「切下一页时首页底色闪一下」。
   这里补一份同样的规则（--accent-soft 有 var 兜底，运行时换强调色仍然跟手：
   主题 CSS 在文档里位置更靠后，同权重时它赢）。 */
.qb-links a.on {
    background: var(--accent-soft, rgba(208, 92, 232, .10));
    color: var(--accent-deep, #b843d0);
    font-weight: 600
}
html.qb-dark .qb-links a.on {
    background: var(--accent-soft, rgba(56, 139, 253, .15));
    color: var(--accent-deep, #58a6ff)
}
.qb-actions { display: flex; align-items: center; gap: 2px; flex: 0 0 auto }
.qb-theme { position: relative; display: flex; align-items: center; flex: 0 0 auto }
.qb-theme-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: #3f4753;
    cursor: pointer
}
.qb-theme-btn svg { width: 18px; height: 18px; display: block }
#qb-dark-toggle,
.qb-dark-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: #3f4753;
    font: inherit;
    font-size: 16px;
    text-decoration: none;
    cursor: pointer
}
/* 键盘焦点环：此处用默认强调色 #d05ce8 兜底（本字段读不到 LS_CONFIG.accent）；
   主样式表到达后由 var(--accent) 那条覆盖。 */
#qb-dark-toggle:focus-visible,
.qb-dark-btn:focus-visible { outline: 2px solid #d05ce8; outline-offset: 2px }
html.qb-dark .qb-brand { color: #e6edf3 }
html.qb-dark .qb-links a,
html.qb-dark #qb-dark-toggle,
html.qb-dark .qb-theme-btn { color: #c9d1d9 }
html.qb-dark .qb-logo img { box-shadow: 0 0 0 1px rgba(255, 255, 255, .14) }
html.qb-dark .qb-logo .qb-logo-dot { fill: #ff7a5c }

@media screen and (max-width: 860px) {
    .qb-nav { min-height: 52px }
    .qb-nav-inner { padding: 0 14px; height: 52px; gap: 10px }
    .qb-brand { gap: 7px; font-size: 15px }
    .qb-logo { width: 24px; height: 24px; flex: 0 0 24px }
    .qb-links {
        flex: 1 1 auto;
        min-width: 0;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none
    }
    .qb-links::-webkit-scrollbar { display: none }
}

/* ② 闸门：只藏博客园原生容器，不藏 body。
      藏 body 会让跨页过渡拍到空白快照，顶栏跟着消失。 */
html:not(.qb-ready) #home,
html:not(.qb-ready) #top_nav {
    opacity: 0;
    animation: qb-unlock 0s linear 1.5s forwards
}
@keyframes qb-unlock { to { opacity: 1 } }

/* 外链样式还在路上：把兜底往后推。
   1.5 秒那条的前提是「脚本整包挂了，没人会来放行」；但如果脚本到了、样式慢
   （CDN 抖一下），1.5 秒一到就是放出一张没样式化的页面，样式落地时整页换装
   —— 读者看到的那一下就是闪。页首脚本会盯着外链样式，就位或判定失败时摘掉
   这个类，兜底立刻回到 1.5 秒的语义；掏不掉（脚本没跑）就还是 1.5 秒。
   3.4 秒与 __qbCss 的轮询上限 3 秒对齐（多 400ms 余量），两个数必须一起改。 */
html.qb-css-wait:not(.qb-ready) #home,
html.qb-css-wait:not(.qb-ready) #top_nav {
    animation-delay: 3.4s
}

/* ③ 跨页过渡：切页时顶栏原地不动，整页只让旧页多停 140ms（v7.79）。
      必须写在 render-blocking 的样式里、且早于新页首绘 —— 外链做不到。
      新页快照抓的时刻正文还在闸门后，是一张空页 —— 所以让它始终 transparent，
      不给它出镜机会；换页结束浏览器直接把已加载的新页换上来。 */
@view-transition { navigation: auto; }
.qb-nav { view-transition-name: qb-nav; }
::view-transition-group(qb-nav) { animation-duration: .18s; }
::view-transition-old(qb-nav) { animation: none; opacity: 1; }
::view-transition-new(qb-nav) { animation: none; opacity: 0; }
::view-transition-old(root) { animation: none; opacity: 1; }
::view-transition-new(root) { animation: none; opacity: 0; }
::view-transition-group(root) { animation-duration: .14s; }
@media (prefers-reduced-motion: reduce) {
    ::view-transition-group(*),
    ::view-transition-old(*),
    ::view-transition-new(*) { animation-duration: 0s !important }
}
'''.replace('__CSS__', url)


# 顶栏不再由脚本生成（v7.41）：通用版与作者版都写成静态 HTML，见 nav_static_html()。
# 上一版通用版用 NAV_RUNTIME 在解析期 document.write 拼顶栏 —— 结构对，但页面源码里
# 看不到顶栏本身，HTML 校验器与预加载扫描器都读不到，且 write 会打断预加载扫描器。
# 现在两版都是「静态 HTML + 紧跟一段只补运行时值的脚本」。


LOGO_MARK_SVG = (
    '<svg width="30" height="30" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">'
    '<g fill="none" stroke="currentColor" stroke-width="7.4" stroke-linecap="round">'
    '<path d="M9.8 9.8 L22.2 22.2"/><path d="M22.2 9.8 L9.8 22.2"/></g>'
    '<circle class="qb-logo-dot" cx="4.9" cy="27.1" r="3.1"/></svg>')

PALETTE_SVG = (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
    'stroke-width="1.9" stroke-linejoin="round">'
    '<path d="M12 3.4c3.5 3.7 6.1 6.7 6.1 9.9a6.1 6.1 0 0 1-12.2 0c0-3.2 2.6-6.2 6.1-9.9z"/>'
    '<path d="M9.3 13.4a2.7 2.7 0 0 0 2.7 2.7" stroke-linecap="round"/></svg>')

# 静态顶栏后面紧跟的补齐脚本：只补「构建时不可能知道」的值。
#   作者版：链接里的 {ym}、暗色图标；
#   通用版：品牌名（构建时不知道是谁的站）、首页 / 归档 / 分类 / 标签 / RSS 的绝对地址。
# 顶栏结构本身在 HTML 里，本段是同步内联脚本，执行于首绘之前，看不到占位值。
NAV_FIXUP = '''<script>
(function () {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var d = new Date(), ym = d.getFullYear() + '/' + (d.getMonth() + 1);
  var RESERVED = { p: 1, categories: 1, tag: 1, rss: 1, archive: 1, admin: 1, sitemap: 1 };
  var seg = String(location.pathname || '/').split('/').filter(Boolean);
  var APP = (seg.length && !RESERVED[String(seg[0]).toLowerCase()]) ? seg[0] : '';
  var HOME = location.origin + '/' + (APP ? APP + '/' : '');
  var MAP = {
    home: HOME,
    archive: HOME + 'p/archive/' + ym,
    categories: HOME + 'categories',
    tag: HOME + 'tag',
    rss: HOME + 'rss'
  };
  /* 与 document-theme.js 的 resolveHref 同一口径：{ym} 不补零 */
  function href(h) {
    return String(h == null ? '' : h).replace(/\\{(ym|y|m)\\}/g, function (_, k) {
      if (k === 'y') return String(d.getFullYear());
      if (k === 'm') return String(d.getMonth() + 1);
      return d.getFullYear() + '/' + (d.getMonth() + 1);
    });
  }

  /* 通用版的站内链接在 HTML 里是占位，这里换成当前站的绝对地址 */
  var as = document.querySelectorAll('a[data-qb-href]');
  for (var i = 0; i < as.length; i++) {
    var h = MAP[as[i].getAttribute('data-qb-href')];
    if (h) as[i].setAttribute('href', h);
  }
  /* 作者版：归档地址里留着 {ym} */
  var bs = document.querySelectorAll('.qb-nav a[href*="{ym}"]');
  for (var j = 0; j < bs.length; j++) {
    bs[j].setAttribute('href', bs[j].getAttribute('href').replace('{ym}', ym));
  }

  var n = (window.LS_CONFIG || window.QB_CONFIG || {}).nav || {};

  /* 配置里给了 nav.links 就按它重建菜单。静态 HTML 只能写默认那几条（构建时
     不知道别人配了什么），不在这里对齐的话，脚本到达时会看到菜单整体换一套。 */
  if (n.links instanceof Array) {
    var box = document.querySelector('.qb-nav .qb-links');
    if (box) {
      var buf = '';
      for (var k = 0; k < n.links.length; k++) {
        var it = n.links[k];
        if (!it) continue;
        var txt = it.t || it.text;
        if (!txt) continue;
        buf += '<a' + (it.on ? ' class="on" data-qb-on="1"' : '') + ' href="' + esc(href(it.h || it.href || '#')) + '"'
             + ((it.b || it.blank) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(txt) + '</a>';
      }
      box.innerHTML = buf;
    }
  }

  var bt = document.querySelector('.qb-brand-text[data-qb-brand]');
  if (bt) {
    /* 通用版品牌名留空（构建时不知道是谁的站），用标题里的博客名补；
       标题也取不到就退回路径里的账号段，至少不留一条空字。 */
    if (!bt.textContent) {
      var p = String(document.title || '').split(' - ').map(function (s) { return s.trim(); });
      while (p.length && /^博客园$/.test(p[p.length - 1])) p.pop();
      bt.textContent = p.length ? p[p.length - 1] : (APP ? decodeURIComponent(APP) : '');
    }
    /* 配置里写了 nav.brand 而静态 HTML 是空的，同样在这里对齐 */
    if (n.brand && bt.textContent !== n.brand) bt.textContent = n.brand;
  }

  /* 静态 HTML 里是默认的十字标记；配置给了头像就换成头像，免得首帧闪一下。
     最终形态由 document-theme.js 的 renderNav() 重建，这里只让首帧与配置一致。 */
  if (n.logo) {
    var lg = document.querySelector('.qb-nav .qb-logo');
    if (lg && !lg.querySelector('img')) {
      lg.innerHTML = '<img src="' + String(n.logo).replace(/"/g, '&quot;')
                   + '" alt="" width="30" height="30">';
      lg.removeAttribute('aria-hidden');
    }
  }
  if (n.dark === false) {
    var dk = document.getElementById('qb-dark-toggle');
    if (dk && dk.parentNode) dk.parentNode.removeChild(dk);
  }
  if (n.mark === false && !n.logo) {
    var mk = document.querySelector('.qb-nav .qb-logo[aria-hidden]');
    if (mk && mk.parentNode) mk.parentNode.removeChild(mk);
  }

  /* 首帧高亮（v7.81）：选中项原来只在页脚 bundle 的 markNav() 里加。
     新页首绘时顶栏还没有选中底色，bundle 到达后（实测 168ms）才补上 ——
     跨页视图过渡的两张快照对不上：旧页有底色、新页没有，换页瞬间底色先消失再出现，
     用户看到的就是「切下一页时首页底色闪一下」。.on 还顺手把字重改成 600，
     晚加还会让菜单宽度差 1~2px 抖一下，一并解决。

     这一段紧跟静态 HTML 同步执行、早于首绘，新页快照一开始就是最终形态。
     判据与 document-theme.js 的 markNav 同口径：去掉 query/hash、去掉尾部斜杠后比对；
     归档页地址跟「归档」链接对不上（链接指向最新月），按现有的 syncArchiveNav 补一条。 */
  var marks = document.querySelectorAll('.qb-nav .qb-links a');
  if (marks.length) {
    var here = location.href.replace(/[?#].*$/, '').replace(/\\/$/, '');
    var hit = false;
    for (var q = 0; q < marks.length; q++) {
      var raw = marks[q].getAttribute('href');
      if (!raw || raw === '#' || raw.charAt(0) === '#') continue;
      var t = marks[q].href.replace(/[?#].*$/, '').replace(/\\/$/, '');
      if (t === here) { marks[q].classList.add('on'); hit = true; }
      else if (!marks[q].hasAttribute('data-qb-on')) marks[q].classList.remove('on');
    }
    if (!hit && location.pathname.indexOf('/p/archive/') > -1) {
      for (var w = 0; w < marks.length; w++) {
        if (marks[w].getAttribute('href').indexOf('/p/archive/') > -1) {
          marks[w].classList.add('on');
          break;
        }
      }
    }
  }

  /* 首帧状态：静态 HTML 只能写 aria-pressed="false"，而上面那段「首帧暗色」可能已经
     给 <html> 挂上了 qb-dark。这里按类把语义补正，读屏才不会先念一遍「未按下」再纠正。
     放在这一段（而不是等 document-theme.js）是有意的：jsDelivr 两个源全挂时，
     本段仍然执行，开关的状态语义照样是对的。 */
  var dkBt = document.getElementById('qb-dark-toggle');
  if (dkBt) {
    var dkOn = document.documentElement.classList.contains('qb-dark');
    if (dkBt.tagName === 'BUTTON') dkBt.setAttribute('aria-pressed', dkOn ? 'true' : 'false');
    var dkIc = document.getElementById('qb-dark-icon');
    if (dkIc && dkOn) dkIc.textContent = '☀️';
  }
})();
</script>'''


def parse_nav_block(cfg):
    """从配置块文本里取出 nav 的 brand / home / logo / links。

    只解析本项目自己维护的模板（格式固定），不是通用 JS 解析器；
    取不到就返回 None —— 通用版的 nav 整段被注释掉了，走的就是这条。
    """
    m = re.search(r"nav:\s*\{(.*?)\n  \},", cfg, re.S)
    if not m:
        return None
    body = m.group(1)

    def one(key):
        mm = re.search(r"\b%s:\s*'([^']*)'" % key, body)
        return mm.group(1) if mm else ''

    links = []
    for lm in re.finditer(r"\{\s*t:\s*'([^']*)'\s*,\s*h:\s*'([^']*)'([^}]*)\}", body):
        links.append((lm.group(1), lm.group(2), 'b:' in lm.group(3)))
    brand, home, logo = one('brand'), one('home'), one('logo')
    if not (brand or home or links):
        return None
    return {'brand': brand, 'home': home, 'logo': logo, 'links': links}


def nav_static_html(nav=None):
    """页首里的顶栏 HTML —— 直接写进字段，不由脚本生成。

    为什么必须是静态 HTML：跨页视图过渡的快照取的是「新页首绘那一帧」的画面。
    用脚本（哪怕 document.write）生成，首绘都可能落在「节点已建、内容还没填」的缝里，
    过渡拍到的那一下就是一条空条 —— 观感即「切页时顶栏跳一下」。静态写在字段里，
    解析器在首绘之前就已经把它变成 DOM 了。

    nav=None 是通用版：品牌名留空、站内链接用 data-qb-href 占位，由紧跟的 NAV_FIXUP
    按当前站点补全 —— 构建时不知道别人把主题装在哪个站，但结构可以先落地。
    """
    def e(v):
        return (str(v).replace('&', '&amp;').replace('<', '&lt;')
                .replace('>', '&gt;').replace('"', '&quot;'))

    auto = nav is None
    # 选中项底色内联下发（v7.81）：主题样式是外链（custom.css / 注入的 CDN 文件），
    # 首绘那一刻常常还没解析到 .qb-links a.on —— 于是新页顶栏「有 .on 类、没底色」，
    # 等样式到了才补，切页时就是「首页底色先消失再淡入」。
    # 把这条规则随 HTML 一起发，解析即生效，不依赖任何网络；--accent-soft 用 var 兜底，
    # 运行时换强调色照样跟手（变量一变，var() 立刻重算）。
    out = ['<style>.qb-links a.on{background:var(--accent-soft,rgba(208,92,232,.10));'
           'color:var(--accent-deep,#b843d0);font-weight:600}'
           'html.qb-dark .qb-links a.on{background:var(--accent-soft,rgba(56,139,253,.15));'
           'color:var(--accent-deep,#58a6ff)}</style>',
           '<div class="qb-nav" id="qb-nav" data-qb-pre="1"><div class="qb-nav-inner">']

    # 品牌区：通用版 href 先给站根（fixup 会换成当前博客的绝对地址）
    out.append('<a class="qb-brand" href="%s"%s>'
               % ('/' if auto else e(nav['home'] or '/'),
                  ' data-qb-href="home"' if auto else ''))
    if auto or not nav['logo']:
        out.append('<span class="qb-logo" aria-hidden="true">%s</span>' % LOGO_MARK_SVG)
    else:
        out.append('<span class="qb-logo"><img src="%s" alt="%s" width="30" height="30" /></span>'
                   % (e(nav['logo']), e(nav['brand'])))
    if auto:
        out.append('<span class="qb-brand-text" data-qb-brand="1"></span>')
    elif nav['brand']:
        out.append('<span class="qb-brand-text">%s</span>' % e(nav['brand']))
    out.append('</a>')

    # 菜单：通用版固定 5 项（与运行时默认值一致），地址交给 fixup
    if auto:
        links = [('首页', 'home', False), ('归档', 'archive', False),
                 ('分类', 'categories', False), ('标签', 'tag', False),
                 ('RSS', 'rss', True)]
        out.append('<nav class="qb-links">')
        for t, k, b in links:
            out.append('<a href="/" data-qb-href="%s"%s>%s</a>'
                       % (k, ' target="_blank" rel="noopener"' if b else '', t))
        out.append('</nav>')
    elif nav['links']:
        out.append('<nav class="qb-links">')
        for t, h, b in nav['links']:
            out.append('<a href="%s"%s>%s</a>'
                       % (e(h), ' target="_blank" rel="noopener"' if b else '', e(t)))
        out.append('</nav>')

    out.append('<div class="qb-actions">')
    out.append('<div class="qb-theme"><button type="button" class="qb-theme-btn" id="qb-theme-toggle"'
               ' title="主题色" aria-label="切换主题色" aria-haspopup="true" aria-expanded="false">%s</button></div>'
               % PALETTE_SVG)
    # 真按钮 + aria-pressed（v7.52）：静态 HTML 写不了「当前状态」，初值一律 false，
    # 紧跟的 NAV_FIXUP 会按 <html> 上有没有 qb-dark 补正 —— 它在本段之后同步执行，
    # 早于首绘，读屏不会念错。aria-label 固定为「切换暗色模式」：名称不随状态变，
    # 状态交给 aria-pressed，否则「切到浅色 + 已按下」会自相矛盾。
    out.append('<button type="button" class="qb-dark-btn" id="qb-dark-toggle"'
               ' aria-pressed="false" aria-label="切换暗色模式" title="切换暗色模式">'
               '<i id="qb-dark-icon" aria-hidden="true">🌙</i></button>')
    out.append('</div></div></div>\n\n')
    out.append(NAV_FIXUP)
    return ''.join(out)


CFG_AUTHOR = '''/* ===== 配置区：整个主题只有这一处要改，改完保存就生效 =====
   ① 每个键都可以删。删光会按「当前站点」自动生成：首页 / 归档（当月）/ 分类 / 标签 / RSS，
      品牌名取页面标题里的博客名，公告取后台「公告」字段原文。
   ② 只写想改的键即可：nav、notice 逐项覆盖，links 整体替换。
   ③ 字段速查
      基础  accent 强调色 | dark 'auto'|'on'|'off' | backToTop | pager | archive | archiveTtl | gate
      代码块 code { lineNumbers 行号, copy 复制按钮 }，写 code: false 整块关掉
      顶栏  nav { brand 博客名, home 首页, logo 头像图, mark 十字标记, dark 暗色按钮,
                  links [{ t 文字, h 地址, b 1=新窗口, on 1=强制高亮 }] }
      公告  notice { show 是否显示, title 标题, html 正文（支持 HTML，留空则用后台公告字段）,
                  text false=只要名片不要正文, avatar 名片头像, name 名片名字,
                  signs 签名轮播（字符串数组）
                  后三项留空即自动推导，见下方注释 }
      分类条 catbar { show 是否显示, mode 'auto'|'pick', list 分类名数组（顺序即显示顺序）,
                      hide 想藏掉的分类名, count 是否带篇数, all 是否要「全部」, max 最多几个 }
             不写 = 全自动（抓到几个分类就显示几个）；只想去掉个别分类用 hide；
             只显示固定几个用 mode:'pick' + list，超出的自动补「更多 ›」指向分类页。
   ④ 地址里的 {ym} 会展开成当前年月（归档必须带年月，根路径实测 404），不用每月手改。
   ⑤ 换成自己的站：改 nav.home 与 links 里的域名即可。 */
window.LS_CONFIG = {
  /* 下面两项默认就够用，所以留成注释而不是写死值。
     原因：本对象里的键会盖掉旧名 window.QB_CONFIG 的同名键 ——
     写死 accent: '' 就等于把 QB_CONFIG 里设的强调色整个吞掉。
     要用时去掉行首的两个斜杠即可。 */
  // accent: '#3b82f6',
  // code: { lineNumbers: false, copy: false },

  /* 顶栏导航 */
  nav: {
    brand: 'Ep流苏',
    home: 'https://www.cnblogs.com/zhangshuaiyin/',
    logo: 'https://images.cnblogs.com/cnblogs_com/blogs/477677/galleries/1560097/t_261107102128_QQ%E5%9B%BE%E7%89%8720201122102348.jpg',
    links: [
      { t: '首页', h: 'https://www.cnblogs.com/zhangshuaiyin/' },
      { t: '归档', h: 'https://www.cnblogs.com/zhangshuaiyin/p/archive/{ym}' },
      { t: '分类', h: 'https://www.cnblogs.com/zhangshuaiyin/categories' },
      { t: '标签', h: 'https://www.cnblogs.com/zhangshuaiyin/tag' },
      { t: '留言', h: 'https://msg.cnblogs.com/send/Ep%E6%B5%81%E8%8B%8F' },
      { t: 'GitHub', h: 'https://github.com/zsy0216', b: 1 },
      { t: 'RSS', h: 'https://www.cnblogs.com/zhangshuaiyin/rss', b: 1 },
      { t: '主页', h: 'https://home.cnblogs.com/u/zhangshuaiyin' },
      { t: '管理', h: 'https://i.cnblogs.com/settings/', b: 1 }
    ]
  },

  /* 公告（右栏第一张卡）：顶部是名片 —— 圆形头像、名字、一行会打的签名，正文在下面。
     avatar 是内嵌的 data URI（112px 方图，源文件 docs/images/avatar-112.jpg）：
     不经过图床也不经过 CDN，换头像只需重跑 _dev-tools/make-avatar.py 再重建产物。
     name 不写 —— 自动取页面里的博客昵称（#profile_block 那个链接的文字）。
     signs 是签名轮播（v7.73）：首屏静态显示第一句 → 停 3 秒 → 整句淡出 → 下一句逐字打；
     取消逐字回删，也不给省略号。单条 ≤ 30 字都放得下（超了先降字号 13→11.5，再超才两行）。
     只写一条就永远静态，连光标都不出现。
     text: false —— 只要名片，不要任何正文：不写 html、也不把后台「公告」字段搬过来。
     卡片里就上下居中的三样东西（头像 / 名字 / 签名），留白由 .qb-notice-bare 重分配；
     窄屏折叠块照建，不会因为「没正文」被判成空块而消失。
     title: false —— 连「公告」这两个字也不要，h3 整行藏掉，卡片从头像开始（v7.72）；
     v7.73 起窄屏折叠头在箭头左边补上博客名小字，不再是一个孤零零的箭头。 */
  notice: {
    show: true,
    title: false,
    text: false,
    avatar: '__NOTE_AVATAR__',
    signs: [
      '醉后不知天在水，满船清梦压星河',
      '应是天仙狂醉，乱把白云揉碎'
    ]
  }

  /* 列表页顶部的分类条：不写 = 全自动（站里有几个分类就显示几个，带篇数）。
     想自己挑就放开下面这行 —— 顺序即显示顺序，hide 优先级最高，
     max 超出的部分会自动补一个「更多 ›」指向分类页。 */
  // catbar: { mode: 'pick', list: ['后端', '计算机网络', '英语'], hide: ['随笔'], max: 6 }
};'''


# 通用配置块：给「别人装」用。全部留空，脚本按当前站点推导 —— 品牌名取博客名、
# 站内链接指向自己的站、公告用后台「公告」字段原文，不会带出作者的任何信息。
#
# 为什么不再把作者那套 nav/notice 塞进通用模板：v7.26 之前只有一份配置，别人照
# README 贴完，顶栏写着「Ep流苏」、头像和公告都是作者的、菜单全指向作者博客。
# 这不叫「装好了」，叫「把别人的站套在自己域名上」。
CFG_GENERIC = '''/* ===== 配置区：不改也能用，想更像自己的站再动 =====
   全部留空时，脚本按「当前站点」自动推导：
     · 顶栏品牌 = 页面标题里的博客名；
     · 首页 / 归档（当月）/ 分类 / 标签 / RSS 都指向你自己的博客；
     · 公告用博客园后台「公告」字段的原文，不内置任何人的文案。
   下面两块都是注释，需要哪块就把 // 去掉再改。完整字段表见仓库 README「配置项」。 */
window.LS_CONFIG = {
  /* ① 强调色：换一个 hex 就是另一套配色，暗色下会自动派生深/浅两档 */
  // accent: '#3b82f6',

  /* ② 顶栏菜单：links 是「整体替换」不是追加，写了就只显示你写的这几条。
        地址里 {ym} 会展开成当前年月（归档必须带年月，根路径实测 404）。 */
  // nav: {
  //   brand: '我的博客',
  //   home: 'https://www.cnblogs.com/你的博客名/',
  //   links: [
  //     { t: '首页', h: 'https://www.cnblogs.com/你的博客名/' },
  //     { t: '归档', h: 'https://www.cnblogs.com/你的博客名/p/archive/{ym}' },
  //     { t: 'GitHub', h: 'https://github.com/你的账号', b: 1 }
  //   ]
  // }

  /* ③ 列表页顶部的分类筛选条：默认全自动 —— 站里有几个分类就显示几个，带篇数。
        只想去掉个别分类：写 hide；只显示固定几个：mode:'pick' + list（顺序即显示顺序），
        剩下的自动补一个「更多 ›」指向分类页。 */
  // catbar: { mode: 'pick', list: ['后端', '计算机网络', '英语'], hide: ['随笔'], max: 6 }
};'''


# 作者版名片头像：把 docs/images/avatar-112.jpg 转成 data URI 内嵌进页首字段。
#
# 为什么不挂图床 / CDN：
#   · 头像只有 5 KB，同一张图内嵌后与版本锚点、图床防盗链、跨域全都无关，换头像只改一份文件；
#   · 走外链要多一次请求，还会拖慢首绘（名片头是右栏第一块，最怕等图）；
#   · 博客园图床的直链带尺寸前缀（t_ 那个），换了图还得改字段，等于每次换头像都重贴一遍。
# 代价：每个页面多 ~7 KB 的 base64（webp 不可再压，gzip 也压不动 JPEG 的 base64）。
#   实测 112px / q92 / progressive ≈ 5.4 KB 二进制 → 7.3 KB base64；对一篇 40 KB 的页面是 18%。
#   56px 的显示尺寸用 112px 图刚好 2x 屏清晰，再大就是浪费流量。
_NOTE_AVATAR = None


def note_avatar():
    """返回内嵌头像的 data URI；文件不在就直接报错，不要静默出一份没头像的页首。"""
    global _NOTE_AVATAR
    if _NOTE_AVATAR is None:
        p = os.path.join(ROOT, 'docs/images/avatar-112.jpg')
        if not os.path.exists(p):
            raise SystemExit('缺少名片头像：%s（用 _dev-tools/make-avatar.py 生成）' % p)
        with open(p, 'rb') as f:
            _NOTE_AVATAR = 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode('ascii')
    return _NOTE_AVATAR


# 跟随版加载段：URL 里拼「内容版本」缓存键（?v=7.66 这种）。v7.66 起默认钉确定版 tag，
#   也可用 --follow-master 跟随 @master；两种形态共用这一段，差别只在地址里的 ref。
#
# v7.43 改动：键从「到小时的时间戳」换成「内容版本」。为什么换（作者 2026-11-26 指出）：
#   jsDelivr 对同一 URL 给浏览器 7 天缓存，按小时换键 = 每小时把这 7 天作废一次。
#   实测产物 CSS 56890 B / JS 128519 B（压缩后 10.7 + 30.7 ≈ 41 KB），回访读者每过一个
#   钟点就要重下一遍全部资源 —— 弱网和手机流量最吃亏，而这样换来的只是「发版早点看到」。
#
# 代价与补偿：静态贴的字段不知道自己过期了，得有人告诉它 —— 所以加了 1 次 ~0.3 KB 的
# 版本探测（dist/v.json，与资源同源同 CDN，含在 preconnect 里）。探测是旁路的，不阻塞
# 首绘；探测到新版本只写 localStorage，**下一次打开页面**才换键。
# 为什么不在本页就换：本页的脚本已经执行完了，换不了；只换样式会变成「新 CSS 配旧 JS」，
# 比整页旧一个版本更难看。所以一个会话锁定一个键（sessionStorage），换键只在会话之间。
#
# v7.66：默认产物钉在确定版 tag 上，dist/v.json 也取自同一 tag、内容恒等于 BOOT —— 探测
#   永远认为「没有新版」，等于停用换键（这正是「已发布版本不被后续 push 改动」的一部分）。
#   代码保留不删，是为了 --follow-master 逃生形态仍能按下面这套自动换代。
LOADER_FOLLOW = '''<!-- 4) 样式与脚本：标签就是页首的原生写法，地址在这里补「内容版本」缓存键。
     为什么不用「到小时」的时间戳（v7.39~v7.42 的做法）：jsDelivr 对同一 URL 给浏览器
     7 天缓存，按小时换键等于每小时把这 7 天作废一次。实测 CSS 56890 B、JS 128519 B
     （压缩后约 41 KB），回访读者每过一个钟点就要重下一遍，弱网最吃亏。
     现在按内容版本换：?v=__BOOT__，只在发版时变。钉确定版 tag 时 dist/v.json 也钉在
     同一 tag、恒等于 BOOT，探测不会换键（等于停用；代码保留是为了 follow-master 逃生开关）；
     跟随 master 分支时探测到新版本只记下来，下一次进站才换键 —— 一次阅读里不会出现
     「新样式配旧脚本」。急着看就 Ctrl+F5（键只是缓存身份：钉 tag 时字节永远是那个
     tag 的快照，跟随分支时才是最新版）。
     钉 tag 形态下升级要重贴本字段（换 tag）；跟随形态下一次贴好就不用再动。
     · 样式 = 静态 <link>，href 先用 data: 占位（零请求），下面换成真地址；
     · 脚本 = createElement 插入。博客园会把页首里的外部 <script src> 改写成 defer，
       静态标签本来也等不到解析期同步；而写死一个 URL 就会被 7 天缓存钉住。
     为什么不再用 document.write：write 会打断预加载扫描器（它一出现，后面的资源
     发现全部推迟），而且页面源码里看不到标签本身。现在顶栏是纯静态 HTML、样式是
     静态 <link>、脚本是标准插入，首绘前的 DOM 就是它的最终形态。 -->
<!-- v7.84：作者自用那份的主源是本域静态空间时，先把连接热起来（通用版没有这一层）。
     预加载地址必须与下面加载器实际请求的地址逐字一致（带版本的文件名、无查询串），
     否则浏览器会把同一份文件下两次 —— 那比不预加载更慢。 -->
__PRE_HOST_LINKS__
<link rel="preload" as="script" href="__PRE_JS__" />
<link rel="preload" as="style" href="__PRE_CSS__" />
<link rel="stylesheet" id="qb-theme-css" href="data:text/css," />
<script>
(function () {
  var MIRROR = '__MIRROR__';
  var FALLBACK = '__FALLBACK__';
  var CSS_M = '__CSS_MIRROR__';
  var CSS_F = '__CSS_FALLBACK__';
  var VJSON = '__VER_JSON__';
  /* 装这段时的版本，只给「从来没有记录过版本」的那一次访问用（第一次进站）。
     之后都以探测到的版本为准，所以这个值过期不影响正确性。 */
  var BOOT = '__BOOT__';
  var K_VER = 'qb-asset-ver', K_SESS = 'qb-sess', K_CHK = 'qb-asset-chk';
  var KEY = 'qb-src-fail', TTL = 3600000, CHK_TTL = 3600000;
  var head = document.head || document.documentElement;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ss(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  /* 一个会话认一个键：探测到新版本也不在本会话里换（脚本已经跑完，换不了一半）。
     换键留给下一次进站 —— 那时样式和脚本一起是新的。 */
  var V = ss(K_SESS);
  if (!V) { V = ls(K_VER) || BOOT; sset(K_SESS, V); }

  /* 自托管地址的文件名自带版本，本身就是不可变地址：再拼 ?v= 只会让
     <link rel=preload> 的地址和实际请求对不上，同一份文件下两次。
     jsDelivr 那种「同一路径换查询串」的形态仍然需要 ?v= 当缓存键。
     判据用路径（/files/blogs/<id>/）而不是文件名 —— theme-v7.min.css 的 v7 是主版本。 */
  function q(u) { return u.indexOf('/files/blogs/') > -1 ? u : u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + V; }

  /* v7.67：先把 qb-css-wait 挂上，再谈加载。
     字段里那条 1.5s 兜底的前提是「脚本整包挂了」；脚本明明在、只是样式慢，
     1.5s 到点就会放出一张没样式化的页面，样式落地时整页换装 —— 那一下就是闪白。
     挂上这个类，兜底推到 3.4s，样式就位或判定失败时再摘（见 cssSettle）。
     这段尽量往前放：越早执行，越可能赶在首绘之前生效。 */
  var qbDe = document.documentElement;
  if (qbDe) {
    if (qbDe.classList) qbDe.classList.add('qb-css-wait');
    else qbDe.className += ' qb-css-wait';
  }

  /* 外链样式到没到 —— 页脚脚本的闸门要读 window.__qbCss.state。
     不挂 onload：占位那张 data: 样式表也会派发 load，分不清是谁的；直接读
     link.sheet.href，只有真样式表应用之后它才不是 data:。60ms 轮询一次，最多 3 秒。
     0 = 还在路上 / 1 = 就位 / 2 = 失败（两源都挂，或 3 秒没来）。 */
  window.__qbCss = { state: 0 };
  function cssSettle(v) {
    if (window.__qbCss.state) return;
    window.__qbCss.state = v;
    var de = document.documentElement;
    if (!de) return;
    if (de.classList) de.classList.remove('qb-css-wait');
    else de.className = de.className.replace(/\\s*qb-css-wait\\b/, '');
  }
  /* 「样式真的应用了」只有一种可信判据：样式表里那个哨兵变量的计算值。
     试过但不行的两条：
       · link.onload —— 占位那张 data: 样式表也会派发 load，分不清是谁的；
       · link.sheet.href / document.styleSheets —— 请求 abort 或 404 时 Chromium
         照样留着空表，href 也还是那个地址。实测两个源全挂都判成「已就位」，
         闸门照常放行，等于没加这一层。
     css/theme-v7.css 开头有一行 html{--qb-css:1}，只有它真的应用了才读得到 1。 */
  function cssApplied() {
    try {
      var de = document.documentElement;
      if (!de || !window.getComputedStyle) return false;
      return getComputedStyle(de).getPropertyValue('--qb-css').replace(/\\s/g, '') === '1';
    } catch (e) { return false; }
  }
  function watchCss() {
    var t0 = Date.now();
    (function poll() {
      if (window.__qbCss.state) return;
      if (cssApplied()) { cssSettle(1); return; }
      if (window.__qbCssDead === 2) { cssSettle(2); return; }
      if (Date.now() - t0 > 3000) { cssSettle(2); return; }
      setTimeout(poll, 60);
    })();
  }

  /* 样式失败：__qbCssDead=1 表示主源挂了（已换备源）、=2 表示两个源都没成 */
  window.__qbCssDead = 0;
  window.__qbCssFail = function () {
    if (window.__qbCssDead) { window.__qbCssDead = 2; return; }
    window.__qbCssDead = 1;
    var n = document.createElement('link');
    n.rel = 'stylesheet';
    n.setAttribute('data-qb-css', '1');
    n.href = q(CSS_F);
    n.onerror = function () { window.__qbCssDead = 2; };
    head.appendChild(n);
  };
  var link = document.getElementById('qb-theme-css');
  if (link) {
    link.onerror = window.__qbCssFail;
    link.href = q(CSS_M);
  }
  watchCss();

  function recentlyFailed() {
    var t = +ls(KEY) || 0;
    return t > 0 && Date.now() - t < TTL;
  }

  /* 主源挂了：记下时间，1 小时内直接走备源，免得每次进站都等一遍超时。
     备源这一跳不挂 onerror —— 两个源都挂时会把彼此再触发一遍，无限加标签。 */
  window.__qbSrcFail = function () {
    lset(KEY, '' + Date.now());
    var e = document.createElement('script');
    e.src = q(FALLBACK);
    head.appendChild(e);
  };

  var dead = recentlyFailed();
  var s = document.createElement('script');
  s.src = q(dead ? FALLBACK : MIRROR);
  if (!dead) s.onerror = window.__qbSrcFail;
  head.appendChild(s);

  /* 版本探测（旁路，不阻塞首绘）：页面是静态贴的，不会知道自己过期了，得问一次。
     1 小时最多问一次（CHK_TTL）；命中就只写 localStorage，下一次进站才换键。
     失败（离线 / 被拦 / 仓库里没有 dist/v.json）什么都不做 —— 本页已经正常加载了。 */
  (function () {
    if (!window.fetch) return;
    if (Date.now() - (+ls(K_CHK) || 0) < CHK_TTL) return;
    lset(K_CHK, '' + Date.now());
    fetch(VJSON, { cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (j) {
      if (j && j.v && j.v !== V) lset(K_VER, j.v);
    }).then(null, function () {});
  })();
})();
</script>
'''


# 钉版（pin）的加载段：地址指向一个**不可变引用**（提交 SHA 或 tag），带 SRI。
#
# 为什么钉版与跟随版的加载段必须分开写：
#   · 跟随版（--follow-master）要拼「内容版本」缓存键，否则浏览器 7 天不换；钉版相反 —— 引用不可变，
#     URL 一个字符都不该变，变了反而丢掉缓存收益；
#   · 钉版必须带 integrity + crossorigin：SRI 只在 CORS 请求上校验，缺 crossorigin 时
#     integrity 会被忽略（Chrome 会直接拒绝跨域带 integrity 的请求）；
#   · <link> 的 onerror 只能用元素的 onerror 属性写 —— 静态标签在后面的脚本执行之前就
#     可能失败，事后挂 handler 会漏。所以函数定义放在 <link> 之前。
LOADER_PIN = '''<!-- 4) 样式与脚本：钉在 __PIN_LABEL__（提交 __PIN_SHA__）。
     两个地址都是不可变引用，所以不需要任何缓存键（版本就在路径里）；带 integrity，浏览器只应用 /
     执行哈希对得上的字节。行为上的代价写在这里，免得装完才发现：
       · 换版本要重贴「页首」与「页面定制 CSS 代码」两个字段（跟随版不用）；
       · CDN 若给出不一致的字节（被投毒、被替换、被中间层改写），资源会被拒绝执行，
         页面白 __PIN_GATE__ 秒后原样出现 —— 这是「宁可不显示，也不跑别人改过的代码」。 -->
<script>
/* 主源失败（含哈希不符）→ 换 fastly，同一版本、同一哈希，内容不一致照样不执行。
   函数定义必须在 <link> 之前，静态标签的 onerror 才调得到。 */
window.__qbCssDead = 0;
window.__qbCssFail = function () {
  if (window.__qbCssDead) { window.__qbCssDead = 2; return; }
  window.__qbCssDead = 1;
  var n = document.createElement('link');
  n.rel = 'stylesheet';
  n.integrity = '__PIN_CSS_SRI__';
  n.crossOrigin = 'anonymous';
  n.href = '__PIN_CSS_FALLBACK__';
  n.onerror = function () { window.__qbCssDead = 2; };
  (document.head || document.documentElement).appendChild(n);
};
/* 钉版不参与 v7.68 的「等样式」：这里的 <link> 是 head 里的静态标签，浏览器
   按 render-blocking 处理 —— 它没到位就不会首绘，天然没有「先画一张没样式的」
   问题。也因为它是钉死的不可变引用，可能停在没有 --qb-css 哨兵的旧版本上，
   套上哨兵轮询只会白等 3 秒。 */
</script>
<link rel="stylesheet" id="qb-theme-css"
      href="__PIN_CSS__"
      integrity="__PIN_CSS_SRI__" crossorigin="anonymous"
      onerror="window.__qbCssFail()" />
<script>
(function () {
  var head = document.head || document.documentElement;
  var KEY = 'qb-src-fail', TTL = 3600000;

  function recentlyFailed() {
    try {
      var t = +localStorage.getItem(KEY) || 0;
      return t > 0 && Date.now() - t < TTL;
    } catch (e) { return false; }
  }

  function load(url, retry) {
    var s = document.createElement('script');
    s.integrity = '__PIN_JS_SRI__';
    s.crossOrigin = 'anonymous';
    s.src = url;
    /* 备源这一跳不挂 onerror —— 两个源都挂时会把彼此再触发一遍，无限往 head 里加标签 */
    if (retry) s.onerror = function () {
      try { localStorage.setItem(KEY, Date.now()); } catch (e) {}
      load('__PIN_JS_FALLBACK__', false);
    };
    head.appendChild(s);
  }

  if (recentlyFailed()) load('__PIN_JS_FALLBACK__', false);
  else load('__PIN_JS__', true);
})();
</script>
'''


VT_COORD = '''<script>
/* 3) 跨页过渡的「换页那一瞬」（v7.79）—— 只做两件事，不参与绘制。

     CSS 字段里 @view-transition{navigation:auto} 在换页时会抓一张旧页、一张新页。
     新页那张**不可信**：抓的时刻正文还在闸门后面（opacity:0）、custom.css 也常没落，
     实测是一张纯白空页。`viewTransition.waitUntil()` 也挡不住它 —— 合成页挂 1200ms
     的 promise，过渡照样 200~350ms 走完（Chrome 158 有头/无头各测两次）。
     所以 CSS 那边干脆让新页快照始终 transparent（见「0.1 跨页过渡」），
     过渡只剩「旧页原地停 140ms」。

     这里负责两件事：
       ① 给闸门打招呼：换上来的是「已经在加载的新页」，正文必须尽快可见，
          否则 140ms 之后是一块空白（document-theme.js 里 settle() 会读这个标记，
          跳过右栏卡片与归档时间线这两项等待 —— 它们都不推正文）；
       ② 系统开了「减少动态效果」就把整条过渡取消，退化成普通跳转。

     为什么写在页首字段、不写进 document-theme.js：pagereveal 在 bundle 之前就发了
     （实测 reveal 200ms / 脚本首执 400ms+），那时再挂监听已经错过事件。 */
(function () {
  window.__qbVTnav = false;
  window.addEventListener('pagereveal', function (e) {
    var vt = e && e.viewTransition;
    if (!vt) return;                 /* 普通导航 / 不支持的浏览器：什么都不做 */
    window.__qbVTnav = true;
    var de = document.documentElement;
    if (de && de.classList) de.classList.add('qb-vt-nav');
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
          && typeof vt.skipTransition === 'function') vt.skipTransition();
    } catch (err) {}
  });
})();
</script>'''


HEAD_TOP = '''<!-- 流苏主题 __VER__ · 页首 HTML（__HDR__）
     __NOTE__ -->

__ARC__
__HEADLINKS__

<!-- 顶栏整条在这里一次性落地，不「先放空壳、再回填」：
     跨页视图过渡的快照取的是「新页首绘那一帧」，壳已解析、内容还没填的中间态
     一旦被拍进去，就是一条空条 —— 那正是「切页时顶栏跟着跳一下」的来源。 -->

<script>
// 1) 配置层 —— 本字段里唯一需要改的就是下面这一块
__CFG__
</script>

<script>
/* 2) 首帧暗色：把「手动选择 → 配置 → 系统偏好」的结论提前落到 <html> 上。
     顶栏的白条是「页面定制 CSS 代码」字段里画的，那里只认 html.qb-dark，
     等 document-theme.js 到达再判定的话，暗色用户会先看到一条白顶栏再变黑；
     切页时这一下尤其刺眼（跨页过渡会把两页的顶栏叠在一起比）。
     逻辑与 document-theme.js 的 darkPref() 完全一致，只是提前执行。

     v7.67：浅色也要落类（qb-light）。字段里有一条 @media (prefers-color-scheme:dark)
     给 html 铺深底，手动选浅色的读者在系统暗色下会先看到一片黑再变白 ——
     与「手动暗色 + 系统浅色闪白」是同一件事的两面，两条都得钉住。 */
(function () {
  try {
    var m = localStorage.getItem('qb-dark');
    var c = window.LS_CONFIG && window.LS_CONFIG.dark;
    var dark;
    if (m === '1') dark = true;
    else if (m === '0') dark = false;
    else if (c === 'on') dark = true;
    else if (c === 'off') dark = false;
    else dark = !!(window.matchMedia &&
                   window.matchMedia('(prefers-color-scheme: dark)').matches);
    var de = document.documentElement;
    if (de.classList) de.classList.add(dark ? 'qb-dark' : 'qb-light');
    else de.className += dark ? ' qb-dark' : ' qb-light';
  } catch (e) {}
})();
</script>

__VT__

__NAVBLOCK__

__LOADER__'''

# 全托管形态下「页脚」「公告」两个字段保持空白，曾生成过占位注释文件，
# 现已取消 —— 说明写进 README 与安装文档，仓库里不再放两份纯注释的产物。

# ---------- 零闪版（inline）：三个字段全内联，零外部请求 ----------
HEAD_INLINE = '''<!-- 流苏主题 __VER__ · 页首 HTML（零闪版）
     本字段只有三样东西：收藏夹图标、预连接、配置对象。没有任何主题资源请求。
     样式在「页面定制 CSS 代码」字段，脚本在「页脚 HTML 代码」字段 ——
     三段全部内联，加载时序与 6.x 完全一致，切页不会闪。 -->

__ARC__
<link rel="preconnect" href="https://assets.cnblogs.com" />
<link rel="preconnect" href="https://cdn-www.cnblogs.com" />
<link rel="preconnect" href="https://img2023.cnblogs.com" />
<link rel="preconnect" href="https://pic.cnblogs.com" />
<link rel="icon" href="__ICON__" />

<script>
// 配置层 —— 本字段里唯一需要改的就是下面这一块
/* 闸门保持开启（gate 默认 true）：脚本在页脚跑完、右栏那十张卡到位后才让页面可见。
   实测关掉闸门反而更差 —— 园方会在右栏还是空的时候把 body 淡入，
   用户看到的是「公告下面一路长出来」。开启闸门后，可见第一帧右栏就是满的。 */
__CFG__
</script>

__VT__
'''

FOOT_INLINE_HEAD = '''<!-- 流苏主题 __VER__ · 页脚 HTML（零闪版）
     位置：博客园后台 → 设置 → 页脚 HTML 代码（粘贴前先清空）
     本段是主题的全部脚本，内联在页面里、不发起任何请求。脚本在解析到页脚时执行，
     此时 DOM 已完整：顶栏、文章目录、侧栏、公告一次建成，赶在首帧之前完成，
     所以不会出现「先出页面、后补内容」的闪动。
     要改逻辑请改 snippets/footer-script-v7.html 再重跑生成脚本，不要手改这里。 -->
'''

NOTICE_INLINE = ('<!-- 零闪版：本字段请留空。\n'
                 '     公告由脚本按 LS_CONFIG.notice 渲染（默认已内置你原来的文案），\n'
                 '     这里再写会重复显示。 -->\n')

# ---------- 混合版（hybrid）：样式内联进 CSS 字段，脚本仍托管 ----------
# 这是唯一能同时做到「首帧就是三栏」和「改逻辑只传文件」的形态：
#   · 样式在「页面定制 CSS 代码」字段 → 随 HTML 首字节到达，零请求、零等待，
#     浏览器的第一帧布局就是 260/1fr/292 三栏，不会出现「单列 → 三栏」的整页重排；
#   · 顶栏是静态 HTML（v6 的做法）→ 首帧就有 59px 白条与菜单，不等脚本；
#   · 脚本仍从博客园文件空间同步加载 → 目录、公告、归档这些加工逻辑改动时，
#     只需上传 document-theme.js，不必重贴 CSS。
# 代价：样式若有改动，需要重贴一次 CSS 字段（脚本改动不受影响）。
HEAD_HYBRID = '''<!-- 流苏主题 __VER__ · 页首 HTML（混合版）
     本字段只放两样东西：静态顶栏、配置 + 同步加载脚本。
     样式在「页面定制 CSS 代码」字段（必须贴，否则首帧是单列布局，加载后整页重排）。 -->

__ARC__
<link rel="preconnect" href="https://blog-static.cnblogs.com" />
<link rel="icon" href="__ICON__" />

__NAV__

<script>
// 配置层 —— 本字段里唯一需要改的就是下面这一块
/* 混合版上面的静态顶栏只作首帧兜底：一旦这里写了 nav，静态顶栏会被按配置重建的顶栏取代。 */
__CFG__
</script>

<!-- 脚本：原生静态标签。博客园会把它改写成 defer —— 混合版不受影响，
     样式已经在「页面定制 CSS 代码」字段里随首字节到达，脚本只负责加工。 -->
<script src="__BUNDLE__?v=__NUM__"></script>

__VT__
'''

FOOT_HYBRID = ('<!-- 混合版：本字段请留空。\n'
               '     配置与加载脚本都在「页首 HTML 代码」里，这里再放一份会重复执行。 -->\n')

NOTICE_HYBRID = ('<!-- 混合版：本字段请留空。\n'
                 '     公告由 LS_CONFIG.notice 渲染（默认已内置你原来的文案）。 -->\n')



# 首帧闸门（html:not(.qb-ready) body{opacity:0}）必须保留 —— 它是「可见时刻 = 结构齐时刻」的唯一保证。
#
# 曾经以为内联版不需要它（脚本在页脚同步执行，看起来不用等），实测打脸：
#   无闸门 → 园方自己在 ~600ms 把 body 淡入，那一刻右栏那十张卡（博客园 XHR）还没到，
#            实测 #qb-right 319px，200ms 后才长到 1590px → 用户看到右栏一路长出来 = 闪。
#   有闸门 → 脚本在页脚 settle() 等到右栏卡到位才放行，可见第一帧右栏就是 1590px，中间态 0 帧。
# 6.28 之所以"不闪"，是因为园方的淡入碰巧落在结构齐之后；这是运气，不是设计。
# 闸门把它变成必然。
#
# 兜底：CSS 里 1.5s 纯样式解锁，脚本里 1.2s 强制解锁 —— 脚本被拦/报错也不会留白。
def read(path):
    with io.open(path, encoding='utf-8', newline='') as f:
        return f.read()


# ---------- 钉版（pin）：不可变引用 + SRI ----------
#
# 为什么要有这一套：跟随主线（@master / --follow-master）意味着「别人 push 什么，你的站就跑什么」，而且没有完整性
# 校验。钉版把三个文件钉在一个**不可变引用**上，并给出 sha384 —— 浏览器只应用哈希对得上的
# 字节。两件事必须一起做：只钉引用不加 integrity，CDN 换内容照样照单全收；只加 integrity
# 不钉引用，URL 每天变（缓存键），哈希也必须每天重算，没法写死在字段里。
#
# 引用的选择：
#   · tag 可读（@v7.66），且 v7.66 起每个确定版都有同名 tag，随手就能用；但 tag 能被人
#     移动/删除，严格说不是不可变引用；
#   · 提交 SHA 不可变、且 push 过就在，jsDelivr 直接支持 @<sha>。所以 SRI 钉版默认钉 SHA，
#     想用可读 tag 就 --pin v7.66（前提：那个 tag 真的 push 到 GitHub 了，否则 CDN 404）。
#   注意：v7.66 起默认产物已经钉 tag（不带 SRI），这一套是「再要完整性校验」时才用的。
#
# 哈希从哪来：本地 git 里的 blob 字节。jsDelivr 对 gh 是**原样吐文件**（不压缩、不重写），
# 实测 cdn / fastly / git 三处的 sha384 完全一致（v7.39 那份 CSS 与 JS 都验过），所以离线
# 也能算准；--pin 时仍会联网比一次，对不上就报错 —— 宁可构建失败，也不写一个假哈希进字段。
PIN_FILE = os.path.join(ROOT, '_dev-tools', 'pin.json')
PIN_SUBDIR = 'pin'
CDN_GH = 'https://cdn.jsdelivr.net/gh/zsy0216/cnblogs-document-theme'
PIN_FILES = {
    'css': 'css/theme-v7.min.css',
    'js': 'dist/document-theme.js',
    'field': 'dist/paste/样式.min.css',
}


def git_blob(ref, path):
    """取某个提交里那个文件的**原始字节**（cat-file 不过 smudge 过滤器、不换行转换）。"""
    import subprocess
    try:
        return subprocess.check_output(['git', 'cat-file', 'blob', '%s:%s' % (ref, path)],
                                       cwd=ROOT, stderr=subprocess.PIPE)
    except subprocess.CalledProcessError as e:
        sys.exit('✗ %s 里没有 %s：%s' % (ref, path, e.stderr.decode('utf-8', 'replace').strip()))


def resolve_ref(ref):
    import subprocess
    try:
        return subprocess.check_output(['git', 'rev-parse', '--verify', '%s^{commit}' % ref],
                                       cwd=ROOT, stderr=subprocess.PIPE).decode().strip()
    except subprocess.CalledProcessError:
        sys.exit('✗ git 里找不到 %s。钉 tag 时先确认它真的 push 到 GitHub 了'
                 '（jsDelivr 只认远端引用）；也可以直接钉提交：--pin <sha>' % ref)


def sri384(data):
    import base64
    import hashlib
    return 'sha384-' + base64.b64encode(hashlib.sha384(data).digest()).decode()


def fetch_cdn(url):
    """联网取一次真实字节，用来验证「本地算出的哈希 == CDN 送出的字节」。"""
    import urllib.request
    req = urllib.request.Request(url, headers={'User-Agent': 'gen-deploy/pin-check'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def make_pin(ref_input, verify=True):
    """把 ref_input（tag / sha / 分支名）解析成一条钉版记录，并（默认）联网核对哈希。"""
    full = resolve_ref(ref_input)
    data = {}
    for key, path in PIN_FILES.items():
        data[key] = git_blob(full, path)
    label_match = TOKEN.search(data['css'].decode('utf-8', 'replace'))
    label = label_match.group(1) if label_match else ref_input
    pin = {
        'ref': full,
        'label': label,
        'asked': ref_input,
        'files': {k: {'sha384': sri384(v), 'bytes': len(v)} for k, v in data.items()},
        'created': __import__('datetime').date.today().strftime('%Y-%m-%d'),
    }
    if verify:
        for key, path in (('css', PIN_FILES['css']), ('js', PIN_FILES['js'])):
            url = '%s@%s/%s' % (CDN_GH, full, path)
            try:
                remote = fetch_cdn(url)
            except Exception as e:                                   # noqa: BLE001
                print('! 联网核对跳过（%s）：%s' % (key, e))
                continue
            local_sri, remote_sri = sri384(data[key]), sri384(remote)
            if local_sri != remote_sri:
                sys.exit('✗ %s 的哈希与 CDN 送出的字节不一致\n  本地 %s (%d B)\n  远端 %s (%d B)\n'
                         '  URL: %s' % (key, local_sri, len(data[key]), remote_sri, len(remote), url))
            print('✓ %s 与 CDN 字节一致 %s (%d B)' % (key, local_sri, len(remote)))
    return pin


def load_pin():
    import json
    if not os.path.exists(PIN_FILE):
        return None
    with io.open(PIN_FILE, encoding='utf-8') as f:
        return json.load(f)


def save_pin(pin):
    import json
    with io.open(PIN_FILE, 'w', encoding='utf-8', newline='') as f:
        f.write(json.dumps(pin, indent=2, ensure_ascii=False) + '\n')


def pin_urls(pin):
    ref = pin['ref']
    out = {}
    for host in ('cdn', 'fastly'):
        base = '%s@%s/' % (CDN_GH.replace('//cdn.', '//%s.' % host), ref)
        out[host] = {k: base + PIN_FILES[k] for k in ('css', 'js')}
    return out


def write(path, text):
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


def pin_loader(pin, gate='2.5'):
    """把钉版的引用 / 哈希填进 LOADER_PIN。

    gate = 被钉那一版字段 CSS 里的兜底秒数。不能写死当前值：钉版引用的是旧字节，
    旧字节里的闸门时长就是旧的，照抄新版本的数字会变成一句假话（v7.44 踩到）。
    """
    u = pin_urls(pin)
    f = pin['files']
    return (LOADER_PIN.replace('__PIN_LABEL__', pin['label'])
                      .replace('__PIN_SHA__', pin['ref'][:7])
                      .replace('__PIN_GATE__', gate)
                      .replace('__PIN_CSS__', u['cdn']['css'])
                      .replace('__PIN_CSS_FALLBACK__', u['fastly']['css'])
                      .replace('__PIN_CSS_SRI__', f['css']['sha384'])
                      .replace('__PIN_JS__', u['cdn']['js'])
                      .replace('__PIN_JS_FALLBACK__', u['fastly']['js'])
                      .replace('__PIN_JS_SRI__', f['js']['sha384']))


def build(ver, mode='hosted', pin=None, anchor=None):
    # anchor = 链接锚点（最近确定版 tag / --ref 指定值 / 'master'）。
    # 形参不要叫 ref —— main() 的 --pin 块里有个同名的局部变量，历史上撞过一次。
    anchor = anchor or ver
    css = read(os.path.join(ROOT, 'css/theme-v7.min.css')).rstrip()
    if mode == 'inline':
        foot = read(os.path.join(SNIP, 'footer-script-v7.min.html')).strip()
        head = (HEAD_INLINE.replace('__VER__', ver).replace('__ICON__', ICON_URL)
                          .replace('__ARC__', ARC_FLAG)
                          .replace('__CFG__', CFG_GENERIC)
                          .replace('__VT__', VT_COORD)
)
        return {
            '1-页首.html': head,
            '2-页脚.html': FOOT_INLINE_HEAD.replace('__VER__', ver) + foot + '\n',
            '3-公告.html': NOTICE_INLINE,
            '4-样式.css': field_css(css),
        }
    if mode == 'hybrid':
        navsrc = read(os.path.join(SNIP, 'head-nav-v7.html'))
        i = navsrc.find('<div class="qb-nav">')
        if i < 0:
            sys.exit('✗ snippets/head-nav-v7.html 里没找到 <div class="qb-nav">')
        head = (HEAD_HYBRID.replace('__VER__', ver)
                           .replace('__ICON__', ICON_URL)
                           .replace('__NAV__', navsrc[i:].strip())
                           .replace('__BUNDLE__', BUNDLE_URL)
                           .replace('__ARC__', ARC_FLAG)
                           .replace('__CFG__', CFG_GENERIC)
                           .replace('__NUM__', ver.lstrip('v'))
                           .replace('__VT__', VT_COORD))
        return {
            '1-页首.html': head,
            '2-页脚.html': FOOT_HYBRID,
            '3-公告.html': NOTICE_HYBRID,
            '4-样式.css': field_css(css),
        }
    def head_for(cfg, fallback, hdr, note, links, css_m, css_f, navblock, loader=LOADER_FOLLOW,
                 mirror=None, pre_js=None, pre_css=None, pre_host=''):
        """同一套模板，按发放对象换几样东西：配置、备源、头注释、预连接/图标、样式地址、加载段。

        加载段必须先填进去，再补 __MIRROR__ 这些 —— 加载段里的地址占位在它自己那一段里，
        顺序反了就永远替换不到（v7.42 踩过：跟版页首里原样留着 var MIRROR = q('__MIRROR__')）。

        v7.84：主源与预加载按发放对象分开。作者自用那份走博客园静态空间（国内快），
        通用版仍走 jsDelivr —— blog-static 对第三方 Referer 返回 403，且地址里带作者
        博客 ID，不该出现在给别人装的页首里。
        """
        base = HEAD_TOP.replace('__LOADER__', loader)
        if not pre_js:
            base = re.sub(r'<link rel="preload" as="script" href="__PRE_JS__" />\n', '', base)
            base = re.sub(r'<link rel="preload" as="style" href="__PRE_CSS__" />\n', '', base)
        return (base.replace('__VER__', ver)
                        .replace('__HDR__', hdr)
                        .replace('__NOTE__', note)
                        .replace('__HEADLINKS__', links)
                        .replace('__PRE_HOST_LINKS__', pre_host)
                        .replace('__PRE_JS__', pre_js or '')
                        .replace('__PRE_CSS__', pre_css or '')
                        .replace('__MIRROR__', mirror or mirror_url(anchor))
                        .replace('__FALLBACK__', fallback)
                        .replace('__CSS_MIRROR__', css_m)
                        .replace('__CSS_FALLBACK__', css_f)
                        .replace('__VER_JSON__', ver_json_url(anchor))
                        .replace('__BOOT__', ver.lstrip('v'))
                        .replace('__ARC__', ARC_FLAG)
                        .replace('__CFG__', cfg)
                        .replace('__NOTE_AVATAR__', note_avatar())
                        .replace('__NAVBLOCK__', navblock)
                        .replace('__VT__', VT_COORD))

    # 备源 = 同一 CDN 的另一个节点（fastly.jsdelivr.net）：版本一致、跨域可用。
    # v7.36 起不再用 gcore：它会把分支引用缓存两周，且 purge 覆盖不到（它缓存的是解析结果）。
    # 不用作者的 blog-static 做备源，两个理由都有实测撑：
    #   · 它对 Referer 只放行 *.cnblogs.com（2026-11-17 实测 https://example.com/ → 403），
    #     绑了自定义域名的博客用不了；
    #   · 那份文件是手工上传的，同一天查还是 109628 B 的旧包 —— 兜底下来会和用户刚贴的
    #     新 CSS 版本错配，有样式没功能，比干脆没有更难看。
    generic_fallback = mirror_url(anchor).replace('//cdn.jsdelivr.net', '//fastly.jsdelivr.net')
    # 作者版备源同理走 fastly：blog-static 那份要手工上传，忘了传就会把读者按在旧包上。
    author_fallback = mirror_url(anchor).replace('//cdn.jsdelivr.net', '//fastly.jsdelivr.net')

    # 样式：与脚本同源同策略 —— 作者版走博客园静态空间（预加载地址才对得上），
    # 通用版仍走 jsDelivr（blog-static 对第三方 Referer 403，且路径里带作者博客 ID）。
    generic_css_m = css_url(anchor)
    generic_css_f = generic_css_m.replace('//cdn.jsdelivr.net', '//fastly.jsdelivr.net')
    author_css_m = self_css(ver)
    author_css_f = generic_css_f

    # 通用版不写 <link rel="icon">：那是作者的头像，别人贴了会把人家站的图标换掉；
    # 不写就沿用博客园自己的 favicon。
    generic_links = ('<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />\n'
                     '<link rel="preconnect" href="https://fastly.jsdelivr.net" crossorigin />')
    author_links = ('<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />\n'
                    '<link rel="preconnect" href="https://fastly.jsdelivr.net" crossorigin />\n'
                    '<link rel="icon" href="%s" />' % ICON_URL)

    files = {
        # 可读版：落地在 readable/（见 HOSTED_LAYOUT），只用来读，不往后台贴。
        '样式.css': field_css_external(generic_css_m),
        # 压缩版：内容与上一份完全等价，只是去掉注释、收成一行。这是 paste/ 里贴的那份。
        '样式.min.css': min_css(field_css_external(generic_css_m)),
        # 内联备份：CDN 全挂、或想退回「样式贴字段」的老形态时，贴这份即可（手动应急用，
        # 页首字段同时要换回 --qb-field:1 的老版本，见 README「应急回滚」）。落地在 fallback/。
        '样式-内联备份.css': field_css(css),
        '页首.html': head_for(
            CFG_GENERIC, generic_fallback,
            hdr='全托管 · 通用版',
            note='贴到「页首 HTML 代码」字段即可：样式和脚本都从 GitHub 仓库（jsDelivr）的确定版'
                 ' tag @%s 加载，不需要上传任何文件。\n'
                 '     配置留空就用你自己的博客信息；升级时把本字段换成新 tag 的那份页首即可，'
                 '作者往 master 推代码不会改动你正在跑的这一版。' % anchor,
            links=generic_links, css_m=generic_css_m, css_f=generic_css_f,
            navblock=nav_static_html(None)),
        '页首-我的站.html': head_for(
            CFG_AUTHOR, author_fallback,
            hdr='全托管 · 作者自用',
            note='带本站品牌 / 头像 / 公告与菜单；主源 blog-static.cnblogs.com（带版本文件名，'
                 '预连接 + 预加载），备源 jsDelivr @%s。\n'
                 '     别人装主题请用「页首.html」，那份不带任何作者信息。' % anchor,
            links=author_links, css_m=author_css_m, css_f=author_css_f,
            mirror=self_js(ver), pre_js=self_js(ver), pre_css=author_css_m,
            pre_host=('<link rel="preconnect" href="https://blog-static.cnblogs.com" />\n'
                      '<link rel="dns-prefetch" href="https://blog-static.cnblogs.com" />\n'
                      '<link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />'),
            # 作者站的 nav 是确定的，直接渲染成静态 HTML，跨页过渡才拍得到完整顶栏
            navblock=nav_static_html(parse_nav_block(CFG_AUTHOR))),
    }

    # 钉版：同一个模板，加载段换成「不可变引用 + SRI」，字段样式取被钉那一版的原件。
    # 冻结的是「从 CDN 拉的那两个文件」和「字段里的样式」；页首字段本身贴完就不动，
    # 已经是你自己的副本 —— 会被远端改的，只有那两个 URL 指向的字节。
    if pin:
        pinned_css = git_blob(pin['ref'], PIN_FILES['field']).decode('utf-8')
        # 钉版的兜底秒数跟着「被钉的那份 CSS」走，不跟当前版本走
        gm = re.search(r'qb-unlock\s+0s\s+linear\s+([\d.]+)s', pinned_css)
        pl = pin_loader(pin, gm.group(1) if gm else '2.5')
        pnote = ('钉在 %s（提交 %s），带 integrity：浏览器只应用 / 执行哈希对得上的字节，'
                 'CDN 若给出不一致的内容会直接拒绝加载。\n'
                 '     代价：本字段不会自己升级 —— 换版本要重贴「页首」与「页面定制 CSS 代码」两个字段。'
                 % (pin['label'], pin['ref'][:7]))
        files['pin/样式.min.css'] = pinned_css
        files['pin/页首.html'] = head_for(
            CFG_GENERIC, '', hdr='全托管 · 通用版 · 钉版', note=pnote,
            links=generic_links, css_m='', css_f='',
            navblock=nav_static_html(None), loader=pl)
        files['pin/页首-我的站.html'] = head_for(
            CFG_AUTHOR, '', hdr='全托管 · 作者自用 · 钉版', note=pnote,
            links=author_links, css_m='', css_f='',
            navblock=nav_static_html(parse_nav_block(CFG_AUTHOR)), loader=pl)
        # 横幅里的版本号跟着「被钉的那一版」走，免得看到 v7.42 的横幅以为资源也在这版
        for k in ('pin/页首.html', 'pin/页首-我的站.html'):
            files[k] = files[k].replace('流苏主题 %s ·' % ver, '流苏主题 %s ·' % pin['label'])

    return files

def subprocess_get_tags():
    """本地 tag 名集合，只用于发版提示，不参与锚点推导。"""
    import subprocess
    try:
        out = subprocess.check_output(['git', 'tag', '--list'], cwd=ROOT,
                                     stderr=subprocess.PIPE).decode('utf-8', 'replace')
        return set(x.strip() for x in out.splitlines() if x.strip())
    except Exception:                                            # noqa: BLE001
        return set()


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument('--out', default=None, help='输出目录，默认 dist/paste/<mode>')
    ap.add_argument('--mode', default='hosted', choices=['inline', 'hosted', 'hybrid'],
                    help='hosted=全托管（默认，贴 CSS + 页首两个字段，js 走 jsDelivr，零上传）；'
                         'hybrid=样式贴字段+脚本托管（首帧样式更早到位，但要重贴 CSS）；'
                         'inline=三字段全内联零请求（与 6.x 加载时序一致）')
    ap.add_argument('--both', action='store_true', help='三种模式各生成一套（分目录）')
    ap.add_argument('--check', action='store_true', help='只比对现有产物，不写盘')
    ap.add_argument('--pin', nargs='?', const='', default=None, metavar='REF',
                    help='钉版：给 REF（tag / 提交 SHA）重新钉一份快照并写入 _dev-tools/pin.json；'
                         '不带参数则沿用已记录的快照。不写本参数时，只要 pin.json 在也会一并生成。')
    ap.add_argument('--no-pin', action='store_true', help='不生成钉版')
    ap.add_argument('--ref', default=None, metavar='TAG',
                    help='链接锚点：显式指定确定版 tag（定版时用，如 v7.66）。'
                         '默认从 git 自动取最近一个 vN.N tag，中间版本不必每次打 tag。')
    ap.add_argument('--follow-master', action='store_true',
                    help='逃生开关：链接跟随 @master 分支（v7.65 及以前的旧行为），'
                         '给 fork 用户 / 想自动跟随主线的人；正式分发不要用本开关。')
    args = ap.parse_args()

    ver = TOKEN.search(read(CSS))
    if not ver:
        sys.exit('✗ %s 头部没找到「流苏主题 v7.N」' % CSS)
    ver = ver.group(1)

    # v7.66：链接锚点 = 最近一个确定版 tag（自动推导），只有定版才用 --ref 显式切换。
    # 变量名用 anchor，避开下面 --pin 块里原有的局部 ref（它表示「钉版引用」，语义不同）。
    if args.follow_master:
        anchor = 'master'
    elif args.ref:
        anchor = args.ref
    else:
        anchor = latest_release_tag()
        if not anchor:
            sys.exit('✗ 仓库里没有 vN.N 形式的确定版 tag：'
                     '先 git tag vX.Y，或用 --ref <tag> 指定，或用 --follow-master')
    if anchor != 'master' and not args.check:
        _known = subprocess_get_tags()
        if anchor not in _known:
            print('! 提示：@%s 目前还不是本地 tag（定版流程中属正常）。'
                  '产物分发前必须 git tag %s && git push origin %s，否则 jsDelivr 404。'
                  % (anchor, anchor, anchor))

    pin = load_pin()
    if args.pin is not None:
        ref = args.pin or (pin or {}).get('asked') or ''
        if not ref:
            sys.exit('✗ 还没有 pin.json，请给一个引用：--pin <tag 或提交 SHA>')
        pin = make_pin(ref, verify=True)
        save_pin(pin)
        print('钉版：%s → %s（写入 %s）' % (pin['label'], pin['ref'][:7],
                                        os.path.relpath(PIN_FILE, ROOT)))
    if args.no_pin:
        pin = None

    modes = ['inline', 'hybrid', 'hosted'] if args.both else [args.mode]
    ok = True

    # 版本探针文件（dist/v.json）：页首靠它决定「这次该用哪个键」。
    # 必须和产物一起生成 —— 手抄漏一次，读者就永远停在旧版本上。
    vj, vj_text = os.path.join(ROOT, 'dist', 'v.json'), ver_json(ver)
    if args.check:
        same = os.path.exists(vj) and read(vj) == vj_text
        print('  %s %-18s %s' % ('✓' if same else '✗', 'v.json', '一致' if same else '不一致/缺失'))
        ok = ok and same
    else:
        write(vj, vj_text)
        print('  ✓ %-18s %6d B   dist' % ('v.json', len(vj_text.encode('utf-8'))))

    for mode in modes:
        # 全托管是默认形态，两份产物直接落在 dist/paste；备选形态各占一个子目录
        out = args.out or (DEFAULT_OUT if mode == 'hosted'
                           else os.path.join(DEFAULT_OUT, mode))
        if args.both and args.out:
            out = os.path.join(args.out, mode)
        files = build(ver, mode, pin if mode == 'hosted' else None, anchor)
        print('[%s]' % mode)
        for name, text in files.items():
            if name.startswith('pin/'):
                fname = name[4:]
                # 作者自用的钉版页首也归到 author/ 下（author/pin/），不进 paste
                if fname in HOSTED_LAYOUT and HOSTED_LAYOUT[fname][0] == AUTHOR_SUBDIR:
                    out_dir = os.path.join(os.path.dirname(out), AUTHOR_SUBDIR, PIN_SUBDIR)
                else:
                    out_dir = os.path.join(out, PIN_SUBDIR)
            else:
                # 全托管：只有「现在就要贴」的几份留在 paste，可读版与应急备份、作者自用版挪去同级目录
                sub, fname = HOSTED_LAYOUT.get(name, (None, name)) if mode == 'hosted' else (None, name)
                out_dir = os.path.join(os.path.dirname(out), sub) if sub else out
            path = os.path.join(out_dir, fname)
            if args.check:
                same = os.path.exists(path) and read(path) == text
                if name.startswith('pin/'):
                    tag = ('author/pin/%s' % fname
                           if fname in HOSTED_LAYOUT and HOSTED_LAYOUT[fname][0] == AUTHOR_SUBDIR
                           else 'pin/%s' % fname)
                else:
                    tag = ('author/%s' % fname
                           if mode == 'hosted' and HOSTED_LAYOUT.get(name, (None, ''))[0] == AUTHOR_SUBDIR
                           else fname)
                print('  %s %-18s %s' % ('✓' if same else '✗', tag, '一致' if same else '不一致/缺失'))
                ok = ok and same
            else:
                os.makedirs(out_dir, exist_ok=True)
                write(path, text)
                print('  ✓ %-18s %6d B   %s' % (name, len(text.encode('utf-8')),
                                                os.path.relpath(out_dir, ROOT)))
        print('  目录：%s' % out)

    if not args.check:
        print('\n版本：%s   链接锚点：@%s%s' % (
            ver, anchor, '（--follow-master 逃生模式）' if args.follow_master else ''))
        if 'inline' in modes:
            print('零闪版（推荐）：样式贴「页面定制 CSS 代码」，页脚贴「2-页脚.html」，页首贴「1-页首.html」')
        if 'hosted' in modes:
            print('托管版（发给别人）：CSS 字段贴 paste/样式.min.css，'
                  '页首字段贴 paste/页首.html；页脚与公告留空。')
            print('                   样式和脚本都钉在 @%s —— 以后 push master 不会改动这一版。' % anchor)
            print('作者自用：页首改贴 author/页首-我的站.html（带本站品牌/头像/公告），其余同上。')
            print('镜像 js：%s' % mirror_url(anchor))
            print('镜像 css：%s' % css_url(anchor))
            if args.follow_master:
                print('      ↑ @master 跟随分支：push 即发布（逃生模式，非正式分发）')
            else:
                print('      ↑ @%s 是不可变 tag：先 git tag %s && git push origin %s，CDN 才取得到'
                      % (anchor, anchor, anchor))
                print('      ↑ 中间版本只 bump / push master、不打 tag，本链接与线上字节都不变')
            print('      ↑ 钉 tag 后 dist/v.json 恒等于 BOOT，版本探测不会换键（等于停用）')
            print('      ↑ 升级 = 打新 tag + --ref <新tag> 重新生成本页首 + 重贴「页首 HTML 代码」字段')
            print('      ↑ tag 路径首次请求自动回源，通常不用 purge；只有移动过已发布 tag 才需要清：')
            print('        curl https://purge.jsdelivr.net/gh/zsy0216/cnblogs-document-theme@%s/dist/v.json'
                  % anchor)
            print('        同法清 dist/document-theme.js、css/theme-v7.min.css')
            print('备源：fastly.jsdelivr.net（同样 @%s，主源挂了自动接管）' % anchor)
            if args.follow_master:
                print('! 当前是 --follow-master 逃生模式：链接跟随 @master，产物不要作为正式分发提交')
            print('应急：CDN 全挂时贴 fallback/样式-内联备份.css，页首换回 tag v7.30 那份（内联模式不受影响）')
            print('读字段说明：readable/样式-字段可读版.css（带注释，与 paste 里那份内容等价）')
            if pin:
                print('钉版（想冻结版本、防 CDN 换内容就用这套）：%s' % os.path.join(
                    os.path.relpath(DEFAULT_OUT, ROOT), PIN_SUBDIR))
                print('       CSS 字段贴 pin/样式.min.css，页首字段贴 pin/页首.html；钉在 %s（%s）'
                      % (pin['label'], pin['ref'][:7]))
                print('       css %s' % pin['files']['css']['sha384'])
                print('       js  %s' % pin['files']['js']['sha384'])
                print('       ↑ 换版本要重贴两个字段（钉版不会自己升级）；重钉：--pin <tag 或提交>')
            else:
                print('想冻结版本、防 CDN 换内容：只需一次 --pin <tag 或提交>，会另出一套带 SRI 的钉版')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
