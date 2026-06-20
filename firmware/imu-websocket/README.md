# ReMotion IMU WebSocket Firmware

This ESP32 firmware streams raw MPU6050 IMU readings as JSON over WebSocket port 81 for the ReMotion Session page.

## Arduino IDE Library Requirements

Install these libraries before uploading:

- WiFi.h
- WebSocketsServer library
- Adafruit GFX
- Adafruit SSD1306
- Adafruit MPU6050
- Adafruit Sensor

## Hardware Pins

- OLED SDA: 21
- OLED SCL: 22
- MPU6050 SDA: 32
- MPU6050 SCL: 33
- OLED address: `0x3C`

## Upload and Use

1. Replace `WIFI_SSID` and `WIFI_PASSWORD` in `imu_websocket.ino`.
2. Upload to ESP32.
3. Open Serial Monitor at `115200`.
4. Read ESP32 IP from Serial Monitor or OLED.
5. Open the ReMotion Session page.
6. Enter IP ESP32.
7. Click Connect IMU.
8. Start session and Set Baseline IMU.

The frontend connects to:

```text
ws://<ESP32_IP>:81
```

## Payload

The firmware sends `imu_raw` payloads at 20 Hz:

```json
{
  "source": "imu_raw",
  "timestamp_ms": 123456,
  "ax": 0.0520,
  "ay": -0.0120,
  "az": 9.8100,
  "gx": 0.001234,
  "gy": -0.005678,
  "gz": 0.000123,
  "temperature": 36.50
}
```

System status messages are sent to Serial and WebSocket when relevant:

```json
{"source":"system","status":"raw_stream_ready"}
{"source":"system","status":"oled_failed"}
{"source":"system","status":"mpu_failed"}
```

Do not commit real WiFi passwords.
