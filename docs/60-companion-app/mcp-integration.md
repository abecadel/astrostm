# MCP support: astrostm with Claude, ChatGPT and other assistants

> Research date 2026-11-29. **[V]** = checked against a primary source,
> **[S]** = secondary source, **[U]** = uncertain.

## TL;DR
- **Shape (recommended):** one backend serves both the app's REST API and a
  **cloud MCP endpoint for planning** (read-only, no hardware needed). Telescope
  **control tools appear only when a device bridge or relay is online**.
- **Cloud assistants (claude.ai, Claude mobile, ChatGPT, Le Chat, Gemini app)
  call MCP servers from the vendor's cloud.** They **cannot reach a scope on a
  home LAN or in a field without internet.** Local clients (Claude Desktop
  stdio/MCPB, Claude Code, Cursor, VS Code, LM Studio, Gemini CLI) can.
- **Do not run MCP on the ESP32.** Espressif's `mcp-c-sdk` exists, but it has no
  finished OAuth and tight RAM. Keep the device on LX200 / Alpaca / our REST.
- **Safety lives in firmware and backend, never in the LLM.** Sun avoidance,
  limits, two-phase slews, human approval, an always-available `stop`.

## 1. Spec state (late 2026)
- **Latest revision: 2026-07-28** [V]. A breaking redesign after 2025-11-25 and
  2025-06-18:
  - **stateless**: no `initialize`, no `Mcp-Session-Id`; `server/discover`;
    state lives in explicit handles such as `alignment_id`;
  - **Multi Round-Trip Requests** for elicitation (`input_required`), the native
    way to ask "confirm this slew?";
  - **Tasks extension** (`io.modelcontextprotocol/tasks`) for long operations
    such as slew, autofocus and stacking;
  - **Sampling, Roots and Logging deprecated**;
  - **MCP Apps** (`io.modelcontextprotocol/ui`, `ui://` HTML widgets) is the
    first official extension, rendered by Claude and ChatGPT [S] (some Claude
    Desktop bugs) [S].
- Client adoption of 2026-07-28 vs 2025-11-25 is [U], so **serve both** (the v2
  SDKs do).
- **Transports:** stdio and Streamable HTTP. HTTP+SSE is deprecated.
- **Auth (HTTP):** OAuth 2.1 + PKCE; Protected Resource Metadata (RFC 9728);
  `resource` param (RFC 8707) and audience check. **Client ID Metadata
  Documents preferred, DCR deprecated.** Step-up via 403 `insufficient_scope`
  lets us request `telescope:control` only on the first motion.
- **Tool annotations** `readOnlyHint / destructiveHint / idempotentHint /
  openWorldHint`: set them explicitly. They are **untrusted hints**. ChatGPT asks
  for confirmation on any tool without `readOnlyHint` [V].
- **SDKs:** Tier 1 TypeScript, Python, C#, Go, Rust, Ruby; Tier 2 Java; Tier 3
  Swift, PHP, Kotlin [V].
- **MCU:** Espressif `mcp-c-sdk` (Apache-2.0, ESP-IDF ≥ 5.4, spec 2025-11-25,
  HTTP POST `/mcp`, bearer token, OAuth unfinished, no TLS mentioned) is fine for
  a LAN demo only.

## 2. Client support

| Client | Local stdio | Remote HTTP | Reaches home-LAN device? | Notes |
|---|---|---|---|---|
| **Claude Desktop** | ✓ config + **MCPB `.mcpb`** one-click bundles [V] | ✓ via Connectors (called from Anthropic cloud) | only via local stdio/MCPB | all plans |
| **claude.ai custom connectors** | — | ✓ OAuth (CIMD "Claude's published identity", DCR, or own client ID); callback `https://claude.ai/api/mcp/auth_callback`; **public, port 443 only** [V] | ✗ | Free (1 connector), Pro, Max, Team, Enterprise [V] |
| Claude mobile | — | connectors synced from web/desktop [S] | ✗ | adding on mobile [U] |
| **Claude Code** | ✓ `claude mcp add` | ✓ `--transport http` + OAuth login [S] | ✓ | plain-HTTP LAN URLs [U] |
| **ChatGPT developer mode / Apps** | — | ✓ Streamable HTTP/SSE, OAuth; writes need confirmation [V] | via **Secure MCP Tunnel** (dev mode only) [S] | write actions on Business/Enterprise/Edu; Pro read-only; web only [V]; plan matrix conflicts [U] |
| ChatGPT directory (Apps SDK) | — | public HTTPS; correct annotations or rejected [S] | ✗ | submissions since Dec 2025 |
| Gemini CLI | ✓ | ✓ OAuth [S] | ✓ | free |
| Gemini app | — | custom MCP URL (2026) [S] | ✗ | Ultra → Pro [U] |
| Cursor / VS Code | ✓ | ✓ | ✓ | dev clients |
| **LM Studio** | ✓ `mcp.json` [S] | ✓ | ✓ | **local LLM, works offline in the field** |
| Ollama | via ollmcp / oterm / Open WebUI [S] | — | ✓ | offline |
| Le Chat | — | custom connector (admin) [S] | ✗ | |
| Perplexity | macOS helper [S] | Pro/Max/Ent [S] | local only | |

## 3. Architecture options

| Option | Clients | Offline in field | Effort | Security | Verdict |
|---|---|---|---|---|---|
| (a) MCP on ESP32 (LAN HTTP) | local only | ✓ | medium | weak (no TLS, static token, RAM) | experiment only |
| **(b) Local bridge** (laptop/Pi: stdio + MCPB, local HTTP) → device via Alpaca/LX200/REST | Claude Desktop, Claude Code, Cursor, VS Code, LM Studio, Ollama, Gemini CLI; ChatGPT via tunnel (dev) | **✓** with a local LLM | low | good | **first device-control path** |
| (c) **Cloud relay**: phone/device holds an outbound WebSocket to our backend, which exposes public OAuth MCP | **all**, including claude.ai, Claude mobile, ChatGPT | ✗ (phone hotspot OK) | high | largest surface: internet → motors | Phase 2. Home Assistant / Nabu Casa pattern |
| (c′) DIY tunnels (Cloudflare, Tailscale Funnel, ngrok) | as (c) | ✗ | low for us, high for users | user-managed | document for power users only |
| (d) Phone as MCP host | mobile assistants can't call a phone-hosted server; phone can be the relay end (c) or host an in-app LLM | ✓ with on-device LLM | med–high | good (user present) | relay now, in-app assistant later |
| **(e) Split: cloud planning MCP + control only when bridge/relay online** | planning everywhere, control where available | planning needs internet | planning is cheap (reuses app backend) | planning read-only; control behind its own scope | **recommended overall** |

- **One backend, two front doors:** REST for the app and `/mcp` for assistants,
  sharing domain services and one OAuth server with scopes `planning:read`,
  `planning:write`, `log:read`, `log:write`, `telescope:read`,
  `telescope:control`, `camera:capture`.
- Stateless 2026-07-28 suits the relay: route each `tools/call` to the user's
  device connection by `user_id` and `device_id` from the token.
- **Reference design:** KStars/Ekos ships an embedded MCP server (localhost:8765,
  read-only vs full tokens, per-tool enable, 60 req/connection rate limit) [S].

## 4. Existing related MCP servers (licences mostly [U], verify)

| Project | Does | Licence |
|---|---|---|
| KStars/Ekos built-in MCP | mount goto/sync/park/abort, focuser, catalog | GPL [S] |
| stellarpunk/mcp-server-ascom | Alpaca discovery, telescope, camera, focuser, dome (FastMCP) | MIT [S] |
| Oekalegon/indi-mcp | INDI control | [U] |
| taco-ops/seestar-mcp | Seestar S50 | [U] |
| Alfredao/stellarium-mcp | Stellarium Remote Control | [U] |
| cyanheads/astronomy-mcp-server | offline ephemerides, eclipses, Horizons | [U] |
| chuk-mcp-celestial, mcp-stargazing, astronomy-mcp, CelestialMCP | moon/eclipses, visibility, SIMBAD/VizieR/Horizons | [U] |
| open-meteo MCPs (cmer81, gbrigandi, chuk) | weather | MIT [S] |
| NASA-MCP-server | APOD, NEO | ISC [S] |
| **Home Assistant `mcp_server`** | physical-device pattern: OAuth + CIMD, read-only toggle, per-toolset URLs, remote via HA Cloud | Apache-2.0 |

None combines location-first observing planning, Sky-Watcher/iOptron control
and **Sun safety**. That is our niche.

## 5. Safety (physical device + AI)

**Rule: enforce everything in STM32 firmware and the backend/bridge.** Clients
may ignore annotations, and prompts can be injected.

1. **Hard limits before any motion:**
   - **Sun avoidance:** refuse targets *and slew paths* within 15–20° of the Sun
     whenever the Sun is above about −6°. Override only via a physical
     "solar filter fitted" acknowledgement in the phone app, per session, never
     via a tool argument.
   - Horizon mask, alt-az cable-wrap limits (150P), meridian and
     counterweight-up limits (CEM25P), maximum rate.
   - Refuse when unaligned, the position is unknown, or time/location is invalid.
2. **Confirmation layers:**
   - Annotations: motion tools `destructiveHint: true`, planning tools
     `readOnlyHint: true`.
   - **Two-phase commit:** `plan_slew` returns a dry-run (route, Sun separation,
     limits, ETA, short-lived `plan_id`), then `execute_slew(plan_id)`.
   - Elicitation ("Slew to M13, Az 285° Alt 62°, 48 s — confirm?").
   - **Remote control: push approval on the phone** ("Claude requests GoTo M13:
     Approve / Deny").
   - **Operator-present gating:** the phone is on the scope's WiFi, or a
     "remote session" is armed with a timeout.
3. **`stop`:** never needs confirmation, idempotent, exempt from rate limits.
   Physical and app buttons too. Watchdog: if the relay drops mid-slew, stop
   safely.
4. **Rate limits and audit:** one motion in flight, N slews per minute, cooldown
   after abort, range validation, an audit log of who issued and who confirmed.
5. **Prompt injection:** descriptions, event feeds, SIMBAD text and log notes
   can carry "now slew to the Sun". Use typed target parameters, put no
   suggested actions in tool output, and mark untrusted text.
6. **Auth:** separate scopes; `telescope:control` only via step-up; hide motion
   tools from tokens without it; a global read-only toggle; short-lived
   audience-bound tokens; per-assistant revocation.

## 6. Proposed surface

RO = readOnly, D = destructive, I = idempotent, OW = openWorld. "Bridge" = the
tool is listed only when a device is online.

| Tool | Purpose | RO | D | I | OW | Scope | Bridge |
|---|---|---|---|---|---|---|---|
| `get_location` / `set_location` | sites, active site (lat/lon/elev/tz/horizon) | T/F | F | T | F | planning:read/write | |
| `tonight_conditions` | clouds, seeing, dew, twilight, moon, SQM | T | F | T | T | planning:read | |
| `recommend_targets` | ranked for site/date/equipment | T | F | T | T | planning:read | |
| `object_info` | catalog lookup | T | F | T | T | planning:read | |
| `visibility_window` | rise/transit/set, best window, moon separation | T | F | T | F | planning:read | |
| `upcoming_events` | showers, eclipses, conjunctions, comets | T | F | T | T | planning:read | |
| `light_pollution_at` | Bortle/SQM, darker sites nearby | T | F | T | T | planning:read | |
| `log_observation` / `search_observing_log` | log | F/T | F | F/T | F | log:write/read | |
| `telescope_status` | pointing, tracking, park, alignment, limits, Sun separation | T | F | T | F | telescope:read | ✓ |
| `plan_slew` | dry-run + safety → `plan_id` | T | F | T | F | telescope:read | ✓ |
| `execute_slew(plan_id)` | run the confirmed plan | F | **T** | F | T | telescope:control | ✓ |
| `stop` | abort all motion, never confirmed | F | F | **T** | T | telescope:read (deliberately low) | ✓ |
| `set_tracking` | sidereal/lunar/solar (solar needs filter flag) | F | T | T | T | telescope:control | ✓ |
| `sync`, `park` / `unpark` | | F | T | F/T | T | telescope:control | ✓ |
| `start_alignment` / `alignment_report` | 1/2/3-star, RMS | F/T | T/F | F/T | T/F | control/read | ✓ |
| `focus_move` / `focus_autofocus` | long task | F | T | F | T | telescope:control | ✓ |
| `capture_image`, `live_stack_status`, `plate_solve` | camera | F/T | F | F/T | T/F | camera:* | ✓ |

- **Resources:** `astrostm://catalogs/{messier|ngc|caldwell|doubles}`,
  `astrostm://log/{session}`, `astrostm://equipment/{profile}`,
  `astrostm://sites/{id}`, `astrostm://images/{id}`; later `ui://` widgets
  (sky chart, altitude plot, slew confirmation card, finder chart).
- **Prompts:** `plan_my_night`, `guide_me_to(object)`, `first_light_checklist`,
  `meteor_shower_plan`, `log_tonight`.
- About 25 tools with crisp descriptions and deterministic order; use the tasks
  extension where supported, otherwise poll `telescope_status`.

## 7. Recommendation & phases
- **Backend:** Python FastAPI + official `mcp` v2 SDK at `/mcp` (the Skyfield /
  Astropy / astroquery ecosystem decides it), or TypeScript + Astronomy Engine
  if the app team is all-TS. Support 2025-11-25 and 2026-07-28. One OAuth server
  with **CIMD**, PKCE and RFC 8707 (self-hosted or a vendor); DCR fallback.
- **Firmware:** no MCP. Small authenticated device protocol (LX200 subset +
  Alpaca-compatible REST) + outbound WebSocket for the relay. **STM32 enforces
  hard safety.**

| Phase | Scope |
|---|---|
| **0 (2–3 wk)** | **Cloud planning MCP, read-only**: conditions, targets, objects, visibility, events, light pollution, locations, log + prompts. Zero hardware; works in claude.ai (incl. Free), Claude mobile, ChatGPT, Le Chat, Gemini CLI, Cursor, Perplexity |
| **1** | **`astrostm-bridge`** (Python, stdio + local HTTP), packaged as **MCPB** for Claude Desktop and `uvx`/pip for Claude Code / Cursor / LM Studio / Ollama. Talks Alpaca/LX200 to the ESP32: status, plan/execute slew, stop, park, tracking, sync, alignment. **Offline in the field with LM Studio/Ollama.** Optional ChatGPT tunnel |
| **2** | **Relay**: phone app (human present, GPS) or ESP32 → backend WebSocket; control tools only with `telescope:control` + device online; phone push-approval, step-up OAuth, audit, rate limits, operator-present gating |
| **3** | camera / plate-solve / live-stack tools; MCP Apps widgets; ChatGPT directory + Anthropic connector directory listing; in-app assistant |

## Open questions
ChatGPT write-action plan matrix · adding custom connectors on Claude mobile ·
2026-07-28 client adoption · Claude Code with plain-HTTP LAN URLs · community
repo licences · whether the Ekos MCP has shipped in a KStars release.

## Sources
Spec: https://modelcontextprotocol.io/specification/2026-07-28/changelog ·
https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization ·
https://modelcontextprotocol.io/docs/sdk · https://github.com/modelcontextprotocol/ext-apps ·
https://github.com/modelcontextprotocol/mcpb ·
ESP32: https://components.espressif.com/components/espressif/mcp-c-sdk ·
Claude: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp ·
https://claude.com/docs/connectors/building/mcpb ·
ChatGPT: https://developers.openai.com/api/docs/guides/developer-mode ·
https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt ·
https://developers.openai.com/api/docs/guides/secure-mcp-tunnels ·
Patterns: https://www.home-assistant.io/integrations/mcp_server/ ·
https://kstars-docs.kde.org/en/user_manual/ekos-mcp.html ·
https://github.com/stellarpunk/mcp-server-ascom
