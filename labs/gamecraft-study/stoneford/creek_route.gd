extends RefCounted

const DATA := "res://content/creek.json"
const COLS := 14
const ROWS := 7
const CELL := 32
const ORIGIN := Vector2(16, 23)
const STEP := 1.7
const FOOT := 5.0
const BRIDGE_TOP := 3
const BRIDGE_BOTTOM := 29
const GROUND := ".+=AB"

var rows: Array[String] = []
var entrance: Vector2
var overlook: Vector2
var position: Vector2
var reached := false
var tick := 0
var facing := 1
var walking := false

func load_grid() -> bool:
	var doc: Variant = JSON.parse_string(FileAccess.get_file_as_string(DATA))
	if not doc is Dictionary or doc.get("schema") != 1 or doc.get("id") != "creek-woods":
		return false
	var grid: Variant = doc.get("rows")
	if not grid is Array or grid.size() != ROWS:
		return false
	var parsed: Array[String] = []
	var start_count := 0
	var goal_count := 0
	for y in ROWS:
		var row: Variant = grid[y]
		if not row is String or row.length() != COLS:
			return false
		for x in COLS:
			var symbol: String = row[x]
			if not "^~.+=AB".contains(symbol):
				return false
			if symbol == "A":
				entrance = cell_center(Vector2i(x, y))
				start_count += 1
			elif symbol == "B":
				overlook = cell_center(Vector2i(x, y))
				goal_count += 1
		parsed.append(row)
	if start_count != 1 or goal_count != 1:
		return false
	rows = parsed
	reset()
	return true

func reset() -> void:
	position = entrance
	reached = false
	tick = 0
	facing = 1
	walking = false

func cell_center(cell: Vector2i) -> Vector2:
	return ORIGIN + Vector2(cell * CELL) + Vector2(CELL, CELL) / 2.0

func tile_at(point: Vector2) -> String:
	var cell := Vector2i(((point - ORIGIN) / CELL).floor())
	if cell.x < 0 or cell.x >= COLS or cell.y < 0 or cell.y >= ROWS:
		return "^"
	return rows[cell.y][cell.x]

func _open(point: Vector2) -> bool:
	for dx in [-FOOT, FOOT]:
		for dy in [-FOOT, FOOT]:
			var sample := point + Vector2(dx, dy)
			var tile := tile_at(sample)
			if not GROUND.contains(tile):
				return false
			var tile_y := fposmod(sample.y - ORIGIN.y, CELL)
			if tile == "=" and (tile_y < BRIDGE_TOP or tile_y >= BRIDGE_BOTTOM):
				return false
	return true

func advance(input: Vector2) -> void:
	tick += 1
	var delta := input.limit_length() * STEP
	var origin := position
	if input.x != 0:
		facing = 1 if input.x > 0 else -1
	var lateral := position + Vector2(delta.x, 0)
	if _open(lateral):
		position = lateral
	var vertical := position + Vector2(0, delta.y)
	if _open(vertical):
		position = vertical
	walking = origin != position
	if not reached and position.distance_squared_to(overlook) <= 11.0 ** 2:
		reached = true

func at_entrance() -> bool:
	return position.distance_squared_to(entrance) <= 15.0 ** 2
