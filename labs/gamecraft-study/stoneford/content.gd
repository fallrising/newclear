extends RefCounted

const PATH := "res://content/scene.json"

static func pair_in(value: Variant, min_x: int, min_y: int, max_x: int, max_y: int) -> bool:
	return value is Array and value.size() == 2 and _integer(value[0], min_x, max_x) and _integer(value[1], min_y, max_y)

static func _integer(value: Variant, lo: int, hi: int) -> bool:
	return (value is int or value is float) and value >= lo and value <= hi and floor(value) == value

static func read_pack(atlas: Vector2i) -> Dictionary:
	var raw: Variant = JSON.parse_string(FileAccess.get_file_as_string(PATH))
	if not raw is Dictionary or raw.get("schema") != 1 or raw.get("id") != "stoneford-night-watch" or raw.get("canvas") != [480.0, 270.0]:
		return {}
	var points: Variant = raw.get("points")
	var mage: Variant = raw.get("mage")
	if not points is Dictionary or not mage is Dictionary or mage.get("image") != "mage.png":
		return {}
	if not pair_in(points.get("spawn"), 78, 154, 212, 178) or not pair_in(points.get("gate"), 54, 72, 426, 176):
		return {}
	if not _integer(mage.get("frame_size"), 1, 128) or not _integer(mage.get("render_size"), 1, 128):
		return {}
	var size := int(mage.frame_size)
	if atlas.y != size or atlas.x % size != 0 or not pair_in(mage.get("anchor"), 0, 0, size - 1, size - 1):
		return {}
	var frames := atlas.x / float(size)
	for name in ["idle", "cast"]:
		var clip: Variant = mage.get(name)
		if not clip is Dictionary or not _integer(clip.get("start"), 0, int(frames) - 1) or not _integer(clip.get("count"), 1, int(frames) - int(clip.start)) or not _integer(clip.get("frame_ms"), 17, 1000):
			return {}
	return raw

static func point(pack: Dictionary, name: String) -> Vector2i:
	return Vector2i(int(pack.points[name][0]), int(pack.points[name][1]))

static func drawn_anchor(pack: Dictionary) -> Vector2i:
	var mage: Dictionary = pack.mage
	return Vector2i(roundi(float(mage.anchor[0]) * mage.render_size / mage.frame_size), roundi(float(mage.anchor[1]) * mage.render_size / mage.frame_size))
