function isNavigation(request) {
  const mode = request.headers.get("Sec-Fetch-Mode")
  return mode ? mode === "navigate" : /\btext\/html\b/i.test(request.headers.get("Accept") ?? "")
}

const framePath = /^\/media\/[a-z0-9-]+\.[a-z0-9-]+\/frames\/\d{2,}\.(?:thumb|mid|full|zoom)\.[a-f0-9]{8}\.webp$/

async function mediaResponse(request, bucket, key) {
  const head = request.method === "HEAD"
  const object = head ? await bucket.head(key) : await bucket.get(key)
  if (!object) return null
  const headers = {
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Type": "image/webp",
    "Content-Length": String(object.size),
    "ETag": object.httpEtag,
    "X-Content-Type-Options": "nosniff",
  }
  return new Response(head ? null : object.body, { headers })
}

export default {
  async fetch(request, env) {
    // Existing files are served by Workers before this missing-route handler runs.
    const url = new URL(request.url)
    const isStaticPath = /^\/(?:assets|media|fonts)(?:\/|$)/.test(url.pathname)
    const canServeHtml = request.method === "GET" || request.method === "HEAD"
    if (canServeHtml && framePath.test(url.pathname)) {
      if (env.MEDIA) {
        const frame = await mediaResponse(request, env.MEDIA, url.pathname.slice(1))
        if (frame) return frame
      } else if (env.PREVIEW_MEDIA) {
        return env.PREVIEW_MEDIA.fetch(request)
      }
    }
    if (!isStaticPath && canServeHtml && isNavigation(request)) {
      const shell = await env.ASSETS.fetch(new Request(new URL("/", url), request))
      const response = new Response(shell.body, shell)
      response.headers.append("Vary", "Sec-Fetch-Mode, Accept")
      return response
    }

    return new Response(request.method === "HEAD" ? null : "Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    })
  },
}
