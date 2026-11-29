# 0003 — Testing policy: 100 % coverage + end-to-end tests

- Status: accepted (required by user)
- Date: 2026-11-29

## Decision
1. **Unit tests with a hard 100 % coverage gate** (statements, branches,
   functions, lines) for all TypeScript in `packages/*/src` and `app/src`.
   Enforced by `vitest.config.ts` (`thresholds: { 100: true }`); CI fails below it.
   - DOM / device code is tested in jsdom against fakes of Web Bluetooth,
     WebUSB, Web Serial, WebSocket, getUserMedia, canvas.
   - No `/* istanbul ignore */` / `c8 ignore` escapes. If code can't be reached,
     delete it; if it's hard to reach, restructure it (inject timing, split
     pure helpers, expose page objects).
2. **End-to-end tests are required** for every user-facing feature
   (`e2e/`, Playwright, desktop Chrome **and** Pixel 7 mobile emulation):
   - real built site (`vite build` + `vite preview`);
   - real network where possible: WebSocket echo server, the firmware's real
     `relay.html` served from a second origin;
   - Chromium fake camera for camera features;
   - browser-side echo fakes for Bluetooth / USB / Serial (no hardware in CI).
   - **E2E coverage is measured and gated too.** The e2e build is
     Istanbul-instrumented (`ASTROSTM_E2E_COVERAGE=1`; the production build is not),
     every test collects counters from each page it visits (pages it navigated
     away from are stashed on `pagehide`), and `e2e/coverage-teardown.ts` fails the
     run below the floors in `e2e/coverage.ts`. Floors sit just below the measured
     level and may only be raised. (V8 coverage was tried first, but merging it across
     tests dropped data, because V8 reports different function lists per page load.)
   - Error paths are exercised end-to-end with scripted misbehaving devices
     (mute, noisy/corrupt frames, minimal BLE MTU, denied camera, no manual
     controls, denied clipboard, spoofed relay messages).
3. **Firmware ↔ app sync tests**: shared constants (BLE UUIDs, embedded
   relay page) are asserted by tests so they can't drift.
4. **Firmware (C):** drivers and protocol code compile on the host and get
   **host-side unit tests with a 100 % line + branch gate** (`make -C firmware/stm32
   coverage`, gcovr) plus an **ASan/UBSan** run, and HIL smoke tests on real hardware
   when available. Mount protocols are tested against simulated controllers with
   fault injection. Hardware abstraction (HAL calls) sits behind thin interfaces
   so it can be faked.
5. Pages deploys only after coverage + e2e pass.

## Commands
```bash
npm run coverage   # unit tests + 100 % gate (HTML report in coverage/)
npm run e2e        # Playwright + e2e coverage gate (report in coverage-e2e/)
npm run typecheck
```

## Consequences
- Bugs already caught by this policy while introducing it: Web Serial reader
  spun forever on stream end; capability table overflowed phone screens and
  hijacked taps (found by the mobile e2e project).
- Slightly more structure in page code (init functions returning page objects,
  injectable timings).
