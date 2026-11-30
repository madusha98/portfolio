extends Node3D
## A small school of koi that drift around the pond and race for food when it lands.

signal fed

const SWIM_Y := 0.14
const HEAD_YAW := 0.0 # turn applied so the model's head points along its heading

var pond: Vector4
var water: ShaderMaterial
var clock := 0.0
var _fish := [] # {node, anim, yaw, target}
var _food := [] # MeshInstance3D pellets floating on the surface
var _ripples := PackedVector4Array([Vector4.ZERO, Vector4.ZERO, Vector4.ZERO, Vector4.ZERO, Vector4.ZERO, Vector4.ZERO])
var _next_ripple := 0
var _rng := RandomNumberGenerator.new()


func setup(garden: Node3D, count: int) -> void:
	pond = garden.POND
	water = garden.water_material
	for i in count:
		var holder: Node3D = garden.model("koi", 0.5, _somewhere(), 0.0, Color(0, 0, 0, 0) if i % 3 else Color("e08a3c"))
		holder.reparent(self)
		holder.scale = Vector3(1, 0.4, 1)
		var anim: AnimationPlayer = holder.find_children("*", "AnimationPlayer", true, false)[0]
		var swim := ""
		for n in anim.get_animation_list():
			if n.ends_with("Swimming_Normal"):
				swim = n
		anim.get_animation(swim).loop_mode = Animation.LOOP_LINEAR
		anim.play(swim)
		anim.seek(_rng.randf() * 2.0)
		_fish.append({node = holder, anim = anim, yaw = _rng.randf() * TAU, target = _somewhere()})


## Scatter a handful of food around `at` (clamped into the pond).
func toss(at: Vector3) -> void:
	var c := Vector2(at.x - pond.x, at.z - pond.y)
	if (c / Vector2(pond.z, pond.w)).length() > 0.8:
		c = c.normalized() * Vector2(pond.z, pond.w) * 0.7
	for i in 6:
		var pellet := MeshInstance3D.new()
		var ball := SphereMesh.new()
		ball.radius = 0.035
		ball.height = 0.07
		pellet.mesh = ball
		var m := StandardMaterial3D.new()
		m.albedo_color = Color("8a5a2b")
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		pellet.material_override = m
		pellet.position = Vector3(pond.x + c.x + _rng.randf_range(-0.35, 0.35), 0.31, pond.y + c.y + _rng.randf_range(-0.35, 0.35))
		add_child(pellet)
		_food.append(pellet)
	ripple(Vector3(pond.x + c.x, 0, pond.y + c.y), 1.0)


func ripple(at: Vector3, strength: float) -> void:
	_ripples[_next_ripple] = Vector4(at.x, at.z, clock, strength)
	_next_ripple = (_next_ripple + 1) % _ripples.size()
	water.set_shader_parameter("ripples", _ripples)


func _process(delta: float) -> void:
	clock += delta
	water.set_shader_parameter("clock", clock)
	for f in _fish:
		var node: Node3D = f.node
		var hungry := not _food.is_empty()
		var goal: Vector3 = f.target
		if hungry:
			goal = _nearest_food(node.position).position
		var to := goal - node.position
		to.y = 0
		if to.length() < 0.25:
			if hungry:
				var pellet := _nearest_food(node.position)
				_food.erase(pellet)
				pellet.queue_free()
				ripple(node.position, 0.6)
				fed.emit()
			f.target = _somewhere()
		f.yaw = lerp_angle(f.yaw, atan2(to.x, to.z), delta * (4.0 if hungry else 1.2))
		var speed := 1.7 if hungry else 0.45
		node.position += Vector3(sin(f.yaw), 0, cos(f.yaw)) * speed * delta
		var rel := Vector2(node.position.x - pond.x, node.position.z - pond.y) / Vector2(pond.z, pond.w)
		if rel.length() > 0.85: # nose back toward the middle at the rim
			f.target = _somewhere()
			node.position = Vector3(pond.x, SWIM_Y, pond.y) + Vector3(rel.x * pond.z, 0, rel.y * pond.w) * (0.85 / rel.length())
		node.position.y = SWIM_Y
		node.rotation.y = f.yaw + HEAD_YAW
		f.anim.speed_scale = 2.4 if hungry else 1.0


func _nearest_food(p: Vector3) -> MeshInstance3D:
	var best: MeshInstance3D = _food[0]
	for pellet in _food:
		if pellet.position.distance_to(p) < best.position.distance_to(p):
			best = pellet
	return best


func _somewhere() -> Vector3:
	var a := _rng.randf() * TAU
	var r := sqrt(_rng.randf()) * 0.75
	return Vector3(pond.x + cos(a) * r * pond.z, SWIM_Y, pond.y + sin(a) * r * pond.w)
