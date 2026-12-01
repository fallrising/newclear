extends RefCounted

const SEED := 1302
const LANE := 164
var tick := 0
var mage := 118
var slime := 378
var facing := 1
var active := false
var hit := false
var cast_at := -100
var hit_at := -100
var bolt := 0
var bolt_direction := 1
var events: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()
var approach_delay: int

func _init(seed_value: int = SEED) -> void:
	rng.seed = seed_value
	approach_delay = rng.randi_range(36, 54)
	_record("scene.open")

func _record(id: String) -> void:
	events.append({"id": id, "tick": tick})

# One advance is one Godot physics tick (60 Hz); rendering and audio do not write state.
func advance(direction: int, cast: bool) -> void:
	tick += 1
	if not active and (direction != 0 or cast):
		active = true
		_record("input.takeover")
	if not hit and tick > approach_delay and tick % 3 == 0:
		slime = maxi(238, slime - 1)
	if not active:
		mage = mini(154, mage + (1 if tick % 4 == 0 else 0))
		return
	if direction != 0:
		facing = signi(direction)
		mage = clampi(mage + facing, 78, 212)
	if not hit and cast and bolt == 0 and tick - cast_at >= 30:
		cast_at = tick
		bolt = mage + 14 * facing
		bolt_direction = facing
		_record("spell.released")
	if bolt != 0:
		bolt += 5 * bolt_direction
		if absi(bolt - slime) <= 9:
			hit = true
			hit_at = tick
			bolt = 0
			_record("target.hit")
		elif bolt < 28 or bolt > 452:
			bolt = 0
