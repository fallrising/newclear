extends Node2D

const Route = preload("res://creek_route.gd")
const Mage := preload("res://content/art-pass/mage.png")
const FONTSIZE := 11
var route := Route.new()
var hud := true
var terrain_only := false

func configure() -> bool:
	hide()
	set_physics_process(false)
	texture_filter = TEXTURE_FILTER_NEAREST
	return route.load_grid()

func enter() -> void:
	route.reset()
	show()
	set_physics_process(true)
	queue_redraw()

func leave() -> void:
	hide()
	set_physics_process(false)
	route.reset()

func _axis(positive: Key, positive_alt: Key, negative: Key, negative_alt: Key) -> int:
	return int(Input.is_key_pressed(positive) or Input.is_physical_key_pressed(positive_alt)) - int(Input.is_key_pressed(negative) or Input.is_physical_key_pressed(negative_alt))

func _physics_process(_delta: float) -> void:
	advance_route(Vector2(_axis(KEY_RIGHT, KEY_D, KEY_LEFT, KEY_A), _axis(KEY_DOWN, KEY_S, KEY_UP, KEY_W)))

func advance_route(input: Vector2) -> void:
	var previous := route.reached
	route.advance(input)
	if route.reached and not previous:
		print("stoneford route.overlook_reached")
	queue_redraw()

func _rect(xy: Vector2, w: float, h: float, color: String) -> void:
	draw_rect(Rect2(xy, Vector2(w, h)), Color(color))

func _poly(origin: Vector2, points: Array[Vector2], color: String) -> void:
	var polygon := PackedVector2Array()
	for point in points:
		polygon.append(origin + point)
	draw_colored_polygon(polygon, Color(color))

func _tree(p: Vector2, variant: int) -> void:
	_rect(p + Vector2(13, 16), 4, 12, "#282735")
	for i in 3:
		var s := 7.0 + i * 2
		var y := 2 + i * 6
		_poly(p + Vector2(15, y), [Vector2(0, 0), Vector2(-s, 13), Vector2(s, 12)], "#284745" if (variant + i) % 2 == 0 else "#325651")
		_rect(p + Vector2(12 - i, y + 7), 3 + i, 1, "#466861")

func _tile(p: Vector2, tile: String, x: int, y: int) -> void:
	var n := (x * 13 + y * 19) % 17
	if tile == "~":
		_rect(p, 32, 32, "#28516c")
		for i in 3:
			var scroll := (n + i * 7 + floori(route.tick / 10.0)) % 23
			_rect(p + Vector2(scroll, 5 + i * 9), 5 + i, 1, "#427a91")
		if x > 0 and route.rows[y][x - 1] != "~":
			_rect(p, 2, 32, "#82a59d")
		if x + 1 < Route.COLS and route.rows[y][x + 1] != "~":
			_rect(p + Vector2(30, 0), 2, 32, "#82a59d")
	elif tile == "=":
		_rect(p, 32, 32, "#28516c")
		_rect(p + Vector2(0, Route.BRIDGE_TOP), 32, Route.BRIDGE_BOTTOM - Route.BRIDGE_TOP, "#958a81")
		_rect(p + Vector2(0, 11), 30, 1, "#b6a58c")
		_rect(p + Vector2(0, 19), 32, 1, "#726773")
		_rect(p + Vector2(15, 12), 1, 8, "#716673")
		_rect(p, 32, Route.BRIDGE_TOP, "#393947")
		_rect(p + Vector2(0, Route.BRIDGE_BOTTOM), 32, 3, "#393947")
		for side in [0, Route.BRIDGE_BOTTOM - 2]:
			_rect(p + Vector2(1, side), 4, 5, "#c0ad86")
	else:
		var trail := "+AB".contains(tile)
		_rect(p, 32, 32, "#7e6e5d" if trail else "#303e41")
		_rect(p + Vector2(n + 3, 9), 7, 2, "#9b896f" if trail else "#485652")
		_rect(p + Vector2(23 - n, 25), 4, 1, "#645a54" if trail else "#547061")
		if tile == "^":
			_tree(p + Vector2(n % 5 - 1, 0), n)

func _marker(foot: Vector2, lit: bool) -> void:
	var p := foot - Vector2(10, 13)
	_rect(p, 3, 13, "#493747")
	_rect(p - Vector2(3, 2), 9, 5, "#c19268")
	_rect(p - Vector2(2, 1), 7, 2, "#ffe1a3" if lit else "#9caf99")

func _draw() -> void:
	if route.rows.is_empty():
		return
	_rect(Vector2.ZERO, 480, 270, "#192c35")
	for y in Route.ROWS:
		for x in Route.COLS:
			_tile(Route.ORIGIN + Vector2(x, y) * Route.CELL, route.rows[y][x], x, y)
	if terrain_only:
		return
	_marker(route.entrance, route.at_entrance())
	_marker(route.overlook, route.reached)
	if route.reached:
		draw_arc(route.overlook, 10 + sin(route.tick / 13.0) * 2, 0, TAU, 20, Color("#ffe1a3"), 1)
	var foot := route.position.round()
	if route.facing < 0:
		draw_set_transform(Vector2(foot.x * 2, 0), 0, Vector2(-1, 1))
	var bob := 1 if route.walking and floori(route.tick / 7.0) % 2 == 0 else 0
	draw_texture_rect(Mage, Rect2(foot - Vector2(12, 22 + bob), Vector2(24, 24)), false)
	draw_set_transform(Vector2.ZERO)
	if hud:
		var font := ThemeDB.fallback_font
		draw_string(font, route.overlook + Vector2(-48, -20), "FAR BANK", HORIZONTAL_ALIGNMENT_LEFT, -1, 9, Color("#ffe1a3"))
		draw_string(font, Vector2(16, 16), "CREEK WOODS   /   THE STONE BRIDGE", HORIZONTAL_ALIGNMENT_LEFT, -1, FONTSIZE, Color("#ffe1a3"))
		var prompt := "Follow the road across the bridge   |   WASD / arrows   R: reset"
		if route.reached:
			prompt = "FAR BANK REACHED   |   Return west or press R to reset"
		if route.at_entrance():
			prompt = "E: return to Stoneford   |   Go east to the far bank   R: reset" if not route.reached else "FAR BANK REACHED   |   E: return to Stoneford   R: reset"
		draw_string(font, Vector2(16, 262), prompt, HORIZONTAL_ALIGNMENT_LEFT, -1, FONTSIZE, Color("#e9e0dc"))
