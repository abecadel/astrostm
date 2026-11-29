/*
 * Sky-Watcher motor-controller protocol: pure codec (no I/O, no allocation).
 * Spec: "Sky-Watcher Motor Controller Command Set" (inter-static.skywatcher.com).
 *
 *   command  ':' <cmd> <axis '1'|'2'|'3'> <0–6 hex chars> '\r'
 *   reply    '=' <0–6 hex chars> '\r'      or   '!' <error digit> '\r'
 *   numbers  byte-wise little-endian hex: 0x123456 -> "563412", 0x1234 -> "3412", 0x12 -> "12"
 *   position offset 0x800000 (power-on home)
 */
#ifndef SW_PROTO_H
#define SW_PROTO_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define SW_AXIS_AZ   '1' /* azimuth / RA  */
#define SW_AXIS_ALT  '2' /* altitude / Dec */
#define SW_AXIS_BOTH '3'
#define SW_POS_OFFSET 0x800000u
#define SW_MAX_DATA 6
#define SW_MAX_CMD (1 + 1 + 1 + SW_MAX_DATA + 1) /* ':' cmd axis data '\r' */

typedef enum {
  SW_OK = 0,
  SW_ERR_REPLY,   /* mount answered '!' + error code */
  SW_INCOMPLETE,  /* need more bytes */
  SW_MALFORMED,   /* garbage on the bus */
  SW_TIMEOUT,     /* no complete reply in time */
  SW_BAD_ARG,     /* caller error */
  SW_BUS_ERROR,   /* transport failed or echo mismatch (single-wire bus contention) */
} sw_result_t;

/* Mount error codes ('!' + digit). */
enum { SW_E_UNKNOWN_CMD = 0, SW_E_LENGTH = 1, SW_E_NOT_STOPPED = 2, SW_E_INVALID_CHAR = 3,
       SW_E_NOT_INITIALIZED = 4, SW_E_SLEEPING = 5, SW_E_PEC_TRAINING = 7, SW_E_NO_PEC = 8 };

typedef struct {
  bool ok;               /* '=' reply */
  uint8_t error;         /* valid when !ok */
  char data[SW_MAX_DATA + 1];
  size_t data_len;
} sw_reply_t;

typedef struct {
  bool tracking;    /* 1 = speed (tracking) mode, 0 = goto mode */
  bool ccw;
  bool fast;
  bool running;
  bool blocked;
  bool initialized;
  bool level_on;
} sw_status_t;

/* Encode `bytes` (1–3) of v as little-endian hex into out (no terminator). Returns chars written (2·bytes) or 0. */
size_t sw_hex_encode(uint32_t v, unsigned bytes, char *out);
/* Decode 2, 4 or 6 little-endian hex chars. */
bool sw_hex_decode(const char *s, size_t n, uint32_t *out);
/* Build ":<cmd><axis><data>\r" into out (NUL-terminated). Returns length, or 0 if invalid / no room. */
size_t sw_build(char *out, size_t cap, char cmd, char axis, const char *data);
/* Parse one reply from buf. On SW_OK/SW_ERR_REPLY, *consumed = bytes used including '\r'. */
sw_result_t sw_parse_reply(const char *buf, size_t len, sw_reply_t *r, size_t *consumed);
/* Decode the 3-nibble ':f' status. */
bool sw_status_decode(const char *data, size_t n, sw_status_t *st);

static inline int32_t sw_pos_from_raw(uint32_t raw) { return (int32_t)(raw & 0xFFFFFFu) - (int32_t)SW_POS_OFFSET; }
static inline uint32_t sw_pos_to_raw(int32_t pos) { return (uint32_t)(pos + (int32_t)SW_POS_OFFSET) & 0xFFFFFFu; }

#endif
