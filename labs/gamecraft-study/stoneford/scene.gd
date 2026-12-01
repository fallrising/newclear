extends Node2D

const Encounter = preload("res://encounter.gd")
const Sound = preload("res://sound.gd")
const MAGE = preload("res://content/mage.png")
const Content = preload("res://content.gd")
const Creek = preload("res://creek.gd")
const ART_MAGE := preload("res://content/art-pass/mage.png")
const ART_GUARD := preload("res://content/art-pass/guard.png")
const ART_SLIME := preload("res://content/art-pass/slime.png")
const ART_GATE := preload("res://content/art-pass/gate.png")
const ART_INN := preload("res://content/art-pass/inn.png")
const ART_TOWER := preload("res://content/art-pass/watchtower.png")
const ART_MOTION := preload("res://content/art-pass/motion.png")
const MOTION_CELL := 64
const ART_ACTOR_SIZE := Vector2(48, 48)
const ART_ACTOR_ANCHOR := Vector2(24, 44) # (32, 58) scaled to 48, snapped to pixels
var pack: Dictionary
var creek: Creek
var spawn: Vector2i
var gate: Vector2i
var game: Encounter
var sound: Sound
var font := ThemeDB.fallback_font
var hud := true
var art_pass := true
var steer := 0
var cast := false
var shown_events := 0

func _ready() -> void:
	pack = Content.read_pack(Vector2i(MAGE.get_size()))
	if pack.is_empty():
		push_error("Invalid Stoneford content pack")
		set_physics_process(false)
		set_process_unhandled_key_input(false)
		get_tree().quit(1)
		return
	spawn = Content.point(pack, "spawn")
	gate = Content.point(pack, "gate")
	creek = Creek.new()
	add_child(creek)
	if not creek.configure():
		push_error("Invalid Creek Woods route")
		set_physics_process(false)
		set_process_unhandled_key_input(false)
		get_tree().quit(1)
		return
	game = Encounter.new(spawn.x)
	texture_filter = TEXTURE_FILTER_NEAREST
	sound = Sound.new()
	add_child(sound)
	flush_events()

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	match event.keycode:
		KEY_R: restart()
		KEY_H:
			hud = not hud
			creek.hud = hud
		KEY_M: sound.set_muted(not sound.muted)
		KEY_E: _use_exit()
	if creek.visible:
		return
	match event.keycode:
		KEY_SPACE: cast = true
		KEY_LEFT, KEY_A: steer = -1
		KEY_RIGHT, KEY_D: steer = 1
		KEY_V:
			art_pass = not art_pass
			queue_redraw()

func _gate_approach_x() -> int:
	return clampi(gate.x - 32, 78, 212)

func _can_exit_gate() -> bool:
	return game.hit and absi(game.mage - _gate_approach_x()) <= 12

func _use_exit() -> void:
	if creek.visible:
		if not creek.route.at_entrance():
			return
		creek.leave()
		print("stoneford route.returned")
	elif _can_exit_gate():
		creek.enter()
		print("stoneford route.entered")
	else:
		return
	steer = 0
	cast = false
	queue_redraw()

func restart() -> void:
	print("stoneford run.reset")
	creek.leave()
	game = Encounter.new(spawn.x)
	shown_events = 0
	steer = 0
	cast = false
	sound.reset_effects()
	flush_events()
	queue_redraw()

func _physics_process(_delta: float) -> void:
	if creek.visible:
		return
	var direction := int(Input.is_physical_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) - int(Input.is_physical_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
	advance(steer if steer != 0 else direction, cast)
	steer = 0
	cast = false

func advance(direction: int, shoot: bool) -> void:
	game.advance(direction, shoot)
	flush_events()
	queue_redraw()

func flush_events() -> void:
	while shown_events < game.events.size():
		var event := game.events[shown_events]
		print("stoneford ", JSON.stringify(event))
		sound.play_event(event.id)
		shown_events += 1

func slab(x: float, y: float, w: float, h: float, color: String) -> void:
	draw_rect(Rect2(x, y, w, h), Color(color))

func poly(points: Array, color: String) -> void:
	draw_colored_polygon(PackedVector2Array(points), Color(color))

func pine(x: int, y: int, height: int, tone: String) -> void:
	slab(x - 2, y - height / 2.0, 4, height / 2.0, "#212435")
	for n in 3:
		var w := 7 + n * 5
		var tip := y - height + n * 9
		poly([Vector2(x, tip), Vector2(x - w, tip + 22), Vector2(x + w + 2, tip + 17)], tone)

func _draw() -> void:
	if not game or creek.visible:
		return
	for n in 8:
		draw_rect(Rect2(0, n * 15, 480, 16), Color("#13162e").lerp(Color("#353452"), n / 7.0))
	for p in [Vector2(32, 30), Vector2(103, 17), Vector2(173, 33), Vector2(220, 13), Vector2(269, 32), Vector2(389, 24), Vector2(453, 15)]:
		draw_rect(Rect2(p, Vector2(2, 1)), Color("#a9a9ca"))
	draw_circle(Vector2(78, 42), 13, Color("#c0bfd6"))
	poly([Vector2(0, 93), Vector2(40, 69), Vector2(90, 86), Vector2(143, 52), Vector2(204, 83), Vector2(266, 63), Vector2(349, 91), Vector2(421, 59), Vector2(480, 78), Vector2(480, 140), Vector2(0, 140)], "#232943")
	slab(0, 111, 480, 159, "#25353e")
	for i in 11:
		pine(i * 44 + 13, 125 - (i % 3) * 5, 35 + (i * 9) % 22, "#1c2a37")
	poly([Vector2(0, 168), Vector2(75, 146), Vector2(204, 147), Vector2(343, 135), Vector2(480, 151), Vector2(480, 195), Vector2(353, 179), Vector2(179, 186), Vector2(39, 200), Vector2(0, 193)], "#4e535c")
	for i in 42:
		var px := (i * 67) % 480
		var py := 163 + (i * 13) % 12
		slab(px, py, 3 + i % 5, 1, "#69626a" if i % 3 == 0 else "#424b57")
	if art_pass:
		_draw_art_buildings()
	else:
		draw_set_transform(Vector2(gate - Vector2i(240, 147)))
		_gate()
		draw_set_transform(Vector2.ZERO)
	for i in 8:
		var x := i * 68 - 15
		slab(x, 221 + (i * 13) % 15, 15, 2, "#394c4b")
	pine(39, 235, 53, "#192630")
	pine(443, 244, 60, "#192630")
	if game.hit:
		draw_arc(Vector2(_gate_approach_x(), spawn.y), 10, 0, TAU, 20, Color("#ffcc88"), 1)
	_draw_actors()
	if hud:
		_draw_hud()

func _draw_art_buildings() -> void:
	var origin := Vector2(gate - Vector2i(64, 92))
	draw_texture(ART_INN, origin + Vector2(-143, 3))
	draw_texture(ART_TOWER, origin + Vector2(132, -8))
	draw_texture(ART_GATE, origin)
	for offset in [Vector2(25, 66), Vector2(98, 66)]:
		for radius in [16, 11, 6]:
			draw_circle(origin + offset, radius, Color(1.0, 0.62, 0.28, 0.065))

func _gate() -> void:
	# Warm landmark behind the cool, traversable lane.
	for x in [187, 269]:
		var lamp := Vector2(x + 12, 127)
		for i in range(7, 0, -1):
			draw_circle(lamp, i * 5 + game.tick % 9 * 0.2, Color(1.0, 0.62, 0.28, 0.055))
		slab(x, 82, 25, 64, "#4f4a5c")
		slab(x + 18, 86, 7, 59, "#363749")
		for i in 4:
			slab(x + 6 * i, 77, 4, 8, "#787085")
		for i in 4:
			slab(x + (i % 2) * 4, 94 + 9 * i, 17, 1, "#716879")
		slab(x + 8, 126, 7, 14, "#312538")
		slab(x + 8, 122 - game.tick % 3, 6, 6, "#ff9a5d")
		slab(x + 10, 123, 3, 3, "#fff0a7")
	slab(212, 96, 57, 42, "#655563")
	slab(217, 107, 46, 4, "#8b6d73")
	poly([Vector2(222, 145), Vector2(222, 119), Vector2(229, 111), Vector2(248, 111), Vector2(256, 119), Vector2(256, 145)], "#2d293c")
	slab(237, 113, 5, 30, "#b77b5f")
	slab(221, 145, 37, 3, "#a77969")

func _draw_actors() -> void:
	var lane := spawn.y
	var guard := gate.x - 9 + roundi(27 * sin(game.tick / 80.0))
	if art_pass:
		_draw_art_guard(guard)
		_draw_art_mage(lane)
	else:
		_draw_original_actors(guard, lane)
	if not game.hit:
		if art_pass:
			_draw_art_slime(lane, -1)
		else:
			_draw_original_slime(lane)
	elif game.tick - game.hit_at < 15:
		var hit_age := game.tick - game.hit_at
		if art_pass:
			_draw_art_slime(lane, hit_age)
			var center := Vector2(game.slime, lane - 7)
			for ray in 5:
				var point := (center + Vector2.from_angle(ray * TAU / 5.0) * (6 + hit_age * 2)).round()
				var color := Color("#ddfff6")
				color.a = 1.0 - hit_age / 15.0
				draw_rect(Rect2(point, Vector2(2, 2)), color)
		draw_arc(Vector2(game.slime, lane - 7), 5 + hit_age, 0, TAU, 12, Color("#ffc787"), 2)
	else:
		slab(game.slime - 5, lane - 1, 10, 2, "#41766c")
	if game.bolt != 0:
		var center := Vector2(game.bolt, lane - 8)
		if art_pass:
			var tail := center - Vector2(13 * game.bolt_direction, 0)
			draw_line(tail, center, Color("#25243a"), 5)
			draw_line(tail, center, Color("#79d6d2"), 2)
			draw_circle(center, 6, Color("#27223b"))
			draw_circle(center, 5, Color("#92eee4"))
		else:
			slab(game.bolt - 5 * game.bolt_direction, lane - 9, 8, 4, "#e66e50")
		draw_circle(center, 4, Color("#ffb568"))
		draw_circle(center, 2, Color("#fff3af"))

func _draw_motion_frame(frame: int, rect: Rect2) -> void:
	draw_texture_rect_region(ART_MOTION, rect, Rect2(frame * MOTION_CELL, 0, MOTION_CELL, MOTION_CELL), Color.WHITE, false, true)

func _draw_art_guard(guard: int) -> void:
	var speed := cos(game.tick / 80.0)
	var rect := Rect2(Vector2(guard, gate.y + 4) - ART_ACTOR_ANCHOR, ART_ACTOR_SIZE)
	if speed < 0:
		draw_set_transform(Vector2(guard * 2, 0), 0, Vector2(-1, 1))
	if absf(speed) < 0.22:
		draw_texture_rect(ART_GUARD, rect, false)
	else:
		var stride := floori(game.tick / 10.0) % 2
		if stride == 1:
			# Raise the head and spear a few pixels without sliding the feet.
			rect.position.y -= 3
			rect.size.y += 3
		_draw_motion_frame(3 + stride, rect)
	draw_set_transform(Vector2.ZERO)

func _draw_art_mage(lane: int) -> void:
	var age := game.tick - game.cast_at
	var casting := age < 20
	var facing := game.bolt_direction if casting else game.facing
	if facing < 0:
		draw_set_transform(Vector2(game.mage * 2, 0), 0, Vector2(-1, 1))
	var rect := Rect2(Vector2(game.mage, lane) - ART_ACTOR_ANCHOR, ART_ACTOR_SIZE)
	if not casting:
		draw_texture_rect(ART_MAGE, rect, false)
	else:
		var frame := 0 if age < 4 else (1 if age < 13 else 2)
		_draw_motion_frame(frame, rect)
		if age < 9:
			var tip := rect.position + (Vector2(35, 5) if frame == 0 else Vector2(44, 20))
			if age < 4 and game.bolt != 0:
				# World bolt position expressed inside the facing transform.
				var bolt_local := Vector2(game.mage + (game.bolt - game.mage) * facing, lane - 8)
				var kink := Vector2(bolt_local.x - 5, tip.y + 13)
				draw_polyline(PackedVector2Array([tip, kink, bolt_local]), Color(0.57, 0.93, 0.89, 0.70 - age * 0.12), 2)
			draw_circle(tip, 8 - age * 0.35, Color(0.51, 0.96, 0.92, 0.30))
			draw_line(tip - Vector2(5, 0), tip + Vector2(5, 0), Color("#d9fff4"))
			draw_line(tip - Vector2(0, 5), tip + Vector2(0, 5), Color("#d9fff4"))
	draw_set_transform(Vector2.ZERO)

func _draw_art_slime(lane: int, hit_age: int) -> void:
	var size := ART_ACTOR_SIZE
	var lift := 0
	var tone := Color.WHITE
	if hit_age >= 0:
		if hit_age >= 8:
			return
		size += Vector2(hit_age + 6, -hit_age * 2 - 4)
		tone = Color(1.0, 1.35, 1.35, 1.0 - hit_age / 9.0)
	elif game.tick >= game.approach_delay:
		var phase := (game.tick - game.approach_delay) % 24
		lift = roundi(sin(phase * PI / 24.0) * 4)
		size += Vector2(4 - lift * 2, lift * 3 - 6)
	var anchor := (ART_ACTOR_ANCHOR * size / ART_ACTOR_SIZE).round()
	var rect := Rect2(Vector2(game.slime, lane - lift) - anchor, size)
	draw_texture_rect(ART_SLIME, rect, false, tone)

func _draw_original_actors(guard: int, lane: int) -> void:
	slab(guard - 6, gate.y + 2, 14, 2, "#222638")
	slab(guard - 4, gate.y - 11, 9, 13, "#81899d")
	slab(guard - 4, gate.y - 15, 8, 5, "#bbb3b2")
	slab(guard + 8, gate.y - 18, 2, 21, "#c5a27e")
	draw_circle(Vector2(game.mage, lane + 1), 10, Color("#3b3445"))
	var mage_spec: Dictionary = pack.mage
	var idle_ticks := roundi(float(mage_spec.idle.frame_ms) * 0.06)
	var cast_ticks := roundi(float(mage_spec.cast.frame_ms) * 0.06)
	var fr := int(mage_spec.idle.start) + floori(float(game.tick) / idle_ticks) % int(mage_spec.idle.count)
	var since_cast := game.tick - game.cast_at
	if since_cast < cast_ticks * int(mage_spec.cast.count):
		fr = int(mage_spec.cast.start) + floori(float(since_cast) / cast_ticks)
	var anchor := Content.drawn_anchor(pack)
	var size := int(mage_spec.frame_size)
	var render_size := int(mage_spec.render_size)
	var destination := Rect2(game.mage - anchor.x, lane - anchor.y, render_size, render_size)
	if game.facing < 0:
		draw_set_transform(Vector2(game.mage * 2, 0), 0, Vector2(-1, 1))
	draw_texture_rect_region(MAGE, destination, Rect2(fr * size, 0, size, size), Color.WHITE, false, true)
	draw_set_transform(Vector2.ZERO)

func _draw_original_slime(lane: int) -> void:
	var squish := (game.tick / 8) % 3
	var x := game.slime
	poly([Vector2(x - 12, lane), Vector2(x - 10, lane - 8), Vector2(x - 5, lane - 13 + squish), Vector2(x + 5, lane - 15 + squish), Vector2(x + 11, lane - 7), Vector2(x + 14, lane)], "#52b995")
	slab(x - 7, lane - 7, 4, 3, "#223b4b")
	slab(x + 2, lane - 7, 3, 3, "#223b4b")

func _draw_hud() -> void:
	slab(14, 13, 160, 30, "#1c2135")
	draw_string(font, Vector2(23, 32), "STONEFORD / NIGHT WATCH", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color("#ffe7ba"))
	slab(14, 241, 452, 17, "#161a29")
	var message := "AUTO WATCH   |   A/D or arrows: take over   SPACE: cast"
	if game.active:
		message = "YOU ARE ON WATCH   |   A/D or arrows: move   SPACE: cast"
	if game.hit:
		message = "GATE SAFE   |   E: enter Creek Woods   R: replay" if _can_exit_gate() else "GATE SAFE   |   Move to the gate marker   R: replay"
	draw_string(font, Vector2(22, 254), message, HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color("#e9dceb"))
	var audio_hint := "M: sound off" if sound.muted else "M: sound on"
	var view_hint := "V: Art pass" if art_pass else "V: Original"
	draw_string(font, Vector2(274, 32), view_hint + "   " + audio_hint + "   H: HUD", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color("#dad8ec"))
