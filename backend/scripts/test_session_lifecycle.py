import argparse
import json
import math
import time
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"


def now_ms() -> int:
    return int(time.time() * 1000)


def request_json(
    method: str,
    url: str,
    payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    response = requests.request(method, url, json=payload, timeout=10)
    response.raise_for_status()
    return response.json()


def start_session(base_url: str, exercise_type: str) -> dict[str, Any]:
    return request_json(
        "POST",
        f"{base_url}/api/session/start",
        {
            "patient_id": PATIENT_ID,
            "exercise_type": exercise_type,
        },
    )


def stop_session(base_url: str, session_id: str) -> dict[str, Any]:
    return request_json(
        "POST",
        f"{base_url}/api/session/stop",
        {
            "patient_id": PATIENT_ID,
            "session_id": session_id,
        },
    )


def fetch_session_result(base_url: str, session_id: str | None = None) -> dict[str, Any]:
    query = f"patient_id={PATIENT_ID}"
    if session_id:
        query += f"&session_id={session_id}"

    return request_json("GET", f"{base_url}/api/session-result?{query}")


def send_imu_payload(base_url: str, exercise_type: str, rep_count: int) -> None:
    pitch = min(72.0, 30.0 + rep_count * 8.0)
    roll = 4.0 + math.sin(rep_count) * 2.0
    payload = {
        "source": "imu",
        "patient_id": PATIENT_ID,
        "exercise_type": exercise_type,
        "timestamp_ms": now_ms(),
        "ax": round(0.10 + rep_count * 0.01, 3),
        "ay": 0.05,
        "az": 9.81,
        "gx": 0.10,
        "gy": round(0.20 + rep_count * 0.03, 3),
        "gz": 0.05,
        "pitch": round(pitch, 1),
        "roll": round(roll, 1),
        "motion_status": "MOVING",
        "rep_count": rep_count,
    }
    request_json("POST", f"{base_url}/api/imu-data", payload)


def send_finger_extension_payload(base_url: str, rep_count: int) -> None:
    for extension_angle, extension_status in ((66.0, "EXTENDING"), (42.0, "RELEASING")):
        extension_percent = min(100.0, round((extension_angle / 80.0) * 100, 1))
        payload = {
            "source": "finger_extension",
            "patient_id": PATIENT_ID,
            "exercise_type": "finger_extension",
            "timestamp_ms": now_ms(),
            "flex_raw": 1500 + rep_count * 55,
            "flex_normalized": extension_percent,
            "extension_angle": extension_angle,
            "extension_percent": extension_percent,
            "extension_status": extension_status,
            "extension_rep_count": rep_count,
            "peak_extension": 66.0,
            "average_extension": 54.0,
            "extension_force_indicator": round(min(82.0, 42.0 + rep_count * 5.2), 1),
        }
        request_json("POST", f"{base_url}/api/finger-extension-data", payload)


def send_posture_payload(base_url: str, exercise_type: str) -> None:
    payload = {
        "source": "camera",
        "patient_id": PATIENT_ID,
        "exercise_type": exercise_type,
        "timestamp_ms": now_ms(),
        "shoulder_raise_detected": False,
        "body_tilt_detected": False,
        "valid_camera_frame": True,
        "left_shoulder_y": 0.42,
        "right_shoulder_y": 0.43,
        "trunk_tilt_angle": 3.5,
    }
    request_json("POST", f"{base_url}/api/posture-data", payload)


def assert_equal(actual: Any, expected: Any, message: str) -> None:
    if actual != expected:
        raise AssertionError(f"{message}: expected {expected!r}, got {actual!r}")


def assert_true(value: bool, message: str) -> None:
    if not value:
        raise AssertionError(message)


def run_elbow_session(base_url: str) -> dict[str, Any]:
    session = start_session(base_url, "elbow_flexion")
    session_id = session["session_id"]
    assert_equal(session["status"], "running", "Elbow start status")

    for rep_count in range(1, 4):
        send_imu_payload(base_url, "elbow_flexion", rep_count)
        time.sleep(0.05)

    send_posture_payload(base_url, "elbow_flexion")
    stop_response = stop_session(base_url, session_id)
    result = fetch_session_result(base_url, session_id)

    assert_equal(stop_response["status"], "completed", "Elbow stop status")
    assert_equal(
        stop_response["session"]["status"],
        "completed",
        "Elbow nested session status",
    )
    assert_equal(result["status"], "completed", "Elbow result status")
    assert_true(result["duration_seconds"] >= 0, "Elbow duration should exist")
    assert_equal(result["valid_repetition"], 3, "Elbow reps should be exactly 3")
    assert_equal(result["data_sources"]["imu"], "live", "Elbow IMU source")
    assert_equal(
        result["data_sources"]["finger_extension"],
        "not_relevant",
        "Elbow finger source",
    )
    assert_equal(result["data_sources"]["posture"], "live", "Elbow posture source")

    return result


def run_finger_extension_session(base_url: str) -> dict[str, Any]:
    session = start_session(base_url, "finger_extension")
    session_id = session["session_id"]
    assert_equal(session["status"], "running", "Finger start status")

    for rep_count in range(1, 4):
        send_finger_extension_payload(base_url, rep_count)
        time.sleep(0.05)

    stop_response = stop_session(base_url, session_id)
    result = fetch_session_result(base_url, session_id)
    latest_result = fetch_session_result(base_url)

    assert_equal(stop_response["status"], "completed", "Finger stop status")
    assert_equal(result["status"], "completed", "Finger result status")
    assert_equal(
        result["valid_repetition"],
        3,
        "Finger Extension reps should be exactly 3",
    )
    assert_equal(result["data_sources"]["imu"], "not_relevant", "Finger IMU source")
    assert_equal(
        result["data_sources"]["finger_extension"],
        "live",
        "Finger Extension source",
    )
    assert_true(
        result["extension_force_indicator"] is not None,
        "Finger Extension indicator should be available",
    )
    assert_equal(
        latest_result["session_id"],
        result["session_id"],
        "Latest session result should be the completed finger session",
    )

    return result


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Validate the ReMotion backend session lifecycle MVP."
    )
    parser.add_argument("--backend-url", default=BASE_URL)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    health = request_json("GET", f"{args.backend_url}/")
    assert_equal(health["status"], "ok", "Backend health")

    elbow_result = run_elbow_session(args.backend_url)
    finger_result = run_finger_extension_session(args.backend_url)

    print("SESSION LIFECYCLE TEST PASSED")
    print("Elbow result:")
    print(json.dumps(elbow_result, indent=2, ensure_ascii=False))
    print("Finger Extension result:")
    print(json.dumps(finger_result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
