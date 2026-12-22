/* The engine as the page calls it: text in, a proof in JSON out. Built by porism_data.py. */
#include <stdlib.h>
#include <string.h>
#include "porism.h"

__attribute__((export_name("alloc"))) char *alloc(int size) { return malloc((size_t)size); }
__attribute__((export_name("release"))) void release(char *p) { free(p); }
__attribute__((export_name("solve"))) char *solve(const char *name, const char *text, int attempts, int points, int drafts, int seed) {
  search_options options = {0};
  options.use = USE_ALL;
  options.points = points;
  options.contest = 8;
  options.attempts = attempts;
  options.threads = 1;
  options.seed = (uint64_t)seed;
  return porism_solve(name, text, &options, drafts);
}
