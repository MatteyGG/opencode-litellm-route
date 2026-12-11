import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { createEffect, createSignal, onCleanup, Show } from "solid-js"
import { RouteRpc, type Route } from "./rpc"

const label = (route: Route) => route.upstream ?? `deployment ${route.deploymentID}`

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
      const previous = latest()
      setLatest(route)
      const current = context.ui.router.current()
      if (current.type !== "session" || current.sessionID !== sessionID || !matchesSelection(route)) return
      if (route.fallbacks && (route.deploymentID !== previous?.deploymentID || !previous.fallbacks)) {
        const from = previous?.alias === route.alias && previous.deploymentID !== route.deploymentID
          ? label(previous)
          : route.alias
        context.ui.toast.show({ title: "LiteLLM fallback", message: `${from} → ${label(route)}`, variant: "warning" })
      }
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
        <text fg={context.theme.text.base}>
          LiteLLM: {route().alias} → {label(route())}{route().fallbacks ? ` · fallback ×${route().fallbacks}` : ""}
        </text>
      )}
    </Show>
  )
}

export default Plugin.define({
  id: "litellm-route",
  setup(context) {
    return context.ui.slot({
      append: "session.composer.top",
      render: (props) => <RouteStatus sessionID={props.sessionID} />,
    })
  },
})
