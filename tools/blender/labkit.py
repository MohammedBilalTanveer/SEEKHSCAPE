"""Bevelled box used across the laboratory models (chamfered edges catch the light)."""
import numpy as np


def bev(M, x0, y0, z0, x1, y1, z1, m, b=0.008, tint=1.0, sub=0.5):
    lo, hi = np.array([x0, y0, z0], float), np.array([x1, y1, z1], float)
    b = min(b, *(0.45 * (hi - lo)))
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3
        for s in (0, 1):
            c = []
            for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)):
                q = np.zeros(3)
                q[a] = hi[a] if s else lo[a]
                q[u] = (hi[u] - b) if du else (lo[u] + b)
                q[v] = (hi[v] - b) if dv else (lo[v] + b)
                c.append(q)
            M.quad(*(c if s else c[::-1]), m, tint, sub)
        for su in (0, 1):
            for sv in (0, 1):
                e = []
                for ku, kv in ((1, 0), (0, 1)):
                    for end in (0, 1):
                        q = np.zeros(3)
                        q[a] = (hi[a] - b) if end else (lo[a] + b)
                        q[u] = (hi[u] - (0 if ku else b)) if su else (lo[u] + (0 if ku else b))
                        q[v] = (hi[v] - (0 if kv else b)) if sv else (lo[v] + (0 if kv else b))
                        e.append(q)
                f = [e[0], e[1], e[3], e[2]]
                n = np.cross(f[1] - f[0], f[2] - f[0])
                out = np.zeros(3)
                out[u] = 1 if su else -1
                out[v] = 1 if sv else -1
                M.quad(*(f if n @ out > 0 else f[::-1]), m, tint * 1.05, sub)
