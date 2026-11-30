extends CharacterBody3D
## The visitor. Keys walk relative to the camera; a click or tap gives a `path` of waypoints to follow.

const SPEED := 3.6

var model: Node3D # animated character, handed over by main before _ready
var path := PackedVector3Array() # waypoints from a click, empty when idle
var frozen := false # true while a panel is open or meditating
var yaw := 0.0 # camera yaw, so "up" on screen is "up" on the keys
var face = null # Vector3 to turn toward while standing still (raking), or null
var _anim: AnimationPlayer
var _clips := {}
var _stuck := 0.0


func _ready() -> void:
	motion_mode = MOTION_MODE_FLOATING
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.3
	capsule.height = 1.6
	var col := CollisionShape3D.new()
	col.shape = capsule
	col.position.y = 0.8
	add_child(col)
	add_child(model)
	_anim = model.find_children("*", "AnimationPlayer", true, false)[0]
	for n in _anim.get_animation_list():
		for clip in ["Idle", "Walk", "Run"]:
			if n.ends_with("|" + clip):
				_clips[clip] = n
				_anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
	_play("Idle")


func _physics_process(delta: float) -> void:
	var dir := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	dir += Vector2(_key(KEY_D) - _key(KEY_A), _key(KEY_S) - _key(KEY_W))
	dir = dir.rotated(-yaw)
	if frozen:
		dir = Vector2.ZERO
		path.clear()
	elif dir != Vector2.ZERO:
		path.clear()
	elif not path.is_empty():
		var to := path[0] - position
		if Vector2(to.x, to.z).length() < 0.15:
			path.remove_at(0)
		dir = Vector2(to.x, to.z) if not path.is_empty() else Vector2.ZERO
	velocity = Vector3(dir.x, 0, dir.y).normalized() * SPEED
	move_and_slide()
	position.y = 0
	var moved := get_real_velocity().length()
	# Give up on a route something is blocking, e.g. the cat sitting in it.
	_stuck = _stuck + delta if not path.is_empty() and moved < 0.5 else 0.0
	if _stuck > 0.4:
		path.clear()
	if dir != Vector2.ZERO:
		model.rotation.y = lerp_angle(model.rotation.y, atan2(dir.x, dir.y), minf(1.0, 12.0 * delta))
	elif face != null:
		var to: Vector3 = face - position
		model.rotation.y = lerp_angle(model.rotation.y, atan2(to.x, to.z), minf(1.0, 8.0 * delta))
	_play("Walk" if dir != Vector2.ZERO and moved > 0.3 else "Idle")


func turn_to(point: Vector3) -> void:
	var to := point - position
	model.rotation.y = atan2(to.x, to.z)


func _play(clip: String) -> void:
	var n: String = _clips.get(clip, "")
	if n != "" and _anim.current_animation != n:
		_anim.play(n, 0.2)


func _key(k: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(k) else 0.0
