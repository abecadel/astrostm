#include <math.h>

#include "sim_mount.h"
#include "unit.h"

int unit_failures, unit_checks;

/* ---------------- codec ---------------- */
static void test_hex(void) {
  char b[8] = {0};
  CHECK_EQ(sw_hex_encode(0x123456, 3, b), 6); CHECK_STR(b, "563412");
  memset(b, 0, sizeof b);
  CHECK_EQ(sw_hex_encode(0xAB12, 2, b), 4); CHECK_STR(b, "12AB");
  memset(b, 0, sizeof b);
  CHECK_EQ(sw_hex_encode(0x0F, 1, b), 2); CHECK_STR(b, "0F");
  CHECK_EQ(sw_hex_encode(1, 0, b), 0);
  CHECK_EQ(sw_hex_encode(1, 4, b), 0);
  uint32_t v = 0;
  CHECK(sw_hex_decode("563412", 6, &v)); CHECK_EQ(v, 0x123456);
  CHECK(sw_hex_decode("12ab", 4, &v)); CHECK_EQ(v, 0xAB12);
  CHECK(sw_hex_decode("0f", 2, &v)); CHECK_EQ(v, 0x0F);
  CHECK(!sw_hex_decode("123", 3, &v));
  CHECK(!sw_hex_decode("G0", 2, &v));
  CHECK(!sw_hex_decode("0G", 2, &v));
  CHECK(!sw_hex_decode("0:", 2, &v));
  CHECK(!sw_hex_decode(" 0", 2, &v)); /* below '0' */
  CHECK(!sw_hex_decode("0z", 2, &v)); /* above 'f' */
  CHECK_EQ(sw_pos_from_raw(0x800000), 0);
  CHECK_EQ(sw_pos_from_raw(0x7FFFFF), -1);
  CHECK_EQ(sw_pos_to_raw(-1), 0x7FFFFF);
  CHECK_EQ(sw_pos_to_raw(sw_pos_from_raw(0x123456)), 0x123456);
}

static void test_build(void) {
  char out[16];
  CHECK_EQ(sw_build(out, sizeof out, 'j', SW_AXIS_AZ, NULL), 4); CHECK_STR(out, ":j1\r");
  CHECK_EQ(sw_build(out, sizeof out, 'S', SW_AXIS_ALT, "563412"), 10); CHECK_STR(out, ":S2563412\r");
  CHECK_EQ(sw_build(out, sizeof out, 'F', SW_AXIS_BOTH, ""), 4);
  CHECK_EQ(sw_build(out, sizeof out, 'S', '4', "00"), 0);     /* bad axis */
  CHECK_EQ(sw_build(out, sizeof out, 'S', '1', "1234567"), 0); /* data too long */
  CHECK_EQ(sw_build(out, 4, 'j', '1', NULL), 0);                /* no room for NUL */
}

static void test_parse(void) {
  sw_reply_t r;
  size_t used = 0;
  CHECK_EQ(sw_parse_reply("", 0, &r, &used), SW_INCOMPLETE);
  CHECK_EQ(sw_parse_reply("=1234", 5, &r, &used), SW_INCOMPLETE);
  CHECK_EQ(sw_parse_reply("=1234567", 8, &r, &used), SW_MALFORMED);   /* too long without CR */
  CHECK_EQ(sw_parse_reply("x12\r", 4, &r, &used), SW_MALFORMED);
  CHECK_EQ(sw_parse_reply("=1234567\r", 9, &r, &used), SW_MALFORMED); /* > 6 data chars */
  CHECK_EQ(sw_parse_reply("=12G4\r", 6, &r, &used), SW_MALFORMED);
  CHECK_EQ(sw_parse_reply("!12\r", 4, &r, &used), SW_MALFORMED);      /* error must be 1 digit */
  CHECK_EQ(sw_parse_reply("=563412\rjunk", 12, &r, &used), SW_OK);
  CHECK(r.ok); CHECK_STR(r.data, "563412"); CHECK_EQ(r.data_len, 6); CHECK_EQ(used, 8);
  CHECK_EQ(sw_parse_reply("=\r", 2, &r, &used), SW_OK); CHECK_EQ(r.data_len, 0);
  CHECK_EQ(sw_parse_reply("!2\r", 3, &r, &used), SW_ERR_REPLY);
  CHECK(!r.ok); CHECK_EQ(r.error, SW_E_NOT_STOPPED);
}

static void test_status(void) {
  sw_status_t st;
  CHECK(sw_status_decode("713", 3, &st));
  CHECK(st.tracking && st.ccw && st.fast && st.running && !st.blocked && st.initialized && st.level_on);
  CHECK(sw_status_decode("020", 3, &st));
  CHECK(!st.tracking && !st.running && st.blocked && !st.initialized);
  CHECK(!sw_status_decode("12", 2, &st));
  CHECK(!sw_status_decode("Z00", 3, &st));
  CHECK(!sw_status_decode("0Z0", 3, &st));
  CHECK(!sw_status_decode("00Z", 3, &st));
}

/* ---------------- rate maths ---------------- */
static void test_rate(void) {
  sw_axis_params_t p = { .cpr = 1843200, .tmr_freq = 62500, .high_ratio = 16 };
  sw_rate_t r;
  CHECK(sw_rate_for_speed(&p, SW_SIDEREAL_DEG_S, &r));
  CHECK(!r.fast);
  CHECK_NEAR(r.t1, 62500.0 * 360 / (SW_SIDEREAL_DEG_S * 1843200), 0.5);
  CHECK(sw_rate_for_speed(&p, -3.0, &r)); /* fast slew, sign ignored */
  CHECK(r.fast);
  CHECK_EQ(r.t1, (uint32_t)floor(62500.0 * 360 / (3.0 * 1843200) * 16 + 0.5));
  CHECK(sw_rate_for_speed(&p, SW_FAST_THRESHOLD * 0.99, &r)); CHECK(!r.fast); /* just below the threshold */
  CHECK(sw_rate_for_speed(&p, SW_FAST_THRESHOLD * 1.01, &r)); CHECK(r.fast);  /* just above */
  sw_axis_params_t tiny = { .cpr = 1843200, .tmr_freq = 1000, .high_ratio = 1 };
  CHECK(sw_rate_for_speed(&tiny, 20.0, &r)); CHECK_EQ(r.t1, SW_MIN_T1);
  sw_axis_params_t huge = { .cpr = 10, .tmr_freq = 0xFFFFFF, .high_ratio = 1 };
  CHECK(sw_rate_for_speed(&huge, 1e-6, &r)); CHECK_EQ(r.t1, 0xFFFFFF);
  CHECK(!sw_rate_for_speed(&p, 0.0, &r));
  sw_axis_params_t z = p; z.cpr = 0; CHECK(!sw_rate_for_speed(&z, 1.0, &r));
  z = p; z.tmr_freq = 0; CHECK(!sw_rate_for_speed(&z, 1.0, &r));
  z = p; z.high_ratio = 0; CHECK(!sw_rate_for_speed(&z, 1.0, &r));
  CHECK_EQ(sw_steps_for_deg(&p, 90.0), 460800);
  CHECK_EQ(sw_steps_for_deg(&p, -1.0), -5120);
  CHECK_NEAR(sw_deg_for_steps(&p, 460800), 90.0, 1e-12);
}

/* ---------------- driver against the simulated board ---------------- */
static sim_mount_t sim;
static sw_transport_t tr;
static sw_motor_t m;

static void setup(bool echo, bool drop) {
  sim_init(&sim, &tr, echo, drop);
  sw_motor_defaults(&m, &tr);
}

static void test_init_and_queries(void) {
  setup(true, true);
  CHECK_EQ(sw_init(&m), SW_OK);
  CHECK_EQ(m.mc_version, 0x810206);
  CHECK_EQ(m.axis[0].cpr, 0x1C2000); CHECK_EQ(m.axis[1].cpr, 0x1C2000);
  CHECK_EQ(m.axis[0].tmr_freq, 62500); CHECK_EQ(m.axis[1].high_ratio, 16);
  CHECK(sim.initialized);
  CHECK(sim_logged(&sim, "F3"));
  CHECK_EQ(sim.drops_asserted, sim.drops_released);
  CHECK(sim.drops_asserted > 0);

  sw_status_t st;
  CHECK_EQ(sw_get_status(&m, SW_AXIS_AZ, &st), SW_OK);
  CHECK(st.initialized && !st.running && st.tracking);
  int32_t pos = 99;
  CHECK_EQ(sw_get_position(&m, SW_AXIS_ALT, &pos), SW_OK); CHECK_EQ(pos, 0);
  CHECK_EQ(sw_set_position(&m, SW_AXIS_ALT, -1000), SW_OK);
  CHECK_EQ(sw_get_position(&m, SW_AXIS_ALT, &pos), SW_OK); CHECK_EQ(pos, -1000);
}

static void test_init_failures(void) {
  const char fails[] = { 'e', 'a', 'b', 'g', 'F' };
  for (size_t i = 0; i < sizeof fails; i++) {
    setup(false, false);
    sim.fail_cmd = fails[i];
    CHECK_EQ(sw_init(&m), SW_ERR_REPLY);
  }
}

static void test_goto(void) {
  setup(true, true);
  CHECK_EQ(sw_init(&m), SW_OK);
  CHECK_EQ(sw_goto(&m, SW_AXIS_AZ, 5000), SW_OK);
  CHECK(sim_logged(&sim, "G100"));
  CHECK_EQ(sim.ax[0].target, sw_pos_to_raw(5000));
  CHECK_EQ(sw_wait_stopped(&m, SW_AXIS_AZ), SW_OK);
  int32_t pos = 0;
  CHECK_EQ(sw_get_position(&m, SW_AXIS_AZ, &pos), SW_OK); CHECK_EQ(pos, 5000);
  CHECK_EQ(sw_goto(&m, SW_AXIS_AZ, -200), SW_OK); /* backwards → CCW */
  CHECK(sim_logged(&sim, "G101"));

  /* GoTo while tracking: driver stops (K) and waits before changing mode. */
  setup(false, false);
  CHECK_EQ(sw_init(&m), SW_OK);
  CHECK_EQ(sw_move_rate(&m, SW_AXIS_ALT, SW_SIDEREAL_DEG_S), SW_OK);
  CHECK(sim.ax[1].running == -1);
  CHECK_EQ(sw_goto(&m, SW_AXIS_ALT, 100), SW_OK);
  CHECK(sim_logged(&sim, "K2"));
  CHECK_EQ(sw_goto(&m, SW_AXIS_BOTH, 1), SW_BAD_ARG);
}

static void test_goto_failures(void) {
  const char fails[] = { 'f', 'j', 'G', 'S', 'J' };
  for (size_t i = 0; i < sizeof fails; i++) {
    setup(false, false);
    sim.fail_cmd = fails[i];
    CHECK_EQ(sw_goto(&m, SW_AXIS_AZ, 10), SW_ERR_REPLY);
  }
  /* stop fails / wait fails / wait times out while the axis is running */
  setup(false, false);
  sim.ax[0].running = -1;
  sim.fail_cmd = 'K';
  CHECK_EQ(sw_goto(&m, SW_AXIS_AZ, 10), SW_ERR_REPLY);
  setup(false, false);
  sim.ax[0].running = -1;
  sim.never_stop = true;
  m.max_polls = 3;
  CHECK_EQ(sw_goto(&m, SW_AXIS_AZ, 10), SW_TIMEOUT);
  setup(false, false);
  sim.bad_status = true;
  CHECK_EQ(sw_wait_stopped(&m, SW_AXIS_AZ), SW_MALFORMED);
  setup(false, false);
  m.max_polls = 0; /* no polling budget at all */
  CHECK_EQ(sw_wait_stopped(&m, SW_AXIS_AZ), SW_TIMEOUT);
}

static void test_move_rate(void) {
  setup(false, true);
  CHECK_EQ(sw_init(&m), SW_OK);
  CHECK_EQ(sw_move_rate(&m, SW_AXIS_AZ, SW_SIDEREAL_DEG_S), SW_OK);
  CHECK(sim_logged(&sim, "G110"));
  CHECK(sim.ax[0].t1 > 0);
  CHECK_EQ(sw_move_rate(&m, SW_AXIS_AZ, -2.0), SW_OK); /* stops tracking first, then fast CCW */
  CHECK(sim_logged(&sim, "G131"));
  CHECK(sim_logged(&sim, "K1"));
  CHECK_EQ(sw_move_rate(&m, SW_AXIS_AZ, 0.0), SW_OK);
  CHECK(sim.ax[0].running == 1);
  /* Emergency stop: instant (L), axis halts immediately. */
  CHECK_EQ(sw_move_rate(&m, SW_AXIS_ALT, 1.0), SW_OK);
  CHECK_EQ(sw_stop(&m, SW_AXIS_ALT, true), SW_OK);
  CHECK(sim_logged(&sim, "L2"));
  CHECK_EQ(sim.ax[1].running, 0);
  CHECK_EQ(sw_move_rate(&m, '9', 1.0), SW_BAD_ARG);
  sw_motor_t fresh; /* params not read yet → can't compute a rate */
  sw_motor_defaults(&fresh, &tr);
  CHECK_EQ(sw_move_rate(&fresh, SW_AXIS_AZ, 1.0), SW_BAD_ARG);

  const char fails[] = { 'f', 'G', 'I', 'J' };
  for (size_t i = 0; i < sizeof fails; i++) {
    setup(false, false);
    CHECK_EQ(sw_init(&m), SW_OK);
    sim.fail_cmd = fails[i];
    CHECK_EQ(sw_move_rate(&m, SW_AXIS_ALT, 0.01), SW_ERR_REPLY);
  }
}

static void test_bus_faults(void) {
  sw_reply_t r;
  /* lost replies are retried */
  setup(true, true);
  sim.swallow_replies = 2;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_OK);
  /* …until retries run out */
  setup(true, false);
  m.retries = 1;
  sim.swallow_replies = 5;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_TIMEOUT);
  /* garbage is retried */
  setup(false, false);
  sim.garbage_replies = 1;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, NULL), SW_OK);
  /* a clear error answer is not retried */
  setup(false, false);
  sim.fail_cmd = 'e';
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_ERR_REPLY);
  CHECK_EQ(sim.log_n, 1);
  /* echo mismatch = bus contention, final */
  setup(true, true);
  sim.corrupt_echo = true;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_BUS_ERROR);
  CHECK_EQ(sim.drops_asserted, sim.drops_released);
  /* transport errors */
  setup(true, false);
  sim.write_fails = true;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_BUS_ERROR);
  setup(true, false);
  sim.read_fails_echo = true;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_BUS_ERROR);
  setup(true, false);
  sim.read_fails_reply = true;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_BUS_ERROR);
  /* echo never arrives */
  setup(true, false);
  sim.in_echo = false; /* transport says echo, bus gives none */
  sim.swallow_replies = 100;
  m.retries = 0;
  CHECK_EQ(sw_cmd(&m, 'e', SW_AXIS_AZ, NULL, &r), SW_TIMEOUT);
  /* byte-at-a-time delivery (slow UART) */
  setup(true, true);
  sim.trickle = true;
  CHECK_EQ(sw_cmd(&m, 'j', SW_AXIS_AZ, NULL, &r), SW_OK);
  CHECK_STR(r.data, "000080");
  /* bad arguments and malformed numeric replies */
  CHECK_EQ(sw_cmd(&m, 'S', SW_AXIS_AZ, "1234567", &r), SW_BAD_ARG);
  setup(false, false);
  sim.bad_status = true; /* "=12" is valid hex but wrong length for a status */
  sw_status_t st;
  CHECK_EQ(sw_get_status(&m, SW_AXIS_AZ, &st), SW_MALFORMED);
  setup(false, false);
  sim.fail_cmd = 'j';
  int32_t pos;
  CHECK_EQ(sw_get_position(&m, SW_AXIS_AZ, &pos), SW_ERR_REPLY);
}

static void test_odd_length_number(void) {
  /* A reply that is valid on the wire but not a 2/4/6-char number must fail cleanly. */
  setup(false, false);
  sim.odd_numbers = true;
  int32_t pos = 7;
  CHECK_EQ(sw_get_position(&m, SW_AXIS_AZ, &pos), SW_MALFORMED);
  CHECK_EQ(pos, 7);
  CHECK_EQ(sw_init(&m), SW_MALFORMED);
}

int main(void) {
  fprintf(stderr, "skywatcher driver tests\n");
  RUN(test_hex);
  RUN(test_build);
  RUN(test_parse);
  RUN(test_status);
  RUN(test_rate);
  RUN(test_init_and_queries);
  RUN(test_init_failures);
  RUN(test_goto);
  RUN(test_goto_failures);
  RUN(test_move_rate);
  RUN(test_bus_faults);
  RUN(test_odd_length_number);
  fprintf(stderr, "%d checks, %d failures\n", unit_checks, unit_failures);
  return unit_failures ? 1 : 0;
}
