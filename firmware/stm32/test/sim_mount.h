/* Simulated Sky-Watcher motor board (MC006-like) behind an sw_transport_t, with fault injection. */
#ifndef SIM_MOUNT_H
#define SIM_MOUNT_H
#include "../drivers/skywatcher/sw_motor.h"

typedef struct {
  uint32_t pos, target, t1;
  char mode[3];
  int running; /* >0: polls left before stopping; -1: runs until stopped */
} sim_axis_t;

typedef struct {
  sim_axis_t ax[2];
  uint32_t version, cpr, tmr, ratio;
  bool initialized;
  /* bus */
  uint8_t rx[512];
  size_t rx_len, rx_pos;
  char log[64][16]; /* commands received (without ':' and '\r') */
  int log_n;
  int drops_asserted, drops_released;
  /* fault injection */
  int swallow_replies;  /* next N replies are lost (timeouts) */
  int garbage_replies;  /* next N replies are garbage */
  char fail_cmd;        /* this command letter answers "!0" */
  bool odd_numbers; /* numeric replies come back with 3 chars */
  bool corrupt_echo, write_fails, read_fails_echo, read_fails_reply, trickle, bad_status, never_stop;
  bool in_echo;
} sim_mount_t;

void sim_init(sim_mount_t *s, sw_transport_t *t, bool echo, bool with_drop);
bool sim_logged(const sim_mount_t *s, const char *cmd);
#endif
