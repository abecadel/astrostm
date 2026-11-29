/**
 * Shared identifiers. Keep in sync with firmware/esp32c3 and firmware/stm32.
 * Custom 128-bit UUIDs (Nordic-UART-like layout) so we don't collide with other NUS gadgets.
 */
export const BLE_SERVICE_UUID = "a5700001-5b1e-4c3e-9f2b-6d1a2c7e0001";
/** Phone → box (write / write-without-response). */
export const BLE_RX_UUID = "a5700002-5b1e-4c3e-9f2b-6d1a2c7e0001";
/** Box → phone (notify). */
export const BLE_TX_UUID = "a5700003-5b1e-4c3e-9f2b-6d1a2c7e0001";
export const BLE_NAME_PREFIX = "astrostm";

export const DEFAULT_AP_IP = "192.168.4.1";
export const DEFAULT_WS_PORT = 81;

/** USB vendor IDs we offer in the WebUSB chooser: Espressif, STMicro, pid.codes (open-source). */
export const USB_VENDOR_IDS = [0x303a, 0x0483, 0x1209] as const;
