"""Grounding DINO boxes for a list of phrases, each box assigned to exactly one phrase.

`post_process_grounded_object_detection` decodes a box's label from every token above `text_threshold`, so a box
can come back as a partial phrase or two phrases run together. Here each box goes to the phrase whose token span holds
its highest token score, and a box whose best phrase token stays under `text_threshold` is dropped.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Sequence

import numpy as np
import torch
from PIL import Image
from torchvision.ops import batched_nms
from transformers import AutoModelForZeroShotObjectDetection, AutoProcessor


@dataclass(frozen=True)
class Detection:
    phrase: int
    box: tuple[float, float, float, float]  # x0, y0, x1, y1 in pixels of the frame
    score: float


@dataclass(frozen=True)
class Chunk:
    text: str
    phrases: list[int]  # indices into the full phrase list, in text order
    spans: list[tuple[int, int]]  # each phrase's character span in text


def clean(phrase: str) -> str:
    return " ".join(phrase.replace(".", " ").lower().split())


def prompt(phrases: Sequence[str]) -> tuple[str, list[tuple[int, int]]]:
    """Grounding DINO's text format, "neon light. sign. lion dance.", with each phrase's character span."""
    text, spans = "", []
    for p in phrases:
        if text:
            text += " "
        spans.append((len(text), len(text) + len(p)))
        text += p + "."
    return text, spans


def chunks(phrases: Sequence[str], count_tokens: Callable[[str], int], max_tokens: int = 256) -> list[Chunk]:
    """Packs phrases in order into prompts that stay within the text encoder's token limit, special tokens included."""
    out: list[Chunk] = []
    current: list[int] = []

    def flush() -> None:
        text, spans = prompt([phrases[j] for j in current])
        out.append(Chunk(text, list(current), spans))

    for i, p in enumerate(phrases):
        if count_tokens(prompt([phrases[j] for j in current + [i]])[0]) <= max_tokens:
            current.append(i)
            continue
        if count_tokens(prompt([p])[0]) > max_tokens:
            raise ValueError(f"phrase {p!r} alone exceeds {max_tokens} tokens")
        flush()
        current = [i]
    if current:
        flush()
    return out


def token_spans(offsets: Sequence[tuple[int, int]], spans: Sequence[tuple[int, int]]) -> list[list[int]]:
    """For each phrase's character span, the token positions inside it. Special tokens have the offset (0, 0)."""
    out = []
    for start, end in spans:
        out.append([t for t, (a, b) in enumerate(offsets) if b > a and a >= start and b <= end])
    return out


def assign(probs: np.ndarray, phrase_tokens: Sequence[Sequence[int]], text_threshold: float) -> tuple[int, float] | None:
    """The phrase holding a query's highest token score, and that score, or None under text_threshold."""
    best, best_score = -1, -1.0
    for i, tokens in enumerate(phrase_tokens):
        if not tokens:
            continue
        s = float(probs[list(tokens)].max())
        if s > best_score:
            best, best_score = i, s
    if best < 0 or best_score < text_threshold:
        return None
    return best, best_score


def load(repo: str, revision: str) -> tuple[AutoProcessor, torch.nn.Module]:
    processor = AutoProcessor.from_pretrained(repo, revision=revision)
    model = AutoModelForZeroShotObjectDetection.from_pretrained(repo, revision=revision, use_safetensors=True)
    return processor, model.eval()


@torch.no_grad()
def detect(
    processor,
    model,
    image: Image.Image,
    phrases: Sequence[str],
    box_threshold: float,
    text_threshold: float,
    nms_iou: float,
    max_tokens: int = 256,
) -> list[Detection]:
    tokenizer = processor.tokenizer
    count = lambda text: len(tokenizer(text)["input_ids"])
    w, h = image.size
    found: list[Detection] = []
    for chunk in chunks(phrases, count, max_tokens):
        enc = tokenizer(chunk.text, return_offsets_mapping=True)
        tokens = token_spans(enc["offset_mapping"], chunk.spans)
        inputs = processor(images=image, text=chunk.text, return_tensors="pt").to(next(model.parameters()).device)
        outputs = model(**inputs)
        results = processor.post_process_grounded_object_detection(
            outputs,
            inputs["input_ids"],
            threshold=box_threshold,
            text_threshold=text_threshold,
            target_sizes=[(h, w)],
        )[0]
        probs = torch.sigmoid(outputs.logits[0]).cpu().numpy()
        # post_process keeps queries whose highest token score passes box_threshold, in query order.
        queries = np.flatnonzero(probs.max(axis=-1) > box_threshold)
        if len(queries) != len(results["scores"]):
            raise RuntimeError("query selection disagrees with post_process_grounded_object_detection")
        for q, box, score in zip(queries, results["boxes"].tolist(), results["scores"].tolist()):
            hit = assign(probs[q], tokens, text_threshold)
            if hit is None:
                continue
            found.append(Detection(chunk.phrases[hit[0]], tuple(box), float(score)))
    return nms(found, nms_iou)


def nms(found: list[Detection], iou: float) -> list[Detection]:
    """Class-wise non-maximum suppression: overlapping boxes on one phrase keep the best."""
    if not found:
        return []
    boxes = torch.tensor([d.box for d in found], dtype=torch.float32)
    scores = torch.tensor([d.score for d in found], dtype=torch.float32)
    idxs = torch.tensor([d.phrase for d in found])
    keep = batched_nms(boxes, scores, idxs, iou).tolist()
    return [found[i] for i in keep]


def frame_box(box: tuple[float, float, float, float], w: int, h: int) -> dict[str, float] | None:
    """A pixel box as a share of the frame, top left origin, in thousandths that never leave 0..1.

    None for a box under a thousandth of the frame on either side once clipped to it.
    """
    x0, x1 = (min(max(v / w, 0.0), 1.0) for v in (box[0], box[2]))
    y0, y1 = (min(max(v / h, 0.0), 1.0) for v in (box[1], box[3]))
    x, y = round(x0 * 1000), round(y0 * 1000)
    bw, bh = round(x1 * 1000) - x, round(y1 * 1000) - y
    if bw < 1 or bh < 1:
        return None
    return {"x": x / 1000, "y": y / 1000, "w": bw / 1000, "h": bh / 1000}
