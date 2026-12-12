"""
Build the starter voxel island inside Blender and export it as public/models/world.glb.

This is the Blender version of scripts/make_world.mjs (which was used to create the
current world.glb because Blender wasn't installed at the time). It makes the same
kind of scene: a 32x32 heightmap island of 1x1x1 cubes with grass / dirt / stone
layers, a sand beach, water, blocky trees, a little hut, plus a seaside market
stall and jetty. All cubes of one material are merged into ONE mesh object
(world_grass, world_dirt, ...), and only faces that touch air are created.
It also writes public/models/world-info.json (stall/jetty positions).

Run it headless from the project folder (adjust the Blender path):

    Windows PowerShell:
      & "C:\\Program Files\\Blender Foundation\\Blender 4.x\\blender.exe" -b --python blender\\make_world.py
    WSL, if Blender is installed there:
      blender -b --python blender/make_world.py

Or inside Blender: Scripting tab -> open this file -> Run Script.
WARNING: running it regenerates the scene and overwrites public/models/world.glb,
so save any hand edits first.

Editing by hand in Blender:
  1. Open Blender, File -> Import -> glTF 2.0 and pick public/models/world.glb.
     Each material is one merged mesh (world_grass, world_water, ...).
  2. To move whole things, select the object in Object Mode.
     To change single cubes, go to Edit Mode: the cubes are separate islands of
     faces inside the merged mesh, so hover over a cube and press L to select
     the linked faces of that cube, then G to move / X to delete.
     For adding new cubes, add a Cube (Add -> Mesh -> Cube, size 1) and snap it
     to the grid (hold Ctrl while moving, or enable snapping to Increment).
  3. File -> Export -> glTF 2.0, Format "glTF Binary (.glb)", and save over
     public/models/world.glb. The dev server picks the new file up on reload.

Coordinates: Blender is Z-up, glTF is Y-up; Blender's exporter converts this, so
height is Z here and Y in three.js.
"""

import math
import os

import bmesh
import bpy

SIZE = 32
SEA_MARGIN = 10
SEA_TOP = 2

# sRGB hex colours per block type (converted to linear for Blender below)
MATERIALS = {
    "grass": 0x5FA83A,
    "dirt": 0x8A5A34,
    "stone": 0x8C8C8C,
    "sand": 0xDCCB8C,
    "water": 0x2F6FB5,
    "wood": 0x6B4423,
    "leaves": 0x2F7D2A,
    "planks": 0xC9A066,
    "roof": 0x9E3B2E,
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(h):
    return tuple(srgb_to_linear(((h >> s) & 255) / 255) for s in (16, 8, 0)) + (1.0,)


# ------------------------------------------------------------------ voxels
voxels = {}  # (x, y, z) -> material   (y is Blender's up axis, Z)


def h32(ix, iz):
    h = (ix * 374761393 + iz * 668265263) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967295


def noise(x, z):
    ix, iz = math.floor(x), math.floor(z)
    fx, fz = x - ix, z - iz
    sx, sz = fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)
    a, b, c, d = h32(ix, iz), h32(ix + 1, iz), h32(ix, iz + 1), h32(ix + 1, iz + 1)
    return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz


top = [[None] * SIZE for _ in range(SIZE)]
for x in range(SIZE):
    for z in range(SIZE):
        dx, dz = x + 0.5 - SIZE / 2, z + 0.5 - SIZE / 2
        d = math.hypot(dx, dz) / (SIZE / 2)
        island = 1 - d * d * 1.15
        n = noise(x / 6, z / 6) * 0.6 + noise(x / 2.5, z / 2.5) * 0.25
        # JS Math.floor vs Python: values are positive here, use math.floor
        h = math.floor(island * 6 + n * 2.2 - 0.6)
        top[x][z] = h if h >= SEA_TOP else None

HUT = dict(x0=18, z0=12, w=5, d=6)
hut_floor = 0
for x in range(HUT["x0"], HUT["x0"] + HUT["w"]):
    for z in range(HUT["z0"], HUT["z0"] + HUT["d"]):
        hut_floor = max(hut_floor, top[x][z] if top[x][z] is not None else SEA_TOP)
for x in range(HUT["x0"], HUT["x0"] + HUT["w"]):
    for z in range(HUT["z0"], HUT["z0"] + HUT["d"]):
        top[x][z] = hut_floor

# Find a shoreline for the market stall + jetty: scan outward from the island
# centre, then slide along the coast until the stall footprint (3 wide x 2
# deep, inland) fits on land with jetty room over the water. Deterministic,
# and kept in sync with scripts/make_world.mjs.
TREE_COLS = [(8, 9), (11, 22), (24, 22), (6, 17)]
JETTY_LEN = 6


def js_round(v):
    # JS Math.round rounds halves up; Python's round() is banker's rounding.
    return math.floor(v + 0.5)


def find_shore():
    c = SIZE / 2 - 0.5
    for dx, dz in [(1, 0), (0, 1), (-1, 0), (0, -1)]:
        tx, tz = -dz, dx  # tangent direction along the coast
        for step in range(SIZE):
            sx = js_round(c + dx * step)
            sz = js_round(c + dz * step)
            if not is_land(sx, sz) or is_land(sx + dx, sz + dz):
                continue  # need land->sea
            for off in [0, 2, -2, 4, -4, 6, -6]:
                bx, bz = sx + tx * off, sz + tz * off
                if not is_land(bx, bz):
                    continue
                # Stall footprint: front row j=1 (sea side), back row j=2, k=-1..1.
                fits, f = True, 0
                for j in (1, 2):
                    for k in (-1, 0, 1):
                        if not fits:
                            break
                        x, z = bx - dx * j + tx * k, bz - dz * j + tz * k
                        if not is_land(x, z):
                            fits = False
                            break
                        if HUT["x0"] - 1 <= x <= HUT["x0"] + HUT["w"] and HUT["z0"] - 1 <= z <= HUT["z0"] + HUT["d"]:
                            fits = False
                            break
                        if any(abs(x - tx2) <= 2 and abs(z - tz2) <= 2 for tx2, tz2 in TREE_COLS):
                            fits = False
                            break
                        f = max(f, top[x][z])
                if not fits:
                    continue
                # Jetty must reach the water from (bx, bz) with a few planks.
                length = 0
                for i in range(1, JETTY_LEN + 1):
                    x, z = bx + dx * i, bz + dz * i
                    if not (0 <= x < SIZE and 0 <= z < SIZE and top[x][z] is None):
                        break
                    length = i
                if length < 4:
                    continue
                # Flatten the stall footprint so it sits level (like the hut).
                for j in (1, 2):
                    for k in (-1, 0, 1):
                        top[bx - dx * j + tx * k][bz - dz * j + tz * k] = f
                return dict(sx=bx, sz=bz, dx=dx, dz=dz, f=f, len=length)
    return None


def is_land(x, z):
    return 0 <= x < SIZE and 0 <= z < SIZE and top[x][z] is not None


def near_sea(x, z):
    return not (is_land(x - 1, z) and is_land(x + 1, z) and is_land(x, z - 1) and is_land(x, z + 1))


shore = find_shore()


for x in range(-SEA_MARGIN, SIZE + SEA_MARGIN):
    for z in range(-SEA_MARGIN, SIZE + SEA_MARGIN):
        t = top[x][z] if 0 <= x < SIZE and 0 <= z < SIZE else None
        if t is None:
            for y in range(0, SEA_TOP):
                voxels[(x, y, z)] = "water"
            voxels[(x, -1, z)] = "sand"
            continue
        beach = near_sea(x, z) or t <= SEA_TOP
        for y in range(-1, t + 1):
            if y == t:
                m = "sand" if beach else "grass"
            elif y >= t - 2:
                m = "sand" if beach else "dirt"
            else:
                m = "stone"
            voxels[(x, y, z)] = m


def tree(x, z):
    base = top[x][z]
    if base is None:
        return
    trunk_h = 4
    for i in range(1, trunk_h + 1):
        voxels[(x, base + i, z)] = "wood"
    cy = base + trunk_h
    for dx in range(-2, 3):
        for dz in range(-2, 3):
            for dy in range(0, 3):
                if abs(dx) + abs(dz) + dy > 3 or (dx == 0 and dz == 0 and dy == 0):
                    continue
                if voxels.get((x + dx, cy + dy, z + dz)) == "wood":
                    continue
                voxels[(x + dx, cy + dy, z + dz)] = "leaves"
    voxels[(x, cy + 1, z)] = "leaves"


for t in [(8, 9), (11, 22), (24, 22), (6, 17)]:
    tree(*t)

x0, z0, w, d = HUT["x0"], HUT["z0"], HUT["w"], HUT["d"]
y0 = hut_floor + 1
wall_h = 3
for x in range(x0, x0 + w):
    for z in range(z0, z0 + d):
        voxels[(x, y0, z)] = "planks"
        edge = x in (x0, x0 + w - 1) or z in (z0, z0 + d - 1)
        if edge:
            for y in range(y0 + 1, y0 + wall_h + 1):
                voxels[(x, y, z)] = "planks"
door_x = x0 + w // 2
voxels.pop((door_x, y0 + 1, z0), None)
voxels.pop((door_x, y0 + 2, z0), None)
# To do 11: windows so the hut light shows through at night - one each on
# the -x and +x walls (middle), one on the back +z wall, and one either
# side of the door on the front -z wall. Middle of the wall height.
win_y = y0 + 2
win_z = z0 + d // 2
for wx, wz in [(x0, win_z), (x0 + w - 1, win_z), (door_x, z0 + d - 1),
               (door_x - 1, z0), (door_x + 1, z0)]:
    voxels.pop((wx, win_y, wz), None)
# List 4 item 8: front steps - a 2-wide plank landing at floor height, then
# one step down, then the natural ground takes over. Each row never rises
# more than one block over the row in front of it.
top_surface = hut_floor + 2
for i in range(5):
    z = z0 - 1 - i
    ground = (top[door_x][z] if top[door_x][z] is not None else SEA_TOP) + 1
    surface = max(ground, top_surface - max(0, i - 1))
    for x in (door_x - 1, door_x):
        tg = top[x][z] if top[x][z] is not None else SEA_TOP
        for y in range(tg + 1, surface):
            voxels[(x, y, z)] = "planks"
roof_base = y0 + wall_h + 1
for step in range(3):
    for x in range(x0 - 1 + step, x0 + w - step + 1):
        for z in range(z0 - 1 + step, z0 + d - step + 1):
            voxels[(x, roof_base + step, z)] = "roof"

# ------------------------------------------------------------------ jetty + stall
if shore is None:
    print("no shoreline found - stall/jetty skipped")
else:
    sx, sz, sdx, sdz, sf, slen = shore["sx"], shore["sz"], shore["dx"], shore["dz"], shore["f"], shore["len"]
    tx, tz = -sdz, sdx
    # Jetty: plank deck at y = SEA_TOP (walk surface y = 3, just above the
    # water surface) on wood posts standing in the water.
    for i in range(1, slen + 1):
        x, z = sx + sdx * i, sz + sdz * i
        voxels[(x, SEA_TOP, z)] = "planks"
        if i % 2 == 1 or i == slen:
            voxels[(x, 0, z)] = "wood"
            voxels[(x, 1, z)] = "wood"
    # Stall: counter row first (sea-facing), then corner posts over it, then
    # a striped roof (alternating roof/planks) with a seaward overhang.
    y0 = sf + 1  # first block above the flattened ground
    for k in (-1, 0, 1):
        voxels[(sx - sdx + tx * k, y0, sz - sdz + tz * k)] = "planks"
    for j in (1, 2):
        for k in (-1, 1):
            x, z = sx - sdx * j + tx * k, sz - sdz * j + tz * k
            for y in range(y0, y0 + 3):
                voxels[(x, y, z)] = "wood"
    for j in range(0, 3):
        for k in (-1, 0, 1):
            x, z = sx - sdx * j + tx * k, sz - sdz * j + tz * k
            voxels[(x, y0 + 3, z)] = "roof" if (j + k) % 2 == 0 else "planks"

# ------------------------------------------------------------------ meshing
# Blender is Z-up: our "y" above is Blender Z. Corners are (x, blender_y, blender_z).
FACES = [
    ((1, 0, 0), [(1, 1, 0), (1, 0, 0), (1, 0, 1), (1, 1, 1)]),
    ((-1, 0, 0), [(0, 0, 0), (0, 1, 0), (0, 1, 1), (0, 0, 1)]),
    ((0, 0, 1), [(0, 1, 1), (1, 1, 1), (1, 0, 1), (0, 0, 1)]),   # top
    ((0, 0, -1), [(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)]),   # bottom
    ((0, 1, 0), [(0, 1, 0), (1, 1, 0), (1, 1, 1), (0, 1, 1)]),
    ((0, -1, 0), [(1, 0, 0), (0, 0, 0), (0, 0, 1), (1, 0, 1)]),
]
# Neighbour offsets in (x, up, blender_y) matching FACES order
NEIGHBOURS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]


def build():
    # fresh scene
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)

    mats = {}
    for name, hexcol in MATERIALS.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        col = hex_to_linear(hexcol)
        if name == "water":
            col = col[:3] + (0.8,)
        bsdf.inputs["Base Color"].default_value = col
        bsdf.inputs["Roughness"].default_value = 0.3 if name == "water" else 1.0
        bsdf.inputs["Metallic"].default_value = 0.0
        mats[name] = mat

    by_mat = {}
    for (x, up, by), m in voxels.items():
        for (nx, nup, nby), (_, corners) in zip(NEIGHBOURS, FACES):
            nb = voxels.get((x + nx, up + nup, by + nby))
            if nb is not None and not (m != "water" and nb == "water"):
                continue
            bm = by_mat.setdefault(m, bmesh.new())
            verts = [bm.verts.new((x + cx, by + cy, up + cz)) for (cx, cy, cz) in corners]
            bm.faces.new(verts)

    for m, bm in by_mat.items():
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        mesh = bpy.data.meshes.new(f"world_{m}")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(f"world_{m}", mesh)
        obj.data.materials.append(mats[m])
        bpy.context.collection.objects.link(obj)

    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.normpath(os.path.join(here, "..", "public", "models", "world.glb"))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True)

    # Sidecar so the runtime (src/main.js) knows where the stall/jetty are
    # without hardcoding generator output. Kept in sync with the mjs version.
    import json
    # hut interior so runtime furniture (safe/crafting table/bed) can be placed
    # without hardcoding terrain-derived values; floor_y = walkable interior surface
    world_info = {
        "hut": {"x0": HUT["x0"], "z0": HUT["z0"], "w": HUT["w"], "d": HUT["d"], "floorY": hut_floor + 2},
    }
    if shore:
        world_info["stall"] = {"x": shore["sx"] - shore["dx"] * 1.5, "y": shore["f"], "z": shore["sz"] - shore["dz"] * 1.5}
        world_info["jetty"] = {"x": shore["sx"] + shore["dx"] * shore["len"], "y": SEA_TOP + 1, "z": shore["sz"] + shore["dz"] * shore["len"]}
    else:
        world_info["stall"] = None
        world_info["jetty"] = None
    info_path = os.path.join(os.path.dirname(out), "world-info.json")
    with open(info_path, "w") as fh:
        json.dump(world_info, fh, indent=2)
        fh.write("\n")

    print(f"Exported {len(by_mat)} meshes, {len(voxels)} voxels -> {out}")
    if shore:
        print(f"shore: ({shore['sx']},{shore['sz']}) dir +{shore['dx']},{shore['dz']} stall floor y={shore['f']} jetty len={shore['len']}")


build()
