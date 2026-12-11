import { Rpc } from "@opencode/plugin/rpc"

export type Route = {
  sessionID: string
  providerID: string
  alias: string
  deploymentID: string
  upstream?: string
  fallbacks?: number
}

const routeSchema = {
  type: "object",
  properties: {
    sessionID: { type: "string" },
    providerID: { type: "string" },
    alias: { type: "string" },
    deploymentID: { type: "string" },
    upstream: { type: "string" },
    fallbacks: { type: "integer", minimum: 0 },
  },
  required: ["sessionID", "providerID", "alias", "deploymentID"],
  additionalProperties: false,
} as const

export const RouteRpc = Rpc.define({
  id: "litellm-route",
  methods: {
    latest: {
      input: {
        type: "object",
        properties: { sessionID: { type: "string" } },
        required: ["sessionID"],
      },
      output: {
        type: "object",
        properties: { route: routeSchema },
        additionalProperties: false,
      },
    },
  },
  events: {
    observed: { schema: routeSchema },
  },
})
