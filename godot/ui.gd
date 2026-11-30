extends CanvasLayer
## Everything 2D: name tags pinned over the garden, the washi panel each place opens, the goshuin
## stamp book, HUD toggles, seal toasts, the breathing guide, the rake banner and the photo frame.

signal link_clicked(meta: String)
signal closed
signal book_pressed
signal night_pressed
signal sound_pressed
signal photo_pressed
signal banner_done
signal breath_done

const PAPER := Color("f3ebda")
const SUMI := Color("2b2622")
const VERMILION := Color("c8432b")
const INDIGO := Color("2e4a6b")
const MUTED := Color("7a6e60")

var tags := Control.new()
var hud := Control.new()
var panel := PanelContainer.new()
var title := Label.new()
var scroll := ScrollContainer.new()
var body := RichTextLabel.new()
var book := GridContainer.new()
var book_button := Button.new()
var night_button := Button.new()
var sound_button := Button.new()
var photo_button := Button.new()
var hint := Label.new()
var toast := PanelContainer.new()
var toast_seal := Seal.new()
var toast_text := Label.new()
var banner := PanelContainer.new()
var breath := Breath.new()
var frame := Frame.new()
var flash := ColorRect.new()
var _breathing: Tween
var _toasting: Tween


func _ready() -> void:
	tags.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(tags)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hud)

	# The paper panel.
	panel.add_theme_stylebox_override("panel", _paper(18, 6))
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 10)
	panel.add_child(column)
	var bar := HBoxContainer.new()
	column.add_child(bar)
	title.add_theme_color_override("font_color", VERMILION)
	title.add_theme_font_size_override("font_size", 13)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bar.add_child(title)
	var close_button := _style(Button.new(), INDIGO)
	close_button.text = "Close"
	close_button.pressed.connect(close)
	bar.add_child(close_button)
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	column.add_child(scroll)
	var content := VBoxContainer.new()
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(content)
	body.bbcode_enabled = true
	body.fit_content = true
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.mouse_filter = Control.MOUSE_FILTER_PASS # let touch drags reach the scroll container
	body.add_theme_color_override("default_color", SUMI)
	for s in ["normal_font_size", "bold_font_size", "italics_font_size"]:
		body.add_theme_font_size_override(s, 15)
	body.meta_clicked.connect(func(meta): link_clicked.emit(str(meta)))
	content.add_child(body)
	book.add_theme_constant_override("h_separation", 14)
	book.add_theme_constant_override("v_separation", 14)
	content.add_child(book)
	panel.hide()
	add_child(panel)

	# HUD.
	_style(book_button, VERMILION)
	book_button.pressed.connect(book_pressed.emit)
	hud.add_child(book_button)
	for b in [[night_button, "Night", night_pressed], [sound_button, "Sound on", sound_pressed], [photo_button, "Photo", photo_pressed]]:
		_style(b[0], INDIGO)
		b[0].text = b[1]
		b[0].pressed.connect(b[2].emit)
		hud.add_child(b[0])
	hint.add_theme_font_size_override("font_size", 12)
	hint.add_theme_color_override("font_color", SUMI)
	hint.add_theme_color_override("font_outline_color", PAPER)
	hint.add_theme_constant_override("outline_size", 5)
	hud.add_child(hint)

	toast.add_theme_stylebox_override("panel", _paper(10, 4))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	toast_seal.custom_minimum_size = Vector2(40, 40)
	toast_text.add_theme_color_override("font_color", SUMI)
	toast_text.add_theme_font_size_override("font_size", 14)
	toast_text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	row.add_child(toast_seal)
	row.add_child(toast_text)
	toast.add_child(row)
	toast.modulate.a = 0
	toast.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(toast)

	banner.add_theme_stylebox_override("panel", _paper(10, 4))
	var banner_row := HBoxContainer.new()
	banner_row.add_theme_constant_override("separation", 12)
	var banner_text := Label.new()
	banner_text.text = "Drag across the gravel to rake it"
	banner_text.add_theme_color_override("font_color", SUMI)
	banner_text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	var done := _style(Button.new(), INDIGO)
	done.text = "Put the rake down"
	done.pressed.connect(banner_done.emit)
	banner_row.add_child(banner_text)
	banner_row.add_child(done)
	banner.add_child(banner_row)
	banner.hide()
	add_child(banner)

	breath.mouse_filter = Control.MOUSE_FILTER_IGNORE
	breath.hide()
	add_child(breath)
	frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	frame.hide()
	add_child(frame)
	flash.color = Color(1, 1, 1, 0)
	flash.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(flash)

	get_viewport().size_changed.connect(_layout)
	_layout()


## A paper name tag the caller positions every frame over a point in the garden.
func tag(text: String, accent := false) -> Label:
	var label := Label.new()
	label.text = text
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", 12)
	label.add_theme_color_override("font_color", PAPER if accent else SUMI)
	var box := _paper(6, 0)
	box.content_margin_top = 2
	box.content_margin_bottom = 2
	box.set_border_width_all(1)
	if accent:
		box.bg_color = VERMILION
		box.border_color = VERMILION.darkened(0.3)
	label.add_theme_stylebox_override("normal", box)
	tags.add_child(label)
	return label


func show_panel(heading: String, text: String, image: Texture2D = null) -> void:
	title.text = heading.to_upper()
	body.show()
	book.hide()
	body.clear()
	if image:
		var aspect := float(image.get_width()) / image.get_height()
		body.add_image(image, int(minf(panel.size.x - 52, 320 * aspect)))
		body.newline()
	body.append_text(text)
	scroll.scroll_vertical = 0
	panel.show()
	_refit()


## The goshuin stamp book: one seal per place or pastime, red once collected.
func show_book(entries: Array, intro: String) -> void:
	show_panel("Goshuin stamp book", intro)
	for c in book.get_children():
		c.queue_free()
	book.columns = 3 if panel.size.x < 520 else 5
	for e in entries:
		var cell := VBoxContainer.new()
		cell.custom_minimum_size = Vector2(96, 0)
		cell.add_theme_constant_override("separation", 4)
		var seal := Seal.new()
		seal.text = e.name
		seal.stamped = e.done
		seal.custom_minimum_size = Vector2(64, 64)
		seal.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		cell.add_child(seal)
		for line in [[e.name, SUMI, 12], [e.how, MUTED, 11]]:
			var l := Label.new()
			l.text = line[0]
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			l.custom_minimum_size.x = 96
			l.add_theme_color_override("font_color", line[1])
			l.add_theme_font_size_override("font_size", line[2])
			cell.add_child(l)
		book.add_child(cell)
	book.show()
	_refit()


func is_open() -> bool:
	return panel.visible


func close() -> void:
	if panel.visible:
		panel.hide()
		closed.emit()


func set_progress(done: int, total: int) -> void:
	book_button.text = "Goshuin %d/%d" % [done, total]


func set_hint(text: String) -> void:
	hint.text = text
	_layout()


func seal_toast(text: String) -> void:
	toast_seal.text = text
	toast_seal.stamped = true
	toast_text.text = "Seal collected · " + text
	_layout()
	if _toasting:
		_toasting.kill()
	toast_seal.scale = Vector2(1.6, 1.6)
	toast_seal.pivot_offset = Vector2(20, 20)
	_toasting = create_tween()
	_toasting.tween_property(toast, "modulate:a", 1.0, 0.2)
	_toasting.parallel().tween_property(toast_seal, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK)
	_toasting.tween_interval(2.6)
	_toasting.tween_property(toast, "modulate:a", 0.0, 0.6)


func show_banner(on: bool) -> void:
	banner.visible = on
	_layout()


func breathe(cycles: int) -> void:
	stop_breathing()
	breath.r = 0.3
	breath.show()
	_breathing = create_tween()
	for i in cycles:
		_breathing.tween_callback(func(): breath.text = "Breathe in")
		_breathing.tween_property(breath, "r", 1.0, 4.0).set_trans(Tween.TRANS_SINE)
		_breathing.tween_callback(func(): breath.text = "Hold")
		_breathing.tween_interval(2.0)
		_breathing.tween_callback(func(): breath.text = "Breathe out")
		_breathing.tween_property(breath, "r", 0.3, 6.0).set_trans(Tween.TRANS_SINE)
	_breathing.tween_callback(func():
		breath.hide()
		breath_done.emit())


func stop_breathing() -> void:
	if _breathing:
		_breathing.kill()
	breath.hide()


## Hide the chrome and draw the print frame for a snapshot (or restore afterwards).
func photo_mode(on: bool) -> void:
	tags.visible = not on
	hud.visible = not on
	frame.date = Time.get_date_string_from_system()
	frame.visible = on


func camera_flash() -> void:
	flash.color.a = 0.85
	create_tween().tween_property(flash, "color:a", 0.0, 0.5)


## Fit now, and again next frame once the text has wrapped to the panel's final width.
func _refit() -> void:
	_fit_panel.call_deferred()
	get_tree().process_frame.connect(_fit_panel, CONNECT_ONE_SHOT)


## Shrink the panel to its text (up to the screen's limit) and centre it.
func _fit_panel() -> void:
	var view := get_viewport().get_visible_rect().size
	var content: float = body.get_content_height() if body.visible else 0.0
	if book.visible:
		content += book.get_combined_minimum_size().y + 10
	panel.size = Vector2(minf(700, view.x - 28), clampf(content + 92, 180, minf(560, view.y - 96)))
	panel.position = ((view - panel.size) / 2).round()


func _layout() -> void:
	var view := get_viewport().get_visible_rect().size
	_fit_panel()
	hud.size = view
	book_button.position = Vector2(12, 12)
	var x := view.x - 12
	for b in [photo_button, sound_button, night_button]:
		b.reset_size()
		x -= b.size.x
		b.position = Vector2(x, view.y - b.size.y - 12)
		x -= 8
	hint.reset_size()
	hint.position = Vector2(14, view.y - hint.size.y - 14)
	toast.reset_size()
	toast.position = Vector2(((view.x - toast.size.x) / 2), 14).round()
	banner.reset_size()
	banner.position = Vector2(((view.x - banner.size.x) / 2), 14).round()
	for c in [breath, frame, flash]:
		c.position = Vector2.ZERO
		c.size = view


func _paper(margin: float, shadow: float) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = PAPER
	box.border_color = SUMI
	box.set_border_width_all(2)
	box.set_corner_radius_all(3)
	box.set_content_margin_all(margin)
	box.shadow_color = Color(SUMI, 0.35)
	box.shadow_size = 1 if shadow > 0 else 0
	box.shadow_offset = Vector2(shadow, shadow)
	return box


func _style(b: Button, color: Color) -> Button:
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 13)
	for state in ["normal", "hover", "pressed"]:
		var box := _paper(8, 3)
		box.content_margin_left = 12
		box.content_margin_right = 12
		box.bg_color = {normal = color, hover = color.darkened(0.15), pressed = color.darkened(0.3)}[state]
		box.border_color = color.darkened(0.4)
		b.add_theme_stylebox_override(state, box)
	for c in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(c, PAPER)
	return b


## A temple seal: vermilion with a paper border and the place's initials once stamped,
## a dashed outline before.
class Seal extends Control:
	var text := "":
		set(v):
			text = v
			queue_redraw()
	var stamped := false:
		set(v):
			stamped = v
			queue_redraw()

	func _draw() -> void:
		var r := Rect2(Vector2.ZERO, size).grow(-2)
		var font := ThemeDB.fallback_font
		var initials := ""
		for word in text.split(" ", false):
			initials += word.substr(0, 1).to_upper()
		initials = initials.substr(0, 2)
		var fs := int(size.y * 0.36)
		var baseline := r.get_center().y + (font.get_ascent(fs) - font.get_descent(fs)) / 2
		if stamped:
			draw_rect(r, VERMILION)
			draw_rect(r.grow(-size.x * 0.08), PAPER, false, maxf(1.5, size.x * 0.04))
			draw_string(font, Vector2(r.position.x, baseline), initials, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, fs, PAPER)
		else:
			var dash := Color(MUTED, 0.6)
			for side in [[r.position, Vector2(r.end.x, r.position.y)], [Vector2(r.end.x, r.position.y), r.end], [r.end, Vector2(r.position.x, r.end.y)], [Vector2(r.position.x, r.end.y), r.position]]:
				draw_dashed_line(side[0], side[1], dash, 1.5, 5.0)
			draw_string(font, Vector2(r.position.x, baseline), initials, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, fs, dash)


## The breathing guide: an ink ring that swells on the in-breath.
class Breath extends Control:
	var r := 0.3:
		set(v):
			r = v
			queue_redraw()
	var text := "":
		set(v):
			text = v
			queue_redraw()

	func _draw() -> void:
		var c := size / 2
		var radius := minf(size.x, size.y) * 0.16 * r
		draw_circle(c, radius, Color(PAPER, 0.5), true, -1, true)
		draw_arc(c, radius, 0, TAU, 96, SUMI, 3.0, true)
		var font := ThemeDB.fallback_font
		draw_string_outline(font, Vector2(0, c.y + minf(size.x, size.y) * 0.22), text, HORIZONTAL_ALIGNMENT_CENTER, size.x, 22, 6, PAPER)
		draw_string(font, Vector2(0, c.y + minf(size.x, size.y) * 0.22), text, HORIZONTAL_ALIGNMENT_CENTER, size.x, 22, SUMI)


## The print frame around a snapshot: a washi margin, a caption and a seal.
class Frame extends Control:
	var date := ""

	func _draw() -> void:
		var m := maxf(10.0, size.x * 0.018)
		draw_rect(Rect2(0, 0, size.x, m), PAPER)
		draw_rect(Rect2(0, size.y - m * 2.6, size.x, m * 2.6), PAPER)
		draw_rect(Rect2(0, 0, m, size.y), PAPER)
		draw_rect(Rect2(size.x - m, 0, m, size.y), PAPER)
		draw_rect(Rect2(m, m, size.x - m * 2, size.y - m * 3.6), SUMI, false, 2.0)
		var font := ThemeDB.fallback_font
		var y := size.y - m * 1.0
		draw_string(font, Vector2(m, y), "Madusha's zen garden · " + date, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, SUMI)
		var s := m * 1.8
		var seal := Rect2(size.x - m - s, size.y - m * 0.5 - s, s, s)
		draw_rect(seal, VERMILION)
		draw_rect(seal.grow(-s * 0.1), PAPER, false, 1.5)
		draw_string(font, Vector2(seal.position.x, seal.get_center().y + 5), "ML", HORIZONTAL_ALIGNMENT_CENTER, s, int(s * 0.4), PAPER)
