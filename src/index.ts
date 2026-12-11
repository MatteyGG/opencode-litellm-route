import { Plugin } from "@opencode/plugin"
import { RouteRpc, type Route } from "./rpc"

async function lookupUpstream(url: URL, request: Request, deploymentID: string) {
  const authorization = request.headers.get("authorization")
  try {
    const response = await fetch(url, {
      headers: authorization ? { authorization } : {},
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(1200)]),
    })
    if (!response.ok) {
      await response.body?.cancel()
      return
    }
    const catalog = (await response.json()) as {
      data?: Array<{ model_info?: { id?: string }; litellm_params?: { model?: string } }>
    }
    const model = catalog.data?.find((row) => row.model_info?.id === deploymentID)?.litellm_params?.model
    return typeof model === "string" ? model : undefined
  } catch {
    // The catalog is optional. Keep the observed deployment ID even if it is inaccessible.
    return undefined
  }
}

export default Plugin.define({
  id: "litellm-route",
  async setup(ctx) {
    const { baseURL, providerID } = ctx.options
    if (typeof baseURL !== "string" || typeof providerID !== "string" || !providerID) {
      throw new Error("LiteLLM Route requires baseURL and providerID plugin options")
    }

    const gateway = new URL(baseURL)
    if (!["http:", "https:"].includes(gateway.protocol) || gateway.username || gateway.password ||
        gateway.search || gateway.hash) {
      throw new Error("LiteLLM Route baseURL must be an HTTP(S) URL without credentials, query or fragment")
    }
    gateway.pathname = gateway.pathname.replace(/\/+$/, "") + "/"
    const modelInfo = new URL("model/info", gateway)
    const endpoints = new Set(["chat/completions", "responses"].map((path) => new URL(path, gateway).href))
    const recent = new Map<string, Route>()

    const rpc = await ctx.rpc.register(RouteRpc, {
      latest: async (input) => {
        const route = recent.get((input as { sessionID: string }).sessionID)
        return route ? { route } : {}
      },
    })

    await ctx.session.hook("http.response", async (event) => {
      if (event.kind !== "primary" || !event.response.ok) return
      const url = new URL(event.request.url)
      url.search = ""
      if (!endpoints.has(url.href)) return

      const deploymentID = event.response.headers.get("x-litellm-model-id")
      if (!deploymentID) return
      const count = event.response.headers.get("x-litellm-attempted-fallbacks")
      const fallbacks = count !== null && /^\d+$/.test(count) ? Number(count) : undefined
      const upstream = await lookupUpstream(modelInfo, event.request, deploymentID)
      const route: Route = {
        sessionID: event.sessionID,
        providerID,
        alias: event.model.id,
        deploymentID,
        ...(upstream ? { upstream } : {}),
        ...(Number.isSafeInteger(fallbacks) ? { fallbacks } : {}),
      }
      recent.delete(route.sessionID)
      recent.set(route.sessionID, route)
      if (recent.size > 512) recent.delete(recent.keys().next().value!)
      try {
        await rpc.events.emit("observed", route)
      } catch {
        // A telemetry failure must not break the model request.
      }
    }, { providerID })
  },
})
