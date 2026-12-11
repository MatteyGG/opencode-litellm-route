# LiteLLM Route for OpenCode

Shows which LiteLLM deployment handled the latest primary model request in
each OpenCode terminal session. It keeps your existing provider and routing
configuration in place.

![OpenCode shows the actual backup model in its existing prompt footer](docs/fallback.png)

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

The existing prompt footer shows the short name of the latest observed
deployment for the selected model in the current session. On fallback it uses
the `fallback:` prefix. The indicator stays out of shell mode. Route state is
in memory and belongs to the session, not to an individual message.

OpenCode 2.5.1 has no public per-message footer slot. Displaying the route under
each assistant response is tracked in [OpenCode #46268](https://github.com/anomalyco/opencode/issues/46268).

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
| Send a request through the primary deployment | The existing prompt footer shows the actual model on one line | OpenCode TUI on Linux | Terminal capture after sending a prompt |
| Receive a response served by a fallback | The prompt footer shows the actual model and `fallback`; no toast or separate line above the prompt appears | OpenCode TUI on Linux | Terminal capture of a fallback |
| Open another session or switch to shell input | The route is hidden and the normal controls remain available | OpenCode TUI on Linux | Terminal capture after switching |

The prompt-footer layout was verified in OpenCode 2.5.1 on Linux with a
synthetic streaming gateway that supplies LiteLLM's headers. Routing metadata
was previously verified through LiteLLM 1.113.1 against a live OpenRouter
deployment and against an isolated gateway with a forced HTTP 429 fallback.
