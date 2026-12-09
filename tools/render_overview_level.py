"""Blender worker for the paired apartment cutaway. Run render_overview.py."""

import argparse
import math
import sys

import bmesh
import bpy
from mathutils import Vector


def mesh_objects(root):
    return [obj for obj in [root, *root.children_recursive] if obj.type == "MESH"]


def world_corners(obj):
    return [obj.matrix_world @ Vector(vertex) for vertex in obj.bound_box]


def slab_top(roots, level):
    heights = [
        point.z
        for root in roots if root.get("kind") == "slab" and root.get("level") == level
        for mesh in mesh_objects(root) for point in world_corners(mesh)
    ]
    if not heights:
        raise ValueError(f"No floor slab found for level {level}")
    return max(heights)


def visible_on_floor(root, level):
    system = root.get("system")
    if system == "stair":
        return root.get("variant") == "album" and (level == 1 or not root["bim_id"].endswith("-landing"))
    if system not in {"structure", "partition", "interior", "finishes"}:
        return False
    layouts = root.get("layouts", "")
    return (root.get("level") == level and root.get("kind") not in {"retiredSill", "roof", "ceiling"}
            and (not layouts or "open" in layouts.split(",")))


def slice_mesh(obj, elevation, wall_material, wall, door):
    corners = world_corners(obj)
    if max(point.z for point in corners) <= elevation + .0001:
        return
    if min(point.z for point in corners) >= elevation - .0001:
        obj.hide_render = True
        return
    mesh = obj.data
    if mesh.users > 1:
        mesh = mesh.copy()
        obj.data = mesh
    transform = obj.matrix_world
    position = transform.inverted() @ Vector((0, 0, elevation))
    normal = (transform.to_3x3().transposed() @ Vector((0, 0, 1))).normalized()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if wall or door:
        # glTF splits vertices along UV seams. Join them before closing the section.
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00001)
    section = bmesh.ops.bisect_plane(
        bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=position,
        plane_no=normal, dist=.000002, clear_outer=True,
    )
    cut_edges = [edge for edge in section["geom_cut"]
                 if isinstance(edge, bmesh.types.BMEdge) and edge.is_valid and edge.is_boundary]
    if (wall or door) and cut_edges:
        material_index = 0
        if not door or not mesh.materials:
            material_index = len(mesh.materials)
            mesh.materials.append(wall_material)
        for face in bmesh.ops.holes_fill(bm, edges=cut_edges, sides=0)["faces"]:
            face.material_index = material_index
            if face.normal.dot(normal) < 0:
                face.normal_flip()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if not mesh.polygons:
        obj.hide_render = True


def cut_floor(roots, level, base, upper_slab):
    cap = bpy.data.materials.new("Сечение стен")
    cap.use_nodes = True
    surface = cap.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = (.18, .21, .195, 1)
    surface.inputs["Roughness"].default_value = .9
    for root in roots:
        system, kind, key = root.get("system"), root.get("kind"), root["bim_id"]
        visible = visible_on_floor(root, level)
        limit = base + 1.16
        if system == "stair":
            # Retain the designer's flight below the upper opening in both views.
            limit = base + 1.50 if level else upper_slab + (.20 if kind == "handrail" else .16)
        elif key == "fit-arc-lamp":
            limit = base + 2.10
        wall = system in {"structure", "partition"} and kind != "slab" and "WINDOW" not in key
        for mesh in mesh_objects(root):
            if not visible:
                mesh.hide_render = True
                continue
            slice_mesh(mesh, limit, cap, wall, "DOOR-PR" in key)


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def add_light(scene, name, position, target, power, size, colour):
    lamp = bpy.data.lights.new(name, "AREA")
    lamp.energy, lamp.shape, lamp.size, lamp.color = power, "DISK", size, colour
    obj = bpy.data.objects.new(name, lamp)
    scene.collection.objects.link(obj)
    obj.location = position
    aim(obj, target)


def studio(scene, base, view_width):
    for obj in bpy.data.objects:
        if obj.type == "LIGHT":
            obj.hide_render = True
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs[0].default_value = (.88, .92, 1, 1)
    background.inputs[1].default_value = .65
    target = (0, 0, base)
    add_light(scene, "Основной свет", (-6.5, -4, 11 + base), target, 1650, 7, (1, .91, .77))
    add_light(scene, "Свет на дальнюю стену", (5, 6, 8.5 + base), target, 850, 6, (.89, .94, 1))
    add_light(scene, "Заполняющий свет", (2, -7, 5.8 + base), target, 180, 4, (1, .95, .85))
    elevation, azimuth = math.radians(63.5), math.radians(-22)
    direction = Vector((math.sin(azimuth) * math.cos(elevation),
                        -math.cos(azimuth) * math.cos(elevation), math.sin(elevation)))
    centre = Vector((.12, -.07, base + .46))
    camera = bpy.data.cameras.new("Аксонометрия")
    camera.type, camera.ortho_scale = "ORTHO", view_width
    obj = bpy.data.objects.new("Аксонометрия этажа", camera)
    scene.collection.objects.link(obj)
    obj.location = centre + direction * 23
    aim(obj, centre)
    scene.camera = obj


def setup_cycles(scene, args):
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    cycles.samples = args.samples
    cycles.use_denoising = cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = .055 if args.samples >= 30 else .10
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces = 6, 3, 3
    cycles.transparent_max_bounces, cycles.transmission_bounces = 8, 4
    cycles.use_auto_tile, cycles.tile_size, cycles.device = True, 256, "CPU"
    if not args.cpu:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA", "METAL", "HIP", "ONEAPI"):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
            except (TypeError, RuntimeError):
                continue
            if any(device.type == backend for device in prefs.devices):
                for device in prefs.devices:
                    device.use = device.type == backend
                cycles.device, cycles.tile_size = "GPU", 128
                break
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -.25
    render = scene.render
    render.film_transparent = True
    render.resolution_x = render.resolution_y = args.size
    render.resolution_percentage = 100
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGBA"
    render.image_settings.color_depth = "8"
    render.image_settings.compression = 18
    render.image_settings.color_management = "FOLLOW_SCENE"
    render.filepath = args.output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--level", required=True, choices=(0, 1), type=int)
    parser.add_argument("--output", required=True)
    parser.add_argument("--view-width", required=True, type=float)
    parser.add_argument("--size", required=True, type=int)
    parser.add_argument("--samples", required=True, type=int)
    parser.add_argument("--cpu", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    scene = bpy.context.scene
    layer = scene.view_layers["Проектный интерьер"]
    bpy.context.window.view_layer = layer
    for candidate in scene.view_layers:
        candidate.use = candidate == layer
    roots = [obj for obj in bpy.data.objects if "bim_id" in obj]
    base = slab_top(roots, args.level)
    cut_floor(roots, args.level, base, slab_top(roots, 1))
    studio(scene, base, args.view_width)
    setup_cycles(scene, args)
    bpy.ops.render.render(write_still=True, layer=layer.name)


if __name__ == "__main__":
    main()
