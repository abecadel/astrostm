# Host-side tests for portable firmware code (no STM32 toolchain needed).
# Policy (ADR 0003): 100 % line and branch coverage, enforced with gcovr.
CC      ?= gcc
CFLAGS  ?= -std=c11 -Wall -Wextra -Werror -Wpedantic -O0 -g --coverage -fprofile-update=atomic
LDLIBS  := -lm
BUILD   := build/host
DRIVERS := drivers/skywatcher/sw_proto.c drivers/skywatcher/sw_rate.c drivers/skywatcher/sw_motor.c
TESTSRC := test/test_skywatcher.c test/sim_mount.c

.PHONY: test coverage clean
test: $(BUILD)/test_skywatcher
	./$(BUILD)/test_skywatcher

$(BUILD)/test_skywatcher: $(DRIVERS) $(TESTSRC) $(wildcard drivers/*/*.h test/*.h)
	@mkdir -p $(BUILD)
	$(CC) $(CFLAGS) -o $@ $(DRIVERS) $(TESTSRC) $(LDLIBS)

coverage: clean test
	gcovr --root . --filter drivers/ --exclude-unreachable-branches \
	  --fail-under-line 100 --fail-under-branch 100 --print-summary \
	  --html-details $(BUILD)/coverage.html --txt -

clean:
	rm -rf build *.gcda *.gcno

# Same tests under AddressSanitizer + UndefinedBehaviorSanitizer.
.PHONY: sanitize
sanitize:
	@mkdir -p build/asan
	$(CC) -std=c11 -Wall -Wextra -Werror -O1 -g -fsanitize=address,undefined -fno-omit-frame-pointer \
	  -o build/asan/test_skywatcher $(DRIVERS) $(TESTSRC) $(LDLIBS)
	./build/asan/test_skywatcher
