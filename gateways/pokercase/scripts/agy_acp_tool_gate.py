"""Test-only permission rule for one synthetic AGY MCP tool. Not a gateway policy."""

TOOL_NAME = "mcp_fixture_read_fixture"
ARGS = {"path": "fixture.txt"}
MCP_METHODS = {"initialize", "ping", "notifications/initialized", "tools/list", "tools/call"}


def fixture_callback_matches(params):
    """Allow only the fixture invocation and optional MCP request metadata."""
    if not isinstance(params, dict) or set(params) - {"name", "arguments", "_meta"}:
        return False
    if "_meta" in params and not isinstance(params["_meta"], dict):
        return False
    return params.get("name") == "read_fixture" and params.get("arguments") == ARGS


def summarize_mcp_ingress(frame):
    """Classify a fixture frame before validation, without recording arbitrary data."""
    method = frame.get("method") if isinstance(frame, dict) else None
    if not isinstance(method, str) or method not in MCP_METHODS:
        return {"method": "other"}
    entry = {"method": method}
    if method != "tools/call":
        return entry
    params = frame.get("params")
    args = params.get("arguments") if isinstance(params, dict) else None
    entry.update(
        exact_params=params == {"name": "read_fixture", "arguments": ARGS},
        exact_name=isinstance(params, dict) and params.get("name") == "read_fixture",
        exact_args=args == ARGS,
        path_matches=isinstance(args, dict) and args.get("path") == ARGS["path"],
        argument_keys=sorted(args) if isinstance(args, dict) and set(args) <= {"path", "toolSummary"} else None,
        summary_string=isinstance(args, dict) and isinstance(args.get("toolSummary"), str),
        expected_parameter_keys=isinstance(params, dict) and set(params) == {"name", "arguments"},
        only_extra_is_mcp_meta=isinstance(params, dict) and set(params) == {"name", "arguments", "_meta"},
        mcp_meta_is_object=isinstance(params, dict) and isinstance(params.get("_meta"), dict),
        accepted=fixture_callback_matches(params),
    )
    return entry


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
    # ACP supplies name separately from the display title and model-authored args.
    if tool.get("name") != TOOL_NAME or ("toolName" in tool and tool["toolName"] != TOOL_NAME):
        return None
    raw = tool.get("rawInput")
    if not isinstance(raw, dict) or set(raw) != {"path", "toolSummary"} or raw["path"] != ARGS["path"]:
        return None
    # AGY adds a display summary to permission input; never parse it as identity
    # or use it as MCP input. The actual callback validates its own arguments.
    if not isinstance(raw["toolSummary"], str) or len(raw["toolSummary"]) > 4096:
        return None
    options = params.get("options")
    if not isinstance(options, list) or not all(isinstance(item, dict) for item in options):
        return None
    ids = [item.get("optionId") for item in options]
    if not all(opaque_id(option_id) for option_id in ids) or len(ids) != len(set(ids)):
        return None
    allowed = [item["optionId"] for item in options if item.get("kind") == "allow_once"]
    return allowed[0] if len(allowed) == 1 else None
