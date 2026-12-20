"""Studio setup for product renders. Import from a Blender script.

Lights, floor and focus are sized from the subject, so any unit scale works.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

# preset: (metallic, roughness, IOR, subsurface weight, coat)
PRESETS = {
    "pla": (0.0, 0.36, 1.46, 0.12, 0.0),
    "abs": (0.0, 0.22, 1.54, 0.0, 0.0),
    "nylon": (0.0, 0.36, 1.53, 0.6, 0.0),
    "rubber": (0.0, 0.7, 1.52, 0.0, 0.0),
    "pcb": (0.0, 0.38, 1.5, 0.0, 0.8),
    "steel": (1.0, 0.3, 2.5, 0.0, 0.0),  # base colour about (0.56, 0.57, 0.58)
    "aluminium": (1.0, 0.35, 1.5, 0.0, 0.0),  # (0.91, 0.92, 0.92)
    "brass": (1.0, 0.25, 1.5, 0.0, 0.0),  # (0.91, 0.70, 0.33)
}


def apply(obj, preset, color):
    """Give obj a material with faintly uneven roughness."""
    metallic, rough, ior, sss, coat = PRESETS[preset]
    m = bpy.data.materials.new(f"{obj.name} {preset}")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    size = max(obj.dimensions) or 1.0
    for key, value in (("Base Color", (*color, 1)), ("Metallic", metallic), ("IOR", ior),
                       ("Subsurface Weight", sss), ("Subsurface Scale", size * 0.01), ("Coat Weight", coat)):
        b.inputs[key].default_value = value
    coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 8, 9
    lo, hi = (0.92, 1.1) if metallic else (0.8, 1.25)  # metals show blotches sooner
    spread = nt.nodes.new("ShaderNodeMapRange")
    for key, value in (("From Min", 0.35), ("From Max", 0.65), ("To Min", rough * lo), ("To Max", rough * hi)):
        spread.inputs[key].default_value = value
    nt.links.new(coord.outputs["Generated"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], spread.inputs["Value"])
    nt.links.new(spread.outputs["Result"], b.inputs["Roughness"])
    obj.data.materials.clear()
    obj.data.materials.append(m)
    return m


def bounds(objects):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
    low = Vector(min(p[i] for p in pts) for i in range(3))
    high = Vector(max(p[i] for p in pts) for i in range(3))
    return low, high


def studio(scene, subject, camera, preview=False, elevation=32, azimuth=-60):
    """Frame the camera, add floor and lights, set Cycles. Returns the floor."""
    low, high = bounds(subject)
    target = (low + high) / 2
    k = max(high - low)  # subject size; powers scale with its square

    if k <= 0:
        raise ValueError("Subject must have nonzero size")
    camera.data.clip_start, camera.data.clip_end = k * 0.01, k * 100
    camera.data.lens = 90
    el, az = math.radians(elevation), math.radians(azimuth)
    direction = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    camera.location = target + direction * k * 3.8
    camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    camera.data.dof.use_dof = False  # keep small assemblies sharp by default
    camera.data.dof.focus_distance = (camera.location - target).length
    camera.data.dof.aperture_fstop = 8
    scene.camera = camera

    bpy.ops.mesh.primitive_plane_add(size=k * 60, location=(target.x, target.y, low.z))
    floor = bpy.context.object
    apply(floor, "rubber", (0.55, 0.51, 0.45))

    def softbox(name, offset, power, width, height, color=(1, 1, 1), diffuse=True):
        lamp = bpy.data.lights.new(name, "AREA")
        lamp.shape, lamp.size, lamp.size_y = "RECTANGLE", width * k, height * k
        lamp.energy, lamp.color = power * k * k, color
        o = bpy.data.objects.new(name, lamp)
        scene.collection.objects.link(o)
        o.location = target + Vector(offset) * k
        o.rotation_euler = (target - o.location).to_track_quat("-Z", "Y").to_euler()
        o.visible_diffuse = diffuse

    softbox("key", (-2.0, -0.4, 1.65), 125, 0.7, 0.55, (1.0, 0.94, 0.86))
    softbox("rim strip", (1.5, 1.6, 1.05), 28, 0.25, 1.8, (0.82, 0.89, 1.0))
    softbox("front strip", (2.1, -1.2, 0.65), 7, 0.2, 1.6)
    softbox("overhead card", (-0.1, 0.3, 2.75), 25, 3.0, 2.0, diffuse=False)

    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    hdr = Path(bpy.utils.system_resource("DATAFILES")) / "studiolights/world/interior.exr"
    if hdr.is_file():
        env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(hdr))
        world.node_tree.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.5, 0.5, 0.5, 1)
    bg.inputs["Strength"].default_value = 0.11

    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    scene.cycles.device = "CPU"
    for backend in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            prefs.compute_device_type = backend
        except TypeError:
            continue
        prefs.get_devices()
        if not any(d.type == backend for d in prefs.devices):
            continue
        for d in prefs.devices:
            d.use = d.type == backend
        scene.cycles.device = "GPU"
        break
    scene.cycles.samples = 48 if preview else 256
    scene.cycles.adaptive_threshold = 0.008
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.max_bounces = 16
    scene.cycles.diffuse_bounces = scene.cycles.glossy_bounces = 8
    scene.render.resolution_x, scene.render.resolution_y = (1000, 750) if preview else (2000, 1500)
    scene.render.resolution_percentage = 100
    # Fit the projected envelope rather than assuming a compact product.
    for _ in range(20):
        corners = {i: (x, y, z) for i, (x, y, z) in enumerate(
            (x, y, z) for x in (low.x, high.x) for y in (low.y, high.y) for z in (low.z, high.z))}
        if all(0.06 <= v <= 0.94 for pair in project(scene, camera, corners).values() for v in pair):
            break
        camera.location = target + (camera.location - target) * 1.1
    else:
        raise ValueError("Could not frame subject; check camera and bounds")
    camera.data.dof.focus_distance = (camera.location - target).length
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    return floor


def project(scene, camera, points):
    """{name: world position} to {name: (x, y)} as image fractions, for annotate.py."""
    from bpy_extras.object_utils import world_to_camera_view

    bpy.context.view_layer.update()
    out = {}
    for name, p in points.items():
        q = world_to_camera_view(scene, camera, Vector(p))
        out[name] = (q.x, 1 - q.y)
    return out
