# -*- coding: utf-8 -*-
"""版本号统一维护：文件头注释 / CHANGELOG / min 版，三处一次同步。

用法
    python _dev-tools/bump-version.py --check           只校验，不改动
    python _dev-tools/bump-version.py -n "改动摘要"       版本 +1 并同步全部
    python _dev-tools/bump-version.py -v 7.0 -n "摘要"    指定版本号
    python _dev-tools/bump-version.py --major -n "摘要"    主版本 +1（6.30 → 7.0）
    python _dev-tools/bump-version.py -n "摘要" --no-changelog

约定
    所有文件头都用同一个 token：`流苏主题 v7.N · YYYY-MM-DD`
    版本真源是 css/theme-v7.css 头部那一行；其余文件由本脚本写成一致。
    任何手改版本号都会被 --check 判为不一致。
"""

import argparse
import datetime
import io
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

TOKEN = re.compile(r'流苏主题\s+(v\d+\.\d+)\s*·\s*(\d{4}-\d{2}-\d{2})')

# v7.65：页脚版本小字读的是脚本里的运行时常量 QB_VER。它不是「流苏主题 vX · 日期」
# 那种横幅注释，TOKEN 替不到，必须单独同步；否则发完版页脚仍停在旧版本号 ——
# 那就是这次要修的「置顶帖里写着旧数」的翻版，只是换了地方。
# 三个文件都会带这行赋值：源码、压缩版页脚、合并托管版（后两者由前两者生成）。
QB_VER_FILES = [
    'snippets/footer-script-v7.html',
    'snippets/footer-script-v7.min.html',
    'dist/document-theme.js',
]
QB_VER_SRC = QB_VER_FILES[0]
# 宽松匹配：压缩器会把等号两边的空格收掉，写成 var QB_VER='v7.65'; 也要认。
# 只认「QB_VER = '<值>'」这种赋值，注释里提到 QB_VER 三个字不会误命中。
QB_VER_CONST = re.compile(r"\bQB_VER\s*=\s*'([^']+)'")

FILES = [
    'css/theme-v7.css',
    'snippets/head-nav-v7.html',
    'snippets/footer-script-v7.html',
]

SRC = FILES[0]
MIN = 'css/theme-v7.min.css'
MIN_HTML = 'snippets/footer-script-v7.min.html'
BUNDLE = 'dist/document-theme.js'
LOG = 'CHANGELOG.md'
TODAY = datetime.date.today().strftime('%Y-%m-%d')


def read(path):
    """保留原换行符读入，避免把 CRLF 文件洗成 LF。"""
    with io.open(path, encoding='utf-8', newline='') as f:
        return f.read()


def write(path, text):
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


def scan():
    """返回 {文件: [(版本, 日期), ...]}"""
    found = {}
    for p in FILES:
        found[p] = TOKEN.findall(read(p))
    return found


def current_version(found):
    hits = found.get(SRC) or []
    if not hits:
        sys.exit('✗ %s 头部没有版本 token「流苏主题 v6.N · YYYY-MM-DD」' % SRC)
    return hits[0][0]


def bump(ver, major=False):
    """默认只加次版本号，主版本号保持不变；major=True 时主版本 +1、次版本归零。"""
    cur = ver.lstrip('v').split('.')
    if major:
        return 'v%d.0' % (int(cur[0]) + 1)
    return 'v%s.%d' % (cur[0], int(cur[1]) + 1)


def check(found, quiet=False):
    ok = True
    versions = set()
    for p, hits in found.items():
        if not hits:
            print('✗ %-32s 未找到版本 token' % p)
            ok = False
            continue
        vers = set(h[0] for h in hits)
        days = set(h[1] for h in hits)
        versions |= vers
        mark = '✓' if len(vers) == 1 else '✗'
        if len(vers) != 1:
            ok = False
        if not quiet or not ok:
            print('%s %-32s %s  日期 %s  (%d 处)' % (
                mark, p, '/'.join(sorted(vers)), '/'.join(sorted(days)), len(hits)))

    if len(versions) > 1:
        print('✗ 跨文件版本不一致：%s' % ', '.join(sorted(versions)))
        ok = False

    # 三个生成产物都应带同版本横幅（最后一个是合并托管版）
    for path in (MIN, MIN_HTML, BUNDLE):
        if not os.path.exists(path):
            print('✗ %-32s 不存在（跑一次生成脚本）' % path)
            ok = False
            continue
        mm = TOKEN.search(read(path))
        src_ver = current_version(found)
        if not mm:
            print('✗ %-32s 缺少版本横幅' % path)
            ok = False
        elif mm.group(1) != src_ver:
            print('✗ %-32s %s ≠ 源码 %s' % (path, mm.group(1), src_ver))
            ok = False
        elif not quiet:
            print('✓ %-32s %s' % (path, mm.group(1)))

    # QB_VER：运行时版本常量（页脚版本小字读它）。三处都必须恰好一个、
    # 且等于 CSS 头部的版本真源。少了哪一处，页面就会显示旧版或干脆不显示。
    src_ver = current_version(found)
    for path in QB_VER_FILES:
        if not os.path.exists(path):
            print('✗ %-32s QB_VER 文件不存在（跑一次生成脚本）' % path)
            ok = False
            continue
        hits = QB_VER_CONST.findall(read(path))
        if len(hits) != 1:
            print('✗ %-32s QB_VER 应有 1 处，实际 %d 处 %s' % (path, len(hits), hits))
            ok = False
        elif hits[0] != src_ver:
            print('✗ %-32s QB_VER=%s ≠ 源码 %s' % (path, hits[0], src_ver))
            ok = False
        elif not quiet:
            print('✓ %-32s QB_VER=%s' % (path, hits[0]))

    # 链接锚点（v7.66）：正式分发产物的 jsDelivr 地址必须钉在「确定版 tag」上，
    # 不能残留 @master（那是 --follow-master 逃生形态），也不能一份页首里混两个引用。
    # 这是发版门禁：误把逃生产物当正式版提交、或忘了 --ref 重建，都会当场拦下。
    ANCHOR = re.compile(r'jsdelivr\.net/gh/zsy0216/cnblogs-document-theme@([^/\'"\s)]+)')
    for path in ('dist/paste/页首.html', 'dist/author/页首-我的站.html'):
        if not os.path.exists(path):
            print('✗ %-32s 产物不存在（跑一次生成脚本）' % path)
            ok = False
            continue
        text = read(path)
        anchors = set(ANCHOR.findall(text))
        has_master = '@master' in text
        bad_ref = [a for a in anchors if not re.match(r'^v\d+\.\d+$', a)]
        if has_master:
            print('✗ %-32s 残留 @master（正式产物应钉确定版 tag）' % path)
            ok = False
        elif len(anchors) != 1 or bad_ref:
            print('✗ %-32s 链接锚点不一致/非法：%s' % (path, sorted(anchors)))
            ok = False
        elif not quiet:
            print('✓ %-32s 链接锚点 @%s' % (path, list(anchors)[0]))

        # HTML 注释门禁（v7.66 线上实测）：博客园后台校验「页首不是有效的 HTML」并拒绝保存，
        # 原因是注释内出现了 --follow-master 的双连字符 —— HTML 注释内部不允许出现 --。
        # 缺陷只在贴字段那一刻暴露（CDN 上的 JS/CSS 完全正常），最容易漏检，所以进门禁。
        for cm in re.finditer(r'<!--(.*?)-->', text, re.S):
            if '--' in cm.group(1):
                line = text[:cm.start(1)].count('\n') + 1
                print('✗ %-32s HTML 注释内含 --（第 %d 行，博客园后台会拒绝保存）' % (path, line))
                ok = False
                break

    return ok


def insert_changelog(ver, day, note):
    text = read(LOG)
    row = '| **%s** | %s | %s | 待提交 |' % (ver, day, note)
    lines = text.split('\n')
    for i, line in enumerate(lines):
        if line.startswith('| 版本 | 日期 |'):
            body_start = i + 2  # 跳过表头与分隔行
            if body_start < len(lines) and lines[body_start].startswith('| **v'):
                # 旧的最新一条去掉加粗
                lines[body_start] = lines[body_start].replace('| **v', '| v', 1).replace('** |', ' |', 1)
            lines.insert(body_start, row)
            write(LOG, '\n'.join(lines))
            return True
    return False


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument('-v', '--version', help='指定版本号，如 6.27；省略则自动 +1')
    ap.add_argument('-n', '--note', default='', help='本次改动摘要，写入 CSS 头部「最近：」与 CHANGELOG')
    ap.add_argument('-d', '--date', default=TODAY, help='日期，默认今天')
    ap.add_argument('--check', action='store_true', help='只校验，不改动')
    ap.add_argument('--major', action='store_true', help='主版本 +1（次版本归零），如 6.30 → 7.0')
    ap.add_argument('--no-changelog', action='store_true', help='不写 CHANGELOG')
    ap.add_argument('--ref', default=None, metavar='TAG',
                    help='定版链接锚点：透传给 gen-deploy.py（如 --ref v7.66）。'
                         '省略时 gen-deploy 自动取 git 最近一个确定版 tag；'
                         '中间版本照常 bump，锚点不动、线上不受影响。')
    args = ap.parse_args()

    found = scan()

    if args.check:
        print('版本一致性检查\n' + '-' * 56)
        sys.exit(0 if check(found) else 1)

    old = current_version(found)
    ver = ('v' + args.version.lstrip('v')) if args.version else bump(old, args.major)
    if ver == old:
        sys.exit('✗ 新版本号与当前相同（%s），换一个' % ver)
    if not re.match(r'^v\d+\.\d+$', ver):
        sys.exit('✗ 版本号格式应为 7.0 或 v7.0')

    # v7.66：定版时 --ref 就是即将要打的 tag 名，必须与新版本号同名。
    # 否则 tag=cnblogs@v7.65 里却装着 v7.66 的字节，页脚版本号与 CDN 引用对不上。
    # 不带 --ref 属「中间版本」：锚点沿用上一个确定版 tag，本次不打 tag、不分发。
    if args.ref and args.ref.lstrip('v') != ver.lstrip('v'):
        sys.exit('✗ --ref %s 与新版本号 %s 不一致；定版 tag 必须与版本号同名' % (args.ref, ver))

    # 1) 文件头 token
    for p in FILES:
        text = read(p)
        new, cnt = TOKEN.subn('流苏主题 %s · %s' % (ver, args.date), text)
        if cnt == 0:
            sys.exit('✗ %s 里没找到版本 token，先确认头部格式' % p)
        write(p, new)

    # 1b) 运行时版本常量 QB_VER（页脚版本小字读它）。
    #     必须在重建产物之前改源文件：min 版页脚与 document-theme.js 都是从它生成的，
    #     改完再跑生成脚本，三处自然一起跟上；顺序反了 --check 会当场报不一致。
    qb = read(QB_VER_SRC)
    qb_new, qb_cnt = QB_VER_CONST.subn(
        lambda m: m.group(0).replace(m.group(1), ver), qb)
    if qb_cnt != 1:
        sys.exit('✗ %s 里 QB_VER 应有 1 处，实际 %d 处；不要在多处定义版本常量' %
                 (QB_VER_SRC, qb_cnt))
    write(QB_VER_SRC, qb_new)

    # 2) CSS 头部「最近：」摘要
    if args.note:
        css = read(SRC)
        css = re.sub(r'(最近：)[^\r\n]*', lambda m: m.group(1) + args.note, css, count=1)
        write(SRC, css)

    # 3) 重建两个压缩产物（横幅版本都取自源码头部）
    print('— 重建 min 版 —')
    subprocess.check_call([sys.executable, '_dev-tools/gen-min.py'])
    print('— 重建页脚压缩版 —')
    subprocess.check_call([sys.executable, '_dev-tools/gen-footer-min.py'])
    print('— 重建合并托管版 —')
    subprocess.check_call([sys.executable, '_dev-tools/gen-bundle.py'])
    print('— 刷新后台粘贴包 —')
    deploy_cmd = [sys.executable, '_dev-tools/gen-deploy.py']
    if args.ref:
        deploy_cmd += ['--ref', args.ref]
    subprocess.check_call(deploy_cmd)

    # 4) CHANGELOG
    if not args.no_changelog and args.note:
        if insert_changelog(ver, args.date, args.note):
            print('— CHANGELOG 已插入 %s —' % ver)
        else:
            print('! CHANGELOG 表头未找到，跳过（请手工补一行）')

    print('\n版本一致性检查\n' + '-' * 56)
    ok = check(scan())
    print('\n%s  %s → %s' % ('✓' if ok else '✗', old, ver))
    if ok:
        print('提示：提交后把 CHANGELOG 里的「待提交」换成提交哈希。')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
