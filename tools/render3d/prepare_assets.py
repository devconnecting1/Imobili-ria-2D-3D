#!/usr/bin/env python3
"""Prepare the web models used by the realistic render (public/render3d/models).

The furniture comes from Amazon Berkeley Objects (CC BY 4.0, see
public/render3d/CREDITS.md). Each model is downloaded, centred on its footprint,
decimated and re-exported as a GLB with WebP textures. The
throw blanket is a cloth simulation dropped over the sofa. Blender only prepares
assets here: the images themselves are rendered by the app.

Usage (needs the `bpy` package from PyPI):
    python3 tools/render3d/prepare_assets.py [--cache DIR] [--only NAME ...]
"""

import argparse
import csv
import gzip
import math
import random
import sys
import urllib.request
from pathlib import Path

import bpy  # must be imported before bmesh
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "render3d" / "models"
ABO = "https://amazon-berkeley-objects.s3.amazonaws.com/3dmodels"

# name -> (ABO model id, triangle budget, texture size in px)
MODELS = {
    "rug": ("B07HSHMQ4Q", 12_000, 1024),
    "sofa-chaise": ("B07BWLJRCD", 90_000, 1024),
    "coffee-table": ("B07TLDNPXW", 16_000, 1024),
    "tv-console": ("B07QF9Y234", 16_000, 1024),
    "armchair": ("B073GCWSX8", 40_000, 1024),
    "side-table": ("B07B7N6JH3", 12_000, 512),
    "floor-lamp": ("B0828FBDV7", 12_000, 512),
    "vase": ("B07B8TGC9Z", 6_000, 512),
    "pillow-terracotta": ("B07JLSSWLL", 9_000, 512),
    "pillow-stripe": ("B079V3575N", 12_000, 512),
    "pillow-green": ("B07JXDPKGC", 9_000, 512),
}

# Throw blanket over the chaise, in the sofa's own frame: centimetres from the
# sofa centre (x to its right, z to its front) and rotation in degrees.
THROW = {"x": 62, "z": 44, "rotate": 76, "size": (70, 120), "colour": (0.262, 0.323, 0.205)}


def download(model_id, cache):
    cache.mkdir(parents=True, exist_ok=True)
    target = cache / f"{model_id}.glb"
    if target.exists():
        return target
    index = cache / "3dmodels.csv.gz"
    if not index.exists():
        urllib.request.urlretrieve(f"{ABO}/metadata/3dmodels.csv.gz", index)
    with gzip.open(index, "rt") as handle:
        for row in csv.DictReader(handle):
            if row["3dmodel_id"] == model_id:
                urllib.request.urlretrieve(f"{ABO}/original/{row['path']}", target)
                return target
    raise SystemExit(f"unknown model {model_id}")


def empty_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_joined(path):
    """Import a GLB as one mesh, centred on x/y with its base on z = 0."""
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    added = [o for o in bpy.context.scene.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(meshes) > 1:
        bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for obj in list(bpy.context.scene.objects):
        if obj != mesh:
            bpy.data.objects.remove(obj)
    points = [Vector(v.co) for v in mesh.data.vertices]
    low = Vector([min(p[i] for p in points) for i in range(3)])
    high = Vector([max(p[i] for p in points) for i in range(3)])
    mesh.data.transform(Matrix.Translation((-(low.x + high.x) / 2, -(low.y + high.y) / 2, -low.z)))
    return mesh, high - low


def triangles(mesh):
    mesh.data.calc_loop_triangles()
    return len(mesh.data.loop_triangles)


def decimate(mesh, budget):
    count = triangles(mesh)
    if count <= budget:
        return count
    modifier = mesh.modifiers.new("decimate", "DECIMATE")
    modifier.ratio = budget / count
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    return triangles(mesh)


def shrink_textures(size):
    for image in bpy.data.images:
        width, height = image.size
        longest = max(width, height)
        if longest > size:
            image.scale(max(1, width * size // longest), max(1, height * size // longest))
            image.pack()


def export(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_yup=True,
        export_image_format="WEBP",
        export_image_quality=86,
        export_tangents=False,
        export_animations=False,
    )


def prepare(name, cache):
    model_id, budget, texture = MODELS[name]
    empty_scene()
    mesh, size = import_joined(download(model_id, cache))
    count = decimate(mesh, budget)
    shrink_textures(texture)
    export(OUT / f"{name}.glb")
    kb = (OUT / f"{name}.glb").stat().st_size // 1024
    print(f"{name}: {model_id} {size.x * 100:.0f} x {size.y * 100:.0f} x {size.z * 100:.0f} cm, "
          f"{count} triangles, {kb} KB")


# --- throw blanket -----------------------------------------------------------------------

def weave_normal_map(size=256):
    """A tileable woven-wool normal map."""
    import numpy as np

    rng = np.random.default_rng(7)
    ys, xs = np.mgrid[0:size, 0:size].astype(np.float32)
    threads = 32
    height = (np.sin(xs / size * threads * math.tau) * np.sin(ys / size * threads * math.tau)) * 0.5
    height += rng.random((size, size)).astype(np.float32) * 0.55
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5
    normal = np.dstack((-dx * 1.4, -dy * 1.4, np.ones_like(height)))
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    rgba = np.dstack((normal * 0.5 + 0.5, np.ones_like(height))).astype(np.float32)
    image = bpy.data.images.new("weave", size, size, alpha=True, float_buffer=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def wool_material():
    material = bpy.data.materials.new("wool")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*THROW["colour"], 1.0)
    bsdf.inputs["Roughness"].default_value = 0.97
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = weave_normal_map()
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = 0.8
    links.new(texture.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
    return material


def cloth_grid(width, length, centre, turn, height):
    nx, ny = int(width * 70), int(length * 70)
    rnd = random.Random(5)
    vertices, faces = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            local = Vector(((i / nx - 0.5) * width, (j / ny - 0.5) * length,
                            rnd.uniform(-0.004, 0.004) + 0.02 * math.sin(i / nx * 9) * math.sin(j / ny * 5)))
            vertices.append(centre + turn @ local + Vector((0, 0, height)))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    data = bpy.data.meshes.new("throw")
    data.from_pydata(vertices, [], faces)
    uv = data.uv_layers.new(name="UVMap")
    for polygon in data.polygons:
        for loop in polygon.loop_indices:
            index = data.loops[loop].vertex_index
            i, j = index % (nx + 1), index // (nx + 1)
            uv.data[loop].uv = (i / nx * width / 0.16, j / ny * length / 0.16)
    obj = bpy.data.objects.new("throw", data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def prepare_throw(cache):
    empty_scene()
    sofa, _ = import_joined(download(MODELS["sofa-chaise"][0], cache))
    decimate(sofa, 60_000)
    # sofa frame: glTF +z (front) is Blender -y
    centre = Vector((THROW["x"] / 100, -THROW["z"] / 100, 0))
    turn = Matrix.Rotation(math.radians(THROW["rotate"]), 3, "Z")
    width, length = (v / 100 for v in THROW["size"])
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    top = 0.0
    for dx in (-0.3, -0.15, 0, 0.15, 0.3):
        for dy in (-0.3, -0.15, 0, 0.15, 0.3):
            hit, location, *_ = bpy.context.scene.ray_cast(
                depsgraph, centre + Vector((dx, dy, 2.4)), Vector((0, 0, -1)))
            if hit:
                top = max(top, location.z)
    cloth = cloth_grid(width, length, centre, turn, top + 0.06)

    sofa.modifiers.new("collision", "COLLISION")
    sofa.collision.thickness_outer = 0.008
    floor = bpy.data.meshes.new("floor")
    floor.from_pydata([(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [], [(0, 1, 2, 3)])
    floor_obj = bpy.data.objects.new("floor", floor)
    bpy.context.scene.collection.objects.link(floor_obj)
    floor_obj.modifiers.new("collision", "COLLISION")

    sim = cloth.modifiers.new("cloth", "CLOTH")
    sim.settings.quality = 8
    sim.settings.mass = 0.25
    sim.settings.tension_stiffness = 12
    sim.settings.bending_stiffness = 0.6
    sim.collision_settings.collision_quality = 3
    sim.collision_settings.distance_min = 0.006
    sim.collision_settings.use_self_collision = True
    sim.collision_settings.self_distance_min = 0.005
    sim.point_cache.frame_start, sim.point_cache.frame_end = 1, 45
    scene = bpy.context.scene
    for frame in range(1, 46):
        scene.frame_set(frame)

    evaluated = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get())
    settled = bpy.data.meshes.new_from_object(evaluated)
    cloth.modifiers.clear()
    cloth.data = settled
    for obj in (sofa, floor_obj):
        bpy.data.objects.remove(obj)

    bpy.context.view_layer.objects.active = cloth
    thickness = cloth.modifiers.new("thickness", "SOLIDIFY")
    thickness.thickness = 0.008
    bpy.ops.object.modifier_apply(modifier=thickness.name)
    bm = bmesh.new()
    bm.from_mesh(cloth.data)
    for face in bm.faces:
        face.smooth = True
    bm.to_mesh(cloth.data)
    bm.free()
    cloth.data.materials.clear()
    cloth.data.materials.append(wool_material())
    decimate(cloth, 14_000)
    export(OUT / "throw.glb")
    print(f"throw: {triangles(cloth)} triangles, {(OUT / 'throw.glb').stat().st_size // 1024} KB")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "render3d")
    parser.add_argument("--only", nargs="*", help="model names to rebuild (default: all)")
    args = parser.parse_args()
    wanted = args.only or [*MODELS, "throw"]
    for name in wanted:
        if name == "throw":
            prepare_throw(args.cache)
        elif name in MODELS:
            prepare(name, args.cache)
        else:
            sys.exit(f"unknown model name: {name}")


if __name__ == "__main__":
    main()
