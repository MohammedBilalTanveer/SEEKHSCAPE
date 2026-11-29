"""Extra builders: eroded masonry walls, signed-distance sculpting (naive surface nets) and ground with rectangular holes."""
import math

import numpy as np

from sk import hash3


def wall(S, C, x0, z0, x1, z1, h, t=0.55, y=0.0, material="stone", tint=1.0, worn=0.3, seg=1.4, gaps=(), batter=0.0):
    """Eroded axis-aligned wall. gaps: (centre along, width) openings with no lintel. batter: extra half-width at the base."""
    L = math.hypot(x1 - x0, z1 - z0)
    if L < 0.05:
        return
    sx, sz = (x1 - x0) / L, (z1 - z0) / L
    nx, nz = -sz, sx  # left normal
    spans, a = [], 0.0
    for c, w in sorted(gaps):
        spans.append((a, c - w / 2))
        a = c + w / 2
    spans.append((a, L))
    for d0, d1 in spans:
        if d1 - d0 < 0.05:
            continue
        C.box((x0 + sx * (d0 + d1) / 2), y + h / 2, (z0 + sz * (d0 + d1) / 2), (d1 - d0) if abs(sx) > 0.5 else t + batter, h, t + batter if abs(sx) > 0.5 else (d1 - d0), "collision")
        n = max(1, int((d1 - d0) / seg))
        P = lambda d, o, yy: (x0 + sx * d + nx * o, yy, z0 + sz * d + nz * o)
        top = lambda d: y + h - worn * max(0, 0.5 + hash3((x0 + sx * d, 5.0, z0 + sz * d), 0.35)) * 1.3
        b = t / 2 + batter
        tt = t / 2
        for i in range(n):
            e0, e1 = d0 + (d1 - d0) * i / n, d0 + (d1 - d0) * (i + 1) / n
            y0, y1 = top(e0), top(e1)
            S.quad(P(e0, b, y), P(e1, b, y), P(e1, tt, y1), P(e0, tt, y0), material, tint)
            S.quad(P(e1, -b, y), P(e0, -b, y), P(e0, -tt, y0), P(e1, -tt, y1), material, tint)
            S.quad(P(e0, tt, y0), P(e1, tt, y1), P(e1, -tt, y1), P(e0, -tt, y0), material, tint)
        S.quad(P(d0, -b, y), P(d0, b, y), P(d0, tt, top(d0)), P(d0, -tt, top(d0)), material, tint)
        S.quad(P(d1, b, y), P(d1, -b, y), P(d1, -tt, top(d1)), P(d1, tt, top(d1)), material, tint)


def ground_with_holes(rect, holes, emit):
    """Split a rectangle into sub-rectangles avoiding holes. All rects are (x0, z0, x1, z1)."""
    xs = sorted({rect[0], rect[2], *[min(max(h[k], rect[0]), rect[2]) for h in holes for k in (0, 2)]})
    zs = sorted({rect[1], rect[3], *[min(max(h[k], rect[1]), rect[3]) for h in holes for k in (1, 3)]})
    for x0, x1 in zip(xs, xs[1:]):
        for z0, z1 in zip(zs, zs[1:]):
            cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
            if x1 - x0 < 1e-6 or z1 - z0 < 1e-6 or any(h[0] < cx < h[2] and h[1] < cz < h[3] for h in holes):
                continue
            emit(x0, z0, x1, z1)


# ------------------------------------------------------------------------------------------------- SDF sculpting
def rbox(p, c, h, r):
    q = np.abs(p - np.array(c)) - (np.array(h) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(np.max(q, axis=-1), 0) - r


def ell(p, c, r):
    q = (p - np.array(c)) / np.array(r)
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * min(r)


def cap(p, a, b, r):
    a, b = np.array(a, float), np.array(b, float)
    ba = b - a
    t = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)[..., None]
    return np.linalg.norm(p - a - t * ba, axis=-1) - r


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def sculpt(M, fn, lo, hi, step, material, tint=1.0, uvs=1.0):
    """Polygonise fn(p) <= 0 with naive surface nets and add it to Mesh M (counter-clockwise outward)."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing="ij")
    d = fn(np.stack([X, Y, Z], -1))
    ins = d < 0
    cells = n - 1
    acc = np.zeros((*cells, 3))
    cnt = np.zeros(cells)
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    sl = lambda c: tuple(slice(c[a], c[a] + cells[a]) for a in range(3))
    for ci in corners:
        for a in range(3):
            if ci[a]:
                continue
            cj = tuple(1 if b == a else ci[b] for b in range(3))
            d0, d1 = d[sl(ci)], d[sl(cj)]
            cross = (d0 < 0) != (d1 < 0)
            t = np.where(cross, d0 / np.where(np.abs(d0 - d1) < 1e-12, 1, d0 - d1), 0)
            pt = np.array(ci, float) + t[..., None] * (np.array(cj) - np.array(ci))
            acc += np.where(cross[..., None], pt, 0)
            cnt += cross
    idx = -np.ones(cells, int)
    act = np.argwhere(cnt > 0)
    pos = {}
    for c in act:
        c = tuple(c)
        pos[c] = lo + (np.array(c) + acc[c] / cnt[c]) * step
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        s0 = [slice(1, n[i] - 1) for i in range(3)]
        s0[a] = slice(0, n[a] - 1)
        s1 = list(s0)
        s1[a] = slice(1, n[a])
        f = ins[tuple(s0)] != ins[tuple(s1)]
        for e in np.argwhere(f):
            g = e.copy()
            g[b] += 1
            g[c] += 1
            q = []
            for ob, oc in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                k = g.copy()
                k[b] += ob
                k[c] += oc
                q.append(pos.get(tuple(k)))
            if any(v is None for v in q):
                continue
            if not ins[tuple(g)]:
                q = q[::-1]
            nrm = np.cross(q[1] - q[0], q[2] - q[0])
            m = int(np.argmax(np.abs(nrm)))
            uv = [((p[2], p[1]) if m == 0 else (p[0], -p[2]) if m == 1 else (p[0], p[1])) for p in q]
            M.face(q, material, tint, [(u * uvs, v * uvs) for u, v in uv])
