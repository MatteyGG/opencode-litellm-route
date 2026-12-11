import { Plugin, usePlugin } from "@opencode/plugin/tui"
import { createEffect, createSignal, onCleanup, Show } from "solid-js"
import { RouteRpc, type Deployment, type LatestRoute, type Route } from "./rpc"

function label(deployment: Deployment) {
  const model = deployment.upstream?.split("/").at(-1)?.replace(/:free$/, "")
  return model ?? `deployment ${deployment.deploymentID.slice(0, 8)}`
}

function RouteStatus(props: { sessionID: string }) {
  const context = usePlugin()
  const [latest, setLatest] = createSignal<LatestRoute>()
  const visibleRoute = () => latest()?.sessionID === props.sessionID ? latest()?.route : undefined

  createEffect(() => {
    const sessionID = props.sessionID
    const rpc = context.client.rpc(RouteRpc)
    setLatest(undefined)
    let received = false
    let active = true
    const stop = rpc.events.on("completed", ({ data }) => {
      const update = data as LatestRoute
      if (update.sessionID !== sessionID) return
      received = true
      const previous = latest()?.route
      const route = update.route
      setLatest(update)
      const current = context.ui.router.current()
      if (!route?.fallback || current.type !== "session" || current.sessionID !== sessionID) return
      if (!previous?.fallback || route.deployment.deploymentID !== previous.deployment.deploymentID) {
        context.ui.toast.show({ title: "LiteLLM fallback", message: label(route.deployment), variant: "warning" })
      }
    })
    void rpc.latest({ sessionID }).then((result) => {
      if (active && !received) setLatest({ sessionID, route: (result as { route?: Route }).route })
    }).catch(() => {})
    onCleanup(() => {
      active = false
      stop()
    })
  })

  return (
    <Show when={visibleRoute()}>
      {(route) => {
        const agent = () => route().agent.replace(/^./, (first) => first.toUpperCase())
        const models = () => {
          const { previous, deployment } = route()
          return previous ? `${label(previous)} → ${label(deployment)}` : label(deployment)
        }
        return (
          <text fg={context.theme.text.muted} height={1} wrapMode="none" truncate>
            Last turn · {agent()} · {models()}{route().fallback ? " (fallback)" : ""}
          </text>
        )
      }}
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
