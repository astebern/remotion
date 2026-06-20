#include <WiFi.h>
#include <WebSocketsServer.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>

// Replace these before uploading. Do not commit real WiFi credentials.
const char* WIFI_SSID = "CHANGE_ME";
const char* WIFI_PASSWORD = "CHANGE_ME";

// =====================
// I2C PIN CONFIG
// =====================
// OLED menggunakan I2C bus utama
#define OLED_SDA 21
#define OLED_SCL 22

// MPU6050 menggunakan I2C bus kedua
#define MPU_SDA 32
#define MPU_SCL 33

// =====================
// OLED CONFIG
// =====================
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_ADDR 0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
bool oledReady = false;

// =====================
// MPU CONFIG
// =====================
Adafruit_MPU6050 mpu;
TwoWire MPUWire = TwoWire(1);

// =====================
// WEBSOCKET CONFIG
// =====================
WebSocketsServer webSocket = WebSocketsServer(81);

// =====================
// TIMING
// =====================
unsigned long lastSendTime = 0;
unsigned long lastOledUpdate = 0;

const unsigned long SEND_INTERVAL_MS = 50;   // 20 Hz
const unsigned long OLED_INTERVAL_MS = 500;  // OLED update lebih lambat

String latestSystemStatus = "booting";
bool oledFailed = false;

// =====================
// STATUS HELPERS
// =====================
void sendJson(const String& json) {
  Serial.println(json);
  webSocket.broadcastTXT(json);
}

void sendSystemStatus(const char* status) {
  latestSystemStatus = status;
  if (String(status) == "oled_failed") {
    oledFailed = true;
  }

  String json = "{\"source\":\"system\",\"status\":\"";
  json += status;
  json += "\"}";
  sendJson(json);
}

// =====================
// OLED HELPER
// =====================
void showOledStatus(const char* status, const String& ipAddress, int sampleRate) {
  if (!oledReady) {
    return;
  }

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(WHITE);

  display.setCursor(0, 0);
  display.println("ReMotion IMU");

  display.setCursor(0, 12);
  display.println("WiFi/WebSocket mode");

  display.setCursor(0, 26);
  display.print("Status: ");
  display.println(status);

  display.setCursor(0, 40);
  display.print("IP address: ");
  display.println(ipAddress);

  display.setCursor(0, 54);
  display.print("Rate: ");
  display.print(sampleRate);
  display.println(" Hz");

  display.display();
}

String makeImuRawJson(
  unsigned long timestampMs,
  sensors_event_t& acceleration,
  sensors_event_t& gyro,
  sensors_event_t& temperature
) {
  String json = "{";
  json += "\"source\":\"imu_raw\",";
  json += "\"timestamp_ms\":";
  json += String(timestampMs);
  json += ",";
  json += "\"ax\":";
  json += String(acceleration.acceleration.x, 4);
  json += ",";
  json += "\"ay\":";
  json += String(acceleration.acceleration.y, 4);
  json += ",";
  json += "\"az\":";
  json += String(acceleration.acceleration.z, 4);
  json += ",";
  json += "\"gx\":";
  json += String(gyro.gyro.x, 6);
  json += ",";
  json += "\"gy\":";
  json += String(gyro.gyro.y, 6);
  json += ",";
  json += "\"gz\":";
  json += String(gyro.gyro.z, 6);
  json += ",";
  json += "\"temperature\":";
  json += String(temperature.temperature, 2);
  json += "}";

  return json;
}

void handleWebSocketEvent(
  uint8_t clientNumber,
  WStype_t eventType,
  uint8_t* payload,
  size_t length
) {
  (void)payload;
  (void)length;

  if (eventType == WStype_CONNECTED) {
    IPAddress remoteIp = webSocket.remoteIP(clientNumber);
    Serial.print("WebSocket client connected: ");
    Serial.println(remoteIp);

    if (oledFailed) {
      webSocket.sendTXT(clientNumber, "{\"source\":\"system\",\"status\":\"oled_failed\"}");
    }

    String json = "{\"source\":\"system\",\"status\":\"";
    json += latestSystemStatus;
    json += "\"}";
    webSocket.sendTXT(clientNumber, json);
  }

  if (eventType == WStype_DISCONNECTED) {
    Serial.print("WebSocket client disconnected: ");
    Serial.println(clientNumber);
  }
}

void connectWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting to WiFi");
  showOledStatus("WiFi...", "-", 0);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("WiFi connected. IP address: ");
  Serial.println(WiFi.localIP());
}

// =====================
// SETUP
// =====================
void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("=== ReMotion IMU WebSocket Streamer ===");
  Serial.println("OLED: SDA 21, SCL 22");
  Serial.println("MPU : SDA 32, SCL 33");
  Serial.println("WebSocket: port 81");
  Serial.println("Replace WIFI_SSID and WIFI_PASSWORD before uploading.");

  Wire.begin(OLED_SDA, OLED_SCL);
  MPUWire.begin(MPU_SDA, MPU_SCL);

  oledReady = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);

  if (!oledReady) {
    sendSystemStatus("oled_failed");
  } else {
    display.clearDisplay();
    display.setTextColor(WHITE);
    showOledStatus("Booting", "-", 0);
  }

  connectWifi();

  webSocket.begin();
  webSocket.onEvent(handleWebSocketEvent);

  showOledStatus("Init MPU", WiFi.localIP().toString(), 0);

  if (!mpu.begin(0x68, &MPUWire)) {
    sendSystemStatus("mpu_failed");
    showOledStatus("MPU Failed", WiFi.localIP().toString(), 0);
    while (1) {
      webSocket.loop();
      delay(100);
    }
  }

  mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

  sendSystemStatus("raw_stream_ready");
  showOledStatus("Ready", WiFi.localIP().toString(), 20);
}

// =====================
// LOOP
// =====================
void loop() {
  webSocket.loop();

  unsigned long now = millis();

  if (now - lastSendTime >= SEND_INTERVAL_MS) {
    lastSendTime = now;

    sensors_event_t acceleration;
    sensors_event_t gyro;
    sensors_event_t temperature;
    mpu.getEvent(&acceleration, &gyro, &temperature);

    sendJson(makeImuRawJson(now, acceleration, gyro, temperature));
  }

  if (now - lastOledUpdate >= OLED_INTERVAL_MS) {
    lastOledUpdate = now;
    showOledStatus("Streaming", WiFi.localIP().toString(), 20);
  }
}
