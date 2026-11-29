/*
 * Sky-Watcher motor-controller driver (MC006 Star Discovery and compatible boards).
 * Hardware-independent: the STM32 board code supplies a transport (USART in half-duplex
 * single-wire mode + DROP GPIO); host tests supply a simulated motor board.
 */
#ifndef SW_MOTOR_H
#define SW_MOTOR_H

#include "sw_proto.h"
#include "sw_rate.h"

typedef struct {
  void *ctx;
  /* Send n bytes. Return 0 on success, <0 on error. */
  int (*write)(void *ctx, const uint8_t *d, size_t n);
  /* Read up to cap bytes, waiting at most timeout_ms. Return bytes read (0 = timeout), <0 on error. */
  int (*read)(void *ctx, uint8_t *d, size_t cap, uint32_t timeout_ms);
  /* Drive the DROP (bus busy) line; may be NULL on boards without it. */
  void (*drop)(void *ctx, bool asserted);
  /* True on the alt-az single-wire bus: every byte we send is read back first. */
  bool echo;
} sw_transport_t;

typedef struct {
  const sw_transport_t *t;
  uint32_t timeout_ms;    /* per reply (INDI uses 300 ms) */
  unsigned retries;       /* extra attempts after timeout / garbage (INDI: 5) */
  unsigned max_polls;     /* status polls while waiting for a stop */
  uint32_t mc_version;    /* raw :e1 reply */
  sw_axis_params_t axis[2];
} sw_motor_t;

void sw_motor_defaults(sw_motor_t *m, const sw_transport_t *t);

/* Send one command and wait for its reply (with retries). */
sw_result_t sw_cmd(sw_motor_t *m, char cmd, char axis, const char *data, sw_reply_t *reply);

/* Read board version + per-axis CPR / timer / high-speed ratio, then :F3 (init done). */
sw_result_t sw_init(sw_motor_t *m);
sw_result_t sw_get_status(sw_motor_t *m, char axis, sw_status_t *st);
sw_result_t sw_get_position(sw_motor_t *m, char axis, int32_t *steps);
sw_result_t sw_set_position(sw_motor_t *m, char axis, int32_t steps);
/* Decelerating stop (K) or instant stop (L). Never blocked by anything. */
sw_result_t sw_stop(sw_motor_t *m, char axis, bool instant);
/* Poll :f until the axis reports not running (SW_TIMEOUT after max_polls). */
sw_result_t sw_wait_stopped(sw_motor_t *m, char axis);
/* Absolute GoTo in steps: stop if needed → :G goto mode/dir → :S target → :J start. */
sw_result_t sw_goto(sw_motor_t *m, char axis, int32_t target_steps);
/* Constant-rate motion (tracking / slewing), sign = direction. 0 stops the axis. */
sw_result_t sw_move_rate(sw_motor_t *m, char axis, double deg_per_s);

#endif
