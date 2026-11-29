/**
 * Consistent Overhead Byte Stuffing (COBS).
 * Encoded output contains no 0x00 bytes, so 0x00 can delimit frames on any
 * byte stream (UART, BLE, USB, WebSocket).
 */
export function cobsEncode(input: Uint8Array): Uint8Array {
  // Worst case: one overhead byte per 254 data bytes, plus one.
  const out = new Uint8Array(input.length + Math.ceil(input.length / 254) + 1);
  let codeIdx = 0;
  let code = 1;
  let o = 1;
  for (let i = 0; i < input.length; i++) {
    const b = input[i]!;
    if (b === 0) {
      out[codeIdx] = code;
      codeIdx = o++;
      code = 1;
    } else {
      out[o++] = b;
      code++;
      if (code === 0xff) {
        out[codeIdx] = code;
        codeIdx = o++;
        code = 1;
      }
    }
  }
  out[codeIdx] = code;
  return out.subarray(0, o);
}

/** Decode one COBS block (without the trailing 0x00 delimiter). Throws on malformed input. */
export function cobsDecode(input: Uint8Array): Uint8Array {
  const out = new Uint8Array(input.length);
  let i = 0;
  let o = 0;
  while (i < input.length) {
    const code = input[i]!;
    if (code === 0) throw new Error("COBS: unexpected zero byte");
    i++;
    const end = i + code - 1;
    if (end > input.length) throw new Error("COBS: truncated block");
    while (i < end) {
      const b = input[i++]!;
      if (b === 0) throw new Error("COBS: zero byte inside block");
      out[o++] = b;
    }
    if (code !== 0xff && i < input.length) out[o++] = 0;
  }
  return out.subarray(0, o);
}
