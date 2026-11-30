extends RefCounted
## The rake. Strokes are painted into a small texture that gravel.gdshader turns into furrows:
## R = where a pixel sits across the stroke (0.5 is the centre line), G = whether it has been raked.

const PX_PER_M := 28.0
const HALF_WIDTH := 0.56

var raked := 0.0 # metres of gravel raked so far
var _image: Image
var _texture: ImageTexture
var _rect: Rect2 # world x/z the texture covers
var _islands: Array
var _last = null # previous point of the current stroke, or null between strokes
var _dirty := false


func _init(gravel: Vector4, islands: Array, material: ShaderMaterial) -> void:
	_rect = Rect2(gravel.x - gravel.z, gravel.y - gravel.w, gravel.z * 2, gravel.w * 2)
	_image = Image.create(int(_rect.size.x * PX_PER_M), int(_rect.size.y * PX_PER_M), false, Image.FORMAT_RG8)
	_image.fill(Color(0.5, 0, 0))
	_texture = ImageTexture.create_from_image(_image)
	_islands = islands
	material.set_shader_parameter("rake_tex", _texture)
	material.set_shader_parameter("rect", Vector4(_rect.position.x, _rect.position.y, _rect.size.x, _rect.size.y))
	material.set_shader_parameter("rake_half_width", HALF_WIDTH)


func lift() -> void:
	_last = null


## Extend the current stroke to world point `p` (x/z).
func drag(p: Vector2) -> void:
	if _last == null:
		_last = p
		return
	var a: Vector2 = _last
	var length := a.distance_to(p)
	if length < 0.06:
		return
	_last = p
	raked += length
	var dir := (p - a) / length
	var normal := Vector2(-dir.y, dir.x)
	var size := Vector2(_image.get_size() - Vector2i.ONE)
	var lo := ((a.min(p) - Vector2.ONE * HALF_WIDTH - _rect.position) * PX_PER_M).floor().clamp(Vector2.ZERO, size)
	var hi := ((a.max(p) + Vector2.ONE * HALF_WIDTH - _rect.position) * PX_PER_M).ceil().clamp(Vector2.ZERO, size)
	for y in range(int(lo.y), int(hi.y) + 1):
		for x in range(int(lo.x), int(hi.x) + 1):
			var w := _rect.position + (Vector2(x, y) + Vector2(0.5, 0.5)) / PX_PER_M
			var rel := w - a
			var along := rel.dot(dir)
			var across := rel.dot(normal)
			if along < -0.1 or along > length + 0.1 or absf(across) > HALF_WIDTH or _on_rock(w):
				continue
			_image.set_pixel(x, y, Color(0.5 + across / (2 * HALF_WIDTH), 1.0, 0))
	_dirty = true


## Upload this frame's strokes to the GPU, once.
func flush() -> void:
	if _dirty:
		_texture.update(_image)
		_dirty = false


func _on_rock(w: Vector2) -> bool:
	for r in _islands:
		if w.distance_to(Vector2(r.x, r.y)) < r.z * 0.9:
			return true
	return false
