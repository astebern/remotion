import json
import time
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"


def now_ms() -> int:
    return int(time.time() * 1000)


def build_demo_payloads() -> tuple[dict[str, Any], dict[str, Any]]:
    timestamp_ms = now_ms()

    imu_payload = {
        "source": "imu",
        "patient_id": PATIENT_ID,
        "exercise_type": "elbow_flexion",
        "timestamp_ms": timestamp_ms,
        "ax": 0.12,
        "ay": 0.05,
        "az": 9.81,
        "gx": 0.10,
        "gy": 0.32,
        "gz": 0.05,
        "pitch": 68.0,
        "roll": 4.8,
        "motion_status": "MOVING",
        "rep_count": 10,
    }

    finger_extension_payload = {
        "source": "finger_extension",
        "patient_id": PATIENT_ID,
        "exercise_type": "finger_extension",
        "flex_raw": 1840,
        "flex_normalized": 62.5,
        "extension_angle": 38.0,
        "extension_percent": 65.0,
        "extension_status": "EXTENDING",
        "extension_rep_count": 8,
        "peak_extension": 78.2,
        "average_extension": 54.7,
        "extension_force_indicator": 58.0
    }

    return imu_payload, finger_extension_payload


def post(endpoint: str, payload: dict[str, Any]) -> dict[str, Any]:
    response = requests.post(f"{BASE_URL}{endpoint}", json=payload, timeout=10)
    response.raise_for_status()
    return response.json()


def get(endpoint: str) -> dict[str, Any]:
    response = requests.get(f"{BASE_URL}{endpoint}", timeout=10)
    response.raise_for_status()
    return response.json()


def print_json(title: str, payload: dict[str, Any]) -> None:
    print(f"\n{title}")
    print(json.dumps(payload, indent=2, ensure_ascii=False))


def ensure_backend_available() -> None:
    try:
        health = get("/")
    except requests.RequestException as exc:
        raise SystemExit(
            "ReMotion backend is not reachable at "
            f"{BASE_URL}. Start uvicorn before seeding demo data.\n{exc}"
        ) from exc

    print_json("Backend health check:", health)


def main() -> None:
    ensure_backend_available()

    imu_payload, finger_extension_payload = build_demo_payloads()

    print_json("Posted IMU data:", post("/api/imu-data", imu_payload))
    print_json("Posted finger extension data:", post("/api/finger-extension-data", finger_extension_payload))
    print("\nPosture data is not seeded here. Run mediapipe_posture_stream.py for real AI webcam posture output.")

    result = get(
        f"/api/exercise-result?patient_id={PATIENT_ID}&exercise_type=elbow_flexion"
    )
    progress = get(f"/api/patient-progress?patient_id={PATIENT_ID}")
    dashboard = get(f"/api/dashboard-summary?patient_id={PATIENT_ID}")
    records_count = get("/api/sensor-records-count")

    print_json("Seeded exercise result:", result)
    print_json("Seeded patient progress:", progress)
    print_json("Seeded dashboard summary:", dashboard)
    print_json("Sensor records count:", records_count)
    print("\nDemo data seed completed.")


if __name__ == "__main__":
    main()
