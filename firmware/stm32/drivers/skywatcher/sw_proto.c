#include "sw_proto.h"

#include <string.h>

static const char HEX[] = "0123456789ABCDEF";

static int hexval(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  return -1;
}

size_t sw_hex_encode(uint32_t v, unsigned bytes, char *out) {
  if (bytes < 1 || bytes > 3) return 0;
  for (unsigned i = 0; i < bytes; i++) {
    uint8_t b = (uint8_t)(v >> (8 * i));
    out[2 * i] = HEX[b >> 4];
    out[2 * i + 1] = HEX[b & 0xF];
  }
  return 2 * bytes;
}

bool sw_hex_decode(const char *s, size_t n, uint32_t *out) {
  if (n != 2 && n != 4 && n != 6) return false;
  uint32_t v = 0;
  for (size_t i = 0; i < n; i += 2) {
    int hi = hexval(s[i]), lo = hexval(s[i + 1]);
    if (hi < 0 || lo < 0) return false;
    v |= (uint32_t)((hi << 4) | lo) << (4 * i);
  }
  *out = v;
  return true;
}

size_t sw_build(char *out, size_t cap, char cmd, char axis, const char *data) {
  size_t dl = data ? strlen(data) : 0;
  size_t len = 3 + dl + 1;
  if (dl > SW_MAX_DATA || cap < len + 1) return 0;
  if (axis != SW_AXIS_AZ && axis != SW_AXIS_ALT && axis != SW_AXIS_BOTH) return 0;
  out[0] = ':';
  out[1] = cmd;
  out[2] = axis;
  memcpy(out + 3, data ? data : "", dl);
  out[3 + dl] = '\r';
  out[len] = '\0';
  return len;
}

sw_result_t sw_parse_reply(const char *buf, size_t len, sw_reply_t *r, size_t *consumed) {
  if (len == 0) return SW_INCOMPLETE;
  if (buf[0] != '=' && buf[0] != '!') return SW_MALFORMED;
  const char *cr = memchr(buf, '\r', len);
  if (!cr) return len > SW_MAX_DATA + 1 ? SW_MALFORMED : SW_INCOMPLETE;
  size_t dl = (size_t)(cr - buf) - 1;
  if (dl > SW_MAX_DATA) return SW_MALFORMED;
  for (size_t i = 0; i < dl; i++)
    if (hexval(buf[1 + i]) < 0) return SW_MALFORMED;
  *consumed = dl + 2;
  memcpy(r->data, buf + 1, dl);
  r->data[dl] = '\0';
  r->data_len = dl;
  if (buf[0] == '=') {
    r->ok = true;
    r->error = 0;
    return SW_OK;
  }
  if (dl != 1) return SW_MALFORMED;
  r->ok = false;
  r->error = (uint8_t)hexval(buf[1]);
  return SW_ERR_REPLY;
}

bool sw_status_decode(const char *data, size_t n, sw_status_t *st) {
  if (n != 3) return false;
  int a = hexval(data[0]), b = hexval(data[1]), c = hexval(data[2]);
  if (a < 0 || b < 0 || c < 0) return false;
  st->tracking = a & 1;
  st->ccw = (a >> 1) & 1;
  st->fast = (a >> 2) & 1;
  st->running = b & 1;
  st->blocked = (b >> 1) & 1;
  st->initialized = c & 1;
  st->level_on = (c >> 1) & 1;
  return true;
}
