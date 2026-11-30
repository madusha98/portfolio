extends Node3D
## The garden cat. It pads between spots around the west lawn; pet it and it trails you for a while.

const HEAD_YAW := 0.0 # turn applied so the model's head points along its heading
const HOME := Rect2(-18, -7, 12, 18) # where it likes to wander, x/z

var garden: Node3D
var player: Node3D
var body: Node3D
var hearts: CPUParticles3D
var _path := PackedVector3Array()
var _wait := 2.0
var _follow := 0.0
var _sit := 0.0
var _repath := 0.0
var _t := 0.0
var _rng := RandomNumberGenerator.new()


func setup(g: Node3D, p: Node3D) -> void:
	garden = g
	player = p
	position = Vector3(-9, 0, 3)
	body = garden.model("cat", 0.55, Vector3.ZERO)
	body.reparent(self, false)
	var shape := SphereShape3D.new()
	shape.radius = 0.5
	var col := CollisionShape3D.new()
	col.shape = shape
	col.position.y = 0.3
	var pick := StaticBody3D.new()
	pick.collision_layer = 2 # clickable, but the visitor walks through it
	pick.collision_mask = 0
	pick.set_meta("spot", "cat")
	pick.add_child(col)
	add_child(pick)
	hearts = CPUParticles3D.new()
	hearts.emitting = false
	hearts.one_shot = true
	hearts.amount = 10
	hearts.lifetime = 1.4
	hearts.explosiveness = 0.6
	hearts.direction = Vector3.UP
	hearts.spread = 35
	hearts.initial_velocity_min = 0.6
	hearts.initial_velocity_max = 1.1
	hearts.gravity = Vector3(0, 0.3, 0)
	hearts.position.y = 0.6
	var quad := QuadMesh.new()
	quad.size = Vector2(0.12, 0.12)
	var m := StandardMaterial3D.new()
	m.albedo_color = Color("e9718a")
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	quad.material = m
	hearts.mesh = quad
	add_child(hearts)


func pet() -> void:
	_sit = 2.5
	_follow = 45.0
	_path.clear()
	hearts.restart()


func _process(delta: float) -> void:
	_t += delta
	if _sit > 0:
		_sit -= delta
		body.position.y = 0
		body.rotation.z = 0
		_face((player.position - position), delta)
		return
	if _follow > 0:
		_follow -= delta
		_repath -= delta
		if _repath <= 0 and position.distance_to(player.position) > 1.6:
			_repath = 0.6
			_path = garden.route(position, player.position + (position - player.position).normalized() * 1.0)
	elif _path.is_empty():
		_wait -= delta
		if _wait <= 0:
			_wait = _rng.randf_range(3.0, 8.0)
			var p := Vector3(_rng.randf_range(HOME.position.x, HOME.end.x), 0, _rng.randf_range(HOME.position.y, HOME.end.y))
			if garden.walkable(p):
				_path = garden.route(position, p)
	var moving := not _path.is_empty()
	if moving:
		var to := _path[0] - position
		to.y = 0
		if to.length() < 0.12:
			_path.remove_at(0)
		else:
			position += to.normalized() * minf((2.8 if _follow > 0 else 1.1) * delta, to.length())
			_face(to, delta)
	body.position.y = absf(sin(_t * 11.0)) * 0.03 if moving else 0.0
	body.rotation.z = sin(_t * 11.0) * 0.06 if moving else 0.0


func _face(dir: Vector3, delta: float) -> void:
	if dir.length() > 0.01:
		rotation.y = lerp_angle(rotation.y, atan2(dir.x, dir.z) + HEAD_YAW, delta * 8.0)
