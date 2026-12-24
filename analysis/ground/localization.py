"""Native-image tile geometry and conservative same-label deduplication."""

def tiles(width: int, height: int) -> list[tuple[int, int, int, int]]:
    """Four overlapping 60%-span tiles. Coordinates are native pixel bounds."""
    w, h = (3 * width + 4) // 5, (3 * height + 4) // 5
    return list(dict.fromkeys((x, y, x + w, y + h)
                             for y in (0, height - h) for x in (0, width - w)))


def tile_box(box, tile, size):
    """Map a crop-space detection to the master, clipping it to visible tile pixels."""
    left, top, right, bottom = tile
    x0, y0, x1, y1 = box
    return frame_box((max(left, left + x0), max(top, top + y0),
                      min(right, left + x1), min(bottom, top + y1)), *size)


def frame_box(box, w, h):
    """Clip pixel bounds and store top-left frame fractions in thousandths."""
    x0, x1 = (min(max(v / w, 0.0), 1.0) for v in (box[0], box[2]))
    y0, y1 = (min(max(v / h, 0.0), 1.0) for v in (box[1], box[3]))
    x, y = round(x0 * 1000), round(y0 * 1000)
    bw, bh = round(x1 * 1000) - x, round(y1 * 1000) - y
    if bw < 1 or bh < 1:
        return None
    return {"x": x / 1000, "y": y / 1000, "w": bw / 1000, "h": bh / 1000}


def iou(a, b):
    w = max(0, min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]))
    h = max(0, min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]))
    area = w * h
    return area / (a["w"] * a["h"] + b["w"] * b["h"] - area)


def add_recoveries(full, tiled, threshold):
    """Keep full-frame geometry on duplicates; retain only new same-label tile proposals."""
    result = list(full)
    for candidate in sorted(tiled, key=lambda event: -event["S_Conf"]):
        if not any(iou(candidate["S_Box"], prior["S_Box"]) >= threshold for prior in result):
            result.append(candidate)
    return result
