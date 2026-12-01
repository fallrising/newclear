extends SceneTree

const Chapter = preload("res://chapter.tscn")
const Rules = preload("res://chapter_rules.gd")

func _initialize() -> void:
	call_deferred("verify")

func press(stage: Node, key: Key) -> void:
	var event := InputEventKey.new()
	event.keycode = key
	event.pressed = true
	stage._unhandled_key_input(event)

func walk(stage: Node, direction: Vector2, ticks: int, cast := false) -> void:
	for i in ticks:
		stage.advance(direction, cast)

func duel(stage: Node, vertical: bool) -> void:
	var game: Rules = stage.game
	var initial := game.phase
	for i in 410:
		if game.phase != initial:
			return
		var direction := Vector2.ZERO
		if game.impact_tick >= 0 and game.route.position.distance_to(game.mark) < game.impact_radius + 5.0:
			if vertical:
				direction = Vector2.DOWN if game.mark.y <= 135 else Vector2.UP
			else:
				direction = Vector2.RIGHT if game.mark.x <= 386 else Vector2.LEFT
		stage.advance(direction, true)

func run(stage: Node, rescue: bool) -> String:
	var game: Rules = stage.game
	press(stage, KEY_E)
	if game.phase != Rules.Phase.OFFER:
		return "commission accepted at a distance"
	walk(stage, Vector2.RIGHT, 42)
	press(stage, KEY_E)
	if game.phase != Rules.Phase.DEPART:
		return "commission did not start"
	walk(stage, Vector2.RIGHT, 92)
	press(stage, KEY_E)
	if game.phase != Rules.Phase.OUTBOUND or not stage.creek.visible:
		return "gate did not enter the existing forest"
	walk(stage, Vector2.RIGHT, 192)
	if game.phase != Rules.Phase.FIGHT:
		return "crossing the bridge did not start the fight"
	if rescue:
		walk(stage, Vector2.ZERO, 245, true)
		if game.phase != Rules.Phase.FAILED or game.hp != 0:
			return "standing in red circles should lose, even while casting"
		press(stage, KEY_R)
		if game.phase != Rules.Phase.FIGHT or game.hp != Rules.MAX_HP:
			return "retry did not restart the fight"
	duel(stage, false)
	if game.phase != Rules.Phase.CHOICE or game.hp <= 0:
		return "first duel cannot be won with read/dodge/cast"
	press(stage, KEY_1)
	if game.phase != Rules.Phase.CHOICE:
		return "could choose before reaching the scout"
	for i in 145:
		if game.route.position.x >= 447:
			break
		stage.advance(Vector2.RIGHT, false)
	walk(stage, Vector2.UP, 19)
	if not game.scout_near():
		return "scout cannot be reached"
	press(stage, KEY_1 if rescue else KEY_2)
	if rescue:
		if game.phase != Rules.Phase.ESCORT:
			return "rescue did not start the escort"
		walk(stage, Vector2.ZERO, 165)
		if game.phase != Rules.Phase.FAILED:
			return "leaving the scout in danger did not fail"
		press(stage, KEY_R)
		if game.phase != Rules.Phase.ESCORT or game.branch != Rules.Branch.RESCUE or game.scout_hp != 2:
			return "checkpoint did not preserve rescue choice"
		walk(stage, Vector2.DOWN, 19)
		walk(stage, Vector2.LEFT, 244)
		walk(stage, Vector2.ZERO, 15)
		if not game.can_leave() or game.scout_hp <= 0:
			return "live scout did not follow across the bridge"
	else:
		if game.phase != Rules.Phase.PURSUIT or game.can_target():
			return "pursuit should begin away from and out of sight of the runner"
		walk(stage, Vector2.DOWN, 19)
		walk(stage, Vector2.LEFT, 37)
		duel(stage, true)
		if game.phase != Rules.Phase.RETURN or game.enemy_hp != 0:
			return "runner was not defeated via the fork"
		for i in 50:
			if game.route.position.y <= 104.0:
				break
			stage.advance(Vector2.UP, false)
		for i in 50:
			if game.route.position.y >= 102.0:
				break
			stage.advance(Vector2.DOWN, false)
		walk(stage, Vector2.LEFT, 211)
	press(stage, KEY_E)
	if stage.creek.visible or game.phase != Rules.Phase.REPORT:
		return "return to Stoneford did not unlock the report"
	walk(stage, Vector2.LEFT, 87)
	press(stage, KEY_E)
	if game.phase != Rules.Phase.END or (game.branch == Rules.Branch.RESCUE) != rescue:
		return "branch outcome did not reach the ferryman"
	press(stage, KEY_R)
	if game.phase != Rules.Phase.OFFER or game.branch != Rules.Branch.NONE:
		return "new run retained the previous outcome"
	return ""

func verify() -> void:
	var stage := Chapter.instantiate()
	root.add_child(stage)
	stage.set_physics_process(false)
	stage.sound.set_muted(true)
	var error := run(stage, true)
	if error.is_empty():
		error = run(stage, false)
	stage.free()
	await create_timer(0.12).timeout
	if not error.is_empty():
		push_error(error)
		quit(1)
		return
	print("PASS AC-09: loss/retry, rescue with live escort, pursuit duel, two endings and fresh run")
	quit()
