#include "sw_rate.h"

#include <math.h>

bool sw_rate_for_speed(const sw_axis_params_t *p, double deg_per_s, sw_rate_t *out) {
  double speed = fabs(deg_per_s);
  if (speed <= 0.0 || p->cpr == 0 || p->tmr_freq == 0 || p->high_ratio == 0) return false;
  out->fast = speed > SW_FAST_THRESHOLD;
  double t1 = (double)p->tmr_freq * 360.0 / (speed * (double)p->cpr);
  if (out->fast) t1 *= (double)p->high_ratio;
  t1 = floor(t1 + 0.5);
  out->t1 = t1 < SW_MIN_T1 ? SW_MIN_T1 : t1 > 0xFFFFFF ? 0xFFFFFF : (uint32_t)t1;
  return true;
}

int32_t sw_steps_for_deg(const sw_axis_params_t *p, double deg) {
  return (int32_t)lround(deg * (double)p->cpr / 360.0);
}

double sw_deg_for_steps(const sw_axis_params_t *p, int32_t steps) {
  return (double)steps * 360.0 / (double)p->cpr;
}
