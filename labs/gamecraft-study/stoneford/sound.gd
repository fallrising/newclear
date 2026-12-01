extends Node

const RATE := 22050
var ambient: AudioStreamPlayer
var effects: Dictionary = {}
var played: Array[String] = []
var muted := false

func _ready() -> void:
	ambient = _voice(2.0, 0.0, 0)
	effects["spell.released"] = _voice(0.22, 460.0, 1)
	effects["target.hit"] = _voice(0.34, 146.0, 2)
	ambient.play()

func _voice(seconds: float, pitch: float, kind: int) -> AudioStreamPlayer:
	var count := roundi(seconds * RATE)
	var data := PackedByteArray()
	data.resize(count * 2)
	var noise := RandomNumberGenerator.new()
	noise.seed = 919 + kind
	var filtered := 0.0
	for i in count:
		var t := float(i) / RATE
		filtered = lerpf(filtered, noise.randf_range(-1.0, 1.0), 0.07)
		var sample: float
		if kind == 0:
			var swell := sin(PI * t / seconds)
			var spark := maxf(0.0, noise.randf() - 0.996) * 9.0
			sample = swell * (0.04 * sin(TAU * 47.0 * t) + 0.12 * filtered + spark)
		else:
			var envelope := minf(1.0, t * 200.0) * pow(1.0 - t / seconds, 2.0)
			sample = envelope * (0.22 * sin(TAU * pitch * t * (1.0 - 0.8 * t)) + 0.3 * filtered)
		data.encode_s16(i * 2, roundi(clampf(sample, -1.0, 1.0) * 32767.0))
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = RATE
	stream.data = data
	if kind == 0:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_end = count
	var player := AudioStreamPlayer.new()
	player.stream = stream
	add_child(player)
	return player

func set_muted(value: bool) -> void:
	muted = value
	ambient.stream_paused = value
	if value:
		for player: AudioStreamPlayer in effects.values():
			player.stop()

func reset_effects() -> void:
	played.clear()
	for player: AudioStreamPlayer in effects.values():
		player.stop()

func play_event(id: String) -> void:
	if not muted and effects.has(id):
		var player: AudioStreamPlayer = effects[id]
		player.play()
		played.append(id)
