extends Node
## Madusha's zen garden: a woodblock-print 3D garden that is also a portfolio. Builds the scene,
## renders it through print.gdshader, pulls content from the Next.js site (/api/portfolio,
## /api/photos) and runs the places and pastimes, each of which stamps the visitor's goshuin book.

const Garden := preload("res://garden.gd")
const Player := preload("res://player.gd")
const UI := preload("res://ui.gd")
const Content := preload("res://content.gd")
const Rake := preload("res://rake.gd")
const Koi := preload("res://koi.gd")
const Cat := preload("res://cat.gd")
const Audio := preload("res://audio.gd")

# Goshuin seals, in stamp-book order: id, name, how to earn it.
const SEALS := [
	["welcome", "Torii gate", "Walk under the torii"],
	["about", "Tea house", "Visit the tea house"],
	["lanterns", "Lantern path", "Light every lantern"],
	["projects", "Ema wall", "Read the plaques"],
	["skills", "Bonsai shelf", "Admire the bonsai"],
	["blog", "Scroll pavilion", "Read the scrolls"],
	["photos", "Moon bridge", "Look at photographs"],
	["contact", "Temple bell", "Ring the bell"],
	["rake", "Gravel sea", "Rake the gravel"],
	["koi", "Koi pond", "Feed the koi"],
	["omikuji", "Fox shrine", "Draw a fortune"],
	["meditate", "Zafu", "Sit and breathe"],
	["cat", "Garden cat", "Pet the cat"],
	["night", "Moonrise", "Stay until night"],
	["snapshot", "Camera", "Take a photograph"],
]
# Place id: name, what E does there.
const PLACE_NAMES := {
	welcome = ["Torii gate", "Read the welcome"],
	about = ["Tea house", "Enter the tea house"],
	blog = ["Scroll pavilion", "Read the scrolls"],
	skills = ["Bonsai shelf", "Admire the bonsai"],
	omikuji = ["Fox shrine", "Draw a fortune"],
	photos = ["Moon bridge", "Look at photographs"],
	koi = ["Koi pond", "Feed the koi"],
	projects = ["Ema wall", "Read the plaques"],
	contact = ["Temple bell", "Ring the bell"],
	meditate = ["Zafu", "Sit and breathe"],
	rake = ["Rake", "Pick up the rake"],
}
# Where a click selects each place: centre, radius. The koi pond is picked by clicking water.
const PICKS := {
	welcome = [Vector3(0, 2.6, 13.5), 2.6],
	about = [Vector3(-14.5, 1.9, -9.2), 3.2],
	blog = [Vector3(14.5, 2.2, -9.5), 2.6],
	skills = [Vector3(-16.6, 1.1, 1.0), 2.0],
	omikuji = [Vector3(-17.6, 1.5, -4.4), 1.8],
	photos = [Vector3(16.0, 1.1, 1.5), 1.5],
	projects = [Vector3(-13.5, 1.7, 8.6), 2.3],
	contact = [Vector3(13.5, 2.8, 8.5), 2.3],
	meditate = [Vector3(0, 0.4, 6.0), 1.1],
	rake = [Vector3(-5.6, 0.9, 5.3), 1.0],
}
const DAY_AMBIENT := Color("9aa6d1")
const NIGHT_AMBIENT := Color("2c3463")

var base_url := "http://localhost:3000" # desktop runs talk to `npm run dev`
var touch := DisplayServer.is_touchscreen_available()
var data = null # /api/portfolio payload once loaded
var load_failed := false
var groups := [] # career stops, one lantern each (Content.career_groups)
var photos = null # /api/photos payload, fetched on the first bridge visit
var photos_requested := false
var photo_index := 0
var textures := {} # photo url -> Texture2D (null while downloading or if it failed)
var spots := {} # id -> {id, name, verb, pos, label}
var seals := {}
var lit := {} # career lanterns read so far
var nearest = null
var pending = null # spot the visitor is walking to after a click
var current := "" # what the panel shows, "" when closed
var raking := false
var meditating := false
var night := false
var celebrated := false
var render_scale := 1.0

var sub := SubViewport.new()
var screen := TextureRect.new()
var world := Node3D.new()
var garden := Garden.new()
var cam := Camera3D.new()
var sun := DirectionalLight3D.new()
var env := Environment.new()
var sky_material := ShaderMaterial.new()
var player := Player.new()
var koi := Koi.new()
var cat := Cat.new()
var audio := Audio.new()
var ui := UI.new()
var rake: Rake
var prompt: Label
var petals: CPUParticles3D
var fireflies: CPUParticles3D
var _pins := [] # [Label, Vector3]
var _cam_distance := 19.0
var _orbit := 0.0
var _rake_held := false
var _walked_in := false


func _ready() -> void:
	if OS.has_feature("web"):
		base_url = str(JavaScriptBridge.eval("location.origin"))
	_setup_view()
	_setup_world()
	garden.build()
	rake = Rake.new(garden.GRAVEL, garden.ISLANDS, garden.gravel_material)
	var character := garden.model("character", 1.75, Vector3.ZERO)
	garden.remove_child(character)
	player.model = character
	player.position = Vector3(0, 0, 17.8)
	world.add_child(player)
	player.turn_to(Vector3(0, 0, 0))
	world.add_child(koi)
	koi.setup(garden, 7)
	koi.fed.connect(func():
		audio.play("splash", 1.4, -12)
		_seal("koi"))
	world.add_child(cat)
	cat.setup(garden, player)
	_particles()
	add_child(audio)

	add_child(ui)
	ui.link_clicked.connect(_on_link)
	ui.closed.connect(_on_closed)
	ui.book_pressed.connect(_open.bind("book"))
	ui.night_pressed.connect(_toggle_night)
	ui.sound_pressed.connect(_toggle_sound)
	ui.photo_pressed.connect(_snapshot)
	ui.banner_done.connect(_put_rake_down)
	ui.breath_done.connect(_finished_breathing)
	for id in PLACE_NAMES:
		var label := Vector3(16.0, 1.0, 4.0)
		if PICKS.has(id):
			label = PICKS[id][0] + Vector3(0, PICKS[id][1] * 0.75 + 0.4, 0)
			_pick(id, PICKS[id][0], PICKS[id][1])
		_spot(id, PLACE_NAMES[id][0], PLACE_NAMES[id][1], garden.PLACES[id], label)
		if not id in ["welcome", "rake", "meditate", "koi"]:
			_pin(PLACE_NAMES[id][0], label)
	_spot("cat", "Cat", "Pet the cat", cat.position, Vector3.ZERO)
	prompt = ui.tag("", true)
	prompt.z_index = 1
	_set_hint()
	_update_progress()
	get_window().size_changed.connect(_fit_window)
	_fit_window()
	_follow(1.0)
	_fetch(base_url + "/api/portfolio", _on_portfolio)
	_open("welcome")


func _setup_view() -> void:
	sub.own_world_3d = true
	sub.msaa_3d = Viewport.MSAA_2X
	sub.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(sub)
	sub.add_child(world)
	var post := ShaderMaterial.new()
	post.shader = preload("res://print.gdshader")
	screen.material = post
	screen.texture = sub.get_texture()
	screen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	screen.stretch_mode = TextureRect.STRETCH_SCALE
	screen.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var back := CanvasLayer.new() # anchors need a CanvasLayer (or Control) parent to fill the window
	back.layer = -1
	add_child(back)
	back.add_child(screen)
	screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _setup_world() -> void:
	sky_material.shader = preload("res://sky.gdshader")
	var sky := Sky.new()
	sky.sky_material = sky_material
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = DAY_AMBIENT
	env.ambient_light_energy = 0.85
	env.fog_enabled = true
	env.fog_light_color = Color("efe4cc")
	env.fog_density = 0.006
	env.fog_sky_affect = 0.0
	var we := WorldEnvironment.new()
	we.environment = env
	world.add_child(we)
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_color = Color("ffe6bf")
	sun.light_energy = 0.5
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 45
	world.add_child(sun)
	cam.fov = 38
	cam.far = 600
	cam.rotation_degrees = Vector3(-34, 0, 0)
	world.add_child(cam)
	world.add_child(garden)


## Portrait phones get a portrait canvas; the 3D view renders at up to 1.75x the canvas for crispness.
func _fit_window() -> void:
	var win := get_window().size
	var portrait := win.y > win.x
	var want := Vector2i(540, 960) if portrait else Vector2i(960, 540)
	if get_window().content_scale_size != want:
		get_window().content_scale_size = want
	var canvas := Vector2(want)
	if portrait:
		canvas.y = canvas.x * win.y / win.x
	else:
		canvas.x = canvas.y * win.x / win.y
	render_scale = clampf(win.x / canvas.x, 1.0, 1.25 if touch else 1.75)
	sub.size = Vector2i(canvas * render_scale)
	cam.fov = 52.0 if portrait else 38.0
	_cam_distance = 24.0 if portrait else 19.0


func _particles() -> void:
	petals = CPUParticles3D.new()
	petals.amount = 70
	petals.lifetime = 11
	petals.preprocess = 11
	petals.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	petals.emission_box_extents = Vector3(20, 1, 15)
	petals.position = Vector3(0, 7, 2)
	petals.direction = Vector3(0.4, -1, 0.15)
	petals.spread = 25
	petals.gravity = Vector3(0.25, -0.35, 0.05)
	petals.initial_velocity_min = 0.2
	petals.initial_velocity_max = 0.5
	petals.angle_max = 360
	petals.angular_velocity_min = -120
	petals.angular_velocity_max = 120
	petals.scale_amount_min = 0.7
	petals.scale_amount_max = 1.3
	var petal := QuadMesh.new()
	petal.size = Vector2(0.1, 0.07)
	var pm := StandardMaterial3D.new()
	pm.albedo_color = Color("f2b8c2")
	pm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	pm.cull_mode = BaseMaterial3D.CULL_DISABLED
	petal.material = pm
	petals.mesh = petal
	world.add_child(petals)
	fireflies = CPUParticles3D.new()
	fireflies.amount = 70
	fireflies.lifetime = 5
	fireflies.preprocess = 5
	fireflies.emitting = false
	fireflies.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	fireflies.emission_box_extents = Vector3(19, 0.9, 13)
	fireflies.position = Vector3(0, 1.3, 0)
	fireflies.spread = 180
	fireflies.gravity = Vector3.ZERO
	fireflies.initial_velocity_min = 0.1
	fireflies.initial_velocity_max = 0.35
	var blink := Gradient.new()
	blink.set_color(0, Color(1, 0.95, 0.5, 0))
	blink.set_color(1, Color(1, 0.95, 0.5, 0))
	blink.add_point(0.5, Color(1, 0.95, 0.5, 1))
	fireflies.color_ramp = blink
	var dot := SphereMesh.new()
	dot.radius = 0.045
	dot.height = 0.09
	var fm := StandardMaterial3D.new()
	fm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fm.vertex_color_use_as_albedo = true
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dot.material = fm
	fireflies.mesh = dot
	world.add_child(fireflies)


# --- Places ----------------------------------------------------------------------------------

func _spot(id: String, spot_name: String, verb: String, pos: Vector3, label: Vector3) -> void:
	spots[id] = {id = id, name = spot_name, verb = verb, pos = pos, label = label}


## Invisible sphere a click can land on to visit a place (layer 2: the visitor walks through it).
func _pick(id: String, center: Vector3, radius: float) -> void:
	var shape := SphereShape3D.new()
	shape.radius = radius
	var col := CollisionShape3D.new()
	col.shape = shape
	var body := StaticBody3D.new()
	body.collision_layer = 2
	body.collision_mask = 0
	body.position = center
	body.set_meta("spot", id)
	body.add_child(col)
	world.add_child(body)


func _pin(text: String, at: Vector3) -> void:
	_pins.append([ui.tag(text), at])


func _use(id: String) -> void:
	pending = null
	player.path.clear()
	if PICKS.has(id):
		player.turn_to(PICKS[id][0])
	if id.begins_with("lantern:"):
		_read_lantern(int(id.get_slice(":", 1)))
		return
	match id:
		"rake":
			_pick_up_rake()
		"koi":
			_feed(player.position.lerp(Vector3(garden.POND.x, 0, garden.POND.y), 0.75))
		"contact":
			_ring_bell()
		"omikuji":
			_draw_fortune()
		"meditate":
			_meditate()
		"cat":
			cat.pet()
			audio.play("purr", 1.0, -4)
			_seal("cat")
		_:
			_open(id)


func _open(id: String) -> void:
	current = id
	if id == "photos":
		_show_photo(photo_index)
		return
	if id == "book":
		var entries := []
		for s in SEALS:
			entries.append({name = s[1], how = s[2], done = seals.has(s[0])})
		ui.show_book(entries, Content.book_intro(seals.size(), SEALS.size()))
		return
	var title: String = PLACE_NAMES[id][0] if PLACE_NAMES.has(id) else {credits = "Credits", done = "Goshuin complete"}.get(id, "")
	var text := ""
	if id == "welcome":
		text = Content.welcome(data, touch)
	elif id == "credits":
		text = Content.credits()
	elif data == null:
		text = Content.loading(load_failed)
	elif id == "about":
		text = Content.about(data.cv)
	elif id == "projects":
		text = Content.projects(data.projects)
	elif id.begins_with("quest:"):
		title = "Ema wall"
		for p in data.projects:
			if p.slug == id.substr(6):
				text = Content.project(p)
	elif id == "skills":
		text = Content.skills(data.cv.skills)
	elif id == "blog":
		text = Content.blog(data.posts)
	elif id == "contact":
		text = Content.contact(data.cv.personal)
	elif id == "done":
		text = Content.done(data.cv.personal)
	ui.show_panel(title, text)
	if data != null and id in ["about", "projects", "skills", "blog"]:
		_seal(id)


func _read_lantern(i: int) -> void:
	if not lit.has(i):
		lit[i] = true
		garden.light_lantern(i)
		audio.play("pluck", 2.0, -4)
	current = "lantern:%d" % i
	if data == null:
		ui.show_panel("Lantern path", Content.loading(load_failed))
		return
	ui.show_panel("Lantern path", Content.career(groups[i], i, groups.size()))
	if lit.size() == groups.size():
		_seal("lanterns")


func _ring_bell() -> void:
	var tw := create_tween()
	tw.tween_property(garden.striker, "rotation:z", 0.55, 0.45).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	tw.tween_property(garden.striker, "rotation:z", -0.1, 0.22).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_callback(func():
		audio.play("bell", 1.0, -1)
		var sway := create_tween()
		sway.tween_property(garden.bell, "rotation:z", 0.07, 0.25)
		sway.tween_property(garden.bell, "rotation:z", -0.04, 0.6)
		sway.tween_property(garden.bell, "rotation:z", 0.0, 0.9))
	tw.tween_property(garden.striker, "rotation:z", 0.0, 1.0).set_trans(Tween.TRANS_SINE)
	tw.tween_callback(func():
		_open("contact")
		_seal("contact"))


func _draw_fortune() -> void:
	audio.play("pluck", 4.0, -6)
	audio.play("pluck", 3.0, -8)
	current = "omikuji"
	ui.show_panel("Fox shrine", Content.omikuji(Content.FORTUNES[randi() % Content.FORTUNES.size()]))
	_seal("omikuji")


func _feed(at: Vector3) -> void:
	player.turn_to(at)
	koi.toss(at)
	audio.play("splash", 0.9, -6)


func _pick_up_rake() -> void:
	raking = true
	ui.show_banner(true)
	ui.set_hint("Drag across the gravel to rake · Esc to put the rake down")


func _put_rake_down() -> void:
	raking = false
	_rake_held = false
	rake.lift()
	player.face = null
	ui.show_banner(false)
	_set_hint()


func _meditate() -> void:
	meditating = true
	player.turn_to(Vector3(0, 0, -0.5))
	audio.meditating = true
	_orbit = atan2(cam.position.x, cam.position.z + 0.5)
	ui.breathe(3)
	ui.set_hint("Click or press Esc to stand up")


func _finished_breathing() -> void:
	_stop_meditating()
	_seal("meditate")
	current = "meditated"
	ui.show_panel("Zafu", Content.meditated())


func _stop_meditating() -> void:
	meditating = false
	audio.meditating = false
	ui.stop_breathing()
	_set_hint()


func _toggle_night() -> void:
	audio.start()
	night = not night
	create_tween().tween_method(_set_night, 0.0 if night else 1.0, 1.0 if night else 0.0, 2.5)
	fireflies.emitting = night
	petals.emitting = not night
	audio.night = night
	ui.night_button.text = "Day" if night else "Night"
	if night:
		_seal("night")


func _set_night(n: float) -> void:
	sky_material.set_shader_parameter("night", n)
	sun.light_energy = lerpf(0.5, 0.1, n)
	sun.light_color = Color("ffe6bf").lerp(Color("9fb4ff"), n)
	env.ambient_light_color = DAY_AMBIENT.lerp(NIGHT_AMBIENT, n)
	env.fog_light_color = Color("efe4cc").lerp(Color("23264a"), n)
	garden.water_material.set_shader_parameter("light", lerpf(1.0, 0.4, n))
	for l in garden.night_lights:
		l.light_energy = n * 1.6
	for i in lit:
		garden.lanterns[i].light_energy = lerpf(1.6, 2.6, n)


func _toggle_sound() -> void:
	audio.start()
	audio.set_muted(not audio.muted)
	ui.sound_button.text = "Sound off" if audio.muted else "Sound on"


func _snapshot() -> void:
	audio.start()
	ui.close()
	ui.photo_mode(true)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	ui.photo_mode(false)
	ui.camera_flash()
	audio.play("shutter")
	if OS.has_feature("web"):
		JavaScriptBridge.download_buffer(img.save_png_to_buffer(), "madusha-zen-garden.png", "image/png")
	else:
		img.save_png("user://zen-garden.png")
	_seal("snapshot")


func _seal(id: String) -> void:
	if seals.has(id):
		return
	for s in SEALS:
		if s[0] == id:
			seals[id] = true
			audio.play("stamp")
			ui.seal_toast(s[1])
			_update_progress()


func _update_progress() -> void:
	ui.set_progress(seals.size(), SEALS.size())


func _set_hint() -> void:
	ui.set_hint("Tap to walk · tap places to visit" if touch else "WASD / click to walk · E interact · B stamp book")


func _on_closed() -> void:
	current = ""
	if seals.size() == SEALS.size() and data != null and not celebrated:
		celebrated = true
		_open("done")


func _on_link(meta: String) -> void:
	if meta.begins_with("go:"):
		_open(meta.substr(3))
	elif meta.begins_with("photo:"):
		_show_photo(int(meta.substr(6)))
	elif meta.begins_with("/"):
		OS.shell_open(base_url + meta)
	else:
		OS.shell_open(meta)


# --- Frame loop and input --------------------------------------------------------------------

func _process(delta: float) -> void:
	player.frozen = ui.is_open() or meditating
	RenderingServer.global_shader_parameter_set("visitor", player.position)
	_follow(delta)
	rake.flush()
	if raking and rake.raked > 3.0:
		_seal("rake")
	spots.cat.pos = cat.position
	if not _walked_in and player.position.z < 12.8:
		_walked_in = true
		_seal("welcome")
	nearest = null
	if not raking and not meditating:
		var best := 1.9
		for s in spots.values():
			var d := Vector2(player.position.x - s.pos.x, player.position.z - s.pos.z).length()
			if d < best:
				best = d
				nearest = s
	if pending != null and player.path.is_empty():
		if nearest == pending:
			_use(pending.id)
		pending = null
	for p in _pins:
		_place(p[0], p[1])
	prompt.visible = nearest != null and not ui.is_open()
	if prompt.visible:
		prompt.text = ("Tap · " if touch else "E · ") + nearest.verb
		_place(prompt, player.position + Vector3(0, 2.3, 0))


func _follow(delta: float) -> void:
	if meditating:
		_orbit += delta * 0.07
		var centre := Vector3(0, 0.6, -0.5)
		cam.position = cam.position.lerp(centre + Vector3(sin(_orbit) * 15.0, 7.0, cos(_orbit) * 15.0), 1.0 - exp(-delta * 1.2))
		cam.quaternion = cam.quaternion.slerp(Quaternion(Basis.looking_at(centre - cam.position)), 1.0 - exp(-delta * 2.0))
		return
	var ahead := 3.0 if _cam_distance > 20 else 1.0 # portrait: look further up the garden
	var focus := Vector3(clampf(player.position.x, -11, 11), 0.8, clampf(player.position.z - ahead, -8, 12.5))
	var tilt := Basis.from_euler(Vector3(deg_to_rad(-34), 0, 0))
	cam.position = cam.position.lerp(focus + tilt.z * _cam_distance, 1.0 - exp(-delta * 4.0))
	cam.quaternion = cam.quaternion.slerp(Quaternion(tilt), 1.0 - exp(-delta * 4.0))


## Pin a tag over a point in the garden. Name tags show for nearby places only; the prompt is kept on screen.
func _place(label: Label, at: Vector3) -> void:
	var near := Vector2(at.x - player.position.x, at.z - player.position.z).length() < 15.0
	label.visible = not cam.is_position_behind(at) and not meditating and (label == prompt or near)
	if not label.visible:
		return
	label.reset_size()
	var view := get_viewport().get_visible_rect().size
	var p := cam.unproject_position(at) / render_scale - label.size * Vector2(0.5, 1.0)
	if label == prompt:
		p = p.clamp(Vector2(4, 4), view - label.size - Vector2(4, 4))
	elif not Rect2(Vector2.ZERO, view).has_point(p + label.size / 2):
		label.visible = false
	label.position = p.round()


func _input(event: InputEvent) -> void:
	if (event is InputEventMouseButton or event is InputEventKey or event is InputEventScreenTouch) and event.is_pressed():
		audio.start() # browsers only allow sound after the first gesture


func _unhandled_input(event: InputEvent) -> void:
	var key := event as InputEventKey
	if key and key.pressed and not key.echo:
		match key.physical_keycode:
			KEY_E, KEY_SPACE, KEY_ENTER:
				if ui.is_open():
					ui.close()
				elif meditating:
					_stop_meditating()
				elif raking:
					_put_rake_down()
				elif nearest:
					_use(nearest.id)
			KEY_B, KEY_Q:
				if current == "book":
					ui.close()
				else:
					_open("book")
			KEY_N:
				_toggle_night()
			KEY_P:
				_snapshot()
			KEY_M:
				_toggle_sound()
			KEY_ESCAPE:
				if ui.is_open():
					ui.close()
				elif meditating:
					_stop_meditating()
				elif raking:
					_put_rake_down()
			KEY_LEFT, KEY_A:
				if current == "photos":
					_show_photo(photo_index - 1)
			KEY_RIGHT, KEY_D:
				if current == "photos":
					_show_photo(photo_index + 1)
		return
	var click := event as InputEventMouseButton
	if click and click.button_index == MOUSE_BUTTON_LEFT:
		if not click.pressed:
			_rake_held = false
			rake.lift()
			return
		if ui.is_open(): # tapping outside the panel closes it
			ui.close()
		elif meditating:
			_stop_meditating()
		elif raking and _gravel_point() != null:
			_rake_held = true
			rake.lift()
			rake.drag(_gravel_point())
		else:
			_walk_to(true)
		return
	var drag := event as InputEventMouseMotion
	if drag and drag.button_mask & MOUSE_BUTTON_MASK_LEFT and not ui.is_open() and not meditating:
		if _rake_held:
			var g = _gravel_point()
			if g != null:
				rake.drag(g)
				player.face = Vector3(g.x, 0, g.y)
		elif pending == null:
			_walk_to(false)


func _mouse_ray() -> Array:
	var at := get_viewport().get_mouse_position() * render_scale
	return [cam.project_ray_origin(at), cam.project_ray_normal(at)]


## World x/z under the pointer if it's on the gravel sea, else null.
func _gravel_point():
	var ray := _mouse_ray()
	var hit = Plane(Vector3.UP, 0.03).intersects_ray(ray[0], ray[1])
	if hit == null:
		return null
	var g := garden.GRAVEL
	if (Vector2(hit.x - g.x, hit.z - g.y) / Vector2(g.z, g.w)).length() > 1.0:
		return null
	return Vector2(hit.x, hit.z)


## Walk to whatever is under the pointer; a place (or the pond) is used on arrival.
func _walk_to(allow_visit: bool) -> void:
	var ray := _mouse_ray()
	pending = null
	if allow_visit:
		var query := PhysicsRayQueryParameters3D.create(ray[0], ray[0] + ray[1] * 400.0, 3)
		query.exclude = [player.get_rid()]
		var hit := cam.get_world_3d().direct_space_state.intersect_ray(query)
		if hit and hit.collider.has_meta("spot") and spots.has(hit.collider.get_meta("spot")):
			pending = spots[hit.collider.get_meta("spot")]
			player.path = garden.route(player.position, pending.pos)
			return
		var water = Plane(Vector3.UP, 0.3).intersects_ray(ray[0], ray[1])
		var p := garden.POND
		if water != null and (Vector2(water.x - p.x, water.z - p.y) / Vector2(p.z, p.w)).length() < 1.0:
			if player.position.distance_to(water) < 6.5:
				_feed(water)
			else:
				pending = spots.koi
				player.path = garden.route(player.position, spots.koi.pos)
			return
	var ground = Plane(Vector3.UP, 0).intersects_ray(ray[0], ray[1])
	if ground != null:
		player.path = garden.route(player.position, ground)


# --- Content ---------------------------------------------------------------------------------

func _on_portfolio(body: PackedByteArray) -> void:
	var parsed = JSON.parse_string(body.get_string_from_utf8()) if not body.is_empty() else null
	var names := []
	if parsed is Dictionary:
		data = parsed
		groups = Content.career_groups(data.cv.experience)
		var titles := []
		for p in data.projects:
			titles.append(p.title)
		garden.build_ema(titles)
		var skill_names := []
		for k in data.cv.skills:
			skill_names.append(Content.SKILL_GROUPS.get(k, k.capitalize()))
		garden.build_bonsai(skill_names)
		for g in groups:
			names.append("%s\n%s" % [g.company, g.years])
	else:
		load_failed = true
		names = ["", "", "", "", ""]
	var stands := garden.build_lanterns(names.size())
	for i in stands.size():
		var at: Vector3 = garden.lanterns[i].position - Vector3(0, 1.3, 0)
		var company: String = groups[i].company if data else "Lantern"
		_spot("lantern:%d" % i, company, "Read and light the lantern", stands[i], at + Vector3(0, 2.4, 0))
		_pick("lantern:%d" % i, at + Vector3(0, 1.0, 0), 0.9)
		if names[i] != "":
			_pin(names[i], at + Vector3(0, 2.4, 0))
	if current != "" and current != "book":
		_open(current)


func _show_photo(i: int) -> void:
	current = "photos"
	if photos == null:
		ui.show_panel("Moon bridge", Content.loading(false))
		if not photos_requested:
			photos_requested = true
			_fetch(base_url + "/api/photos", func(body: PackedByteArray):
				var parsed = JSON.parse_string(body.get_string_from_utf8()) if not body.is_empty() else null
				photos = parsed if parsed is Array else []
				if current == "photos":
					_show_photo(0))
		return
	_seal("photos")
	if photos.is_empty():
		ui.show_panel("Moon bridge", Content.no_photos())
		return
	photo_index = wrapi(i, 0, photos.size())
	var p: Dictionary = photos[photo_index]
	var tex: Texture2D = textures.get(p.url)
	ui.show_panel("Moon bridge", Content.photo(p, photo_index, photos.size(), tex != null), tex)
	if not textures.has(p.url):
		textures[p.url] = null
		var shown := photo_index
		_fetch(p.url, func(body: PackedByteArray):
			var img := Image.new()
			if not body.is_empty() and img.load_jpg_from_buffer(body) == OK:
				textures[p.url] = ImageTexture.create_from_image(img)
			if current == "photos" and photo_index == shown:
				_show_photo(shown))


func _fetch(url: String, done: Callable) -> void:
	var req := HTTPRequest.new()
	add_child(req)
	req.request_completed.connect(func(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray):
		req.queue_free()
		done.call(body if result == HTTPRequest.RESULT_SUCCESS and code == 200 else PackedByteArray()))
	if req.request(url) != OK:
		req.queue_free()
		done.call(PackedByteArray())
