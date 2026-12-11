# LiteLLM Route for OpenCode

Shows the actual LiteLLM model for the last successfully completed turn in
each OpenCode terminal session. It keeps your existing provider and routing
configuration in place.

![OpenCode shows an observed DeepSeek to Flint transition in the last turn](docs/fallback.png)

## Install

Requires OpenCode **2.5.1** and an existing OpenAI-compatible LiteLLM provider.
Clone and install dependencies:

```sh
git clone https://github.com/MatteyGG/opencode-litellm-route.git
cd opencode-litellm-route
npm ci --legacy-peer-deps
```

Then add a plugin entry to your project or global `opencode.jsonc` (merge it
into your existing `plugins` array):

```jsonc
{
  "plugins": [
    {
      "package": "/absolute/path/to/opencode-litellm-route",
      "options": {
        "providerID": "free-router",
        "baseURL": "http://127.0.0.1:4000/v1"
      }
    }
  ]
}
```

Use the same provider ID and base URL as your OpenCode provider. The plugin
uses the request's authorization header to read `/v1/model/info` on that same
gateway. If the key lacks access, the widget shows a short deployment ID.
No separate credential is configured in the plugin. The plugin observes
successful HTTP response headers without reading the bodies.

The line above the composer updates when OpenCode completes a turn. It shows
the agent and the final observed model in that turn. An arrow shows the most
recent change between two observed models in the **same** turn; a fallback
reported without an observed source model is labeled `(fallback)` without
an arrow. A fallback notification remains available when fallback begins or
its destination changes. Failed and interrupted turns leave the previous
completed indicator in place. Route state is kept in memory per session.

Displaying the route under each assistant response requires a per-message
footer slot in OpenCode. That slot is tracked in
[OpenCode #46268](https://github.com/anomalyco/opencode/issues/46268).

The plugin uses LiteLLM's `x-litellm-model-id` and
`x-litellm-attempted-fallbacks` response headers. If your reverse proxy strips
them, it cannot identify the deployment or tell whether fallback occurred.

## Development

```sh
npm ci --legacy-peer-deps
npm run check
```

## Acceptance scenarios

| Action | Expected visible result | Platform | Evidence |
| --- | --- | --- | --- |
| Complete a turn through the primary deployment | A compact line above the composer shows the agent and actual model | OpenCode TUI on Linux | Terminal capture after a completed turn |
| Complete a turn served by a fallback | The indicator marks fallback without guessing the model that failed | OpenCode TUI on Linux | Terminal capture of a fallback |
| Complete a tool-using turn served by two observed deployments | The indicator shows the latest observed transition within that turn | OpenCode TUI on Linux | Terminal capture after the final response |
| Open another session | The previous session's route is not displayed | OpenCode TUI on Linux | Terminal capture after opening a fresh session |

Verified in OpenCode 2.5.1 on Linux with a synthetic streaming gateway: the
indicator kept the previous value during streaming, showed a fallback with
no arrow when only the destination was known, displayed both models after a
two-step turn with a tool call, and cleared in a new session. The response
headers were also verified separately with LiteLLM 1.113.1 using OpenRouter
and an isolated gateway with a forced HTTP 429 fallback.
