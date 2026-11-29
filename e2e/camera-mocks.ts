/** Make Chromium's fake camera look like an Android phone that exposes manual controls. */
export function exposeManualCameraControls() {
  const realCaps = MediaStreamTrack.prototype.getCapabilities;
  const settings: Record<string, unknown> = { exposureMode: "continuous", focusMode: "continuous", iso: 100 };
  MediaStreamTrack.prototype.getCapabilities = function (this: MediaStreamTrack) {
    return {
      ...realCaps.call(this),
      exposureMode: ["continuous", "manual"],
      exposureTime: { min: 1, max: 5000, step: 1 },
      iso: { min: 50, max: 3200, step: 50 },
      focusMode: ["continuous", "manual"],
      focusDistance: { min: 0, max: 10, step: 0.1 },
      whiteBalanceMode: ["continuous", "manual"],
      torch: true,
    } as MediaTrackCapabilities;
  };
  const realSettings = MediaStreamTrack.prototype.getSettings;
  MediaStreamTrack.prototype.getSettings = function (this: MediaStreamTrack) {
    return { ...realSettings.call(this), ...settings } as MediaTrackSettings;
  };
  MediaStreamTrack.prototype.applyConstraints = async function (c?: MediaTrackConstraints) {
    for (const set of c?.advanced ?? []) {
      if ((set as Record<string, unknown>).iso === 9999) throw new DOMException("iso out of range", "OverconstrainedError");
      Object.assign(settings, set);
    }
  };
}

export function denyCamera() {
  navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Permission denied", "NotAllowedError"); };
}

export function hideCameraControls() {
  MediaStreamTrack.prototype.getCapabilities = () => ({}) as MediaTrackCapabilities;
}

export function denyClipboard() {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("denied"); } } });
}
