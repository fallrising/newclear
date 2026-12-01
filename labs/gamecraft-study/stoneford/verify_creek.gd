extends SceneTree

const Main = preload("res://main.tscn")

func _initialize() -> void:
	call_deferred("verify")

func press(stage: Node, key: Key) -> void:
	var event := InputEventKey.new()
	event.keycode = key
	event.pressed = true
	stage._unhandled_key_input(event)

func verify_route(stage: Node) -> String:
	press(stage, KEY_E)
	if stage.creek.visible:
		return "exit unlocked before the gate is safe"
	for i in 180:
		stage.advance(1 if i >= 120 and i < 137 else 0, i == 137)
	if not stage.game.hit:
		return "expected hit not reached"
	press(stage, KEY_E)
	if stage.creek.visible:
		return "exit allowed away from the gate marker"
	for i in 45:
		stage.advance(1, false)
	var saved_tick: int = stage.game.tick
	var saved_events: Array = stage.game.events.duplicate(true)
	press(stage, KEY_E)
	var creek: Node = stage.creek
	creek.set_physics_process(false)
	var route = creek.route
	if not creek.visible or route.position != route.entrance:
		return "gate did not open at the forest entrance"
	stage._physics_process(0.0)
	if stage.game.tick != saved_tick:
		return "gate kept simulating while in Creek Woods"
	for i in 94:
		creek.advance_route(Vector2.RIGHT)
	for i in 19:
		creek.advance_route(Vector2.UP)
	var shore: Vector2 = route.position
	for i in 25:
		creek.advance_route(Vector2.RIGHT)
	if route.tile_at(route.position + Vector2.RIGHT * 8) != "~" or route.position.x > shore.x + 12:
		return "unbridged water did not block at the shore"
	route.reset()
	for i in 21:
		creek.advance_route(Vector2.LEFT)
	if route.position.x < route.entrance.x - 11:
		return "map boundary allowed the player off-grid"
	for i in 128:
		creek.advance_route(Vector2.RIGHT)
	if route.tile_at(route.position) != "=":
		return "bridge could not be entered"
	var center: Vector2 = route.position
	for i in 30:
		creek.advance_route(Vector2.UP)
	if route.tile_at(route.position) != "=" or route.position.y < center.y - 8:
		return "bridge rail or water blocked incorrectly"
	press(stage, KEY_E)
	if not creek.visible:
		return "allowed return from the middle of the bridge"
	for i in 125:
		creek.advance_route(Vector2.RIGHT)
	for i in 19:
		creek.advance_route(Vector2.UP)
	if not route.reached or route.tile_at(route.position) != "B":
		return "far bank did not register"
	for i in 21:
		creek.advance_route(Vector2.DOWN)
	for i in 246:
		creek.advance_route(Vector2.LEFT)
	press(stage, KEY_E)
	if creek.visible or stage.game.tick != saved_tick or stage.game.events != saved_events or not stage.game.hit:
		return "return did not preserve the completed encounter"
	press(stage, KEY_E)
	if not creek.visible or route.reached:
		return "re-entry did not start a clean forest visit"
	press(stage, KEY_R)
	if creek.visible or stage.game.hit or stage.game.tick != 0 or stage.game.events.size() != 1:
		return "reset from forest did not restore the original autoplay"
	return ""

func verify() -> void:
	var stage := Main.instantiate()
	root.add_child(stage)
	stage.set_physics_process(false)
	stage.sound.set_muted(true)
	var error := verify_route(stage)
	stage.free()
	await create_timer(0.12).timeout
	if not error.is_empty():
		push_error(error)
		quit(1)
		return
	print("PASS AC-08: gate lock, spawn, water, bridge, rail, bounds, far bank, return, re-entry and reset")
	quit()
