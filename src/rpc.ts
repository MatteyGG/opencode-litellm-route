import { Rpc } from "@opencode/plugin/rpc"

export type Deployment = {
  deploymentID: string
  upstream?: string
}

export type Route = {
  agent: string
  deployment: Deployment
  previous?: Deployment
  fallback: boolean
}

export type LatestRoute = {
  sessionID: string
  route?: Route
}

const deploymentSchema = {
  type: "object",
  properties: {
    deploymentID: { type: "string" },
    upstream: { type: "string" },
  },
  required: ["deploymentID"],
  additionalProperties: false,
} as const

const routeSchema = {
  type: "object",
  properties: {
    agent: { type: "string" },
    deployment: deploymentSchema,
    previous: deploymentSchema,
    fallback: { type: "boolean" },
  },
  required: ["agent", "deployment", "fallback"],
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
    completed: {
      schema: {
        type: "object",
        properties: { sessionID: { type: "string" }, route: routeSchema },
        required: ["sessionID"],
        additionalProperties: false,
      },
    },
  },
})
