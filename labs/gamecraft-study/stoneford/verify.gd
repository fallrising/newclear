extends SceneTree

const Stage = preload("res://main.tscn")

func _initialize() -> void:
	call_deferred("verify")

func run_inputs(stage: Node2D) -> Array:
	for i in 270:
		stage.advance(1 if i >= 120 and i < 137 else 0, i == 137)
	return stage.game.events.duplicate(true)

func verify() -> void:
	var stage := Stage.instantiate()
	root.add_child(stage)
	stage.set_physics_process(false)
	var first := run_inputs(stage)
	var notices: Array[String] = ["spell.released", "target.hit"]
	if first.map(func(event): return event.id) != ["scene.open", "input.takeover", "spell.released", "target.hit"] or stage.sound.played != notices:
		fail("unexpected event order or audio dispatch")
		return
	stage.restart()
	if stage.game.active or stage.game.hit or stage.game.tick != 0 or not stage.sound.played.is_empty():
		fail("reset did not clear run state")
		return
	stage.sound.set_muted(true)
	var toggle := InputEventKey.new()
	toggle.keycode = KEY_V
	toggle.pressed = true
	stage._unhandled_key_input(toggle)
	if stage.art_pass or stage.game.tick != 0:
		fail("visual toggle changed the simulation or did not select original art")
		return
	var second := run_inputs(stage)
	if first != second or not stage.sound.played.is_empty() or not stage.sound.ambient.stream_paused:
		fail("muted replay did not preserve gameplay and suppress audio")
		return
	stage._unhandled_key_input(toggle)
	if not stage.art_pass or stage.game.events != second or stage.game.tick != 270:
		fail("switching art mid-run altered gameplay")
		return
	stage.restart()
	stage.advance(-1, true)
	for i in 90:
		stage.advance(0, false)
	if stage.game.hit or stage.game.bolt != 0:
		fail("wrong-facing shot should miss and expire")
		return
	# Observe mixed samples, not just the fact that AudioStreamPlayer.play was called.
	stage.restart()
	stage.sound.set_muted(false)
	stage.sound.ambient.stop()
	var capture := AudioEffectCapture.new()
	AudioServer.add_bus_effect(0, capture)
	var effect_index := AudioServer.get_bus_effect_count(0) - 1
	stage.advance(0, true)
	await create_timer(0.23).timeout
	var peak := 0.0
	for sample in capture.get_buffer(capture.get_frames_available()):
		peak = maxf(peak, absf(sample.x))
	AudioServer.remove_bus_effect(0, effect_index)
	stage.sound.reset_effects()
	stage.free()
	await create_timer(0.12).timeout
	if peak < 0.01:
		fail("no spell energy on the master audio bus")
		return
	print("PASS AC-03: equal event ticks across art modes, reset, muted replay, wrong-facing miss, spell peak ", peak, ": ", JSON.stringify(first))
	quit(0)

func fail(message: String) -> void:
	push_error(message)
	quit(1)
