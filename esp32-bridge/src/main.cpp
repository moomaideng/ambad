#include <Arduino.h>
#include <WebSocketsClient.h>
#include <WiFi.h>

#include "secrets.h"

WebSocketsClient ws;
bool wsConnected = false;
String line;
unsigned long lastPingMs = 0;

constexpr int STM32_RX_PIN = 18;           // STM32 (PA9 / D8)
constexpr int STM32_TX_PIN = 17;           // STM32 (PA10 / D2)
constexpr unsigned long STM32_BAUD = 115200;

void onWsEvent(WStype_t type, uint8_t* payload, size_t len) {
    if (type == WStype_CONNECTED) {
        wsConnected = true;
        Serial.println("[WS] Connected");
    } else if (type == WStype_DISCONNECTED) {
        wsConnected = false;
        Serial.println("[WS] Disconnected");
    } else if (type == WStype_TEXT) {
        String msg(reinterpret_cast<char*>(payload), len);
        if (msg == "pong") return;
        Serial.printf("[WS RX] %s\n", msg.c_str());
        Serial1.println(msg); // to stm32
    }
}

void setup() {
    Serial.begin(115200);
    Serial1.begin(STM32_BAUD, SERIAL_8N1, STM32_RX_PIN, STM32_TX_PIN); // with stm32

    WiFi.begin(WIFI_SSID, WIFI_PASS);
    while (WiFi.status() != WL_CONNECTED) delay(300);
    Serial.printf("WiFi OK: %s\n", WiFi.localIP().toString().c_str());

#if WS_USE_SSL
    ws.beginSSL(WS_HOST, WS_PORT, "/websocket?role=device");
#else
    ws.begin(WS_HOST, WS_PORT, "/websocket?role=device");
#endif
    ws.onEvent(onWsEvent);
    ws.setReconnectInterval(3000);
}

void loop() {
    ws.loop();

    // Read input from STM32 over Serial1
    while (Serial1.available()) {
        char c = static_cast<char>(Serial1.read());
        if (c == '\n') {
            line.trim();
            if (line.length() > 0 && wsConnected) {
                ws.sendTXT(line); // send to websocket
                Serial.printf("[TX] %s\n", line.c_str()); // for debug, send to labtop
            }
            line = "";
        } else if (c != '\r') {
            line += c;
        }
    }

    if (wsConnected && millis() - lastPingMs >= 25000) {
        lastPingMs = millis();
        ws.sendTXT("ping");
    }
}