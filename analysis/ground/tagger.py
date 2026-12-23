"""RAM++ (Recognize Anything Plus Model) tags with their scores.

`RAM_plus.generate_tag` returns only the names of the tags above their thresholds. `scores` repeats its forward
pass up to the sigmoid, so every tag keeps its score, and `kept` applies the same per-class thresholds.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from ram import get_transform
from ram.models import ram_plus
from ram.models.utils import interpolate_relative_pos_embed


@dataclass(frozen=True)
class Tag:
    index: int
    name: str
    name_zh: str
    score: float


def tag_id(name: str) -> str:
    return "tag:" + name.strip().lower().replace(" ", "-")


def load(checkpoint: Path, tokenizer_dir: Path, image_size: int = 384) -> torch.nn.Module:
    """RAM++ Swin-L in eval mode, loaded as `ram.models.utils.load_checkpoint_swinlarge` loads it.

    The checkpoint also holds the optimizer's state, 3 GB in all, and the loader in `ram` reads all of it into memory
    beside the model. This one maps the file instead (`mmap=True`) and reads it with `weights_only=True`, so a 4 CPU,
    15 GB machine keeps the peak near the model's own 1.3 GB.
    """
    model = ram_plus(pretrained="", image_size=image_size, vit="swin_l", text_encoder_type=str(tokenizer_dir))
    window = 12
    state = torch.load(checkpoint, map_location="cpu", mmap=True, weights_only=True)["model"]
    for key in list(state.keys()):
        if "relative_position_bias_table" in key:
            state[key] = interpolate_relative_pos_embed(state[key], (2 * window - 1) ** 2, param_name=key)
        elif "relative_position_index" in key or "attn_mask" in key:
            del state[key]
        elif "vision_multi" in key:
            state[key.replace("vision_multi", "tagging_head")] = state.pop(key)
    missing, _unexpected = model.load_state_dict(state, strict=False)
    # Swin rebuilds these buffers at init, and the checkpoint has no reweight_scale, so RAM++ runs on its initial
    # log(1 / 0.07) exactly as `ram_plus(pretrained=...)` does.
    missing = [k for k in missing if k != "reweight_scale" and "relative_position_index" not in k and "attn_mask" not in k]
    if missing:
        raise RuntimeError(f"RAM++ checkpoint is missing {len(missing)} weights, first {missing[:3]}")
    return model.eval()


def transform(image_size: int = 384):
    """RAM++'s own transform: the frame squashed to image_size × image_size, as it was trained."""
    return get_transform(image_size)


@torch.no_grad()
def scores(model: torch.nn.Module, image: torch.Tensor) -> np.ndarray:
    """Sigmoid scores for every RAM++ class, one row per image: `generate_tag` up to its threshold."""
    image_embeds = model.image_proj(model.visual_encoder(image))
    image_atts = torch.ones(image_embeds.size()[:-1], dtype=torch.long, device=image_embeds.device)
    image_cls_embeds = image_embeds[:, 0, :]
    bs = image_embeds.shape[0]
    des_per_class = int(model.label_embed.shape[0] / model.num_class)
    image_cls_embeds = image_cls_embeds / image_cls_embeds.norm(dim=-1, keepdim=True)
    logits_per_image = model.reweight_scale.exp() * image_cls_embeds @ model.label_embed.t()
    logits_per_image = logits_per_image.view(bs, -1, des_per_class)
    weight_normalized = F.softmax(logits_per_image, dim=2)
    reshaped = model.label_embed.view(-1, des_per_class, 512)
    label_embed_reweight = (weight_normalized.unsqueeze(-1) * reshaped.unsqueeze(0)).sum(dim=2)
    label_embed = F.relu(model.wordvec_proj(label_embed_reweight))
    tagging_embed = model.tagging_head(
        encoder_embeds=label_embed,
        encoder_hidden_states=image_embeds,
        encoder_attention_mask=image_atts,
        return_dict=False,
        mode="tagging",
    )
    logits = model.fc(tagging_embed[0]).squeeze(-1)
    return torch.sigmoid(logits).cpu().numpy()


def kept(model: torch.nn.Module, row: np.ndarray) -> list[Tag]:
    """The tags `generate_tag` would return for one image, with their scores, best first."""
    threshold = model.class_threshold.cpu().numpy()
    keep = row > threshold
    keep[list(model.delete_tag_index)] = False
    tags = [
        Tag(int(i), str(model.tag_list[i]), str(model.tag_list_chinese[i]), float(row[i]))
        for i in np.flatnonzero(keep)
    ]
    return sorted(tags, key=lambda t: (-t.score, t.index))


def tag_image(model: torch.nn.Module, image: Image.Image, image_size: int = 384) -> list[Tag]:
    tensor = transform(image_size)(image).unsqueeze(0).to(next(model.parameters()).device)
    return kept(model, scores(model, tensor)[0])
