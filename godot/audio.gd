extends Node
## Every sound is synthesised in code, so there are no audio files to download: koto plucks for
## generative music in the in-sen scale, the temple bell, wind, birds by day, crickets by night,
## splashes, a purr, a paper stamp and a camera shutter.

const RATE := 22050
const IN_SEN := [0, 1, 5, 7, 10, 12, 13, 17, 19] # semitones above D4

var muted := false
var meditating := false
var night := false
var _streams := {}
var _todo := ["pluck", "stamp", "wind", "splash", "bird", "cricket", "purr", "shutter", "bell"]
var _pool: Array[AudioStreamPlayer] = []
var _ambience := AudioStreamPlayer.new()
var _started := false
var _note_in := 1.0
var _critter_in := 4.0
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	for i in 10:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_pool.append(p)
	add_child(_ambience)


## Browsers only allow audio after a click or tap, so main calls this on the first one.
func start() -> void:
	if _started:
		return
	_started = true
	_ambience.volume_db = -15
	_ambience_on()


func set_muted(on: bool) -> void:
	muted = on
	for p in _pool:
		p.stop()
	if on:
		_ambience.stop()
	else:
		_ambience_on()


func play(sound: String, pitch := 1.0, db := 0.0) -> void:
	if muted or not _started or not _streams.has(sound):
		return
	for p in _pool:
		if not p.playing:
			p.stream = _streams[sound]
			p.pitch_scale = pitch
			p.volume_db = db
			p.play()
			return


func _ambience_on() -> void:
	if _streams.has("wind") and _started and not muted and not _ambience.playing:
		_ambience.stream = _streams.wind
		_ambience.play()


func _process(delta: float) -> void:
	if not _todo.is_empty(): # synthesise one sound per frame so loading never stalls
		var sound: String = _todo.pop_front()
		_streams[sound] = call("_" + sound)
		_ambience_on()
		return
	if muted or not _started:
		return
	_note_in -= delta
	if _note_in <= 0:
		_note_in = _rng.randf_range(0.9, 2.2) if meditating else _rng.randf_range(2.2, 5.5)
		var semi: int = IN_SEN[_rng.randi() % IN_SEN.size()]
		play("pluck", pow(2.0, semi / 12.0) * (0.5 if _rng.randf() < 0.35 else 1.0), -10.0)
	_critter_in -= delta
	if _critter_in <= 0:
		_critter_in = _rng.randf_range(4.0, 11.0)
		if night:
			play("cricket", _rng.randf_range(0.95, 1.05), -17.0)
		else:
			play("bird", _rng.randf_range(0.85, 1.2), -16.0)


# --- Synthesis -------------------------------------------------------------------------------

func _wav(s: PackedFloat32Array, rate := RATE, loop := false) -> AudioStreamWAV:
	var peak := 0.001
	for v in s:
		peak = maxf(peak, absf(v))
	var data := PackedByteArray()
	data.resize(s.size() * 2)
	for i in s.size():
		data.encode_s16(i * 2, int(s[i] / peak * 0.9 * 32767.0))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = rate
	w.data = data
	if loop:
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_end = s.size()
	return w


func _buffer(seconds: float, rate := RATE) -> PackedFloat32Array:
	var s := PackedFloat32Array()
	s.resize(int(seconds * rate))
	return s


## Koto-like pluck on D4 (Karplus-Strong); other notes are this sample re-pitched.
func _pluck() -> AudioStreamWAV:
	var period := int(RATE / 293.66)
	var ring := PackedFloat32Array()
	ring.resize(period)
	var soft := 0.0
	for i in period:
		soft += (_rng.randf_range(-1, 1) - soft) * 0.6
		ring[i] = soft
	var out := _buffer(2.2)
	for i in out.size():
		var j := i % period
		out[i] = ring[j]
		ring[j] = 0.4985 * (ring[j] + ring[(j + 1) % period])
	return _wav(out)


## Bonshō: inharmonic partials, each with its own decay, over a soft strike.
func _bell() -> AudioStreamWAV:
	var rate := 11025
	var out := _buffer(3.4, rate)
	for p in [[0.5, 0.5, 2.8], [1.0, 1.0, 2.2], [1.19, 0.55, 1.6], [1.71, 0.42, 1.2], [2.0, 0.35, 1.0], [2.74, 0.25, 0.6]]:
		var w: float = TAU * 196.0 * p[0] / rate
		var c := cos(w)
		var s := sin(w)
		var re := 1.0
		var im := 0.0
		var amp: float = p[1]
		var decay := exp(-1.0 / (p[2] * rate))
		for i in out.size():
			var next := re * c - im * s
			im = re * s + im * c
			re = next
			out[i] += im * amp
			amp *= decay
	for i in int(rate * 0.03):
		out[i] += _rng.randf_range(-1, 1) * 0.3 * (1.0 - i / (rate * 0.03))
	return _wav(out, rate)


## Gusting wind, looped seamlessly.
func _wind() -> AudioStreamWAV:
	var rate := 11025
	var out := _buffer(7.0, rate)
	var n := out.size()
	var lp := 0.0
	var lp2 := 0.0
	for i in n:
		var t := float(i) / n
		var gust := 0.55 + 0.45 * sin(TAU * t * 2.0) * sin(TAU * t * 3.0 + 1.0)
		var cut := 0.015 + 0.05 * gust
		lp += (_rng.randf_range(-1, 1) - lp) * cut
		lp2 += (lp - lp2) * cut
		out[i] = lp2 * (0.5 + 0.5 * gust)
	var fade := int(rate * 0.4)
	for i in fade:
		out[i] = lerpf(out[n - fade + i], out[i], float(i) / fade)
	out.resize(n - fade)
	return _wav(out, rate, true)


func _splash() -> AudioStreamWAV:
	var out := _buffer(0.45)
	var lp := 0.0
	for i in out.size():
		var t := float(i) / out.size()
		lp += (_rng.randf_range(-1, 1) - lp) * (0.5 - 0.4 * t)
		out[i] = lp * exp(-t * 7.0)
	return _wav(out)


func _purr() -> AudioStreamWAV:
	var rate := 11025
	var out := _buffer(1.8, rate)
	var lp := 0.0
	for i in out.size():
		var t := float(i) / rate
		lp += (_rng.randf_range(-1, 1) - lp) * 0.06
		out[i] = lp * (0.5 + 0.5 * sin(TAU * 24.0 * t)) * sin(PI * t / 1.8)
	return _wav(out, rate)


func _bird() -> AudioStreamWAV:
	var out := _buffer(0.7)
	var phase := 0.0
	for k in 3:
		var start := int((0.05 + k * 0.19) * RATE)
		var length := int(0.09 * RATE)
		for i in length:
			var t := float(i) / length
			phase += TAU * lerpf(2600.0, 4300.0, t) / RATE
			out[start + i] = sin(phase) * sin(PI * t)
	return _wav(out)


func _cricket() -> AudioStreamWAV:
	var out := _buffer(1.2)
	for i in out.size():
		var t := float(i) / RATE
		var pulse := fmod(t, 0.3)
		var on := 1.0 if pulse < 0.075 and fmod(pulse, 0.025) < 0.016 else 0.0
		out[i] = sin(TAU * 4400.0 * t) * on
	return _wav(out)


func _shutter() -> AudioStreamWAV:
	var out := _buffer(0.2)
	for start in [0.0, 0.09]:
		for i in int(0.012 * RATE):
			out[int(start * RATE) + i] += _rng.randf_range(-1, 1) * (1.0 - i / (0.012 * RATE))
	for i in out.size():
		out[i] += sin(TAU * 90.0 * i / RATE) * exp(-i / (0.03 * RATE)) * 0.4
	return _wav(out)


## Paper seal pressed onto the stamp book: a soft thump with a little rustle.
func _stamp() -> AudioStreamWAV:
	var out := _buffer(0.3)
	for i in out.size():
		var t := float(i) / RATE
		out[i] = sin(TAU * 120.0 * t) * exp(-t * 22.0) + _rng.randf_range(-1, 1) * 0.15 * exp(-t * 30.0)
	return _wav(out)
