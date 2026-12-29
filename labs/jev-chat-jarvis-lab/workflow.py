"""Original, in-memory workflow contracts; no platform or network adapter."""
from __future__ import annotations

from dataclasses import dataclass
import math
from typing import Protocol


INTENTS = {
    "assign": "對方希望我接受或完成一項工作",
    "chase": "對方正在催促已經進行中的工作",
    "status": "對方詢問工作進度或目前狀態",
    "criticize": "對方指出錯誤或對成果表示不滿",
    "explain": "對方要求解釋原因或選擇依據",
    "chat": "對方分享感受或閒聊，沒有具體工作要求",
    "meeting": "對方希望安排會議或通話",
    "praise": "對方肯定或稱讚成果",
}
DESTINATION = "synthetic://candidate-provider"


@dataclass(frozen=True)
class Observation:
    app: str
    conversation: str
    epoch: int
    text: str
    context: str
    context_revision: str


@dataclass(frozen=True)
class Projection:
    observation: Observation
    text: str
    destination: str
    approved: bool


@dataclass(frozen=True)
class Result:
    observation: Observation
    status: str
    candidates: tuple[str, ...] = ()


class Provider(Protocol):
    def generate(self, projection: str) -> list[str]: ...


class Draft(Protocol):
    app: str
    conversation: str

    def read(self) -> str: ...
    def write(self, text: str) -> None: ...


def policy_reason(decision: object, projection: Projection) -> str | None:
    """Decisions may restrict an explicit approval, never create one."""
    if not isinstance(decision, dict):
        return "invalid_decision"
    if not isinstance(decision.get("intent"), str) or decision["intent"] not in INTENTS:
        return "unknown_intent"
    for key, low, high in (("confidence", 0, 1), ("risk", 0, 9)):
        value = decision.get(key)
        if type(value) not in (int, float) or not low <= value <= high or not math.isfinite(value):
            return "invalid_decision"
    if decision["confidence"] < 0.65 or decision["risk"] > 6:
        return "needs_review"
    if projection.approved is not True:
        return "unapproved_projection"
    if projection.destination != DESTINATION:
        return "destination_denied"
    if not isinstance(projection.text, str) or not projection.text.strip() or len(projection.text) > 2048:
        return "invalid_projection"
    return None


class Workflow:
    """Latest observation wins for suggestions only; audit contains no content."""

    def __init__(self) -> None:
        self.current: Observation | None = None
        self.audit: list[dict[str, str | int]] = []
        self._epoch = 0

    def observe(self, app: str, conversation: str, text: str, context: str = "",
                context_revision: str = "1") -> Observation:
        values = (app, conversation, text, context, context_revision)
        if not all(isinstance(value, str) for value in values):
            raise ValueError("invalid_observation")
        if not all(value.strip() for value in (app, conversation, text, context_revision)):
            raise ValueError("invalid_observation")
        if len(text) > 4096 or len(context) > 8192 or max(len(app), len(conversation), len(context_revision)) > 256:
            raise ValueError("observation_too_large")
        self._epoch += 1
        self.current = Observation(app, conversation, self._epoch, text, context, context_revision)
        self._record("observed", self.current)
        return self.current

    def _record(self, event: str, observation: Observation) -> None:
        self.audit.append({"event": event, "epoch": observation.epoch})

    def is_current(self, observation: Observation) -> bool:
        return observation == self.current

    def request(self, observation: Observation, decision: object,
                projection: Projection, provider: Provider) -> Result:
        if not self.is_current(observation) or projection.observation != observation:
            self._record("stale_before_provider", observation)
            return Result(observation, "stale")
        reason = policy_reason(decision, projection)
        if reason:
            self._record(reason, observation)
            return Result(observation, "review")
        # The provider receives no implicit raw message, background or history.
        try:
            candidates = provider.generate(projection.text)
        except Exception:
            self._record("provider_error", observation)
            return Result(observation, "error")
        if not self.is_current(observation):
            self._record("stale_after_provider", observation)
            return Result(observation, "stale")
        if not isinstance(candidates, list) or not 1 <= len(candidates) <= 5 or any(
            not isinstance(item, str) or not item.strip() or len(item) > 1024 for item in candidates
        ):
            self._record("invalid_candidates", observation)
            return Result(observation, "review")
        self._record("ready", observation)
        return Result(observation, "ready", tuple(candidates))

    def apply(self, result: Result, target: Draft, candidate: int = 0) -> bool:
        observation = result.observation
        if result.status != "ready" or not self.is_current(observation):
            self._record("stale_apply", observation)
            return False
        if (target.app, target.conversation) != (observation.app, observation.conversation):
            self._record("wrong_target", observation)
            return False
        if type(candidate) is not int or not 0 <= candidate < len(result.candidates):
            self._record("invalid_selection", observation)
            return False
        try:
            before = target.read()
            if not isinstance(before, str):
                raise ValueError("unreadable_draft")
            if not self.is_current(observation) or (target.app, target.conversation) != (observation.app, observation.conversation):
                self._record("stale_before_write", observation)
                return False
            expected = before + result.candidates[candidate]
            target.write(expected)
            after = target.read()
        except Exception:
            self._record("write_unconfirmed", observation)
            return False
        if after != expected or not self.is_current(observation) or (target.app, target.conversation) != (observation.app, observation.conversation):
            self._record("write_unconfirmed", observation)
            return False
        self._record("readback_verified", observation)
        return True


class SyntheticProvider:
    """Fixture generator, deliberately not a semantic model."""

    def __init__(self) -> None:
        self.calls = 0
        self.received: list[str] = []

    def generate(self, projection: str) -> list[str]:
        self.calls += 1
        self.received.append(projection)
        return ["合成候選：已收到，我會在下一個節點回報。", "合成候選：請先確認交付時間。"]


@dataclass
class MemoryDraft:
    """A synthetic draft; never writes to a desktop application."""
    app: str
    conversation: str
    value: str = ""

    def read(self) -> str:
        return self.value

    def write(self, text: str) -> None:
        self.value = text
