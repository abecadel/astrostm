#include "sim_mount.h"

#include <stdio.h>
#include <string.h>

static void push(sim_mount_t *s, const char *str, size_t n) {
  memcpy(s->rx + s->rx_len, str, n);
  s->rx_len += n;
}

static void reply(sim_mount_t *s, const char *r) {
  if (s->swallow_replies > 0) { s->swallow_replies--; return; }
  if (s->garbage_replies > 0) { s->garbage_replies--; push(s, "?zz\r", 4); return; }
  push(s, r, strlen(r));
}

static bool odd;
static void hex3(char *out, uint32_t v) {
  out[0] = '=';
  out[sw_hex_encode(v, 3, out + 1) + 1] = '\r';
  out[8] = 0;
  if (odd) { out[4] = '\r'; out[5] = 0; }
}

static void handle(sim_mount_t *s, const char *c, size_t n) {
  char cmd = c[1], axis = c[2];
  char data[8] = {0};
  memcpy(data, c + 3, n - 4);
  if (s->log_n < 64) { snprintf(s->log[s->log_n++], 16, "%c%c%s", cmd, axis, data); }
  sim_axis_t *a = &s->ax[axis == '2' ? 1 : 0];
  char out[16];
  uint32_t v = 0;
  odd = s->odd_numbers;
  if (cmd == s->fail_cmd) { reply(s, "!0\r"); return; }
  switch (cmd) {
    case 'e': hex3(out, s->version); reply(s, out); break;
    case 'a': hex3(out, s->cpr); reply(s, out); break;
    case 'b': hex3(out, s->tmr); reply(s, out); break;
    case 'g': snprintf(out, sizeof out, "=%02X\r", (unsigned)s->ratio); reply(s, out); break;
    case 'F': s->initialized = true; reply(s, "=\r"); break;
    case 'f': {
      if (s->bad_status) { reply(s, "=12\r"); break; }
      bool run = a->running != 0;
      if (a->running > 0) a->running--;
      int n1 = (a->mode[0] == '1' || a->mode[0] == '3') | ((a->mode[1] == '1') << 1) | ((a->mode[0] == '3' || a->mode[0] == '0') << 2);
      snprintf(out, sizeof out, "=%X%X%X\r", n1, run ? 1 : 0, s->initialized ? 1 : 0);
      reply(s, out);
      break;
    }
    case 'j': hex3(out, a->pos); reply(s, out); break;
    case 'E': case 'G': case 'S': case 'I':
      if (a->running) { reply(s, "!2\r"); break; }
      if (cmd == 'G') { a->mode[0] = data[0]; a->mode[1] = data[1]; }
      else { sw_hex_decode(data, strlen(data), &v); if (cmd == 'E') a->pos = v; else if (cmd == 'S') a->target = v; else a->t1 = v; }
      reply(s, "=\r");
      break;
    case 'J':
      if (a->mode[0] == '0' || a->mode[0] == '2') { a->pos = a->target; a->running = 2; }
      else a->running = -1;
      reply(s, "=\r");
      break;
    case 'K': a->running = s->never_stop ? -1 : 1; reply(s, "=\r"); break;
    case 'L': a->running = 0; reply(s, "=\r"); break;
    default: reply(s, "!0\r");
  }
}

static int sim_write(void *ctx, const uint8_t *d, size_t n) {
  sim_mount_t *s = ctx;
  if (s->write_fails) return -1;
  s->rx_len = s->rx_pos = 0;
  if (s->in_echo) {
    push(s, (const char *)d, n);
    if (s->corrupt_echo) s->rx[1] ^= 0x20;
  }
  handle(s, (const char *)d, n);
  return 0;
}

static int sim_read(void *ctx, uint8_t *d, size_t cap, uint32_t timeout_ms) {
  sim_mount_t *s = ctx;
  (void)timeout_ms;
  size_t avail = s->rx_len - s->rx_pos;
  bool echo_phase = s->in_echo && s->rx_pos == 0;
  if ((echo_phase && s->read_fails_echo) || (!echo_phase && s->read_fails_reply)) return -1;
  if (avail == 0) return 0; /* timeout */
  size_t n = avail < cap ? avail : cap;
  if (s->trickle) n = 1;
  memcpy(d, s->rx + s->rx_pos, n);
  s->rx_pos += n;
  return (int)n;
}

static void sim_drop(void *ctx, bool asserted) {
  sim_mount_t *s = ctx;
  if (asserted) s->drops_asserted++; else s->drops_released++;
}

void sim_init(sim_mount_t *s, sw_transport_t *t, bool echo, bool with_drop) {
  memset(s, 0, sizeof *s);
  s->version = 0x810206;     /* fake "AZ GoTo"-family board, fw 2.06 */
  s->cpr = 0x1C2000;         /* 1 843 200 counts/rev (placeholder until measured on the MC006) */
  s->tmr = 0x00F424;         /* 62 500 Hz */
  s->ratio = 16;
  for (int i = 0; i < 2; i++) { s->ax[i].pos = SW_POS_OFFSET; s->ax[i].mode[0] = '1'; s->ax[i].mode[1] = '0'; }
  s->in_echo = echo;
  *t = (sw_transport_t){ .ctx = s, .write = sim_write, .read = sim_read, .drop = with_drop ? sim_drop : NULL, .echo = echo };
}

bool sim_logged(const sim_mount_t *s, const char *cmd) {
  for (int i = 0; i < s->log_n; i++) if (strcmp(s->log[i], cmd) == 0) return true;
  return false;
}
