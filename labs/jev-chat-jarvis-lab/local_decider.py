"""Experimental raw-Transformers adapter. Imports heavy dependencies only on demand."""
from __future__ import annotations

import json
import math
import os
from pathlib import Path
import time

from workflow import INTENTS

MODEL_REVISION = "7614a6c7ea5a047aa7d7bcfb1a0015469381c3e3"


class LocalModelError(RuntimeError):
    """Safe stage code, never a provider body or user text."""


def model_files(path: str | Path) -> Path:
    directory = Path(path).expanduser()
    if not directory.is_dir():
        raise LocalModelError("local_model_directory_required")
    directory = directory.resolve()
    if not (directory / "config.json").is_file() or not (directory / "tokenizer.json").is_file():
        raise LocalModelError("local_model_incomplete")
    decider_config = directory / "decider_config.json"
    if decider_config.exists():
        try:
            settings = json.loads(decider_config.read_text(encoding="utf-8"))
            if not isinstance(settings, dict) or settings.get("layout", "plain") != "plain" or settings.get("chat_template") is True:
                raise ValueError("unsupported_layout")
        except (OSError, ValueError, TypeError):
            raise LocalModelError("only_plain_decider_layout_supported") from None
    index = directory / "model.safetensors.index.json"
    if index.exists():
        try:
            weights = json.loads(index.read_text(encoding="utf-8"))["weight_map"]
            if not isinstance(weights, dict):
                raise ValueError("invalid_weight_map")
            names = set(weights.values())
            if not names or any(not isinstance(name, str) or Path(name).name != name
                                or not name.endswith(".safetensors") or not (directory / name).is_file()
                                for name in names):
                raise ValueError("missing_shard")
        except (OSError, ValueError, KeyError, TypeError):
            raise LocalModelError("local_safetensors_incomplete") from None
    elif not (directory / "model.safetensors").is_file():
        raise LocalModelError("local_safetensors_required")
    return directory


def letter_ids(tokenizer, count: int) -> list[int]:
    ids: list[int] = []
    for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[:count]:
        encoded = tokenizer.encode(letter, add_special_tokens=False)
        if len(encoded) != 1 or encoded[0] == getattr(tokenizer, "unk_token_id", None) or encoded[0] in ids:
            raise LocalModelError("unsupported_letter_tokenization")
        ids.append(encoded[0])
    return ids


def choice_distribution(logits: list[float], temperature: float) -> list[float]:
    if not math.isfinite(temperature) or temperature <= 0 or not logits or any(not math.isfinite(x) for x in logits):
        raise LocalModelError("invalid_choice_numbers")
    maximum = max(logits)
    weights = [math.exp((value - maximum) / temperature) for value in logits]
    total = sum(weights)
    return [value / total for value in weights]


class LocalDecider:
    def __init__(self, directory: str | Path, device: str = "cpu", temperature: float = 1.0):
        self.directory = model_files(directory)
        if device not in ("cpu", "mps"):
            raise LocalModelError("unsupported_device")
        if not math.isfinite(temperature) or temperature <= 0:
            raise LocalModelError("invalid_temperature")
        # Environment is set before importing optional Hub consumers; flags below are mandatory.
        os.environ["HF_HUB_OFFLINE"] = "1"
        os.environ["TRANSFORMERS_OFFLINE"] = "1"
        try:
            import torch
            from transformers import AutoModelForCausalLM, AutoTokenizer
        except ImportError:
            raise LocalModelError("optional_dependencies_missing: see README local model setup") from None
        self.torch, self.device, self.temperature = torch, device, temperature
        if device == "mps" and not torch.backends.mps.is_available():
            raise LocalModelError("mps_unavailable")
        dtype = torch.float16 if device == "mps" else torch.float32
        try:
            self.tokenizer = AutoTokenizer.from_pretrained(
                str(self.directory), local_files_only=True, trust_remote_code=False, use_fast=True)
            self.model = AutoModelForCausalLM.from_pretrained(
                str(self.directory), local_files_only=True, trust_remote_code=False,
                use_safetensors=True, dtype=dtype, low_cpu_mem_usage=True).to(device).eval()
            self.ids = letter_ids(self.tokenizer, len(INTENTS))
        except LocalModelError:
            raise
        except Exception:
            raise LocalModelError("local_model_load_failed: verify prepared model and dependency versions") from None

    def judge(self, text: str) -> dict:
        if not isinstance(text, str) or not text.strip() or len(text) > 4096:
            raise LocalModelError("invalid_model_input")
        names = list(INTENTS)
        options = "\n".join(f"({letter}) {INTENTS[name]}" for letter, name in zip("ABCDEFGH", names))
        # Only the final trusted slot is read. User-provided Answer markers are never parsed.
        prompt = f"Context:\n{text}\n\nQuestion: 這段訊息最可能屬於哪種意圖？\nOptions:\n{options}\nAnswer: ("
        try:
            encoded = self.tokenizer(prompt, return_tensors="pt").to(self.device)
            tokens = int(encoded["input_ids"].shape[-1])
            limit = min(4096, int(getattr(self.model.config, "max_position_embeddings", 4096)))
            if tokens > limit:
                raise LocalModelError("model_token_budget_exceeded")
            if self.device == "mps":
                self.torch.mps.synchronize()
            start = time.perf_counter()
            with self.torch.no_grad():
                output = self.model(**encoded)
            # Include transfer/synchronization in the reported forward interval.
            logits = output.logits[0, -1, self.ids].float().cpu().tolist()
            elapsed = (time.perf_counter() - start) * 1000
            probabilities = choice_distribution(logits, self.temperature)
        except LocalModelError:
            raise
        except Exception:
            raise LocalModelError("local_model_inference_failed") from None
        best = max(range(len(names)), key=probabilities.__getitem__)
        return {"backend": "experimental-local-decider", "synthetic": False,
                "intent": names[best], "confidence": probabilities[best],
                "probabilities": dict(zip(names, probabilities)), "risk": None,
                "calibrated": False, "temperature": self.temperature, "tokens": tokens,
                "forward_ms": round(elapsed, 2), "device": self.device,
                "model_provenance": "user_prepared_local_directory_not_hash_verified",
                "reference_revision": MODEL_REVISION}
