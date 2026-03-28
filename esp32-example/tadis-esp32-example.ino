/*
  TADIS ESP32 Example

  Sensors:
  - HC-SR04 ultrasonic distance (water level proxy)
  - YF-S201 flow sensor (pulse output)

  Sends JSON to:
    POST http://<server-host>:5000/api/sensors/reading

  Notes:
  - You must create the Sensor in MongoDB first (matching sensorId).
  - Adjust calibration constants for your installation.
*/

#include <WiFi.h>
#include <HTTPClient.h>

// ----------------------------
// WiFi + API config
// ----------------------------
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";

// Example: "http://192.168.1.10:5000/api/sensors/reading"
const char* API_URL = "http://YOUR_SERVER_IP:5000/api/sensors/reading";

// Must match a Sensor.sensorId in your DB
const char* SENSOR_ID = "SEN-001";

// ----------------------------
// HC-SR04 pins
// ----------------------------
static const int TRIG_PIN = 5;
static const int ECHO_PIN = 18;

// Tank/drain calibration:
// distanceCm: measured from sensor to water surface.
// Convert to "waterLevelCm" by defining a max depth reference.
static const float MAX_DEPTH_CM = 150.0f;

// ----------------------------
// YF-S201 pins + flow calibration
// ----------------------------
static const int FLOW_PIN = 27;
volatile unsigned long flowPulses = 0;

// Typical: ~450 pulses per liter for many YF-S201 units (varies!)
static const float PULSES_PER_LITER = 450.0f;

void IRAM_ATTR onFlowPulse() {
  flowPulses++;
}

// ----------------------------
// Helpers
// ----------------------------
static float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // timeout 30ms
  if (duration <= 0) return NAN;

  // Speed of sound ~343 m/s => 0.0343 cm/us
  // Divide by 2 for round-trip
  float distance = (duration * 0.0343f) / 2.0f;
  return distance;
}

static float clampf(float v, float lo, float hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

static void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(250);
  }
}

static bool postReadingJson(float waterLevelCm, float flowRateLpm) {
  if (WiFi.status() != WL_CONNECTED) return false;

  HTTPClient http;
  http.begin(API_URL);
  http.addHeader("Content-Type", "application/json");

  // capturedAt in ISO8601 is optional; backend will default.
  // Build minimal JSON string without ArduinoJson dependency.
  String payload = "{";
  payload += "\"sensorId\":\""; payload += SENSOR_ID; payload += "\",";
  payload += "\"waterLevelCm\":"; payload += String(waterLevelCm, 1); payload += ",";
  payload += "\"flowRateLpm\":"; payload += String(flowRateLpm, 2);
  payload += "}";

  int code = http.POST(payload);
  String resp = http.getString();
  http.end();

  // Success: 201
  return (code >= 200 && code < 300);
}

void setup() {
  Serial.begin(115200);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), onFlowPulse, RISING);

  ensureWifi();
  Serial.println(WiFi.status() == WL_CONNECTED ? "[WIFI] connected" : "[WIFI] not connected");
}

void loop() {
  ensureWifi();

  // Measure flow over a 2s window, then convert to LPM
  flowPulses = 0;
  unsigned long start = millis();
  delay(2000);
  unsigned long pulses = flowPulses;
  unsigned long elapsedMs = millis() - start;

  float liters = pulses / PULSES_PER_LITER;
  float minutes = (elapsedMs / 1000.0f) / 60.0f;
  float flowRateLpm = minutes > 0 ? liters / minutes : 0.0f;

  // Ultrasonic distance -> water level
  float distanceCm = readDistanceCm();
  float waterLevelCm = 0.0f;
  if (!isnan(distanceCm)) {
    waterLevelCm = clampf(MAX_DEPTH_CM - distanceCm, 0.0f, MAX_DEPTH_CM);
  }

  bool ok = postReadingJson(waterLevelCm, flowRateLpm);
  Serial.print("[POST] waterLevelCm=");
  Serial.print(waterLevelCm, 1);
  Serial.print(" flowRateLpm=");
  Serial.print(flowRateLpm, 2);
  Serial.print(" -> ");
  Serial.println(ok ? "OK" : "FAIL");

  // Send every 30 seconds
  delay(30000);
}

