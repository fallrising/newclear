extends RefCounted

const Route = preload("res://creek_route.gd")
enum Phase { OFFER, DEPART, OUTBOUND, FIGHT, CHOICE, ESCORT, PURSUIT, RETURN, REPORT, END, FAILED }
enum Branch { NONE, RESCUE, PURSUE }
const NPC_X := 173.0
const GATE_X := 347.0
const TOWN_START := 93.0
const TOWN_LANE := 177.0
const TOWN_SPEED := 1.9
const FIRST_ENEMY := Vector2(392, 105)
const SECOND_ENEMY := Vector2(384, 162)
const MAX_HP := 3
const SPELL_RANGE := 111.0
const SPELL_DELAY := 39
const TRAIL_LENGTH := 15

var route: Route
var phase := Phase.OFFER
var branch := Branch.NONE
var forest := false
var town_x := TOWN_START
var town_facing := 1
var hp := MAX_HP
var scout_hp := 0
var scout := Vector2.ZERO
var enemy := FIRST_ENEMY
var enemy_hp := 0
var tick := 0
var next_mark := 0
var mark := Vector2.ZERO
var impact_tick := -1
var impact_radius := 17.0
var blast_until := 0
var next_cast := 0
var ray_until := 0
var ray_from := Vector2.ZERO
var ray_target := Vector2.ZERO
var retry_phase := Phase.FIGHT
var failure := ""
var trail: Array[Vector2] = []

func _init(map: Route) -> void:
	route = map
	reset()

func reset() -> void:
	route.reset()
	phase = Phase.OFFER
	branch = Branch.NONE
	forest = false
	town_x = TOWN_START
	town_facing = 1
	tick = 0
	hp = MAX_HP
	scout_hp = 0
	enemy_hp = 0
	failure = ""
	_clear_combat()

func _clear_combat() -> void:
	impact_tick = -1
	blast_until = 0
	next_cast = tick
	ray_until = 0
	trail.clear()

func scout_near() -> bool:
	return route.position.distance_squared_to(route.overlook) <= 18.0 ** 2

func near_npc() -> bool:
	return absf(town_x - NPC_X) <= 18.0

func near_gate() -> bool:
	return absf(town_x - GATE_X) <= 18.0

func can_leave() -> bool:
	if not route.at_entrance():
		return false
	return phase == Phase.RETURN or (phase == Phase.ESCORT and scout.distance_to(route.entrance) <= 26.0)

func interact() -> void:
	if phase == Phase.OFFER and near_npc():
		phase = Phase.DEPART
		print("chapter commission.accepted")
	elif phase == Phase.DEPART and near_gate():
		forest = true
		route.reset()
		phase = Phase.OUTBOUND
		print("chapter creek.entered")
	elif forest and can_leave():
		forest = false
		town_x = GATE_X - 8
		town_facing = -1
		_clear_combat()
		phase = Phase.REPORT
		print("chapter town.returned")
	elif phase == Phase.REPORT and near_npc():
		phase = Phase.END
		print("chapter outcome.rescued" if branch == Branch.RESCUE else "chapter outcome.intel")

func choose(selection: Branch) -> void:
	if phase != Phase.CHOICE or not scout_near() or selection not in [Branch.RESCUE, Branch.PURSUE]:
		return
	branch = selection
	_start_encounter(Phase.ESCORT if branch == Branch.RESCUE else Phase.PURSUIT)
	print("chapter choice.rescue" if branch == Branch.RESCUE else "chapter choice.pursue")

func retry() -> void:
	if phase == Phase.FAILED:
		var destination := Vector2(354, 103) if retry_phase == Phase.FIGHT else route.overlook
		route.position = destination
		hp = MAX_HP
		failure = ""
		_start_encounter(retry_phase)
		print("chapter encounter.retried")
	elif phase == Phase.END:
		reset()

func _start_encounter(kind: Phase) -> void:
	_clear_combat()
	phase = kind
	retry_phase = kind
	next_mark = tick + 28
	if kind == Phase.ESCORT:
		enemy_hp = 0
		scout = route.overlook
		scout_hp = 2
		for i in TRAIL_LENGTH:
			trail.append(scout)
	else:
		enemy = FIRST_ENEMY if kind == Phase.FIGHT else SECOND_ENEMY
		enemy_hp = 6 if kind == Phase.FIGHT else 4
		scout_hp = 0

func _loss(reason: String) -> void:
	phase = Phase.FAILED
	failure = reason
	_clear_combat()
	print("chapter encounter.failed")

func can_target() -> bool:
	var offset := enemy - route.position
	if enemy_hp <= 0 or offset.length_squared() > SPELL_RANGE ** 2:
		return false
	# Arc bolts cannot cross trees, water or leave the playable map.
	var steps := maxi(1, ceili(offset.length() / 4.0))
	for i in range(1, steps):
		if not Route.GROUND.contains(route.tile_at(route.position.lerp(enemy, float(i) / steps))):
			return false
	return true

func advance(input: Vector2, cast: bool) -> void:
	if phase == Phase.FAILED or phase == Phase.END:
		return
	tick += 1
	if not forest:
		town_x = clampf(town_x + clampf(input.x, -1.0, 1.0) * TOWN_SPEED, 50.0, 421.0)
		if input.x != 0:
			town_facing = 1 if input.x > 0 else -1
		return
	route.advance(input)
	if phase == Phase.OUTBOUND and route.position.x >= 353.0:
		_start_encounter(Phase.FIGHT)
		print("chapter encounter.started")
	if phase not in [Phase.FIGHT, Phase.ESCORT, Phase.PURSUIT]:
		return
	if phase == Phase.ESCORT:
		trail.append(route.position)
		scout = trail.pop_front()
	elif cast and tick >= next_cast and can_target():
		next_cast = tick + SPELL_DELAY
		ray_until = tick + 9
		ray_from = route.position - Vector2(0, 9)
		ray_target = enemy - Vector2(0, 6)
		enemy_hp -= 1
		if enemy_hp == 0:
			phase = Phase.CHOICE if phase == Phase.FIGHT else Phase.RETURN
			impact_tick = -1
			blast_until = 0
			print("chapter scout.found" if phase == Phase.CHOICE else "chapter intel.recovered")
			return
	if impact_tick >= 0 and tick >= impact_tick:
		impact_tick = -1
		blast_until = tick + 11
		if route.position.distance_squared_to(mark) <= impact_radius ** 2:
			hp -= 1
		if phase == Phase.ESCORT and scout.distance_squared_to(mark) <= impact_radius ** 2:
			scout_hp -= 1
		if hp <= 0 or (phase == Phase.ESCORT and scout_hp <= 0):
			_loss("The mage fell." if hp <= 0 else "The scout was caught in the blast.")
			return
	if impact_tick < 0 and tick >= next_mark:
		mark = scout if phase == Phase.ESCORT else route.position
		impact_radius = 15.0 if phase == Phase.ESCORT else (20.0 if phase == Phase.PURSUIT else 17.0)
		impact_tick = tick + (24 if phase == Phase.PURSUIT else 32)
		next_mark = tick + (56 if phase == Phase.PURSUIT else 67)
