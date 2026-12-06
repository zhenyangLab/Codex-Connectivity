# macOS launcher

Use the confirmed HTTP/mixed endpoint. The example port below is illustrative.

```bash
bash "<skill-dir>/scripts/install-codex-proxy-shortcut.sh" \
  --proxy-host 127.0.0.1 --proxy-port 7897 --dry-run
bash "<skill-dir>/scripts/install-codex-proxy-shortcut.sh" \
  --proxy-host 127.0.0.1 --proxy-port 7897
```

The installer checks `/Applications` and `~/Applications` for `Codex.app` and `ChatGPT.app`. If both exist, ask which app is intended and pass an absolute `--app-path`. It reads the bundle's `CFBundleExecutable`; it does not assume the internal binary is named Codex. Standard Apple Silicon and Intel macOS use the same script; the app itself must support the host hardware.

Output: `~/Desktop/Codex-HTTP-Proxy-<port>.command`. Use `--shortcut-directory` for a custom absolute Desktop path. `--skip-proxy-check` allows offline file generation but the generated launcher always checks the listener before starting. `--allow-non-loopback-proxy` requires explicit user approval.

The installer uses macOS Bash 3.2, PlistBuddy and nc; no Homebrew, Python or administrator access is needed. The launcher quotes embedded values, pins the inspected `CODEX_HOME` (default `~/.codex`), and directly executes the current bundle executable with process-local uppercase/lowercase HTTP, HTTPS, WS, WSS, ALL and NO proxy variables plus Chromium proxy flags. It does not use `open -a`, which may reuse a running process, or `launchctl setenv`, which changes the login session environment.

A normal app update at the same bundle path is supported by rereading bundle metadata on every launch. If the app is moved/renamed, rerun with the new `--app-path`. This is a terminal `.command` shortcut, not a repackaged or resigned application. Terminal may remain visible while the app runs.

The installer never edits `config.toml`. Legacy `codex_proxy_http` markers stop installation with no writes; inspect and back up config before a separate focused repair. Preserve a deliberately selected unrelated custom provider.

Verify `/bin/bash -n` on the generated launcher, owner executable permissions, intended proxy URI and original `CODEX_HOME`. Installation does not launch the app. Finish active tasks, Quit / ⌘Q, then double-click the new launcher. Existing processes must exit before proxy inheritance can take effect.

The launcher sets `NODE_USE_ENV_PROXY=1` for Node-based desktop transports that opt into HTTP proxy handling. Only loopback addresses and localhost are on the proxy bypass list. Restart through the launcher after updating it.

Verify a fresh model turn and the actual remote connection separately. A successful HTTPS probe, or a desktop that can receive remote connections, does not verify that the same desktop can connect to a different computer. A WebSocket client that creates its own socket can still bypass the HTTP proxy. If desktop logs show a successful credential refresh followed by a WebSocket handshake timeout, inspect that client's socket route and the logged handshake error. Enforcing proxy use for all external connections requires per-app traffic interception and a policy that blocks traffic it cannot proxy.

The installer also places `Codex-Connectivity-node-websocket-proxy.cjs` beside the launcher and loads it through process-local `NODE_OPTIONS`. For external Node WebSocket Upgrade requests that provide a custom `createConnection` callback but no Agent, the helper adds an explicit `http.Agent` or `https.Agent` configured from the confirmed environment proxy. Loopback WebSockets remain direct. The helper does not modify or re-sign the desktop app. The launcher also sets `NODE_USE_ENV_PROXY=1` for other Node transports.

Proxy behavior can still vary by app version and transport. A generated launcher is not proof of successful model/Remote Control traffic. Verify a new turn and relevant logs after restart; if failures remain, diagnose that version and the selected network policy.
Official app documentation: [OpenAI desktop app](https://developers.openai.com/codex/app).

## Route sockets that bypass the launcher

On macOS, an optional [ProxyBridge profile for port 12450](macos-chatgpt-12450.pbprofile) matches the desktop bundle, known Codex helpers, and the God launcher. It routes matching external TCP through the local HTTP proxy and blocks matching UDP, which an HTTP CONNECT proxy cannot carry. The profile leaves local loopback traffic available and keeps ProxyBridge's DNS interception off. The system resolver may still resolve names separately. If your HTTP proxy uses another port, edit the profile's proxy port before importing it.

1. Install [ProxyBridge for macOS](https://proxybridge.interceptsuite.com/docs/installation-macos/) and approve its network extension in macOS.
2. In ProxyBridge, use **Profile → Import Profile** to load the file. Keep the profile active and the network extension running while using ChatGPT. Review the process list for any app installed under a different path or helper not already covered.
3. Quit ChatGPT and reopen through your proxy launcher. Attempt the Windows connection again. Verify the remote host reaches **Connected** in the desktop logs and inspect ProxyBridge's Connections tab for the matching TCP flows. Check for new direct external connections and confirm matching UDP is blocked.

ProxyBridge applies these rules to new, matched connections while its network extension and this profile are active. Quitting ProxyBridge or switching off the profile removes this enforcement. The launcher continues to provide app-level proxy settings.
