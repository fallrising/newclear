extends Node2D

const Rules = preload("res://chapter_rules.gd")
const Creek = preload("res://creek.gd")
const Sound = preload("res://sound.gd")
const Mage := preload("res://content/art-pass/mage.png")
const Scout := preload("res://content/art-pass/ranger.png")
const Ferryman := preload("res://content/art-pass/ferryman.png")
const Slime := preload("res://content/art-pass/slime.png")
const Gate := preload("res://content/art-pass/gate.png")
const Inn := preload("res://content/art-pass/inn.png")
const Tower := preload("res://content/art-pass/watchtower.png")
const GOLD := Color("#ffe0a7")
const TEXT := Color("#e9e0dc")
const RED := Color("#ff9991")
const CYAN := Color("#9df4e5")
var creek: Creek
var game: Rules
var sound: Sound
var cast_tap := false
var font := ThemeDB.fallback_font

func _ready() -> void:
	texture_filter = TEXTURE_FILTER_NEAREST
	creek = Creek.new()
	creek.terrain_only = true
	creek.z_index = -1
	add_child(creek)
	if not creek.configure():
		push_error("Invalid Creek Woods route")
		set_physics_process(false)
		get_tree().quit(1)
		return
	game = Rules.new(creek.route)
	sound = Sound.new()
	add_child(sound)
	print("chapter playtest.ready")

func _unhandled_key_input(event: InputEvent) -> void:
	if not game or not event is InputEventKey or not event.pressed or event.echo:
		return
	match event.keycode:
		KEY_E: game.interact()
		KEY_1: game.choose(Rules.Branch.RESCUE)
		KEY_2: game.choose(Rules.Branch.PURSUE)
		KEY_R:
			if game.phase in [Rules.Phase.FAILED, Rules.Phase.END]:
				cast_tap = false
				sound.reset_effects()
				game.retry()
		KEY_SPACE: cast_tap = true
		KEY_M: sound.set_muted(not sound.muted)
	creek.visible = game.forest
	queue_redraw()

func _physics_process(_dt: float) -> void:
	var axis := Vector2(
		creek._axis(KEY_RIGHT, KEY_D, KEY_LEFT, KEY_A),
		creek._axis(KEY_DOWN, KEY_S, KEY_UP, KEY_W)
	)
	advance(axis, cast_tap or Input.is_key_pressed(KEY_SPACE))
	cast_tap = false

func advance(axis: Vector2, cast: bool) -> void:
	var previous_hp := game.enemy_hp
	game.advance(axis, cast)
	if game.enemy_hp < previous_hp and game.ray_until > game.tick:
		sound.play_event("spell.released")
		if game.enemy_hp == 0:
			sound.play_event("target.hit")
	if game.forest:
		creek.queue_redraw()
	queue_redraw()

func panel(box: Rect2) -> void:
	draw_rect(box, Color("#161a29"))
	var rule := Rect2(box.position, Vector2(box.size.x, 1))
	draw_rect(rule, Color("#535369"))

func text(at: Vector2, value: String, size := 11, tint := TEXT) -> void:
	draw_string(font, at, value, HORIZONTAL_ALIGNMENT_LEFT, -1, size, tint)

func actor(sprite: Texture2D, foot: Vector2, size: float, facing := 1, tint := Color.WHITE) -> void:
	var at := foot.round()
	if facing < 0:
		draw_set_transform(Vector2(at.x * 2, 0), 0, Vector2(-1, 1))
	draw_texture_rect(sprite, Rect2(at - Vector2(roundf(size * 0.5), roundf(size * 58.0 / 64.0)), Vector2(size, size)), false, tint)
	draw_set_transform(Vector2.ZERO)

func beacon(at: Vector2, tint := GOLD) -> void:
	draw_arc(at, 13, 0, TAU, 20, tint, 1)
	draw_circle(at, 2, tint)

func _town() -> void:
	draw_rect(Rect2(0, 0, 480, 270), Color("#21253c"))
	draw_circle(Vector2(112, 54), 12, Color("#d1c7cb"))
	draw_colored_polygon(PackedVector2Array([Vector2(0, 108), Vector2(67, 87), Vector2(138, 106), Vector2(219, 73), Vector2(316, 102), Vector2(414, 76), Vector2(480, 98), Vector2(480, 214), Vector2(0, 214)]), Color("#2a3c43"))
	draw_rect(Rect2(0, 159, 480, 41), Color("#635d68"))
	for i in 42:
		draw_rect(Rect2((i * 67) % 480, 163 + (i * 17) % 34, 3 + i % 4, 1), Color("#77707a"))
	draw_texture(Inn, Vector2(100, 61))
	draw_texture(Tower, Vector2(236, 57))
	draw_texture(Gate, Vector2(287, 68))
	var npc := Vector2(Rules.NPC_X, Rules.TOWN_LANE - 7)
	if game.phase in [Rules.Phase.OFFER, Rules.Phase.REPORT]:
		beacon(npc)
	if game.phase == Rules.Phase.DEPART:
		beacon(Vector2(Rules.GATE_X, Rules.TOWN_LANE))
	actor(Ferryman, npc, 38)
	if game.phase in [Rules.Phase.REPORT, Rules.Phase.END] and game.branch == Rules.Branch.RESCUE:
		actor(Scout, npc + Vector2(33, 1), 37, -1)
	actor(Mage, Vector2(game.town_x, Rules.TOWN_LANE), 42, game.town_facing)
	text(npc + Vector2(-25, -40), "FERRYMAN", 9, GOLD)

func _forest() -> void:
	if game.phase in [Rules.Phase.CHOICE, Rules.Phase.PURSUIT]:
		beacon(game.route.overlook)
		actor(Scout, game.route.overlook, 25, -1)
	elif game.phase == Rules.Phase.ESCORT:
		actor(Scout, game.scout, 25, game.route.facing)
	if game.phase in [Rules.Phase.RETURN, Rules.Phase.ESCORT]:
		beacon(game.route.entrance)
	if game.impact_tick >= 0 or game.blast_until > game.tick:
		var hot := game.impact_tick < 0
		draw_circle(game.mark, game.impact_radius, Color(1.0, 0.30, 0.23, 0.48 if hot else 0.23))
		draw_arc(game.mark, game.impact_radius, 0, TAU, 24, RED, 2)
		if not hot:
			draw_arc(game.mark, game.impact_radius * clampf((game.impact_tick - game.tick) / 32.0, 0, 1), 0, TAU, 18, RED, 1)
	if game.enemy_hp > 0 and game.phase in [Rules.Phase.FIGHT, Rules.Phase.PURSUIT]:
		var elite := game.phase == Rules.Phase.PURSUIT
		if game.can_target():
			draw_arc(game.enemy, 14, 0, TAU, 20, CYAN, 1)
		actor(Slime, game.enemy, 40 if elite else 33, -1, Color("#e5a7d7") if elite else Color.WHITE)
		for n in game.enemy_hp:
			draw_rect(Rect2(game.enemy + Vector2(n * 4 - 12, -23), Vector2(3, 3)), RED)
	if game.ray_until > game.tick:
		draw_line(game.ray_from, game.ray_target, Color("#3b4a67"), 5)
		draw_line(game.ray_from, game.ray_target, CYAN, 2)
		draw_circle(game.ray_target, 4, GOLD)
	actor(Mage, game.route.position, 28, game.route.facing, RED if game.hp <= 0 else Color.WHITE)

func _draw() -> void:
	if not game:
		return
	if game.forest:
		_forest()
	else:
		_town()
	panel(Rect2(0, 0, 480, 24))
	text(Vector2(12, 16), "THE MISSING SCOUT  /  " + ("CREEK WOODS" if game.forest else "STONEFORD"), 12, GOLD)
	text(Vector2(347, 16), "HP  %d/%d" % [maxi(0, game.hp), Rules.MAX_HP], 11, RED if game.hp <= 1 else TEXT)
	text(Vector2(411, 16), "M: MUTED" if sound.muted else "M: SOUND", 9, TEXT)
	_guide()

func _guide() -> void:
	var title := ""
	var detail := ""
	var third := ""
	match game.phase:
		Rules.Phase.OFFER:
			title = "Find out why the scout never came home."
			detail = "E: talk to the ferryman" if game.near_npc() else "A/D or arrows: walk to the ferryman."
		Rules.Phase.DEPART:
			title = "Ferryman: Last seen across the creek. Bring them home."
			detail = "E: enter Creek Woods" if game.near_gate() else "Follow the road east to the gate."
		Rules.Phase.OUTBOUND:
			title = "Cross the bridge and search the east bank."
			detail = "WASD / arrows: move   |   Hold Space when an enemy is outlined."
		Rules.Phase.FIGHT:
			title = "Creek hexer! Cast when outlined. Move out of red circles."
			detail = "Hold Space: arc bolt  |  Keep moving. You have three hits."
		Rules.Phase.CHOICE:
			title = "Scout: A runner took our route map. I can barely walk."
			detail = "1: rescue the scout; lose the map.   2: chase the runner; leave the scout."
			third = "Make the choice beside the scout." if not game.scout_near() else "Pick one. The other trail will go cold."
		Rules.Phase.ESCORT:
			title = "Escort west. The scout follows you. Don't stop in a marked circle."
			detail = "E: return together" if game.can_leave() else "Scout HP: %d/2   |   Lead them across the bridge." % game.scout_hp
		Rules.Phase.PURSUIT:
			title = "Runner took the south fork. Recover the map."
			detail = "Hold Space when outlined. The runner casts faster than the hexer."
		Rules.Phase.RETURN:
			title = "Map recovered. The scout is gone."
			detail = "E: return to Stoneford" if game.can_leave() else "Cross the bridge west to report what happened."
		Rules.Phase.REPORT:
			title = "Tell the ferryman what you brought back."
			detail = "E: report" if game.near_npc() else "Walk west to the ferryman."
		Rules.Phase.END:
			title = "A LIFE SAVED" if game.branch == Rules.Branch.RESCUE else "A TRAIL RECOVERED"
			detail = "The scout is home. The stolen route map is lost." if game.branch == Rules.Branch.RESCUE else "The map is safe. The scout never made it home."
			third = "R: start again and try the other choice."
		Rules.Phase.FAILED:
			title = game.failure
			detail = "R: retry this encounter. The last choice stays."
	var top := 221.0 if third.is_empty() else 207.0
	panel(Rect2(0, top, 480, 270 - top))
	text(Vector2(12, top + 17), title, 12, RED if game.phase == Rules.Phase.FAILED else GOLD)
	text(Vector2(12, top + 34), detail, 11)
	if not third.is_empty():
		text(Vector2(12, top + 51), third, 11)
