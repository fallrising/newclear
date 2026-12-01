"""Test-only permission rule for one synthetic AGY MCP tool. Not a gateway policy."""

TOOL_LABELS = {"mcp(fixture/read_fixture)", "fixture/read_fixture", "mcp_fixture_read_fixture"}
ARGS = {"path": "fixture.txt"}


def opaque_id(value):
    return isinstance(value, str) and 0 < len(value) <= 256 and all(c.isprintable() for c in value)


def permit_fixture_once(params, session_id, announced_call_ids, already_approved):
    """Return only an unambiguous provider-offered allow_once ID, or None."""
    if already_approved or not isinstance(params, dict) or not opaque_id(session_id):
        return None
    if params.get("sessionId") != session_id:
        return None
    tool = params.get("toolCall")
    if not isinstance(tool, dict):
        return None
    call_id = tool.get("toolCallId")
    if not opaque_id(call_id) or call_id not in announced_call_ids:
        return None
    # Labels must come from the ACP tool envelope, never its model-authored args.
    labels = [tool[key] for key in ("title", "name", "toolName") if key in tool]
    if not labels or not all(isinstance(label, str) and label in TOOL_LABELS for label in labels):
        return None
    if tool.get("rawInput") != ARGS:
        return None
    options = params.get("options")
    if not isinstance(options, list) or not all(isinstance(item, dict) for item in options):
        return None
    ids = [item.get("optionId") for item in options]
    if not all(opaque_id(option_id) for option_id in ids) or len(ids) != len(set(ids)):
        return None
    allowed = [item["optionId"] for item in options if item.get("kind") == "allow_once"]
    return allowed[0] if len(allowed) == 1 else None
