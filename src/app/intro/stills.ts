// Each still the intro asks for, fetched and decoded once and kept for the page's life.
const warm = new Map<string, { img: HTMLImageElement; decoded: Promise<void> }>()

function entry(url: string) {
  let w = warm.get(url)
  if (!w) {
    const img = new Image()
    img.src = url
    // A still that fails to decode lets its round go on; its reply shows whatever loaded.
    w = { img, decoded: img.decode().catch(() => {}) }
    warm.set(url, w)
  }
  return w
}

export const decodeOnce = (url: string): Promise<void> => entry(url).decoded

// The element that decoded the still, for a reply to show as it is. A new <img> at the same address can paint a
// frame late: once the editor has fetched the address for itself, the browser no longer finds the decoded image by it.
export const stillOf = (url: string): HTMLImageElement => entry(url).img
