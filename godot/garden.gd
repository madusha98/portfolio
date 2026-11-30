extends Node3D
## Builds the zen garden from the site plan: loads the models, re-shades them as woodblock prints,
## lays out walls, gravel, pond and buildings, and keeps the walking grid click-to-walk routes through.
## Coordinates are metres; x runs east, z runs south toward the camera, the gravel sea sits near the origin.

const INK := preload("res://ink.gdshader")
const GROUND := preload("res://ground.gdshader")
const GRAVEL_SHADER := preload("res://gravel.gdshader")
const WATER := preload("res://water.gdshader")

const GRAVEL := Vector4(0, -0.5, 8.5, 5.2) # centre x, z, radius x, z
const RING := Vector2(11.5, 8.0) # stepping-stone loop around the gravel, same centre
const POND := Vector4(16.0, 1.5, 3.6, 2.7)
const ISLANDS := [Vector3(-3.0, -1.4, 1.35), Vector3(3.2, 0.4, 0.95), Vector3(0.6, -3.5, 0.65)] # x, z, radius
const AREA := Rect2(-22, -16, 44, 37) # walking grid, x/z
const PLAZA := Rect2(-7, 13.5, 14, 6) # entrance area outside the torii
# Where the visitor stands to use each place.
const PLACES := {
	welcome = Vector3(0, 0, 15.6),
	about = Vector3(-14.5, 0, -5.8),
	blog = Vector3(14.5, 0, -6.2),
	skills = Vector3(-14.6, 0, 1.0),
	omikuji = Vector3(-15.2, 0, -3.6),
	photos = Vector3(11.9, 0, 1.6),
	koi = Vector3(16.0, 0, 5.1),
	projects = Vector3(-13.5, 0, 10.3),
	contact = Vector3(13.5, 0, 11.2),
	meditate = Vector3(0, 0, 7.6),
	rake = Vector3(-5.6, 0, 6.7),
}
const WOOD := Color("6b4a32")
const LIGHT_WOOD := Color("b98a5a")
const PLASTER := Color("ece4d2")
const TILE := Color("3f4652")
const VERMILION := Color("c8432b")
const STONE := Color("a29d92")
const BAMBOO := Color("a7a35e")
const GLOW := Color("ffcf70")

var grid := AStarGrid2D.new()
var gravel_material: ShaderMaterial
var water_material: ShaderMaterial
var lanterns: Array[OmniLight3D] = [] # career lanterns, oldest first
var night_lights: Array[OmniLight3D] = [] # tōrō and paper lanterns, lit after dark
var bell: Node3D # pivot the bell swings on
var striker: Node3D # pivot the striking log swings on
var meditation_seat := Vector3(0, 0.35, 6.0)
var _mats := {}
var _flat := {}


func build() -> void:
	grid.region = Rect2i(0, 0, int(AREA.size.x * 2), int(AREA.size.y * 2))
	grid.cell_size = Vector2(0.5, 0.5)
	grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	grid.update()
	_block_outside()
	_ground_and_walls()
	_gravel_sea()
	_paths()
	_pond()
	_tea_house(Vector3(-14.5, 0, -9.5))
	_pavilion(Vector3(14.5, 0, -9.5))
	_belfry(Vector3(13.5, 0, 8.5))
	_gate()
	_small_places()
	_plants()
	_backdrop()


# --- Data-driven pieces, built once /api/portfolio arrives ------------------------------------

## One stone lantern per career stop along the north side of the loop, oldest in the west.
func build_lanterns(n: int) -> Array[Vector3]:
	var stand: Array[Vector3] = []
	for i in n:
		var a := deg_to_rad(lerpf(212, 328, float(i) / maxf(n - 1, 1)))
		var at := Vector3(GRAVEL.x + 12.9 * cos(a), 0, GRAVEL.y + 9.3 * sin(a))
		model("stone_lantern", 1.9, at)
		_solid_round(at, 0.35)
		var light := _light(at + Vector3(0, 1.3, 0), 5.0)
		lanterns.append(light)
		var flame := _mesh(_ball(0.12), ink_for(null, GLOW, 0, GLOW * 1.4), at + Vector3(0, 1.3, 0))
		flame.visible = false
		light.set_meta("flame", flame)
		stand.append(Vector3(GRAVEL.x + 11.6 * cos(a), 0, GRAVEL.y + 8.1 * sin(a)))
	return stand


func light_lantern(i: int, on := true) -> void:
	var light := lanterns[i]
	light.get_meta("flame").visible = on
	create_tween().tween_property(light, "light_energy", 1.6 if on else 0.0, 0.8)


## Wooden ema plaques on the wall, one per project.
func build_ema(titles: Array) -> void:
	var c := Vector3(-13.5, 0, 8.6)
	for i in titles.size():
		var row := i / 4
		var col := i % 4
		var per := mini(4, titles.size() - row * 4)
		var at := c + Vector3((col - (per - 1) / 2.0) * 0.95, 1.95 - row * 0.62, 0.32)
		_box(Vector3(0.78, 0.5, 0.05), LIGHT_WOOD, at)
		_box(Vector3(0.05, 0.12, 0.02), VERMILION, at + Vector3(0, 0.3, 0))
		var label := Label3D.new()
		label.text = titles[i]
		label.font_size = 20
		label.pixel_size = 0.0045
		label.modulate = Color("2b2622")
		label.outline_size = 0
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		label.width = 150
		label.position = at + Vector3(0, 0, 0.03)
		add_child(label)


## A bonsai on the bench for each skill group, with a paper name tag.
func build_bonsai(names: Array) -> void:
	var kinds := ["bonsai_a", "bonsai_b", "bonsai_c"]
	for i in names.size():
		var at := Vector3(-16.6, 0.86, 1.0 + (i - (names.size() - 1) / 2.0) * 0.95)
		model(kinds[i % kinds.size()], 0.8, at, deg_to_rad(90 + i * 37))
		var tag := Label3D.new()
		tag.text = names[i]
		tag.font_size = 22
		tag.pixel_size = 0.005
		tag.modulate = Color("2b2622")
		tag.outline_modulate = Color("f3ebda")
		tag.outline_size = 8
		tag.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		tag.position = at + Vector3(0.45, -0.25, 0)
		add_child(tag)


# --- Models and materials --------------------------------------------------------------------

## Instance a model scaled to `height` metres, its base centred on `at`, re-shaded in ink.
func model(name: String, height: float, at: Vector3, yaw := 0.0, tint := Color(0, 0, 0, 0), sway := 0.0) -> Node3D:
	var scene: Node3D = load("res://assets/%s.glb" % name).instantiate()
	var box := bounds(scene)
	var s := height / box.size.y
	scene.scale = Vector3.ONE * s
	scene.position = -Vector3(box.get_center().x, box.position.y, box.get_center().z) * s
	for mi in scene.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			mi.set_surface_override_material(i, ink_for(mi.get_active_material(i), tint, sway))
	var holder := Node3D.new()
	holder.position = at
	holder.rotation.y = yaw
	holder.add_child(scene)
	add_child(holder)
	return holder


## The model merged into one mesh (base at the origin, `height` tall) so it can be scattered cheaply.
func flat(name: String, height: float, sway := 0.0, tint := Color(0, 0, 0, 0)) -> ArrayMesh:
	var key := "%s %s %s %s" % [name, height, sway, tint]
	if _flat.has(key):
		return _flat[key]
	var scene: Node3D = load("res://assets/%s.glb" % name).instantiate()
	var box := bounds(scene)
	var s := height / box.size.y
	var fit := Transform3D(Basis.from_scale(Vector3.ONE * s), -Vector3(box.get_center().x, box.position.y, box.get_center().z) * s)
	var out := ArrayMesh.new()
	for mi in scene.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			var st := SurfaceTool.new()
			st.append_from(mi.mesh, i, fit * _relative(mi, scene))
			st.commit(out)
			out.surface_set_material(out.get_surface_count() - 1, ink_for(mi.get_active_material(i), tint, sway))
	scene.free()
	_flat[key] = out
	return out


## Many copies of one mesh in a single draw call. `xforms` are Transform3D.
func scatter(mesh: Mesh, xforms: Array) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xforms.size()
	for i in xforms.size():
		mm.set_instance_transform(i, xforms[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	add_child(mmi)
	return mmi


func ink_for(source: Material, tint := Color(0, 0, 0, 0), sway := 0.0, emission := Color.BLACK) -> ShaderMaterial:
	var key := "%s %s %s %s" % [source.get_instance_id() if source else 0, tint, sway, emission]
	if _mats.has(key):
		return _mats[key]
	var m := ShaderMaterial.new()
	m.shader = INK
	var albedo := Color.WHITE
	if source is BaseMaterial3D:
		albedo = source.albedo_color
		if source.albedo_texture:
			m.set_shader_parameter("albedo_texture", source.albedo_texture)
			m.set_shader_parameter("use_texture", true)
		m.set_shader_parameter("use_vertex_color", source.vertex_color_use_as_albedo)
	if tint.a > 0:
		albedo = tint
	m.set_shader_parameter("albedo", albedo)
	m.set_shader_parameter("sway", sway)
	m.set_shader_parameter("emission", emission)
	_mats[key] = m
	return m


func bounds(scene: Node3D) -> AABB:
	var box := AABB()
	var first := true
	for mi in scene.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = _relative(mi, scene) * mi.mesh.get_aabb()
		box = b if first else box.merge(b)
		first = false
	return box


func _relative(n: Node3D, root: Node3D) -> Transform3D:
	var xf := n.transform
	var p := n.get_parent()
	while p and p != root:
		if p is Node3D:
			xf = p.transform * xf
		p = p.get_parent()
	return xf


# --- Walking grid ----------------------------------------------------------------------------

func cell(p: Vector3) -> Vector2i:
	return Vector2i(int((p.x - AREA.position.x) * 2), int((p.z - AREA.position.y) * 2))


func route(from: Vector3, to: Vector3) -> PackedVector3Array:
	var a := cell(from)
	var b := cell(to)
	var path := PackedVector3Array()
	if not grid.is_in_boundsv(a) or not grid.is_in_boundsv(b):
		return path
	var was_solid := grid.is_point_solid(a) # the walker may stand inside a collider's margin
	grid.set_point_solid(a, false)
	var cells := grid.get_id_path(a, b, true)
	grid.set_point_solid(a, was_solid)
	for c in cells.slice(1):
		path.append(Vector3(AREA.position.x + c.x * 0.5 + 0.25, 0, AREA.position.y + c.y * 0.5 + 0.25))
	if not path.is_empty() and cells[-1] == b:
		path[-1] = Vector3(to.x, 0, to.z)
	return path


func walkable(p: Vector3) -> bool:
	var c := cell(p)
	return grid.is_in_boundsv(c) and not grid.is_point_solid(c)


func _block(r: Rect2) -> void:
	r = r.grow(0.25) # the walker's radius
	var from := cell(Vector3(r.position.x, 0, r.position.y))
	var to := cell(Vector3(r.end.x, 0, r.end.y))
	grid.fill_solid_region(Rect2i(from, to - from + Vector2i.ONE).intersection(grid.region))


func _block_outside() -> void:
	for x in grid.region.size.x:
		for y in grid.region.size.y:
			var p := Vector2(AREA.position.x + x * 0.5 + 0.25, AREA.position.y + y * 0.5 + 0.25)
			var plaza := Rect2(PLAZA.position.x + 0.4, PLAZA.position.y - 0.6, PLAZA.size.x - 0.8, PLAZA.size.y + 0.2)
			if not Rect2(-19.6, -13.6, 39.2, 27.2).has_point(p) and not plaza.has_point(p):
				grid.set_point_solid(Vector2i(x, y))


func _solid_box(center: Vector3, size: Vector3, yaw := 0.0) -> void:
	var shape := BoxShape3D.new()
	shape.size = size
	_static(shape, center + Vector3(0, size.y / 2, 0), yaw)
	var half := (Basis(Vector3.UP, yaw) * size).abs() / 2
	_block(Rect2(center.x - half.x, center.z - half.z, half.x * 2, half.z * 2))


func _solid_round(center: Vector3, radius: float, height := 2.0) -> void:
	var shape := CylinderShape3D.new()
	shape.radius = radius
	shape.height = height
	_static(shape, center + Vector3(0, height / 2, 0))
	_block(Rect2(center.x - radius, center.z - radius, radius * 2, radius * 2))


func _static(shape: Shape3D, at: Vector3, yaw := 0.0) -> void:
	var col := CollisionShape3D.new()
	col.shape = shape
	var body := StaticBody3D.new()
	body.position = at
	body.rotation.y = yaw
	body.add_child(col)
	add_child(body)


# --- Primitive helpers -----------------------------------------------------------------------

func _mesh(m: Mesh, material: Material, at: Vector3, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.material_override = material
	mi.position = at
	mi.rotation = rot
	add_child(mi)
	return mi


func _box(size: Vector3, color: Color, at: Vector3, yaw := 0.0) -> MeshInstance3D:
	var m := BoxMesh.new()
	m.size = size
	return _mesh(m, ink_for(null, color), at, Vector3(0, yaw, 0))


func _cylinder(radius: float, height: float, color: Color, at: Vector3, rot := Vector3.ZERO, sides := 12) -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = radius
	m.bottom_radius = radius
	m.height = height
	m.radial_segments = sides
	m.rings = 1
	return _mesh(m, ink_for(null, color), at, rot)


func _ball(radius: float, height := -1.0) -> SphereMesh:
	var m := SphereMesh.new()
	m.radius = radius
	m.height = radius * 2 if height < 0 else height
	m.radial_segments = 12
	m.rings = 6
	return m


## A tiled roof ridge running along local x.
func _roof(size: Vector3, at: Vector3, yaw := 0.0) -> void:
	var prism := PrismMesh.new()
	prism.size = Vector3(size.z, size.y, size.x)
	_mesh(prism, ink_for(null, TILE), at, Vector3(0, yaw + PI / 2, 0))


func _light(at: Vector3, reach: float) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.position = at
	l.omni_range = reach
	l.light_color = GLOW
	l.light_energy = 0.0
	add_child(l)
	return l


func _stones(points: Array, size := 0.55, collide := false) -> void:
	var mesh := flat("rocks", 0.14)
	var width := mesh.get_aabb().size.x
	var xforms := []
	var rng := RandomNumberGenerator.new()
	rng.seed = points.size()
	for p in points:
		var s := size / width * rng.randf_range(0.85, 1.15)
		xforms.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(s, 1.0, s)), p))
		if collide:
			_solid_round(p, size * 0.45, 1.0)
	scatter(mesh, xforms)


# --- The garden ------------------------------------------------------------------------------

func _ground_and_walls() -> void:
	var plane := PlaneMesh.new()
	plane.size = Vector2(320, 320)
	var moss := ShaderMaterial.new()
	moss.shader = GROUND
	_mesh(plane, moss, Vector3.ZERO)
	# Tsuiji-bei: plastered walls on a stone footing under a tiled cap, north, west and east.
	for seg in [[Vector2(-20, -14), Vector2(20, -14)], [Vector2(-20, -14), Vector2(-20, 13.5)], [Vector2(20, -14), Vector2(20, 13.5)]]:
		var a: Vector2 = seg[0]
		var b: Vector2 = seg[1]
		var mid := (a + b) / 2
		var length := a.distance_to(b) + 0.7
		var yaw := -atan2(b.y - a.y, b.x - a.x)
		_box(Vector3(length, 0.45, 0.75), STONE, Vector3(mid.x, 0.22, mid.y), yaw)
		_box(Vector3(length, 1.9, 0.55), PLASTER, Vector3(mid.x, 1.4, mid.y), yaw)
		_box(Vector3(length, 0.12, 0.62), WOOD, Vector3(mid.x, 2.3, mid.y), yaw)
		_roof(Vector3(length + 0.2, 0.45, 1.15), Vector3(mid.x, 2.58, mid.y), yaw)
		_solid_box(Vector3(mid.x, 0, mid.y), Vector3(length, 3, 0.8), yaw)
	# Low bamboo fences: the garden's south edge (open at the torii) and around the entrance plaza.
	var poles := []
	for f in [[Vector2(-2.9, 13.5), Vector2(-19.8, 13.5)], [Vector2(2.9, 13.5), Vector2(19.8, 13.5)], [Vector2(-7.2, 13.6), Vector2(-7.2, 19.8)], [Vector2(7.2, 13.6), Vector2(7.2, 19.8)], [Vector2(-7.2, 19.8), Vector2(7.2, 19.8)]]:
		poles.append_array(_fence(f[0], f[1]))
	var cane := CylinderMesh.new()
	cane.top_radius = 0.05
	cane.bottom_radius = 0.05
	cane.height = 1.3
	cane.radial_segments = 6
	cane.rings = 1
	cane.material = ink_for(null, BAMBOO)
	scatter(cane, poles)


## Rails and a collider for one straight run of fence; returns where its canes stand.
func _fence(a: Vector2, b: Vector2) -> Array:
	var length := a.distance_to(b)
	var mid := (a + b) / 2
	var yaw := -atan2(b.y - a.y, b.x - a.x)
	var canes := []
	for k in int(length / 0.17) + 1:
		var p := a.lerp(b, k * 0.17 / length)
		canes.append(Transform3D(Basis(), Vector3(p.x, 0.65, p.y)))
	for y in [0.45, 1.0]:
		_cylinder(0.04, length, WOOD, Vector3(mid.x, y, mid.y), Vector3(0, yaw, PI / 2), 6)
	_solid_box(Vector3(mid.x, 0, mid.y), Vector3(length, 1.5, 0.4), yaw)
	return canes


func _gravel_sea() -> void:
	var plane := PlaneMesh.new()
	plane.size = Vector2(GRAVEL.z * 2, GRAVEL.w * 2)
	gravel_material = ShaderMaterial.new()
	gravel_material.shader = GRAVEL_SHADER
	gravel_material.set_shader_parameter("ellipse", GRAVEL)
	var rocks := PackedVector4Array()
	for r in ISLANDS:
		rocks.append(Vector4(r.x, r.y, r.z * 0.8, 0))
	rocks.append(Vector4(999, 999, 0, 0))
	gravel_material.set_shader_parameter("rocks", rocks)
	_mesh(plane, gravel_material, Vector3(GRAVEL.x, 0.03, GRAVEL.y))
	var rock := flat("rocks", 0.08)
	var moss := _ball(1.0, 0.3)
	for r in ISLANDS:
		var s: float = r.z * 2 / 0.3
		var xf := Transform3D(Basis(Vector3.UP, r.x).scaled(Vector3(s, s * 0.7, s)), Vector3(r.x, 0, r.y))
		scatter(rock, [xf])
		_mesh(moss, ink_for(null, Color("5d7a3a")), Vector3(r.x, 0.0, r.y)).scale = Vector3(r.z * 1.15, 1, r.z * 1.0)
	# Kerb stones hold the gravel and keep feet off it.
	var kerb := []
	var steps := 70
	for i in steps:
		var a := TAU * i / steps
		kerb.append(Vector3(GRAVEL.x + (GRAVEL.z + 0.3) * cos(a), 0, GRAVEL.y + (GRAVEL.w + 0.3) * sin(a)))
	_stones(kerb, 0.5)
	for x in range(int(-GRAVEL.z * 2), int(GRAVEL.z * 2) + 1):
		for z in range(int(-GRAVEL.w * 2), int(GRAVEL.w * 2) + 1):
			var p := Vector2(x / 2.0, z / 2.0)
			if (p / Vector2(GRAVEL.z + 0.55, GRAVEL.w + 0.55)).length() <= 1.0:
				_block(Rect2(GRAVEL.x + p.x - 0.25, GRAVEL.y + p.y - 0.25, 0.5, 0.5))
	var wall := StaticBody3D.new()
	for i in 36:
		var a := TAU * i / 36
		var col := CollisionShape3D.new()
		var shape := CylinderShape3D.new()
		shape.radius = 0.9
		shape.height = 1.0
		col.shape = shape
		col.position = Vector3(GRAVEL.x + (GRAVEL.z - 0.4) * cos(a), 0.5, GRAVEL.y + (GRAVEL.w - 0.4) * sin(a))
		wall.add_child(col)
	add_child(wall)


func _paths() -> void:
	var ring := []
	var steps := 66
	for i in steps:
		var a := TAU * i / steps
		ring.append(Vector3(GRAVEL.x + RING.x * cos(a), 0.02, GRAVEL.y + RING.y * sin(a)))
	var spokes := []
	for id in PLACES:
		var p: Vector3 = PLACES[id]
		var a := atan2((p.z - GRAVEL.y) / RING.y, (p.x - GRAVEL.x) / RING.x)
		var on_ring := Vector3(GRAVEL.x + RING.x * cos(a), 0.02, GRAVEL.y + RING.y * sin(a))
		var n := int(on_ring.distance_to(p) / 0.95)
		for k in range(1, n + 1):
			spokes.append(on_ring.lerp(p, float(k) / (n + 1)) + Vector3(0, 0.02, 0))
	for z in [16.7, 17.8, 18.9]:
		spokes.append(Vector3(0, 0.02, z))
	_stones(ring + spokes, 0.85)


func _pond() -> void:
	var at := Vector3(POND.x, 0, POND.y)
	var basin := CylinderMesh.new()
	basin.top_radius = 1.0
	basin.bottom_radius = 1.0
	basin.height = 0.04
	basin.radial_segments = 40
	_mesh(basin, ink_for(null, Color("26414a")), at + Vector3(0, 0.02, 0)).scale = Vector3(POND.z, 1, POND.w)
	var surface := PlaneMesh.new()
	surface.size = Vector2(POND.z * 2, POND.w * 2)
	water_material = ShaderMaterial.new()
	water_material.shader = WATER
	water_material.set_shader_parameter("ellipse", POND)
	_mesh(surface, water_material, at + Vector3(0, 0.3, 0))
	var rim := []
	for i in 46:
		var a := TAU * i / 46
		rim.append(at + Vector3((POND.z + 0.25) * cos(a), 0, (POND.w + 0.25) * sin(a)))
	_stones(rim, 0.6, true)
	_block(Rect2(POND.x - POND.z, POND.y - POND.w, POND.z * 2, POND.w * 2))
	model("bridge", 1.7, at, 0.0, VERMILION)
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	var pads := []
	for p in [Vector2(-2.4, -1.1), Vector2(-1.9, 1.3), Vector2(2.2, -1.3), Vector2(2.6, 1.0), Vector2(-0.6, 1.9), Vector2(1.2, -1.9)]:
		pads.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.8, 1.2)), at + Vector3(p.x, 0.29, p.y)))
	scatter(flat("lilypad", 0.15), pads)


func _tea_house(c: Vector3) -> void:
	_box(Vector3(6.0, 0.55, 4.6), STONE, c + Vector3(0, 0.27, 0))
	_box(Vector3(5.8, 0.1, 4.4), WOOD, c + Vector3(0, 0.6, 0))
	_box(Vector3(6.0, 0.1, 1.1), LIGHT_WOOD, c + Vector3(0, 0.62, 2.75))
	_box(Vector3(1.2, 0.3, 0.6), STONE, c + Vector3(0, 0.15, 3.65))
	var y := 0.65
	for x in [-1.8, 1.8]:
		model("shoji_wall", 2.3, c + Vector3(x, y, 2.05))
		model("shoji_wall", 2.3, c + Vector3(x, y, -2.05), PI)
	model("shoji_door", 2.3, c + Vector3(0, y, 2.05))
	model("shoji_wall", 2.3, c + Vector3(0, y, -2.05), PI)
	for z in [-1.0, 1.0]:
		model("shoji_wall", 2.3, c + Vector3(-2.75, y, z), -PI / 2)
		model("shoji_wall", 2.3, c + Vector3(2.75, y, z), PI / 2)
	for p in [Vector2(-2.85, 2.15), Vector2(2.85, 2.15), Vector2(-2.85, -2.15), Vector2(2.85, -2.15)]:
		_cylinder(0.11, 2.4, WOOD, c + Vector3(p.x, 1.85, p.y))
	_box(Vector3(7.0, 0.14, 6.0), WOOD, c + Vector3(0, 3.05, 0.2))
	_roof(Vector3(6.8, 1.5, 5.8), c + Vector3(0, 3.85, 0.2))
	for x in [-2.6, 2.6]:
		model("paper_lantern", 0.55, c + Vector3(x, 2.25, 3.1))
		night_lights.append(_light(c + Vector3(x, 2.4, 3.1), 3.5))
	model("cat_loaf", 0.32, c + Vector3(1.9, 0.67, 2.75), 0.4)
	_solid_box(c + Vector3(0, 0, 0.3), Vector3(6.2, 3.0, 5.4))


func _pavilion(c: Vector3) -> void:
	model("pavilion", 4.6, c)
	_solid_round(c, 2.3)
	for x in [-1.6, 1.6]:
		model("paper_lantern", 0.5, c + Vector3(x, 2.5, 2.3))
		night_lights.append(_light(c + Vector3(x, 2.6, 2.4), 3.0))


func _belfry(c: Vector3) -> void:
	_box(Vector3(3.4, 0.3, 3.4), STONE, c + Vector3(0, 0.15, 0))
	for p in [Vector2(-1.35, -1.35), Vector2(1.35, -1.35), Vector2(-1.35, 1.35), Vector2(1.35, 1.35)]:
		_cylinder(0.13, 4.6, WOOD, c + Vector3(p.x, 2.6, p.y))
		_solid_round(c + Vector3(p.x, 0, p.y), 0.2)
	_box(Vector3(3.0, 0.16, 0.2), WOOD, c + Vector3(0, 4.55, 0))
	_box(Vector3(3.6, 0.14, 3.6), WOOD, c + Vector3(0, 4.95, 0))
	_roof(Vector3(3.5, 1.0, 3.5), c + Vector3(0, 5.5, 0))
	bell = Node3D.new()
	bell.position = c + Vector3(-0.2, 4.5, 0)
	add_child(bell)
	var b := model("bell", 1.3, Vector3.ZERO, 0.0, Color("6e5733"))
	b.reparent(bell, false)
	b.position = Vector3(0, -1.75, 0)
	striker = Node3D.new()
	striker.position = c + Vector3(0.75, 4.5, 0)
	add_child(striker)
	var log := _cylinder(0.12, 1.4, LIGHT_WOOD, Vector3.ZERO, Vector3(0, 0, PI / 2))
	log.reparent(striker, false)
	log.position = Vector3(0.35, -1.4, 0)
	for z in [-0.3, 0.3]:
		var rope := _cylinder(0.015, 1.4, Color("d8c9a3"), Vector3.ZERO, Vector3.ZERO, 4)
		rope.reparent(striker, false)
		rope.position = Vector3(0.35, -0.7, z)


func _gate() -> void:
	model("torii", 5.2, Vector3(0, 0, 13.5), PI / 4)
	for x in [-2.1, 2.1]:
		_solid_round(Vector3(x, 0, 13.5), 0.3, 4.0)
	for x in [-3.3, 3.3]:
		model("toro", 1.8, Vector3(x, 0, 14.8))
		_solid_round(Vector3(x, 0, 14.8), 0.3)
		night_lights.append(_light(Vector3(x, 1.3, 14.8), 4.0))


func _small_places() -> void:
	# Fox shrine for omikuji, facing the garden.
	model("fox_shrine", 3.2, Vector3(-17.6, 0, -4.4), PI / 2)
	_solid_round(Vector3(-17.6, 0, -4.4), 1.5)
	# Bonsai bench along the west wall.
	_box(Vector3(0.95, 0.1, 5.0), WOOD, Vector3(-16.6, 0.8, 1.0))
	for z in [-1.3, 3.3]:
		_box(Vector3(0.8, 0.75, 0.12), WOOD, Vector3(-16.6, 0.38, z))
	_solid_box(Vector3(-16.6, 0, 1.0), Vector3(1.1, 1.0, 5.1))
	# Ema wall: two posts, a little roof and two hanging rails.
	var e := Vector3(-13.5, 0, 8.6)
	for x in [-2.1, 2.1]:
		_cylinder(0.1, 2.6, WOOD, e + Vector3(x, 1.3, 0))
	for y in [1.62, 2.24]:
		_box(Vector3(4.3, 0.06, 0.06), WOOD, e + Vector3(0, y + 0.06, 0.28))
	_box(Vector3(4.6, 0.1, 0.9), WOOD, e + Vector3(0, 2.62, 0))
	_roof(Vector3(4.8, 0.45, 1.0), e + Vector3(0, 2.88, 0))
	_box(Vector3(4.2, 1.4, 0.08), LIGHT_WOOD.darkened(0.2), e + Vector3(0, 1.75, 0))
	_solid_box(e, Vector3(4.6, 2.6, 0.6))
	# Meditation deck with a zafu cushion, facing the rocks.
	_box(Vector3(2.4, 0.18, 1.4), LIGHT_WOOD, Vector3(0, 0.09, 6.0))
	_cylinder(0.36, 0.2, Color("2e3f63"), meditation_seat + Vector3(0, -0.15, 0), Vector3.ZERO, 16)
	_solid_box(Vector3(0, 0, 6.0), Vector3(2.4, 0.4, 1.4))
	# Rake resting on a stand by the gravel.
	var r := Vector3(-5.6, 0, 5.3)
	for x in [-0.45, 0.45]:
		_box(Vector3(0.08, 1.1, 0.08), WOOD, r + Vector3(x, 0.55, 0))
	_box(Vector3(1.1, 0.06, 0.08), WOOD, r + Vector3(0, 1.0, 0))
	_cylinder(0.03, 2.1, LIGHT_WOOD, r + Vector3(0.1, 1.0, 0.15), Vector3(0.45, 0, 0.12), 6)
	_box(Vector3(0.75, 0.08, 0.06), LIGHT_WOOD, r + Vector3(0, 0.1, 0.62))
	_solid_box(r, Vector3(1.2, 1.2, 0.5))


func _plants() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 5
	var sakura := flat("sakura", 4.3, 0.12)
	var xforms := []
	for p in [Vector2(-8.8, 10.4), Vector2(8.8, 10.6), Vector2(-18.2, 10.8), Vector2(-5.8, -12.0), Vector2(5.8, -12.2), Vector2(-18.0, -12.0), Vector2(18.4, -2.6), Vector2(-9.6, 17.4), Vector2(9.8, 17.0)]:
		xforms.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.85, 1.15)), Vector3(p.x, 0, p.y)))
		if Rect2(-19.6, -13.6, 39.2, 27.2).has_point(p):
			_solid_round(Vector3(p.x, 0, p.y), 0.35)
	scatter(sakura, xforms)
	var bamboo := flat("bamboo", 5.0, 0.25)
	var stalks := []
	for c in [Vector2(17.9, -12.4), Vector2(11.0, -12.5), Vector2(18.9, -6.9), Vector2(-19.0, -12.6), Vector2(-10.5, -12.8), Vector2(18.9, 6.0), Vector2(18.9, 9.4), Vector2(18.8, 12.4), Vector2(-19.0, 6.4), Vector2(-19.0, 9.6)]:
		for k in 3:
			var p: Vector2 = c + Vector2(rng.randf_range(-0.6, 0.6), rng.randf_range(-0.6, 0.6))
			stalks.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.8, 1.2)), Vector3(p.x, 0, p.y)))
		_solid_round(Vector3(c.x, 0, c.y), 0.8)
	scatter(bamboo, stalks)
	var pines := flat("pines", 3.0, 0.05)
	var groves := []
	for x in range(-36, 37, 4):
		groves.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(1.2, 2.2)), Vector3(x + rng.randf_range(-1, 1), 0, -17.5 - rng.randf_range(0, 3))))
	for z in range(-12, 22, 4):
		for side in [-1, 1]:
			groves.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(1.0, 1.8)), Vector3(side * (23.5 + rng.randf_range(0, 3)), 0, z)))
	scatter(pines, groves)


func _backdrop() -> void:
	model("pagoda", 18.0, Vector3(-9, 0, -27))
	model("fuji", 60.0, Vector3(40, -6, -170))
	# Layered hills, each a step paler, like the receding planes of a print.
	var hill := _ball(1.0)
	for h in [[Vector3(-60, -3, -70), Vector3(45, 14, 18), Color("587a52")], [Vector3(50, -3, -80), Vector3(55, 16, 20), Color("6c8a6a")], [Vector3(-10, -6, -110), Vector3(90, 22, 25), Color("8aa3a0")]]:
		_mesh(hill, ink_for(null, h[2]), h[0]).scale = h[1]
