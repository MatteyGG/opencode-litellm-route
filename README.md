# LiteLLM Route for OpenCode

Shows which LiteLLM deployment handled the latest primary model request in
each OpenCode terminal session. It keeps your existing provider and routing
configuration in place.

![OpenCode shows the selected alias, backup deployment, and fallback notification](docs/fallback.png)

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
gateway. If the key lacks access, the widget shows the deployment ID instead.
No separate credential is configured in the plugin. The plugin observes
successful HTTP responses without reading their bodies. A route observed at
response headers does not imply that the entire stream completed.

The line above the composer shows the latest observed route for the selected
model in that session. A fallback notification appears when the gateway
reports a fallback to a different deployment, or when the latest response
starts using fallback. Repeated fallback responses to the same deployment do
not repeat the notification. Route state is in memory.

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
| Send a request through the primary deployment | The composer shows the alias and actual deployment name | OpenCode TUI on Linux | Terminal capture after sending a prompt |
| Send a request through the same alias when primary fails | The composer shows the replacement and fallback count; the active session receives a toast | OpenCode TUI on Linux | Terminal capture of fallback and gateway request sequence |
| Open another session | The previous session's route is not displayed | OpenCode TUI on Linux | Terminal capture after opening a fresh session |

Verified on OpenCode 2.5.1 and LiteLLM 1.113.1 with an isolated gateway and
synthetic upstreams. The forced fallback returned HTTP 429 from the primary,
then HTTP 200 from the backup. The route and notification were visible in
the TUI. A separate live streaming request through LiteLLM and OpenRouter
also displayed the actual upstream.
