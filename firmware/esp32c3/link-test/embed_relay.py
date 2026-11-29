#!/usr/bin/env python3
"""Re-embed relay.html into link-test.ino (RELAY_HTML raw string). Run after editing relay.html."""
import pathlib, re, sys
here = pathlib.Path(__file__).parent
html = (here / "relay.html").read_text()
if ')astro"' in html:
    sys.exit("relay.html must not contain the raw-string terminator )astro\"")
ino_path = here / "link-test.ino"
ino = ino_path.read_text()
new, n = re.subn(r'R"astro\(.*?\)astro"', lambda _: 'R"astro(' + html + ')astro"', ino, flags=re.S)
if n != 1:
    sys.exit("RELAY_HTML block not found exactly once")
ino_path.write_text(new)
print("embedded", len(html), "bytes")
