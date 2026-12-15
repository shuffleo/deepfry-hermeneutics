function isNavigation(request) {
  const mode = request.headers.get("Sec-Fetch-Mode")
  return mode ? mode === "navigate" : /\btext\/html\b/i.test(request.headers.get("Accept") ?? "")
}

export default {
  async fetch(request, env) {
    // Existing files are served by Workers before this missing-route handler runs.
    const url = new URL(request.url)
    const isStaticPath = /^\/(?:assets|media|fonts)(?:\/|$)/.test(url.pathname)
    const canServeHtml = request.method === "GET" || request.method === "HEAD"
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
