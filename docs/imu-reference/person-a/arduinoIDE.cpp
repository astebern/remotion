#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>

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

// =====================
// MPU CONFIG
// =====================
Adafruit_MPU6050 mpu;

// Buat I2C bus kedua untuk MPU6050
TwoWire MPUWire = TwoWire(1);

// =====================
// TIMING
// =====================
unsigned long lastSendTime = 0;
unsigned long lastOledUpdate = 0;

const unsigned long SEND_INTERVAL_MS = 50;   // 20 Hz
const unsigned long OLED_INTERVAL_MS = 500;  // OLED update lebih lambat

// =====================
// OLED HELPER
// =====================
void showOledStatus(const char* status, int sampleRate) {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(WHITE);

  display.setCursor(0, 0);
  display.println("ReMotion IMU");

  display.setCursor(0, 16);
  display.println("RAW STREAM MODE");

  display.setCursor(0, 32);
  display.print("Status: ");
  display.println(status);

  display.setCursor(0, 48);
  display.print("Rate: ");
  display.print(sampleRate);
  display.println(" Hz");

  display.display();
}

// =====================
// SETUP
// =====================
void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("=== ReMotion Raw Streamer ===");
  Serial.println("OLED: SDA 21, SCL 22");
  Serial.println("MPU : SDA 32, SCL 33");

  // Init I2C bus untuk OLED
  Wire.begin(OLED_SDA, OLED_SCL);

  // Init I2C bus kedua untuk MPU6050
  MPUWire.begin(MPU_SDA, MPU_SCL);

  // Init OLED di bus Wire
  if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    Serial.println("{\"source\":\"system\",\"status\":\"oled_failed\"}");
    while (1);
  }

  display.clearDisplay();
  display.setTextColor(WHITE);
  showOledStatus("Init MPU", 0);

  // Init MPU6050 di bus MPUWire, bukan Wire default
  if (!mpu.begin(0x68, &MPUWire)) {
    Serial.println("{\"source\":\"system\",\"status\":\"mpu_failed\"}");
    showOledStatus("MPU Failed", 0);
    while (1);
  }

  mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

  Serial.println("{\"source\":\"system\",\"status\":\"raw_stream_ready\"}");
  showOledStatus("Ready", 20);
}

// =====================
// LOOP
// =====================
void loop() {
  unsigned long now = millis();

  if (now - lastSendTime >= SEND_INTERVAL_MS) {
    lastSendTime = now;

    sensors_event_t a, g, temp;
    mpu.getEvent(&a, &g, &temp);

    Serial.print("{");
    Serial.print("\"source\":\"imu_raw\",");
    Serial.print("\"timestamp_ms\":");
    Serial.print(now);
    Serial.print(",");

    Serial.print("\"ax\":");
    Serial.print(a.acceleration.x, 4);
    Serial.print(",");

    Serial.print("\"ay\":");
    Serial.print(a.acceleration.y, 4);
    Serial.print(",");

    Serial.print("\"az\":");
    Serial.print(a.acceleration.z, 4);
    Serial.print(",");

    Serial.print("\"gx\":");
    Serial.print(g.gyro.x, 6);
    Serial.print(",");

    Serial.print("\"gy\":");
    Serial.print(g.gyro.y, 6);
    Serial.print(",");

    Serial.print("\"gz\":");
    Serial.print(g.gyro.z, 6);
    Serial.print(",");

    Serial.print("\"temperature\":");
    Serial.print(temp.temperature, 2);

    Serial.println("}");
  }

  if (now - lastOledUpdate >= OLED_INTERVAL_MS) {
    lastOledUpdate = now;
    showOledStatus("Streaming", 20);
  }
}