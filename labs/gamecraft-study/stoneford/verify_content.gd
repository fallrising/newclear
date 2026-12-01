extends SceneTree

const MAIN = preload("res://main.tscn")
const Content = preload("res://content.gd")

func _initialize() -> void:
	call_deferred("verify")

func verify() -> void:
	var stage = MAIN.instantiate()
	root.add_child(stage)
	stage.set_physics_process(false)
	if stage.pack.is_empty():
		finish(stage, 1)
		return
	var spawn: Vector2i = stage.spawn
	var gate: Vector2i = stage.gate
	var anchor := Content.drawn_anchor(stage.pack)
	if stage.game.mage != spawn.x or Content.read_pack(Vector2i(1, 1)) != {}:
		push_error("Spawn not applied or invalid atlas size accepted")
		finish(stage, 1)
		return
	var result := {
		"spawn": [spawn.x, spawn.y], "gate": [gate.x, gate.y], "anchor": [anchor.x, anchor.y],
		"hashes": [FileAccess.get_sha256(Content.PATH), FileAccess.get_sha256("res://content/mage.png")],
	}
	print("STONEFORD_PACK ", JSON.stringify(result))
	finish(stage, 0)

func finish(stage: Node, code: int) -> void:
	stage.free()
	await create_timer(0.12).timeout
	quit(code)
