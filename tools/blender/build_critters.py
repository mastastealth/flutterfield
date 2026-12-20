#!/usr/bin/env python3
"""
Flutterfield - Blender critter asset builder.

Run headless with Blender 5.x:

    blender --background --factory-startup --python tools/blender/build_critters.py

It builds the Blender-authored low-poly meshes used by the game:
  * curved 3D butterfly/moth wing grids (existing species wing paintings are UV-mapped onto these)
  * sculpted butterfly and moth bodies (legs, antennae, eyes, proboscis, fuzz collars)
  * garden snail with a parametric ridged spiral shell
  * honeybee with fuzzy thorax, striped abdomen, jointed legs and pollen baskets
  * two dragonfly colour variants with segmented abdomens and huge compound eyes
  * wing blade grids for bees and dragonflies

Outputs:
  tools/blender/models.json          raw geometry consumed by tools/build-models.mjs
  tools/blender/flutterfield_critters.blend   editable preview scene
"""

from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
OUT_JSON = SCRIPT_DIR / "models.json"
OUT_BLEND = SCRIPT_DIR / "flutterfield_critters.blend"

TAU = math.pi * 2.0

# ---------------------------------------------------------------------------
# Colour helpers (all stored linear, matching Three.js vertex colours)
# ---------------------------------------------------------------------------


def _srgb_channel(v: float) -> float:
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def C(hex_value: str):
    h = hex_value.lstrip("#")
    return tuple(_srgb_channel(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4))


def mixc(a, b, t):
    t = max(0.0, min(1.0, t))
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def shade(c, factor):
    return tuple(max(0.0, min(1.0, v * factor)) for v in c)


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def smoothstep(a, b, x):
    if a == b:
        return 0.0 if x < a else 1.0
    t = clamp((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ---------------------------------------------------------------------------
# Model accumulator
# ---------------------------------------------------------------------------

MODELS: dict[str, dict] = {}


def _bucket(name: str) -> dict:
    if name not in MODELS:
        MODELS[name] = {
            "positions": [],
            "indices": [],
            "uvs": [],
            "colors": [],
            "tags": [],
            "has_uv": False,
            "has_color": False,
            "has_tag": False,
        }
    return MODELS[name]


def _tris(face):
    if len(face) == 3:
        return (face,)
    if len(face) == 4:
        return ((face[0], face[1], face[2]), (face[0], face[2], face[3]))
    raise ValueError(f"Unsupported n-gon of size {len(face)}")


def emit(
    model: str,
    verts,
    faces,
    uvs=None,
    colors=None,
    tags=None,
    flat: bool = False,
):
    """Append one indexed or flat-shaded part to a model bucket.

    smooth parts share vertices -> averaged normals in Three.js.
    flat parts duplicate vertices per triangle -> crisp normals in Three.js.
    """
    bucket = _bucket(model)
    has_uv = uvs is not None
    has_color = colors is not None
    has_tag = tags is not None

    if has_uv:
        if len(uvs) != len(verts):
            raise ValueError(f"{model}: uv count mismatch")
        bucket["has_uv"] = True
    if has_color:
        if len(colors) != len(verts):
            raise ValueError(f"{model}: colour count mismatch")
        bucket["has_color"] = True
    if has_tag:
        if len(tags) != len(verts):
            raise ValueError(f"{model}: tag count mismatch")
        bucket["has_tag"] = True

    tri_faces = []
    for f in faces:
        tri_faces.extend(_tris(f))

    base = len(bucket["positions"]) // 3
    if flat:
        for tri in tri_faces:
            for vi in tri:
                x, y, z = verts[vi]
                bucket["positions"].extend((float(x), float(y), float(z)))
                if has_uv:
                    u, v = uvs[vi]
                    bucket["uvs"].extend((float(u), float(v)))
                elif bucket["has_uv"]:
                    bucket["uvs"].extend((0.0, 0.0))
                if has_color:
                    r, g, b = colors[vi]
                    bucket["colors"].extend((float(r), float(g), float(b)))
                elif bucket["has_color"]:
                    bucket["colors"].extend((1.0, 1.0, 1.0))
                if has_tag:
                    bucket["tags"].append(int(tags[vi]))
                elif bucket["has_tag"]:
                    bucket["tags"].append(0)
                bucket["indices"].append(len(bucket["positions"]) // 3 - 1)
    else:
        for (x, y, z) in verts:
            bucket["positions"].extend((float(x), float(y), float(z)))
        if has_uv:
            for (u, v) in uvs:
                bucket["uvs"].extend((float(u), float(v)))
        elif bucket["has_uv"]:
            for _ in verts:
                bucket["uvs"].extend((0.0, 0.0))
        if has_color:
            for (r, g, b) in colors:
                bucket["colors"].extend((float(r), float(g), float(b)))
        elif bucket["has_color"]:
            for _ in verts:
                bucket["colors"].extend((1.0, 1.0, 1.0))
        if has_tag:
            for t in tags:
                bucket["tags"].append(int(t))
        elif bucket["has_tag"]:
            for _ in verts:
                bucket["tags"].append(0)
        for tri in tri_faces:
            bucket["indices"].extend((base + tri[0], base + tri[1], base + tri[2]))


# ---------------------------------------------------------------------------
# Basic geometry generators (all in Three.js coordinates: X right, Y up, Z forward)
# ---------------------------------------------------------------------------


def add_ellipsoid(
    model,
    center,
    radii,
    u=12,
    v=8,
    color=None,
    color_fn=None,
    tag=None,
    tag_fn=None,
    flat=False,
):
    cx, cy, cz = center
    rx, ry, rz = radii
    verts = []
    faces = []

    def add_point(lx, ly, lz):
        verts.append((cx + lx * rx, cy + ly * ry, cz + lz * rz))

    add_point(0.0, 0.0, 1.0)
    for j in range(1, v):
        phi = math.pi * j / v
        z = math.cos(phi)
        rr = math.sin(phi)
        for i in range(u):
            th = TAU * i / u
            add_point(rr * math.cos(th), rr * math.sin(th), z)
    bottom = 1 + (v - 1) * u
    add_point(0.0, 0.0, -1.0)

    # top cap
    for i in range(u):
        faces.append((0, 1 + i, 1 + (i + 1) % u))
    # rings
    for j in range(1, v - 1):
        o1 = 1 + (j - 1) * u
        o2 = 1 + j * u
        for i in range(u):
            i2 = (i + 1) % u
            a, b, c, d = o1 + i, o1 + i2, o2 + i2, o2 + i
            faces.append((a, d, c))
            faces.append((a, c, b))
    # bottom cap
    o_last = 1 + (v - 2) * u
    for i in range(u):
        i2 = (i + 1) % u
        faces.append((bottom, o_last + i2, o_last + i))

    colors = None
    if color_fn is not None:
        colors = [color_fn(p[0], p[1], p[2]) for p in verts]
    elif color is not None:
        colors = [color] * len(verts)
    tags = None
    if tag_fn is not None:
        tags = [tag_fn(p[0], p[1], p[2]) for p in verts]
    elif tag is not None:
        tags = [int(tag)] * len(verts)
    emit(model, verts, faces, colors=colors, tags=tags, flat=flat)


def add_loft(
    model,
    stations,
    sides=10,
    color=None,
    color_fn=None,
    tag=None,
    tag_fn=None,
    cap_start=True,
    cap_end=True,
    flat=False,
):
    """Loft elliptical rings along +Z. Stations: dicts with z, cy, rx, ry (cx optional),
    and optional per-station `color`/`tag` overrides. Stations are sorted by z."""
    stations = sorted(stations, key=lambda s: s["z"])
    verts = []
    cols = []
    tgs = []
    colors = []
    tags = []

    def append_vertex(x, y, z, station):
        verts.append((x, y, z))
        if station.get("color") is not None:
            colors.append(station["color"])
        elif color_fn is not None:
            colors.append(color_fn(x, y, z))
        elif color is not None:
            colors.append(color)
        else:
            colors.append(None)
        if station.get("tag") is not None:
            tags.append(int(station["tag"]))
        elif tag_fn is not None:
            tags.append(int(tag_fn(x, y, z)))
        elif tag is not None:
            tags.append(int(tag))
        else:
            tags.append(None)

    ring_starts = []
    for s in stations:
        cx = s.get("cx", 0.0)
        cy = s.get("cy", 0.0)
        rx = s.get("rx", 0.04)
        ry = s.get("ry", 0.04)
        z = s["z"]
        ring_starts.append(len(verts))
        for i in range(sides):
            th = TAU * i / sides
            append_vertex(cx + rx * math.cos(th), cy + ry * math.sin(th), z, s)

    faces = []
    for k in range(len(stations) - 1):
        a0 = ring_starts[k]
        b0 = ring_starts[k + 1]
        for i in range(sides):
            i2 = (i + 1) % sides
            a, b, c, d = a0 + i, a0 + i2, b0 + i2, b0 + i
            faces.append((a, b, c))
            faces.append((a, c, d))

    def add_cap(ring_start, station, at_start):
        cidx = len(verts)
        append_vertex(
            station.get("cx", 0.0),
            station.get("cy", 0.0),
            station["z"],
            station,
        )
        for i in range(sides):
            i2 = (i + 1) % sides
            if at_start:
                faces.append((cidx, ring_start + i2, ring_start + i))
            else:
                faces.append((cidx, ring_start + i, ring_start + i2))

    if cap_start:
        add_cap(ring_starts[0], stations[0], True)
    if cap_end:
        add_cap(ring_starts[-1], stations[-1], False)

    use_colors = any(c is not None for c in colors)
    use_tags = any(t is not None for t in tags)
    emit(
        model,
        verts,
        faces,
        colors=colors if use_colors else None,
        tags=tags if use_tags else None,
        flat=flat,
    )


def _catmull_open(points, samples=4):
    """Open Catmull-Rom through 3D points; returns a denser polyline."""
    pts = [Vector(p) for p in points]
    if len(pts) < 2:
        return pts
    ext = [pts[0] + (pts[0] - pts[1])] + pts + [pts[-1] + (pts[-1] - pts[-2])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for j in range(samples):
            t = j / samples
            t2, t3 = t * t, t * t * t
            out.append(
                0.5
                * (
                    (2 * p1)
                    + (-p0 + p2) * t
                    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
                )
            )
    out.append(pts[-1])
    return out


def add_tube(
    model,
    points,
    radii,
    sides=5,
    color=None,
    colors=None,
    color_fn=None,
    tag=None,
    tags=None,
    cap=True,
    flat=False,
    smooth_samples=0,
):
    """Sweep a round tube along a polyline using parallel-transport frames.

    radii: scalar or per-point list.
    colors/tags: optional per-point lists.
    smooth_samples: optionally subdivide the centreline with Catmull-Rom first.
    """
    pts = [Vector(p) for p in points]
    if smooth_samples:
        pts = _catmull_open(pts, smooth_samples)
    n = len(pts)
    if isinstance(radii, (int, float)):
        rs = [float(radii)] * n
    else:
        rs = list(radii)
        if smooth_samples and len(rs) != n:
            # resample radii along the smoothed polyline
            src_n = len(rs)
            rs = [
                lerp(rs[min(src_n - 1, int(i * (src_n - 1) / max(1, n - 1)))],
                     rs[min(src_n - 1, int(i * (src_n - 1) / max(1, n - 1)) + 1)],
                     (i * (src_n - 1) / max(1, n - 1)) % 1.0)
                for i in range(n)
            ]
    if colors is not None and len(colors) != n:
        src_n = len(colors)
        colors = [colors[min(src_n - 1, round(i * (src_n - 1) / max(1, n - 1)))] for i in range(n)]
    if tags is not None and len(tags) != n:
        src_n = len(tags)
        tags = [tags[min(src_n - 1, round(i * (src_n - 1) / max(1, n - 1)))] for i in range(n)]

    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        if t.length < 1e-8:
            t = Vector((0, 0, 1))
        tangents.append(t.normalized())

    # initial normal perpendicular to tangent
    t0 = tangents[0]
    axes = [Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))]
    ref = min(axes, key=lambda a: abs(a.dot(t0)))
    n0 = (ref - t0 * ref.dot(t0)).normalized()
    normals = [n0]
    for i in range(1, n):
        prev = normals[-1]
        ti = tangents[i]
        nxt = prev - ti * prev.dot(ti)
        if nxt.length < 1e-6:
            ref = min(axes, key=lambda a: abs(a.dot(ti)))
            nxt = ref - ti * ref.dot(ti)
        normals.append(nxt.normalized())

    verts = []
    vcols = []
    vtags = []
    for i in range(n):
        p = pts[i]
        T = tangents[i]
        N = normals[i]
        B = T.cross(N)
        r = rs[i]
        if colors is not None:
            ci = colors[i]
        elif color_fn is not None:
            ci = color_fn
        else:
            ci = color
        ti_tag = tags[i] if tags is not None else tag
        for j in range(sides):
            th = TAU * j / sides
            v = p + N * (math.cos(th) * r) + B * (math.sin(th) * r)
            verts.append((v.x, v.y, v.z))
            if colors is not None:
                vcols.append(colors[i])
            elif color_fn is not None:
                vcols.append(color_fn(v.x, v.y, v.z))
            elif color is not None:
                vcols.append(color)
            else:
                vcols.append(None)
            vtags.append(int(ti_tag) if ti_tag is not None else None)

    faces = []
    for i in range(n - 1):
        a0 = i * sides
        b0 = (i + 1) * sides
        for j in range(sides):
            j2 = (j + 1) % sides
            a, b, c, d = a0 + j, a0 + j2, b0 + j2, b0 + j
            faces.append((a, b, c))
            faces.append((a, c, d))

    if cap:
        c0 = len(verts)
        p0 = pts[0]
        verts.append((p0.x, p0.y, p0.z))
        if colors is not None:
            vcols.append(colors[0])
        elif color_fn is not None:
            vcols.append(color_fn(p0.x, p0.y, p0.z))
        else:
            vcols.append(color)
        vtags.append(int(tags[0]) if tags is not None else (int(tag) if tag is not None else None))
        c1 = len(verts)
        p1 = pts[-1]
        verts.append((p1.x, p1.y, p1.z))
        if colors is not None:
            vcols.append(colors[-1])
        elif color_fn is not None:
            vcols.append(color_fn(p1.x, p1.y, p1.z))
        else:
            vcols.append(color)
        vtags.append(int(tags[-1]) if tags is not None else (int(tag) if tag is not None else None))
        for j in range(sides):
            j2 = (j + 1) % sides
            faces.append((c0, j2, j))
            a_last = (n - 1) * sides
            faces.append((c1, a_last + j, a_last + j2))

    use_colors = any(c is not None for c in vcols)
    use_tags = any(t is not None for t in vtags)
    emit(
        model,
        verts,
        faces,
        colors=vcols if use_colors else None,
        tags=vtags if use_tags else None,
        flat=flat,
    )


def add_grid(
    model,
    nu,
    nv,
    fn,
    wrap_u=False,
    wrap_v=False,
    uv_fn=None,
    color_fn=None,
    tag_fn=None,
    flip=False,
    flat=False,
):
    """Parametric grid over u (nu cells) and v (nv cells)."""
    cols = nu if wrap_u else nu + 1
    rows = nv if wrap_v else nv + 1
    verts = []
    uvs = []
    colors = []
    tags = []
    for j in range(rows):
        v = j / nv
        for i in range(cols):
            u = i / nu
            p = fn(u, v)
            verts.append((float(p[0]), float(p[1]), float(p[2])))
            if uv_fn is not None:
                uvs.append(uv_fn(u, v))
            if color_fn is not None:
                colors.append(color_fn(u, v, float(p[0]), float(p[1]), float(p[2])))
            if tag_fn is not None:
                tags.append(int(tag_fn(u, v, float(p[0]), float(p[1]), float(p[2]))))

    def idx(i, j):
        return (j % rows) * cols + (i % cols)

    faces = []
    for j in range(nv):
        for i in range(nu):
            a = idx(i, j)
            b = idx(i + 1, j)
            c = idx(i + 1, j + 1)
            d = idx(i, j + 1)
            if flip:
                faces.append((a, d, c))
                faces.append((a, c, b))
            else:
                faces.append((a, b, c))
                faces.append((a, c, d))

    emit(
        model,
        verts,
        faces,
        uvs=uvs if uv_fn is not None else None,
        colors=colors if color_fn is not None else None,
        tags=tags if tag_fn is not None else None,
        flat=flat,
    )


def add_spike(model, base, direction, length, width, color=None, tag=None, flat=False):
    d = Vector(direction).normalized()
    tip = Vector(base) + d * length
    start = Vector(base) - d * 0.014
    add_tube(
        model,
        [start, Vector(base) + d * (length * 0.45), tip],
        [width, width * 0.72, width * 0.08],
        sides=3,
        color=color,
        tag=tag,
        cap=True,
        flat=flat,
    )


# ---------------------------------------------------------------------------
# Shared tags for species-tinted butterfly / moth bodies
# ---------------------------------------------------------------------------
T_BODY, T_FUZZ, T_HEAD, T_EYE, T_LIMB, T_ACCENT, T_ANT = range(7)


def _fluff_ring(
    model,
    z,
    cy,
    rx,
    ry,
    count,
    length,
    width,
    phase=0.0,
    tilt_back=0.35,
    arc_filter=None,
    tag=T_FUZZ,
    color=None,
):
    for i in range(count):
        a = phase + TAU * i / count
        sx, sy = math.cos(a), math.sin(a)
        if arc_filter is not None and not arc_filter(sx, sy):
            continue
        base = (rx * sx, cy + ry * sy, z)
        direction = Vector((sx, sy, -tilt_back)).normalized()
        add_spike(model, base, direction, length, width, color=color, tag=tag)


# ---------------------------------------------------------------------------
# Butterfly / moth curved wing geometry
# ---------------------------------------------------------------------------
ROOT_X = 56.0 / 512.0
ROOT_Y = 238.0 / 512.0


def build_wing():
    """Single right-wing grid in root-local space, matching the existing wing art atlas.

    x = u - ROOT_X (span), z = v - ROOT_Y (chord), plus gentle camber in y.
    UVs are exact so the existing species wing painting wraps onto the curved mesh.
    """
    nu, nv = 12, 9

    def fn(u, v):
        x = u - ROOT_X
        z = v - ROOT_Y
        # 3D camber: tips lift into a gentle dihedral, leading edge lifts a little
        # more than the trailing edge, with a soft mid-span cup.
        y = 0.082 * (u ** 1.35) + 0.040 * u * (v - 0.45) + 0.016 * math.sin(math.pi * u) * math.sin(math.pi * v)
        return (x, y, z)

    def uv_fn(u, v):
        return (u, v)

    # Flip so the smooth normals face upward (+Y).
    add_grid("wing", nu, nv, fn, uv_fn=uv_fn, flip=True)


# ---------------------------------------------------------------------------
# Butterfly & moth bodies
# ---------------------------------------------------------------------------
def _leg_curve(side, root, knee, foot, knee2=None):
    pts = [root, knee]
    if knee2 is not None:
        pts.append(knee2)
    pts.append(foot)
    return [(side * p[0], p[1], p[2]) for p in pts]


def build_bf_body(moth=False):
    model = "body_moth" if moth else "body_butterfly"

    if not moth:
        # ---- thorax ---------------------------------------------------------
        add_loft(
            model,
            [
                {"z": -0.085, "cy": 0.006, "rx": 0.055, "ry": 0.052},
                {"z": -0.055, "cy": 0.010, "rx": 0.075, "ry": 0.069},
                {"z": -0.005, "cy": 0.013, "rx": 0.086, "ry": 0.078},
                {"z": 0.045, "cy": 0.015, "rx": 0.081, "ry": 0.074},
                {"z": 0.090, "cy": 0.017, "rx": 0.068, "ry": 0.062},
                {"z": 0.115, "cy": 0.019, "rx": 0.046, "ry": 0.046},
            ],
            sides=10,
            tag=T_BODY,
        )
        # fluffy shoulder ruff
        _fluff_ring(model, 0.070, 0.015, 0.074, 0.067, 12, 0.044, 0.018, tilt_back=0.35)
        _fluff_ring(model, 0.020, 0.013, 0.084, 0.076, 10, 0.039, 0.017, phase=0.3, tilt_back=0.45)
        _fluff_ring(model, -0.055, 0.008, 0.072, 0.066, 9, 0.035, 0.016, phase=0.15, tilt_back=0.65, tag=T_BODY)

        # ---- abdomen --------------------------------------------------------
        add_loft(
            model,
            [
                {"z": -0.435, "cy": -0.028, "rx": 0.004, "ry": 0.004},
                {"z": -0.410, "cy": -0.026, "rx": 0.017, "ry": 0.015},
                {"z": -0.375, "cy": -0.022, "rx": 0.030, "ry": 0.026},
                {"z": -0.335, "cy": -0.017, "rx": 0.040, "ry": 0.035},
                {"z": -0.295, "cy": -0.011, "rx": 0.047, "ry": 0.041},
                {"z": -0.250, "cy": -0.005, "rx": 0.055, "ry": 0.049},
                {"z": -0.205, "cy": 0.001, "rx": 0.061, "ry": 0.055},
                {"z": -0.160, "cy": 0.005, "rx": 0.067, "ry": 0.061},
                {"z": -0.115, "cy": 0.008, "rx": 0.071, "ry": 0.064},
                {"z": -0.070, "cy": 0.010, "rx": 0.068, "ry": 0.061},
                {"z": -0.040, "cy": 0.012, "rx": 0.054, "ry": 0.050},
            ],
            sides=10,
            tag=T_BODY,
        )

        # ---- head -----------------------------------------------------------
        add_ellipsoid(model, (0, 0.018, 0.163), (0.062, 0.058, 0.062), u=10, v=7, tag=T_HEAD)
        for s in (-1, 1):
            add_ellipsoid(model, (s * 0.046, 0.030, 0.193), (0.031, 0.038, 0.033), u=10, v=6, tag=T_EYE)

        # curled proboscis
        add_tube(
            model,
            [
                (0, -0.010, 0.205),
                (0, -0.042, 0.202),
                (0, -0.065, 0.190),
                (0.010, -0.079, 0.176),
                (0.006, -0.083, 0.160),
                (-0.008, -0.076, 0.153),
                (-0.012, -0.063, 0.162),
                (-0.003, -0.061, 0.172),
            ],
            [0.009, 0.007, 0.006, 0.005, 0.0045, 0.004, 0.0035, 0.003],
            sides=4,
            tag=T_LIMB,
        )

        # ---- clubbed antennae ----------------------------------------------
        for s in (-1, 1):
            add_tube(
                model,
                [
                    (s * 0.025, 0.060, 0.184),
                    (s * 0.042, 0.094, 0.232),
                    (s * 0.068, 0.124, 0.286),
                    (s * 0.100, 0.146, 0.342),
                    (s * 0.134, 0.160, 0.398),
                    (s * 0.164, 0.169, 0.444),
                    (s * 0.178, 0.173, 0.462),
                ],
                [0.010, 0.007, 0.006, 0.006, 0.006, 0.013, 0.018],
                sides=5,
                tag=T_ANT,
            )

        # ---- six small legs -------------------------------------------------
        legs = [
            # root, knee, mid, foot  (x is multiplied by side)
            ((0.038, -0.034, 0.075), (0.070, -0.072, 0.102), (0.084, -0.108, 0.132), (0.076, -0.136, 0.146)),
            ((0.044, -0.040, 0.015), (0.078, -0.082, 0.020), (0.095, -0.122, 0.006), (0.090, -0.152, -0.014)),
            ((0.040, -0.034, -0.045), (0.070, -0.074, -0.064), (0.088, -0.110, -0.094), (0.083, -0.138, -0.122)),
        ]
        for s in (-1, 1):
            for (root, knee, mid, foot) in legs:
                pts = _leg_curve(s, root, knee, foot, mid)
                add_tube(
                    model,
                    pts,
                    [0.011, 0.009, 0.007, 0.0045],
                    sides=4,
                    tag=T_LIMB,
                    smooth_samples=2,
                )

    else:
        # ---- fuzzy moth thorax ----------------------------------------------
        add_loft(
            model,
            [
                {"z": -0.105, "cy": 0.004, "rx": 0.090, "ry": 0.082},
                {"z": -0.070, "cy": 0.012, "rx": 0.120, "ry": 0.110},
                {"z": -0.020, "cy": 0.018, "rx": 0.138, "ry": 0.124},
                {"z": 0.040, "cy": 0.020, "rx": 0.135, "ry": 0.121},
                {"z": 0.095, "cy": 0.021, "rx": 0.115, "ry": 0.104},
                {"z": 0.135, "cy": 0.022, "rx": 0.078, "ry": 0.074},
                {"z": 0.160, "cy": 0.022, "rx": 0.050, "ry": 0.050},
            ],
            sides=12,
            tag=T_BODY,
        )
        # thick fur ruff: front, middle shoulders, rear, and a dorsal crest
        _fluff_ring(model, 0.120, 0.022, 0.088, 0.082, 14, 0.060, 0.026, phase=0.1, tilt_back=0.10)
        _fluff_ring(model, 0.045, 0.020, 0.128, 0.116, 18, 0.062, 0.027, phase=0.2, tilt_back=0.30,
                    arc_filter=lambda sx, sy: sy > -0.45)
        _fluff_ring(model, -0.045, 0.015, 0.125, 0.112, 15, 0.062, 0.027, phase=0.05, tilt_back=0.55,
                    arc_filter=lambda sx, sy: sy > -0.35)
        _fluff_ring(model, -0.095, 0.009, 0.102, 0.092, 12, 0.050, 0.024, phase=0.25, tilt_back=0.78,
                    arc_filter=lambda sx, sy: sy > -0.2)
        for i, z in enumerate((-0.06, -0.01, 0.04, 0.09)):
            add_spike(model, (0.0, 0.142 + 0.004 * i, z), (0.0, 0.85, -0.35), 0.070, 0.038, tag=T_FUZZ)

        # ---- plush moth abdomen ---------------------------------------------
        add_loft(
            model,
            [
                {"z": -0.455, "cy": -0.044, "rx": 0.005, "ry": 0.005},
                {"z": -0.420, "cy": -0.038, "rx": 0.025, "ry": 0.022},
                {"z": -0.375, "cy": -0.030, "rx": 0.045, "ry": 0.039},
                {"z": -0.320, "cy": -0.021, "rx": 0.064, "ry": 0.055},
                {"z": -0.255, "cy": -0.010, "rx": 0.078, "ry": 0.068},
                {"z": -0.185, "cy": 0.000, "rx": 0.087, "ry": 0.075},
                {"z": -0.115, "cy": 0.006, "rx": 0.086, "ry": 0.073},
                {"z": -0.060, "cy": 0.008, "rx": 0.070, "ry": 0.060},
            ],
            sides=12,
            tag=T_BODY,
        )
        # a few extra fuzzy tufts on the abdomen flanks
        for z, cy, rx, ry in ((-0.135, 0.006, 0.086, 0.073), (-0.225, -0.005, 0.083, 0.071), (-0.31, -0.019, 0.066, 0.056)):
            _fluff_ring(model, z, cy, rx, ry, 12, 0.030, 0.020, phase=0.25, tilt_back=0.55,
                        arc_filter=lambda sx, sy: abs(sx) > 0.55 and sy > -0.25)

        # ---- head and eyes ---------------------------------------------------
        add_ellipsoid(model, (0, 0.020, 0.175), (0.067, 0.062, 0.062), u=10, v=7, tag=T_HEAD)
        for s in (-1, 1):
            add_ellipsoid(model, (s * 0.050, 0.033, 0.201), (0.030, 0.036, 0.031), u=10, v=6, tag=T_EYE)

        # ---- feathery bipectinate antennae ----------------------------------
        for s in (-1, 1):
            shaft = [
                (s * 0.030, 0.068, 0.186),
                (s * 0.065, 0.108, 0.242),
                (s * 0.105, 0.144, 0.305),
                (s * 0.150, 0.174, 0.370),
                (s * 0.196, 0.196, 0.430),
                (s * 0.228, 0.208, 0.470),
            ]
            add_tube(model, shaft, [0.012, 0.010, 0.008, 0.007, 0.006, 0.004], sides=5, tag=T_ANT)
            dense = _catmull_open(shaft, 6)
            m = len(dense)
            for k in range(2, m - 1):
                t = k / (m - 1)
                p = dense[k]
                tangent = (dense[min(m - 1, k + 1)] - dense[max(0, k - 1)]).normalized()
                # feather plane: mostly up and slightly back, perpendicular to shaft
                ref = Vector((0.0, 0.85, -0.35))
                w = ref - tangent * ref.dot(tangent)
                if w.length < 1e-4:
                    w = Vector((0.0, 1.0, 0.0))
                w.normalize()
                feather = math.sin(math.pi * (0.12 + 0.82 * t))
                blen = 0.018 + 0.046 * feather
                for sign in (-1, 1):
                    d = (w * sign + tangent * 0.28).normalized()
                    b = p + d * blen
                    add_tube(
                        model,
                        [p, b],
                        [0.009 * (0.65 + 0.35 * feather), 0.0025],
                        sides=3,
                        tag=T_ANT,
                        cap=False,
                        flat=False,
                    )

        # ---- legs ------------------------------------------------------------
        legs = [
            ((0.040, -0.060, 0.085), (0.078, -0.100, 0.110), (0.094, -0.136, 0.132), (0.088, -0.160, 0.138)),
            ((0.048, -0.070, 0.020), (0.086, -0.112, 0.022), (0.104, -0.150, 0.006), (0.100, -0.174, -0.014)),
            ((0.045, -0.062, -0.045), (0.080, -0.102, -0.068), (0.100, -0.138, -0.102), (0.096, -0.158, -0.128)),
        ]
        for s in (-1, 1):
            for (root, knee, mid, foot) in legs:
                pts = _leg_curve(s, root, knee, foot, mid)
                add_tube(
                    model,
                    pts,
                    [0.014, 0.012, 0.009, 0.006],
                    sides=4,
                    tag=T_LIMB,
                    smooth_samples=2,
                )


# ---------------------------------------------------------------------------
# Snail
# ---------------------------------------------------------------------------
def build_snail():
    # soft body -------------------------------------------------------------
    body_stations = [
        {"z": -0.520, "cy": 0.028, "rx": 0.004, "ry": 0.004},
        {"z": -0.475, "cy": 0.038, "rx": 0.042, "ry": 0.028},
        {"z": -0.395, "cy": 0.052, "rx": 0.100, "ry": 0.050},
        {"z": -0.275, "cy": 0.070, "rx": 0.155, "ry": 0.064},
        {"z": -0.130, "cy": 0.079, "rx": 0.182, "ry": 0.071},
        {"z": 0.020, "cy": 0.082, "rx": 0.188, "ry": 0.075},
        {"z": 0.150, "cy": 0.086, "rx": 0.178, "ry": 0.078},
        {"z": 0.250, "cy": 0.100, "rx": 0.156, "ry": 0.083},
        {"z": 0.335, "cy": 0.126, "rx": 0.144, "ry": 0.093},
        {"z": 0.405, "cy": 0.150, "rx": 0.151, "ry": 0.112},
        {"z": 0.465, "cy": 0.157, "rx": 0.128, "ry": 0.104},
        {"z": 0.515, "cy": 0.148, "rx": 0.088, "ry": 0.078},
        {"z": 0.545, "cy": 0.136, "rx": 0.040, "ry": 0.040},
        {"z": 0.560, "cy": 0.128, "rx": 0.005, "ry": 0.005},
    ]
    belly = C("#efe1c6")
    mid = C("#d8c09a")
    top = C("#c4a67f")
    head_tint = C("#e2c8a0")

    def body_col(x, y, z):
        if z > 0.34:
            t = clamp((y - 0.04) / 0.22, 0.0, 1.0)
            c = mixc(mid, head_tint, 0.55 + 0.25 * t)
            # slightly warmer muzzle
            return mixc(c, top, 0.18 * clamp((z - 0.42) / 0.14, 0.0, 1.0))
        t = clamp((y - 0.005) / 0.155, 0.0, 1.0)
        c = mixc(belly, mid, smoothstep(0.05, 0.55, t))
        c = mixc(c, top, smoothstep(0.6, 1.0, t))
        # very soft mottled shading on the flanks
        c = shade(c, 0.97 + 0.035 * math.sin(z * 26.0 + y * 18.0))
        return c

    add_loft("snail_body", body_stations, sides=18, color_fn=body_col)

    # upper eye stalks + eyes + lower tentacles ------------------------------
    stalk = C("#d4b98f")
    stalk_lite = C("#e7cfa9")
    eye_dark = C("#2c1e17")
    eye_lite = C("#fff4d9")
    for s in (-1, 1):
        add_tube(
            "snail_body",
            [
                (s * 0.052, 0.222, 0.398),
                (s * 0.072, 0.300, 0.430),
                (s * 0.096, 0.376, 0.470),
                (s * 0.110, 0.436, 0.492),
            ],
            [0.027, 0.023, 0.019, 0.017],
            sides=7,
            color_fn=lambda x, y, z: mixc(stalk, stalk_lite, clamp((y - 0.2) / 0.24, 0.0, 1.0)),
            smooth_samples=2,
        )
        add_ellipsoid("snail_body", (s * 0.113, 0.448, 0.495), (0.041, 0.043, 0.040), u=10, v=7, color=eye_dark)
        add_ellipsoid("snail_body", (s * 0.123, 0.464, 0.520), (0.012, 0.012, 0.010), u=6, v=4, color=eye_lite)
        # lower sensory tentacles
        add_tube(
            "snail_body",
            [
                (s * 0.042, 0.148, 0.500),
                (s * 0.055, 0.108, 0.543),
                (s * 0.066, 0.090, 0.574),
            ],
            [0.021, 0.016, 0.013],
            sides=6,
            color_fn=lambda x, y, z: mixc(stalk, stalk_lite, 0.45),
            smooth_samples=2,
        )
        add_ellipsoid("snail_body", (s * 0.068, 0.084, 0.583), (0.020, 0.020, 0.020), u=7, v=5, color=stalk_lite)

    # spiral shell ----------------------------------------------------------
    CY = 0.266
    CZ = -0.098
    R_IN = 0.020
    R_OUT = 0.164
    TUBE0 = 0.012
    TUBE1 = 0.070
    TURNS = 3.15
    PHI_END = -0.20

    shell_dark = C("#643b1e")
    shell_base = C("#a76635")
    shell_light = C("#e3b374")
    shell_gold = C("#f4d5a1")
    shell_inside_rim = C("#6e4325")
    shell_inside_deep = C("#2e1a0f")

    def shell_point(u, v):
        theta = TAU * u
        t = v
        phi = PHI_END - (1.0 - t) * TURNS * TAU
        R = R_IN * ((R_OUT / R_IN) ** t)
        tube = TUBE0 + (TUBE1 - TUBE0) * (t ** 1.10)
        # tiny growth ribs and a flared pale lip at the aperture
        tube *= 1.0 + 0.024 * math.sin(phi * 15.0 + theta * 0.7) * (0.35 + 0.65 * t)
        flare = smoothstep(0.925, 1.0, t)
        tube += 0.014 * flare
        radial = math.cos(theta) * tube * 0.96
        lateral = math.sin(theta) * tube * 1.36
        y = CY + math.sin(phi) * R + math.sin(phi) * radial
        z = CZ + math.cos(phi) * R + math.cos(phi) * radial
        x = lateral
        return (x, y, z)

    def shell_col(u, v, x, y, z):
        theta = TAU * u
        t = v
        phi = PHI_END - (1.0 - t) * TURNS * TAU
        base = mixc(shell_dark, shell_base, 0.25 + 0.75 * t)
        # spiral growth bands (more contrast so the whorl reads from a distance)
        grain = 0.5 + 0.5 * math.sin(phi * 5.3 + u * TAU * 0.21)
        c = mixc(base, shell_light, 0.30 * grain + 0.12 * smoothstep(0.2, 1.0, t))
        c = mixc(c, shell_dark, 0.26 * (1.0 - grain) * (0.35 + 0.65 * t))
        # rounded shading: highlight along the outer crest of the tube
        crest = clamp(math.cos(theta), 0.0, 1.0)
        c = mixc(c, shell_light, 0.28 * crest * (0.4 + 0.6 * t))
        underside = clamp(-math.cos(theta) * 0.6 + -math.sin(theta) * 0.4, 0.0, 1.0)
        c = mixc(c, shell_dark, 0.30 * underside)
        # pale flared lip
        c = mixc(c, shell_gold, smoothstep(0.90, 1.0, t) * 0.78)
        # inner shadows near apex
        c = mixc(c, shell_dark, (1.0 - t) * 0.25)
        return c

    add_grid(
        "snail_shell",
        18,
        46,
        lambda u, v: shell_point(u, v),
        wrap_u=True,
        wrap_v=False,
        color_fn=shell_col,
        flip=False,
    )

    # recessed conical aperture: warm rim -> deep umber centre ----------------
    cap_rings = 6
    cap_verts = []
    cap_cols = []
    cap_faces = []
    rim_n = 24
    # outer rim points (match the shell's last ring)
    rim = [Vector(shell_point(i / rim_n, 1.0)) for i in range(rim_n)]
    center_outer = Vector((0.0, 0.0, 0.0))
    for p in rim:
        center_outer += p
    center_outer /= rim_n
    inset_dir = Vector((0.0, math.sin(PHI_END), math.cos(PHI_END)))
    depth_axis = -inset_dir  # push the centre back into the shell
    disc_center = center_outer + depth_axis * 0.036

    for r in range(cap_rings):
        frac = 0.20 + 0.80 * (r / (cap_rings - 1))
        depth = (1.0 - frac * frac) * 0.032
        c = mixc(shell_inside_rim, shell_inside_deep, clamp(1.0 - frac * 0.9, 0.0, 1.0) * 0.85)
        for i in range(rim_n):
            p = center_outer + (rim[i] - center_outer) * frac + depth_axis * (0.008 + 0.030 * (1.0 - frac))
            cap_verts.append(tuple(p))
            cap_cols.append(c)

    for r in range(cap_rings - 1):
        a0 = r * rim_n
        b0 = (r + 1) * rim_n
        for i in range(rim_n):
            i2 = (i + 1) % rim_n
            # outward-facing toward the aperture
            cap_faces.append((a0 + i, b0 + i, b0 + i2))
            cap_faces.append((a0 + i, b0 + i2, a0 + i2))
    # tiny centre cap
    cidx = len(cap_verts)
    cap_verts.append(tuple(center_outer + depth_axis * 0.040))
    cap_cols.append(shell_inside_deep)
    for i in range(rim_n):
        i2 = (i + 1) % rim_n
        cap_faces.append((cidx, i, i2))
    emit("snail_shell", cap_verts, cap_faces, colors=cap_cols)


# ---------------------------------------------------------------------------
# Honeybee
# ---------------------------------------------------------------------------
def build_bee():
    model = "bee_body"
    dark = C("#2b1d13")
    dark2 = C("#3d2916")
    gold = C("#d99b2c")
    gold_lite = C("#f2c352")
    pale = C("#f7d47c")
    eye_col = C("#17100c")
    head_dark = C("#2c1f15")
    head_amber = C("#8f6127")
    leg_dark = C("#302013")
    leg_warm = C("#5b3a1c")

    # ---- head --------------------------------------------------------------
    def head_col(x, y, z):
        t = clamp((y - 0.0) / 0.10, 0.0, 1.0)
        front = clamp((z - 0.22) / 0.10, 0.0, 1.0)
        c = mixc(head_dark, head_amber, 0.22 + 0.32 * t * (0.4 + 0.6 * front))
        return c

    add_ellipsoid(model, (0, 0.020, 0.245), (0.096, 0.092, 0.086), u=12, v=7, color_fn=head_col)
    for s in (-1, 1):
        def eye_col(x, y, z):
            return mixc(C("#130d09"), C("#2b1c13"), clamp((y + 0.01) / 0.11, 0.0, 1.0))
        add_ellipsoid(model, (s * 0.081, 0.038, 0.254), (0.033, 0.060, 0.053), u=10, v=7, color_fn=eye_col)
    for (ox, oy, oz, r) in ((0.0, 0.098, 0.252, 0.011), (-0.026, 0.092, 0.248, 0.009), (0.026, 0.092, 0.248, 0.009)):
        add_ellipsoid(model, (ox, oy, oz), (r, r, r), u=6, v=4, color=C("#18110c"))
    # short proboscis tucked under the head
    add_tube(
        model,
        [(0, -0.040, 0.288), (0, -0.062, 0.306), (0, -0.074, 0.328)],
        [0.017, 0.012, 0.007],
        sides=5,
        color=C("#4a2f18"),
        smooth_samples=2,
    )

    # ---- antennae ----------------------------------------------------------
    for s in (-1, 1):
        pts = [
            (s * 0.030, 0.070, 0.286),
            (s * 0.052, 0.118, 0.326),
            (s * 0.074, 0.146, 0.365),
            (s * 0.084, 0.136, 0.421),
            (s * 0.093, 0.115, 0.466),
            (s * 0.098, 0.098, 0.500),
        ]
        add_tube(
            model,
            pts,
            [0.015, 0.012, 0.010, 0.009, 0.008, 0.0055],
            sides=5,
            colors=[C("#3a2716"), C("#4a3018"), C("#5b3a1c"), C("#3d2715"), C("#2c1c10"), C("#25170d")],
            smooth_samples=2,
        )

    # ---- thorax ------------------------------------------------------------
    def thorax_col(x, y, z):
        top = clamp((y - 0.02) / 0.125, 0.0, 1.0)
        dorsal = clamp((y - 0.075) / 0.06, 0.0, 1.0) * clamp(1.0 - abs(z - 0.02) / 0.13, 0.0, 1.0)
        c = mixc(dark2, gold, 0.35 + 0.55 * top)
        c = mixc(c, gold_lite, 0.22 * clamp(1.0 - abs(z - 0.09) / 0.11, 0.0, 1.0) * top)
        c = mixc(c, dark, 0.58 * dorsal)
        c = mixc(c, C("#22160e"), 0.30 * clamp(-y / 0.08, 0.0, 1.0))
        return c

    thorax_stations = []
    # z, rx, ry, cy
    prof = [
        (-0.085, 0.032, 0.030, 0.018),
        (-0.060, 0.086, 0.080, 0.020),
        (-0.010, 0.130, 0.121, 0.022),
        (0.052, 0.145, 0.133, 0.024),
        (0.105, 0.132, 0.122, 0.024),
        (0.155, 0.094, 0.090, 0.022),
        (0.188, 0.040, 0.040, 0.020),
        (0.198, 0.005, 0.005, 0.020),
    ]
    for z, rx, ry, cy in prof:
        thorax_stations.append({"z": z, "cy": cy, "rx": rx, "ry": ry})
    add_loft(model, thorax_stations, sides=16, color_fn=thorax_col)

    # thorax fuzz tufts (skip the underside)
    for ring_i, (z, cy, rx, ry, count, ln, ph) in enumerate(
        (
            (0.125, 0.024, 0.092, 0.088, 13, 0.034, 0.0),
            (0.070, 0.024, 0.128, 0.118, 16, 0.038, 0.25),
            (0.010, 0.022, 0.142, 0.130, 16, 0.038, 0.1),
            (-0.035, 0.020, 0.132, 0.120, 13, 0.032, 0.3),
        )
    ):
        for i in range(count):
            a = ph + TAU * i / count
            sx, sy = math.cos(a), math.sin(a)
            if sy < -0.28:
                continue
            base = (rx * sx, cy + ry * sy, z)
            direction = Vector((sx * 0.9, sy * 0.9 + 0.12, -0.18 + 0.08 * ring_i)).normalized()
            col = mixc(gold, gold_lite, 0.35 + 0.35 * math.sin(i * 2.1 + ring_i))
            if i % 4 == 0:
                col = mixc(col, pale, 0.45)
            add_spike(model, base, direction, ln + 0.006 * math.sin(i * 1.7), 0.022, color=col)

    # ---- abdomen -----------------------------------------------------------
    abdomen_prof = [
        (-0.405, -0.060, 0.006, 0.006),
        (-0.390, -0.058, 0.024, 0.023),
        (-0.360, -0.053, 0.052, 0.048),
        (-0.315, -0.046, 0.083, 0.076),
        (-0.260, -0.037, 0.108, 0.099),
        (-0.200, -0.026, 0.123, 0.112),
        (-0.140, -0.014, 0.127, 0.116),
        (-0.090, -0.002, 0.120, 0.110),
        (-0.050, 0.008, 0.095, 0.088),
        (-0.022, 0.014, 0.052, 0.050),
    ]

    def abdomen_col(x, y, z):
        c = mixc(C("#22150d"), dark2, 0.25 + 0.25 * clamp((y + 0.1) / 0.2, 0.0, 1.0))
        for center in (-0.075, -0.135, -0.195, -0.253, -0.309, -0.360):
            w = 1.0 - smoothstep(0.011, 0.024, abs(z - center))
            if w > 0.0:
                top = clamp((y + 0.08) / 0.18, 0.0, 1.0)
                band = mixc(gold, gold_lite, 0.25 + 0.60 * top)
                c = mixc(c, band, w * 0.98)
        # pale fuzzy shoulder at the base
        c = mixc(c, pale, 0.35 * smoothstep(-0.03, -0.055, z) * clamp((y + 0.02) / 0.14, 0.0, 1.0))
        return c

    # resample profile every ~0.016 in z for crisp bands
    abd_stations = []
    z_start, z_end = -0.405, -0.022
    steps = 26
    for i in range(steps + 1):
        z = lerp(z_start, z_end, i / steps)
        # interpolate control profile
        for k in range(len(abdomen_prof) - 1):
            z0, cy0, rx0, ry0 = abdomen_prof[k]
            z1, cy1, rx1, ry1 = abdomen_prof[k + 1]
            if z0 <= z <= z1:
                tt = (z - z0) / (z1 - z0)
                # smooth-ish interpolation
                tt = tt * tt * (3 - 2 * tt) * 0.35 + tt * 0.65
                abd_stations.append(
                    {"z": z, "cy": lerp(cy0, cy1, tt), "rx": lerp(rx0, rx1, tt), "ry": lerp(ry0, ry1, tt)}
                )
                break
    add_loft(model, abd_stations, sides=14, color_fn=abdomen_col)

    # ---- legs + pollen baskets ---------------------------------------------
    leg_specs = [
        (
            ((0.058, -0.078, 0.118), (0.112, -0.122, 0.150), (0.152, -0.166, 0.195), (0.166, -0.205, 0.226), (0.152, -0.235, 0.230)),
            0.017,
        ),
        (
            ((0.080, -0.084, 0.060), (0.136, -0.128, 0.075), (0.184, -0.174, 0.082), (0.207, -0.205, 0.058), (0.210, -0.235, 0.030)),
            0.018,
        ),
        (
            ((0.078, -0.078, 0.008), (0.130, -0.118, -0.012), (0.172, -0.164, -0.052), (0.196, -0.192, -0.088), (0.193, -0.222, -0.118)),
            0.019,
        ),
    ]
    for s in (-1, 1):
        for pts, r0 in leg_specs:
            wpts = [(s * p[0], p[1], p[2]) for p in pts]
            add_tube(
                model,
                wpts,
                [r0, r0 * 0.88, r0 * 0.72, r0 * 0.54, r0 * 0.36],
                sides=4,
                colors=[leg_dark, leg_warm, leg_dark, leg_dark, C("#61401f")],
                smooth_samples=2,
            )
        # golden pollen basket on the hind tibia
        add_ellipsoid(model, (s * 0.163, -0.148, -0.046), (0.031, 0.030, 0.036), u=8, v=5, color_fn=lambda x, y, z: mixc(C("#c98a22"), C("#f8ca4c"), clamp((y + 0.01) / 0.06, 0.0, 1.0)))


# ---------------------------------------------------------------------------
# Dragonfly
# ---------------------------------------------------------------------------
def build_dragonfly(variant=0):
    model = f"dragonfly_body_{variant}"
    if variant == 0:
        col_main = C("#2589c8")
        col_lite = C("#7ed8f2")
        col_dark = C("#123d5c")
        col_thorax = C("#3a8fa1")
        col_thorax_lite = C("#5fb5c2")
        col_head = C("#1f586f")
        col_eye_lite = C("#84e8f8")
        col_eye_dark = C("#1d506b")
        col_limb = C("#1c3f50")
    else:
        col_main = C("#27a67d")
        col_lite = C("#a4f2c8")
        col_dark = C("#10513b")
        col_thorax = C("#2f8d74")
        col_thorax_lite = C("#62c9a2")
        col_head = C("#1b6153")
        col_eye_lite = C("#a8f7d4")
        col_eye_dark = C("#1d5a51")
        col_limb = C("#18463c")

    # ---- thorax ------------------------------------------------------------
    def thorax_col(x, y, z):
        top = clamp((y + 0.04) / 0.14, 0.0, 1.0)
        c = mixc(col_thorax, col_thorax_lite, 0.15 + 0.45 * top)
        # oblique pale shoulder flashes and darker sutures
        flash = math.exp(-((z - 0.045) / 0.028) ** 2) * clamp(1.0 - abs(y - 0.05) / 0.08, 0.0, 1.0)
        c = mixc(c, col_lite, 0.30 * flash)
        groove = math.exp(-((z + 0.035) / 0.018) ** 2)
        c = mixc(c, col_dark, 0.40 * groove)
        c = mixc(c, col_dark, 0.35 * clamp(-y / 0.10, 0.0, 1.0))
        return c

    add_loft(
        model,
        [
            {"z": -0.12, "cy": 0.002, "rx": 0.052, "ry": 0.052},
            {"z": -0.09, "cy": 0.005, "rx": 0.080, "ry": 0.077},
            {"z": -0.03, "cy": 0.008, "rx": 0.098, "ry": 0.092},
            {"z": 0.04, "cy": 0.010, "rx": 0.101, "ry": 0.095},
            {"z": 0.085, "cy": 0.008, "rx": 0.087, "ry": 0.083},
            {"z": 0.120, "cy": 0.005, "rx": 0.062, "ry": 0.060},
        ],
        sides=12,
        color_fn=thorax_col,
    )

    # ---- segmented abdomen -------------------------------------------------
    base_z = -0.105
    total_len = 0.545
    nseg = 10
    seg_len = total_len / nseg
    sides = 10

    def abd_radius(t):
        controls = [(0.0, 0.052), (0.14, 0.057), (0.38, 0.052), (0.62, 0.043), (0.84, 0.030), (1.0, 0.017)]
        for k in range(len(controls) - 1):
            t0, r0 = controls[k]
            t1, r1 = controls[k + 1]
            if t0 <= t <= t1:
                f = (t - t0) / (t1 - t0)
                return lerp(r0, r1, f)
        return controls[-1][1]

    for seg in range(nseg):
        z_front = base_z - seg * seg_len
        z_back = z_front - seg_len
        # global t at each end
        t_front = clamp((base_z - z_front) / total_len, 0.0, 1.0)
        t_back = clamp((base_z - z_back) / total_len, 0.0, 1.0)
        r_front = abd_radius(t_front)
        r_back = abd_radius(t_back)

        fracs = (0.0, 0.24, 0.70, 1.0)
        radii_mul = (0.88, 1.0, 1.0, 0.88)
        cols = (col_dark, col_main, col_lite if seg % 2 == 0 else col_main, col_dark)
        stations = []
        # z increasing: back -> front
        for f, rm, col in reversed(list(zip(fracs, radii_mul, cols))):
            z = lerp(z_front, z_back, f)
            r = lerp(r_front, r_back, f) * rm
            stations.append({"z": z, "cy": 0.006 - 0.012 * clamp((base_z - z) / total_len, 0, 1), "rx": r, "ry": r * 1.03, "color": mixc(col, col_lite if col == col_main else col, 0.12 * (1.0 - f))})
        add_loft(model, stations, sides=sides)

    # terminal claspers
    for s in (-1, 1):
        pts = [
            (s * 0.015, -0.006, -0.632),
            (s * 0.023, 0.002, -0.674),
            (s * 0.020, 0.012, -0.704),
        ]
        add_tube(model, pts, [0.013, 0.010, 0.004], sides=4, colors=[col_dark, col_main, col_lite], smooth_samples=2)
    add_tube(model, [(0, -0.006, -0.64), (0, 0.0, -0.685)], [0.012, 0.003], sides=4, color=col_dark)

    # ---- head, eyes, mouthparts -------------------------------------------
    def head_col(x, y, z):
        top = clamp((y + 0.04) / 0.11, 0.0, 1.0)
        return mixc(col_dark, col_head, 0.25 + 0.65 * top)

    add_ellipsoid(model, (0, 0.016, 0.166), (0.084, 0.076, 0.062), u=12, v=7, color_fn=head_col)
    for s in (-1, 1):
        def eye_col(x, y, z):
            top = clamp((y - 0.005) / 0.095, 0.0, 1.0)
            front = clamp((z - 0.13) / 0.10, 0.0, 1.0)
            c = mixc(col_eye_dark, col_eye_lite, 0.18 + 0.62 * top)
            c = mixc(c, col_lite, 0.20 * front * top)
            return c
        add_ellipsoid(model, (s * 0.053, 0.044, 0.176), (0.060, 0.066, 0.062), u=12, v=8, color_fn=eye_col)
        # dark pseudopupil / eye spot at the front
        add_ellipsoid(model, (s * 0.063, 0.038, 0.228), (0.018, 0.021, 0.014), u=6, v=4, color=C("#0c202c"))
    add_ellipsoid(model, (0, -0.032, 0.186), (0.049, 0.030, 0.045), u=9, v=5, color_fn=lambda x, y, z: mixc(col_dark, col_thorax, 0.25))

    # tiny bristle antennae
    for s in (-1, 1):
        add_tube(
            model,
            [(s * 0.020, 0.084, 0.208), (s * 0.035, 0.104, 0.250), (s * 0.050, 0.112, 0.286)],
            [0.006, 0.004, 0.0015],
            sides=4,
            color=col_limb,
        )

    # ---- legs --------------------------------------------------------------
    leg_sets = [
        ((0.060, -0.064, 0.082), (0.110, -0.108, 0.112), (0.142, -0.165, 0.152), (0.132, -0.200, 0.176)),
        ((0.074, -0.072, 0.014), (0.138, -0.116, 0.018), (0.185, -0.174, 0.014), (0.196, -0.212, 0.034)),
        ((0.070, -0.068, -0.058), (0.128, -0.114, -0.086), (0.170, -0.172, -0.108), (0.178, -0.208, -0.090)),
    ]
    for s in (-1, 1):
        for pts in leg_sets:
            wpts = [(s * p[0], p[1], p[2]) for p in pts]
            # add a little extra knuckle
            dense = _catmull_open(wpts, 3)
            rr = []
            for i in range(len(dense)):
                t = i / (len(dense) - 1)
                rr.append(lerp(0.013, 0.0035, t ** 0.8))
            add_tube(model, dense, rr, sides=4, color=col_limb)


# ---------------------------------------------------------------------------
# Bee & dragonfly wing blades (UV 0..1, root at left, tip at right)
# ---------------------------------------------------------------------------


def closed_catmull_2d(points, samples_per_seg=3):
    """Closed Catmull-Rom through 2D (x,z) control points -> smooth outline."""
    pts = [Vector((p[0], 0.0, p[1])) for p in points]
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        for j in range(samples_per_seg):
            t = j / samples_per_seg
            t2, t3 = t * t, t * t * t
            p = 0.5 * (
                (2 * p1)
                + (-p0 + p2) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
            )
            out.append((p.x, p.z))
    return out


def add_wing_blade(model, outline_ctrl, root, lift=0.025, twist=0.0, levels=(0.28, 0.55, 0.80, 1.0)):
    """Smooth radial wing blade from an (x,z) outline and a root point.

    Wing normal faces +Y. UVs are 0..1 over the wing bounding box so one
    generic venated texture maps cleanly to every wing.
    """
    outline = closed_catmull_2d(outline_ctrl, 3)
    xs = [p[0] for p in outline] + [root[0]]
    zs = [p[1] for p in outline] + [root[1]]
    xmin, xmax = min(xs), max(xs)
    zmin, zmax = min(zs), max(zs)
    M = len(outline)
    L = len(levels)

    verts = []
    uvs = []
    colors = []
    # centre/root vertex
    def camber(x, z, f):
        u = (x - xmin) / max(1e-6, xmax - xmin)
        v = (z - zmin) / max(1e-6, zmax - zmin)
        y = lift * (u ** 1.35) + lift * 0.5 * (v - 0.5) * u + twist * (v - 0.5) * u
        # trailing edge gently droops for a living membrane
        y += 0.010 * math.sin(math.pi * u) * math.sin(math.pi * v)
        return y

    def uv_of(x, z):
        return ((x - xmin) / (xmax - xmin), (z - zmin) / (zmax - zmin))

    rx, rz = root
    ry = camber(rx, rz, 0.0)
    verts.append((rx, ry, rz))
    uvs.append(uv_of(rx, rz))

    for li, f in enumerate(levels):
        for (ox, oz) in outline:
            x = lerp(rx, ox, f)
            z = lerp(rz, oz, f)
            verts.append((x, camber(x, z, f), z))
            uvs.append(uv_of(x, z))

    faces = []
    # ring 0 indices start at 1
    for i in range(M):
        i2 = (i + 1) % M
        faces.append((0, 1 + i2, 1 + i))  # centre fan, +Y outward
    for li in range(L - 1):
        r0 = 1 + li * M
        r1 = 1 + (li + 1) * M
        for i in range(M):
            i2 = (i + 1) % M
            a, b, c, d = r0 + i, r0 + i2, r1 + i2, r1 + i
            faces.append((a, b, c))
            faces.append((a, c, d))
    emit(model, verts, faces, uvs=uvs)


def build_friend_wings():
    # ---- bee: right forewing + hindwing combined ---------------------------
    bee_model = "bee_wing"
    # forewing: controlled rounded blade pointing out & slightly forward
    fore = [
        (0.020, 0.012),
        (0.055, 0.095),
        (0.145, 0.180),
        (0.260, 0.225),
        (0.365, 0.215),
        (0.432, 0.170),
        (0.425, 0.105),
        (0.355, 0.050),
        (0.245, 0.015),
        (0.135, -0.005),
        (0.060, -0.015),
    ]
    add_wing_blade(bee_model, fore, root=(0.055, 0.035), lift=0.024, twist=0.012)
    # hindwing: smaller, swept slightly back
    hind = [
        (0.022, -0.032),
        (0.075, -0.105),
        (0.170, -0.148),
        (0.275, -0.140),
        (0.342, -0.095),
        (0.352, -0.045),
        (0.310, -0.005),
        (0.225, 0.020),
        (0.125, 0.022),
        (0.058, 0.006),
    ]
    add_wing_blade(bee_model, hind, root=(0.060, -0.030), lift=0.018, twist=-0.008)

    # ---- dragonfly: long slender forewing + broader hindwing ---------------
    dm = "dragonfly_wing"
    dfore = [
        (0.018, 0.028),
        (0.080, 0.064),
        (0.200, 0.086),
        (0.360, 0.102),
        (0.520, 0.118),
        (0.635, 0.124),
        (0.688, 0.104),
        (0.672, 0.076),
        (0.560, 0.056),
        (0.400, 0.044),
        (0.220, 0.024),
        (0.075, 0.010),
    ]
    add_wing_blade(dm, dfore, root=(0.060, 0.045), lift=0.030, twist=0.006, levels=(0.25, 0.50, 0.75, 1.0))

    dhind = [
        (0.016, 0.000),
        (0.070, 0.036),
        (0.180, 0.056),
        (0.330, 0.068),
        (0.480, 0.066),
        (0.578, 0.046),
        (0.606, 0.008),
        (0.566, -0.042),
        (0.478, -0.080),
        (0.350, -0.098),
        (0.210, -0.088),
        (0.090, -0.052),
        (0.036, -0.024),
    ]
    add_wing_blade(dm, dhind, root=(0.058, 0.000), lift=0.024, twist=-0.008, levels=(0.25, 0.50, 0.75, 1.0))


# ---------------------------------------------------------------------------
# Build all models
# ---------------------------------------------------------------------------


def build_all():
    build_wing()
    build_bf_body(False)
    build_bf_body(True)
    build_snail()
    build_bee()
    build_dragonfly(0)
    build_dragonfly(1)
    build_friend_wings()


# ---------------------------------------------------------------------------
# Export raw JSON + create a nicely organised Blender preview scene
# ---------------------------------------------------------------------------


def export_json():
    out = {"bit": "Flutterfield critter models - generated by tools/blender/build_critters.py", "models": {}}
    for name, b in MODELS.items():
        vcount = len(b["positions"]) // 3
        if max(b["indices"], default=0) >= 65535:
            raise ValueError(f"{name}: too many vertices for Uint16 indices")
        entry = {
            "vertexCount": vcount,
            "triangles": len(b["indices"]) // 3,
            "positions": [round(float(v), 6) for v in b["positions"]],
            "indices": [int(v) for v in b["indices"]],
        }
        if b["has_uv"]:
            entry["uvs"] = [round(float(v), 6) for v in b["uvs"]]
        if b["has_color"]:
            entry["colors"] = [round(float(v), 5) for v in b["colors"]]
        if b["has_tag"]:
            entry["tags"] = [int(v) for v in b["tags"]]
        out["models"][name] = entry
    OUT_JSON.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    return out


def _preview_material(name, roughness=0.55, metalness=0.02):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is not None:
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metalness
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def build_preview_scene(models):
    """Create editable Blender objects, one mesh per generated model."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Flutterfield Critters"
    col = bpy.data.collections.new("Flutterfield Critters")
    scene.collection.children.link(col)

    # palette used only for tag-driven preview bodies
    tag_preview = [
        (0.16, 0.11, 0.08), (0.55, 0.36, 0.16), (0.14, 0.09, 0.07), (0.02, 0.015, 0.012),
        (0.08, 0.055, 0.035), (0.58, 0.24, 0.05), (0.45, 0.32, 0.16),
    ]
    mat_body = _preview_material("FF Matte Chitin", 0.55, 0.02)
    mat_shell = _preview_material("FF Glossy Shell", 0.25, 0.08)
    mat_wing = _preview_material("FF Wing Membrane", 0.35, 0.0)

    # fine grid spacing for the preview layout
    slots = {
        "wing": (0, 1.4),
        "body_butterfly": (0, 0.35),
        "body_moth": (0, -0.45),
        "snail_body": (2.1, 0.7),
        "snail_shell": (2.1, 0.7),
        "bee_body": (4.1, 0.7),
        "bee_wing": (4.1, 0.7),
        "dragonfly_body_0": (6.2, 0.7),
        "dragonfly_body_1": (6.2, -0.45),
        "dragonfly_wing": (6.2, 0.7),
    }
    # offset each wing model for readability vs. its matching body
    wing_offsets = {
        "wing": (0.0, 0.0, 0.0),
        "bee_wing": (0.0, 0.34, 0.0),
        "dragonfly_wing": (0.0, 0.38, 0.0),
    }

    for name, b in MODELS.items():
        pos = b["positions"]
        n = len(pos) // 3
        # Blender preview coords: (x, -z, y)
        bverts = [(pos[i * 3], -pos[i * 3 + 2], pos[i * 3 + 1]) for i in range(n)]
        faces = []
        idx = b["indices"]
        for i in range(0, len(idx), 3):
            faces.append((idx[i], idx[i + 1], idx[i + 2]))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(bverts, [], faces)
        mesh.update()
        col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
        if b["has_color"]:
            cols = b["colors"]
            for i in range(n):
                col_attr.data[i].color = (cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2], 1.0)
        elif b["has_tag"]:
            tags = b["tags"]
            for i in range(n):
                c = tag_preview[tags[i] % len(tag_preview)]
                col_attr.data[i].color = (c[0], c[1], c[2], 1.0)
        else:
            for i in range(n):
                col_attr.data[i].color = (0.62, 0.8, 0.94, 0.5)
        uv_layer = mesh.uv_layers.new(name="UVMap") if b["has_uv"] else None
        if uv_layer is not None:
            uvs = b["uvs"]
            for poly in mesh.polygons:
                for li in poly.loop_indices:
                    vi = mesh.loops[li].vertex_index
                    uv_layer.data[li].uv = (uvs[vi * 2], uvs[vi * 2 + 1])
        for poly in mesh.polygons:
            poly.use_smooth = True
        obj = bpy.data.objects.new(name, mesh)
        col.objects.link(obj)
        obj.location = (wing_offsets.get(name, (0.0, 0.0, 0.0))[0] + slots.get(name, (0.0, 0.0))[0],
                        wing_offsets.get(name, (0.0, 0.0, 0.0))[1] + slots.get(name, (0.0, 0.0))[1],
                        wing_offsets.get(name, (0.0, 0.0, 0.0))[2])
        obj.scale = (1.0, 1.0, 1.0)
        if name == "snail_shell":
            mesh.materials.append(mat_shell)
        elif name.endswith("wing") and name != "wing":
            mesh.materials.append(mat_wing)
        else:
            mesh.materials.append(mat_body)
        obj["generator"] = "tools/blender/build_critters.py"

    # camera + light + sun so the saved .blend opens ready to inspect
    cam_data = bpy.data.cameras.new("Preview Camera")
    cam = bpy.data.objects.new("Preview Camera", cam_data)
    col.objects.link(cam)
    cam.location = (3.2, -6.8, 3.8)
    cam.rotation_euler = (math.radians(64), 0.0, math.radians(8))
    scene.camera = cam
    sun_data = bpy.data.lights.new("Preview Sun", type="SUN")
    sun_data.energy = 3.0
    sun = bpy.data.objects.new("Preview Sun", sun_data)
    col.objects.link(sun)
    sun.rotation_euler = (math.radians(48), math.radians(12), math.radians(24))
    scene.world = bpy.data.worlds.new("Preview World")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs["Color"].default_value = (0.055, 0.09, 0.055, 1.0)
        bg.inputs["Strength"].default_value = 0.8

    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))


def main():
    build_all()
    models = export_json()
    total_tris = sum(m["triangles"] for m in models["models"].values())
    print("\nFlutterfield Blender critter models:")
    for name, m in models["models"].items():
        print(f"  {name:22s} {m['vertexCount']:5d} verts  {m['triangles']:5d} tris")
    print(f"  total: {total_tris} tris -> {OUT_JSON}")
    # Build the preview .blend only when bpy is fully available (normal CLI run).
    try:
        build_preview_scene(models)
        print(f"  preview scene -> {OUT_BLEND}")
    except Exception as exc:  # pragma: no cover - preview should never block export
        print(f"  preview scene skipped: {exc}", file=sys.stderr)


if __name__ == "__main__":
    main()
