# Makes the reusable 3D people as small GLB files (skeleton + clothes + face shapes). Run once per person, about half a minute each:
#   blender --background --python make_people.py -- <outDir> [name name ...]
# Needs the MPFB add-on and the "MakeHuman system assets" pack (both free, assets CC0). See references/SETUP.md.
import bpy, os, sys, time, importlib, json
args = sys.argv[sys.argv.index("--") + 1:]; OUT = args[0]; ONLY = args[1:]
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.clothesservice import ClothesService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
DATA = LocationService.get_user_data(); TEX = 1024
HERE = os.path.dirname(os.path.abspath(__file__)); PEOPLE = json.load(open(os.path.join(HERE, "people.json"), encoding="utf-8"))
T = os.path.join(LocationService.get_mpfb_data(), "targets")
# face shapes: ours -> MakeHuman expression targets with strengths
FACE = {
    "open": {"mouth-open": 1.0}, "smile": {"mouth-corner-puller": 1.0, "mouth-retraction": 0.25}, "frown": {"mouth-depression": 1.0}, "pucker": {"mouth-protusion": 0.7, "mouth-pursing": 0.8},
    "brows": {"eyebrows-left-up": 1, "eyebrows-right-up": 1}, "angry": {"eyebrows-left-down": 1, "eyebrows-right-down": 1, "mouth-compression": 0.4}, "sad": {"eyebrows-left-inner-up": 1, "eyebrows-right-inner-up": 1},
    "blink": {"eye-left-closure": 1, "eye-right-closure": 1}, "wide": {"eye-left-opened-up": 1, "eye-right-opened-up": 1}, "squint": {"eye-left-slit": 0.8, "eye-right-slit": 0.8},
}

def asset(kind, name):
    for root, _, files in os.walk(os.path.join(DATA, kind)):
        for f in files:
            if f.lower() in (name.lower() + ".mhclo", name.lower() + ".mhmat"): return os.path.join(root, f)
    raise SystemExit(f"missing asset {kind}/{name}")

def texture_of(mhmat, key="diffuseTexture"):
    for l in open(mhmat, encoding="utf-8", errors="ignore"):
        p = l.split(None, 1)
        if len(p) == 2 and p[0] == key:
            f = os.path.join(os.path.dirname(mhmat), p[1].strip()); return f if os.path.exists(f) else None

def simple_material(o, name, tex=None, color=(1, 1, 1, 1), rough=0.6, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); p.inputs["Roughness"].default_value = rough; p.inputs["Base Color"].default_value = color
    if tex:
        im = bpy.data.images.load(tex); w, h = im.size; k = min(1, TEX / max(w, h)); im.scale(max(1, int(w * k)), max(1, int(h * k)))
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = im; m.node_tree.links.new(n.outputs["Color"], p.inputs["Base Color"])
        if alpha: m.node_tree.links.new(n.outputs["Alpha"], p.inputs["Alpha"]); m.surface_render_method = "DITHERED"
    o.data.materials.clear(); o.data.materials.append(m)

def coords(o): return [v.co.copy() for v in o.data.vertices]

def make(name, s):
    t0 = time.time(); [bpy.data.objects.remove(o, do_unlink=True) for o in list(bpy.data.objects)]
    d = TargetService.get_default_macro_info_dict(); d.update({k: v for k, v in s["body"].items() if k != "race"}); d["race"] = {"asian": 0, "caucasian": 0, "african": 0, **s["body"]["race"]}
    base = HumanService.create_human(macro_detail_dict=d)
    for t, v in s.get("details", {}).items(): TargetService.load_target(base, os.path.join(T, t + ".target.gz"), weight=v, name=os.path.basename(t))
    TargetService.bake_targets(base)
    rig = HumanService.add_builtin_rig(base, "game_engine")
    parts = [("eyes", "low-poly", "Eyes", {}), ("eyebrows", s.get("eyebrows", "eyebrow001"), "Eyebrows", {}), ("eyelashes", s.get("eyelashes", "eyelashes01"), "Eyelashes", {}), ("teeth", "teeth_base", "Teeth", {}), ("tongue", "tongue01", "Tongue", {})]
    if s.get("hair"): parts.append(("hair", s["hair"], "Hair", {}))
    parts += [("clothes", c, "Clothes", {}) for c in s["clothes"]]
    made = []
    for kind, n, typ, _ in parts:
        f = asset(kind, n); o = HumanService.add_mhclo_asset(f, base, asset_type=typ, subdiv_levels=0, material_type="MAKESKIN", set_up_rigging=True)
        mm = None
        for l in open(f, encoding="utf-8", errors="ignore"):
            if l.startswith("material "): mm = os.path.join(os.path.dirname(f), l.split(None, 1)[1].strip())
        if kind == "eyes": mm = os.path.join(DATA, "eyes", "materials", s.get("eye", "brown") + ".mhmat")
        tex = texture_of(mm) if mm and os.path.exists(mm) else None; o.name = f"{name}_{kind}_{n}"
        simple_material(o, f"{kind}_{n}", tex, rough={"eyes": 0.12, "hair": 0.55, "teeth": 0.25, "clothes": 0.8}.get(kind, 0.6), alpha=kind in ("hair", "eyebrows", "eyelashes", "eyes")); made.append((kind, o))
    skin = asset("skins", s["skin"]); simple_material(base, "skin", texture_of(skin), rough=0.52); base.name = name + "_body"
    # face shapes on the body, then the same shapes on everything that sits on the face
    base.shape_key_add(name="Basis") if not base.data.shape_keys else None; face_parts = [o for k, o in made if k in ("eyebrows", "eyelashes", "teeth", "tongue")]
    rest = {o.name: coords(o) for o in face_parts}; base0 = coords(base); got = {}; n = len(base0)
    for fn, tg in FACE.items():
        mix = [c.copy() for c in base0]
        for t, w in tg.items():
            folder = "caucasian" if os.path.exists(os.path.join(T, "expression", "units", "caucasian")) else ""
            full = next(os.path.join(r, t + ".target.gz") for r, _, fs in os.walk(os.path.join(T, "expression")) if folder in r and t + ".target.gz" in fs); TargetService.load_target(base, full, weight=0.0, name="tmp"); kb = next(k for k in base.data.shape_keys.key_blocks if k.name.endswith("tmp"))
            for i in range(n): mix[i] += (kb.data[i].co - base0[i]) * w
            base.shape_key_remove(kb)
        got[fn] = {"body": mix}
        k = base.shape_key_add(name="use", from_mix=False)
        for i in range(n): k.data[i].co = mix[i]
        k.value = 1.0; bpy.context.view_layer.update()
        for o in face_parts:
            ClothesService.fit_clothes_to_human(o, base, set_parent=False); got[fn][o.name] = coords(o)
        base.shape_key_remove(k)
    for o in [base] + face_parts:
        key = "body" if o is base else o.name; r0 = base0 if o is base else rest[o.name]
        for v, c in zip(o.data.vertices, r0): v.co = c
        if o.data.shape_keys: o.shape_key_clear()
        o.shape_key_add(name="Basis", from_mix=False)
        for fn in FACE:
            k = o.shape_key_add(name=fn, from_mix=False)
            for i, c in enumerate(got[fn][key]): k.data[i].co = c
            k.value = 0
    # remove what nobody sees: helper shapes and skin under the clothes
    keep = base.vertex_groups["body"].index; dead = {g.index for g in base.vertex_groups if g.name.lower().startswith("delete")}
    for o in bpy.data.objects: o.select_set(False)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(base.data); lay = bm.verts.layers.deform.verify()
    kill = [v for v in bm.verts if keep not in v[lay] or any(g in v[lay] for g in dead)]; bmesh.ops.delete(bm, geom=kill, context="VERTS"); bm.to_mesh(base.data); bm.free()
    for o in [base] + [o for _, o in made]:
        for m in [m for m in o.modifiers if m.type != "ARMATURE"]: o.modifiers.remove(m)
        for p in o.data.polygons: p.use_smooth = True
        o.hide_set(False); o.hide_viewport = False; o.select_set(True)
    rig.select_set(True); bpy.context.view_layer.objects.active = rig; f = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=f, export_format="GLB", use_selection=True, export_apply=False, export_animations=False, export_morph=True, export_morph_normal=False, export_skins=True, export_image_format="JPEG" if False else "AUTO", export_yup=True)
    print(f"PERSON {name}: {os.path.getsize(f) / 1e6:.1f} MB, {sum(len(o.data.polygons) for o in [base] + [o for _, o in made])} faces, {time.time() - t0:.0f} s", flush=True)

os.makedirs(OUT, exist_ok=True)
for name, s in PEOPLE.items():
    if not ONLY or name in ONLY: make(name, s)
