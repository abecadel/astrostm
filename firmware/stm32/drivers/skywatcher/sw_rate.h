/* Speed <-> step-period maths for the Sky-Watcher motor controller (host does all the maths). */
#ifndef SW_RATE_H
#define SW_RATE_H

#include <stdbool.h>
#include <stdint.h>

#define SW_SIDEREAL_DEG_S (360.0 / 86164.0905)
#define SW_FAST_THRESHOLD (128.0 * SW_SIDEREAL_DEG_S) /* above this, use high-speed mode */
#define SW_MIN_T1 6u                                   /* INDI clamps the step period to >= 6 */

typedef struct {
  uint32_t cpr;        /* counts per revolution (:a) */
  uint32_t tmr_freq;   /* timer interrupt frequency (:b) */
  uint32_t high_ratio; /* high-speed ratio N (:g) */
} sw_axis_params_t;

typedef struct {
  uint32_t t1; /* step period preset for :I */
  bool fast;   /* use high-speed mode */
} sw_rate_t;

/* T1 = tmr_freq * 360 / (speed * cpr), ×N in high-speed mode. Uses |deg_per_s|. False if speed or params are 0. */
bool sw_rate_for_speed(const sw_axis_params_t *p, double deg_per_s, sw_rate_t *out);
int32_t sw_steps_for_deg(const sw_axis_params_t *p, double deg);
double sw_deg_for_steps(const sw_axis_params_t *p, int32_t steps);

#endif
