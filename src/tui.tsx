import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { createEffect, createSignal, onCleanup, Show } from "solid-js"
import { RouteRpc, type Route } from "./rpc"

const label = (route: Route) => route.upstream?.split("/").at(-1) ?? route.deploymentID.slice(0, 8)

function RouteStatus(props: { sessionID: string }) {
  const context = usePlugin()
  const [latest, setLatest] = createSignal<Route>()
  const matchesSelection = (route: Route) => {
    const selected = context.ui.model.current()
    return selected?.providerID === route.providerID && selected.modelID === route.alias
  }
  const visibleRoute = () => {
    const route = latest()
    return route?.sessionID === props.sessionID && matchesSelection(route) ? route : undefined
  }

  createEffect(() => {
    const sessionID = props.sessionID
    const rpc = context.client.rpc(RouteRpc)
    setLatest(undefined)
    let received = false
    let active = true
    const stop = rpc.events.on("observed", ({ data }) => {
      const route = data as Route
      if (route.sessionID !== sessionID) return
      received = true
      setLatest(route)
    })
    void rpc.latest({ sessionID }).then((result) => {
      if (active && !received) setLatest((result as { route?: Route }).route)
    }).catch(() => {})
    onCleanup(() => {
      active = false
      stop()
    })
  })

  return (
    <Show when={visibleRoute()}>
      {(route) => (
        <text fg={context.theme.text.muted} flexShrink={1} minWidth={0} maxWidth={32} wrapMode="none" truncate>
          {route().fallbacks ? "fallback: " : "→ "}{label(route())}
        </text>
      )}
    </Show>
  )
}

export default Plugin.define({
  id: "litellm-route",
  setup(context) {
    return context.ui.slot({
      append: "prompt.footer.status",
      render: (props) => (
        <Show when={props.mode === "normal" && props.sessionID} keyed>
          {(sessionID) => <RouteStatus sessionID={sessionID} />}
        </Show>
      ),
    })
  },
})
