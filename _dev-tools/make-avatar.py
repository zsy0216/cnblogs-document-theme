# -*- coding: utf-8 -*-
"""把一张方图（或任意图）做成名片头像 docs/images/avatar-112.jpg。

名片头像在页面里按 56px 方形显示、圆形裁切，所以这里出 112px（2x 屏清晰），
JPEG q92 + progressive：实测 5.4 KB，转成 base64 内嵌进页首字段约 7.3 KB。

用法
    python _dev-tools/make-avatar.py <原图>
    python _dev-tools/make-avatar.py <原图> --box 420,60,1080,720     # 像素裁剪窗 l,t,r,b
    python _dev-tools/make-avatar.py <原图> --focus 0.72,0.36,0.62     # 比例取景：中心 x,y + 边长占比
    python _dev-tools/make-avatar.py <原图> --preview                  # 顺带出一张 56/168 的圆形预览

为什么不在这里直接转 base64：产物要提交进仓库，二进制保持可看可换；base64 是
gen-deploy.py 生成页首字段时才做的（见 note_avatar()）。

裁剪窗怎么定的（作者的图：1080×1080，蒙眼侧脸朝右，头部在右上）：
    整头约 x 300~1080 / y 60~720。窗口取 660 见方、左边界贴住头部左侧留一点背景，
    正好把「头发顶 → 下巴」整段装进圆形里；再紧就会切头顶，再松脸就太小（56px 下糊）。
"""
import argparse
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs/images/avatar-112.jpg')

# 本次使用的默认取景（像素坐标，针对 1080×1080 的原图）
DEFAULT_BOX = (420, 60, 1080, 720)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('--box', help='裁剪窗 l,t,r,b（像素）')
    ap.add_argument('--focus', help='比例取景：cx,cy,边长为原图短边的占比')
    ap.add_argument('--size', type=int, default=112)
    ap.add_argument('--quality', type=int, default=92)
    ap.add_argument('--preview', action='store_true', help='另存 56/168 圆形预览到临时目录')
    a = ap.parse_args()

    im = Image.open(a.src).convert('RGB')
    W, H = im.size

    if a.focus:
        cx, cy, ratio = [float(x) for x in a.focus.split(',')]
        side = int(min(W, H) * ratio)
        left = int(cx * W - side / 2)
        top = int(cy * H - side / 2)
        # 贴边时往回推，别让窗口越界（越界部分会变成黑边）
        left = max(0, min(left, W - side))
        top = max(0, min(top, H - side))
        box = (left, top, left + side, top + side)
    elif a.box:
        box = tuple(int(x) for x in a.box.split(','))
    else:
        # 没给参数：按 1080 基准等比换算，换一张同构图的 2160 也能直接用
        s = W / 1080.0
        box = tuple(int(round(v * s)) for v in DEFAULT_BOX)

    crop = im.crop(box)
    if crop.width != crop.height:
        print('注意：裁剪窗不是正方形（%d×%d），会被拉伸' % (crop.width, crop.height))

    out = crop.resize((a.size, a.size), Image.LANCZOS)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    out.save(OUT, 'JPEG', quality=a.quality, optimize=True, progressive=True)
    print('裁剪窗 %s → %d×%d' % (list(box), a.size, a.size))
    print('已写入 %s（%d B）' % (OUT, os.path.getsize(OUT)))
    print('下一步：python _dev-tools/gen-deploy.py 重建页首（头像会自动转成 data URI 内嵌）')

    if a.preview:
        d = os.path.join(ROOT, '..', '_tmp')
        os.makedirs(d, exist_ok=True)
        for sz in (56, 168):
            m = Image.new('RGB', (sz, sz), (247, 248, 250))
            mask = Image.new('L', (sz, sz), 0)
            ImageDraw.Draw(mask).ellipse((0, 0, sz - 1, sz - 1), fill=255)
            m.paste(out.resize((sz, sz), Image.LANCZOS), (0, 0), mask)
            p = os.path.join(d, 'avatar-preview-%d.png' % sz)
            m.save(p)
            print('预览：%s' % p)


if __name__ == '__main__':
    main()
