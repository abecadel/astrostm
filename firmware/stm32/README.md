# STM32 box firmware (not started)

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
