#include "sw_motor.h"

#include <string.h>

void sw_motor_defaults(sw_motor_t *m, const sw_transport_t *t) {
  memset(m, 0, sizeof *m);
  m->t = t;
  m->timeout_ms = 300;
  m->retries = 5;
  m->max_polls = 200;
}

static const sw_axis_params_t *params(const sw_motor_t *m, char axis) {
  return &m->axis[axis == SW_AXIS_ALT ? 1 : 0];
}

/* One attempt: DROP, write, consume echo, read until a full reply. */
static sw_result_t attempt(sw_motor_t *m, const char *cmd, size_t n, sw_reply_t *reply) {
  const sw_transport_t *t = m->t;
  char buf[2 * SW_MAX_CMD];
  size_t have = 0;
  sw_result_t res = SW_TIMEOUT;
  if (t->drop) t->drop(t->ctx, true);
  if (t->write(t->ctx, (const uint8_t *)cmd, n) < 0) {
    res = SW_BUS_ERROR;
    goto out;
  }
  if (t->echo) {
    while (have < n) {
      int got = t->read(t->ctx, (uint8_t *)buf + have, n - have, m->timeout_ms);
      if (got <= 0) { res = got < 0 ? SW_BUS_ERROR : SW_TIMEOUT; goto out; }
      have += (size_t)got;
    }
    if (memcmp(buf, cmd, n) != 0) { res = SW_BUS_ERROR; goto out; }
    have = 0;
  }
  for (;;) {
    int got = t->read(t->ctx, (uint8_t *)buf + have, sizeof buf - have, m->timeout_ms);
    if (got <= 0) { res = got < 0 ? SW_BUS_ERROR : SW_TIMEOUT; goto out; }
    have += (size_t)got;
    size_t used = 0;
    res = sw_parse_reply(buf, have, reply, &used);
    if (res != SW_INCOMPLETE) goto out;
  }
out:
  if (t->drop) t->drop(t->ctx, false);
  return res;
}

sw_result_t sw_cmd(sw_motor_t *m, char cmd, char axis, const char *data, sw_reply_t *reply) {
  char out[SW_MAX_CMD + 1];
  size_t n = sw_build(out, sizeof out, cmd, axis, data);
  if (n == 0) return SW_BAD_ARG;
  sw_reply_t scratch;
  if (!reply) reply = &scratch;
  sw_result_t res = SW_TIMEOUT;
  for (unsigned i = 0; i <= m->retries; i++) {
    res = attempt(m, out, n, reply);
    /* Retry only transient failures; a clear '!' answer or a bus error is final. */
    if (res != SW_TIMEOUT && res != SW_MALFORMED) break;
  }
  return res;
}

static sw_result_t query_u32(sw_motor_t *m, char cmd, char axis, uint32_t *v) {
  sw_reply_t r;
  sw_result_t res = sw_cmd(m, cmd, axis, NULL, &r);
  if (res != SW_OK) return res;
  return sw_hex_decode(r.data, r.data_len, v) ? SW_OK : SW_MALFORMED;
}

sw_result_t sw_init(sw_motor_t *m) {
  sw_result_t res = query_u32(m, 'e', SW_AXIS_AZ, &m->mc_version);
  for (int i = 0; i < 2 && res == SW_OK; i++) {
    char axis = (char)('1' + i);
    sw_axis_params_t *p = &m->axis[i];
    res = query_u32(m, 'a', axis, &p->cpr);
    if (res == SW_OK) res = query_u32(m, 'b', SW_AXIS_AZ, &p->tmr_freq);
    if (res == SW_OK) res = query_u32(m, 'g', axis, &p->high_ratio);
  }
  if (res == SW_OK) res = sw_cmd(m, 'F', SW_AXIS_BOTH, NULL, NULL);
  return res;
}

sw_result_t sw_get_status(sw_motor_t *m, char axis, sw_status_t *st) {
  sw_reply_t r;
  sw_result_t res = sw_cmd(m, 'f', axis, NULL, &r);
  if (res != SW_OK) return res;
  return sw_status_decode(r.data, r.data_len, st) ? SW_OK : SW_MALFORMED;
}

sw_result_t sw_get_position(sw_motor_t *m, char axis, int32_t *steps) {
  uint32_t raw = 0;
  sw_result_t res = query_u32(m, 'j', axis, &raw);
  if (res == SW_OK) *steps = sw_pos_from_raw(raw);
  return res;
}

static sw_result_t cmd_u24(sw_motor_t *m, char cmd, char axis, uint32_t v) {
  char data[SW_MAX_DATA + 1];
  data[sw_hex_encode(v, 3, data)] = '\0';
  return sw_cmd(m, cmd, axis, data, NULL);
}

sw_result_t sw_set_position(sw_motor_t *m, char axis, int32_t steps) {
  return cmd_u24(m, 'E', axis, sw_pos_to_raw(steps));
}

sw_result_t sw_stop(sw_motor_t *m, char axis, bool instant) {
  return sw_cmd(m, instant ? 'L' : 'K', axis, NULL, NULL);
}

sw_result_t sw_wait_stopped(sw_motor_t *m, char axis) {
  for (unsigned i = 0; i < m->max_polls; i++) {
    sw_status_t st;
    sw_result_t res = sw_get_status(m, axis, &st);
    if (res != SW_OK) return res;
    if (!st.running) return SW_OK;
  }
  return SW_TIMEOUT;
}

/* Stop the axis if it is moving (mode changes require a stopped motor, else '!2'). */
static sw_result_t ensure_stopped(sw_motor_t *m, char axis) {
  sw_status_t st;
  sw_result_t res = sw_get_status(m, axis, &st);
  if (res != SW_OK || !st.running) return res;
  res = sw_stop(m, axis, false);
  return res == SW_OK ? sw_wait_stopped(m, axis) : res;
}

sw_result_t sw_goto(sw_motor_t *m, char axis, int32_t target_steps) {
  if (axis != SW_AXIS_AZ && axis != SW_AXIS_ALT) return SW_BAD_ARG;
  int32_t now = 0;
  sw_result_t res = ensure_stopped(m, axis);
  if (res == SW_OK) res = sw_get_position(m, axis, &now);
  if (res != SW_OK) return res;
  /* Mode digit '0' = high-speed goto; direction digit '1' = CCW (decreasing counts). */
  const char *mode = target_steps < now ? "01" : "00";
  res = sw_cmd(m, 'G', axis, mode, NULL);
  if (res == SW_OK) res = cmd_u24(m, 'S', axis, sw_pos_to_raw(target_steps));
  if (res == SW_OK) res = sw_cmd(m, 'J', axis, NULL, NULL);
  return res;
}

sw_result_t sw_move_rate(sw_motor_t *m, char axis, double deg_per_s) {
  if (axis != SW_AXIS_AZ && axis != SW_AXIS_ALT) return SW_BAD_ARG;
  if (deg_per_s == 0.0) return sw_stop(m, axis, false);
  sw_rate_t rate;
  if (!sw_rate_for_speed(params(m, axis), deg_per_s, &rate)) return SW_BAD_ARG;
  sw_result_t res = ensure_stopped(m, axis);
  /* Mode digit '1' = low-speed tracking, '3' = high-speed tracking. */
  char mode[3] = { rate.fast ? '3' : '1', deg_per_s < 0 ? '1' : '0', '\0' };
  if (res == SW_OK) res = sw_cmd(m, 'G', axis, mode, NULL);
  if (res == SW_OK) res = cmd_u24(m, 'I', axis, rate.t1);
  if (res == SW_OK) res = sw_cmd(m, 'J', axis, NULL, NULL);
  return res;
}
