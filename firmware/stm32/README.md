# STM32 box firmware

## Status
- ✅ `drivers/skywatcher/` — portable C driver for the Sky-Watcher motor-controller
  protocol (codec, rate maths, command layer over an injected transport: single-wire
  echo handling, DROP line, retries, stop-before-mode-change, GoTo, rate moves,
  emergency stop). Tested on the host against a **simulated MC006 board** with fault
  injection (lost/garbage replies, echo mismatch, transport errors, byte-trickle).
- ⏳ STM32Cube project, USART half-duplex transport, USB (TinyUSB), ESP32 link — needs the board.

```bash
make test       # build + run host tests
make coverage   # 100 % line + branch gate (gcovr), HTML in build/host/coverage.html
make sanitize   # ASan + UBSan run
```

> CPR / timer values in the simulator are placeholders; replace with the real MC006
> replies (`:a1 :a2 :b1 :g1`) recorded during M0.

## Plan

Planned per [ADR 0002](../../docs/90-decisions/0002-project-choices.md):
**C + STM32Cube HAL + FreeRTOS + TinyUSB**, first board **WeAct Black Pill
STM32F411CEU6** (or a WeAct STM32G474 core board).

Milestone M1 scope ([plan](../../docs/00-overview/plan.md#m1--it-talks-to-the-discovery--34-weeks)):
- USB composite: CDC-ACM + vendor (WebUSB BOS + MS OS 2.0), landing page = Pages URL
- `drivers/skywatcher_motor`: USART single-wire half-duplex (HDSEL) + DROP GPIO,
  `:e1 :a1 :b1 :g1 :j1 :f1 :G :S :H :J :K :L :I`, echo discard, retries
- Link: frames from `packages/protocol` (COBS + CRC-16/CCITT-FALSE, same layout)
- UART link to ESP32-C3 (BLE/Wi-Fi), safety: stop always honoured, motion watchdog

Blocked on: the M0 bench kit and measuring the Discovery's RJ-12 port
([verification procedure](../../docs/10-hardware/connection-guide.md#verification-procedure-do-this-first)).
