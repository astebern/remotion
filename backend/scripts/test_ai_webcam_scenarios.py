import sys
import time
from collections.abc import Callable
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"
ACTIVE_EXERCISE_TYPES = (
    "elbow_flexion",
    "front_arm_raise",
    "side_arm_raise",
    "circular_motion",
    "finger_extension",
)


def now_ms() -> int:
    return int(time.time() * 1000)


def get_json(endpoint: str) -> dict[str, Any]:
    response = requests.get(f"{BASE_URL}{endpoint}", timeout=5)
    response.raise_for_status()
    return response.json()


def post_json(endpoint: str, payload: dict[str, Any]) -> dict[str, Any]:
    response = requests.post(f"{BASE_URL}{endpoint}", json=payload, timeout=5)
    response.raise_for_status()
    return response.json()


def check_backend() -> None:
    try:
        health = get_json("/")
    except requests.RequestException as exc:
        print(f"Error connecting to backend at {BASE_URL}: {exc}")
        sys.exit(1)

    print("Backend health OK:", health)


def post_baseline_for_exercise(exercise_type: str) -> None:
    if exercise_type == "finger_extension":
        post_json(
            "/api/finger-extension-data",
            {
                "source": "finger_extension",
                "patient_id": PATIENT_ID,
                "exercise_type": "finger_extension",
                "timestamp_ms": now_ms(),
                "flex_raw": 1840,
                "flex_normalized": 62.5,
                "extension_angle": 38.0,
                "extension_percent": 65.0,
                "extension_status": "EXTENDING",
                "extension_rep_count": 8,
                "peak_extension": 78.2,
                "average_extension": 54.7,
                "extension_force_indicator": 58.0,
            },
        )
        return

    post_json(
        "/api/imu-data",
        {
            "source": "imu",
            "patient_id": PATIENT_ID,
            "exercise_type": exercise_type,
            "timestamp_ms": now_ms(),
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
        },
    )


def warning_equals(expected: str) -> Callable[[str], bool]:
    return lambda warning: warning == expected


def warning_contains(*tokens: str) -> Callable[[str], bool]:
    return lambda warning: all(token.lower() in warning.lower() for token in tokens)


SCENARIOS: tuple[dict[str, Any], ...] = (
    {
        "name": "normal upright posture",
        "payload": {
            "valid_camera_frame": True,
            "shoulder_raise_detected": False,
            "body_tilt_detected": False,
            "left_shoulder_y": 0.42,
            "right_shoulder_y": 0.42,
            "trunk_tilt_angle": 2.0,
        },
        "expected": "Posture acceptable",
        "check": warning_equals("Posture acceptable"),
    },
    {
        "name": "intentional shoulder compensation",
        "payload": {
            "valid_camera_frame": True,
            "shoulder_raise_detected": True,
            "body_tilt_detected": False,
            "left_shoulder_y": 0.40,
            "right_shoulder_y": 0.45,
            "trunk_tilt_angle": 3.0,
        },
        "expected": "contains Shoulder",
        "check": warning_contains("Shoulder"),
    },
    {
        "name": "intentional body tilt",
        "payload": {
            "valid_camera_frame": True,
            "shoulder_raise_detected": False,
            "body_tilt_detected": True,
            "left_shoulder_y": 0.42,
            "right_shoulder_y": 0.42,
            "trunk_tilt_angle": 4.0,
        },
        "expected": "contains Body tilt",
        "check": warning_contains("Body tilt"),
    },
    {
        "name": "invalid partial frame",
        "payload": {
            "valid_camera_frame": False,
            "shoulder_raise_detected": True,
            "body_tilt_detected": True,
            "left_shoulder_y": 0.42,
            "right_shoulder_y": 0.42,
            "trunk_tilt_angle": 25.0,
        },
        "expected": "Camera frame is unclear",
        "check": warning_equals("Camera frame is unclear"),
    },
    {
        "name": "combined shoulder compensation and body tilt",
        "payload": {
            "valid_camera_frame": True,
            "shoulder_raise_detected": True,
            "body_tilt_detected": True,
            "left_shoulder_y": 0.40,
            "right_shoulder_y": 0.45,
            "trunk_tilt_angle": 12.0,
        },
        "expected": "contains Shoulder and body tilt",
        "check": warning_contains("Shoulder", "body tilt"),
    },
)


def post_posture_scenario(
    exercise_type: str,
    scenario_payload: dict[str, Any],
) -> None:
    post_json(
        "/api/posture-data",
        {
            "source": "camera",
            "patient_id": PATIENT_ID,
            "exercise_type": exercise_type,
            "timestamp_ms": now_ms(),
            **scenario_payload,
        },
    )


def get_exercise_result(exercise_type: str) -> dict[str, Any]:
    return get_json(
        f"/api/exercise-result?patient_id={PATIENT_ID}&exercise_type={exercise_type}"
    )


def run_scenario(exercise_type: str, scenario: dict[str, Any]) -> bool:
    post_posture_scenario(exercise_type, scenario["payload"])
    result = get_exercise_result(exercise_type)
    warning = str(result.get("posture_warning", ""))
    feedback = str(result.get("feedback", ""))
    is_pass = bool(scenario["check"](warning))

    print(f"  [Scenario: {scenario['name']}]")
    print(f"    Expected warning: {scenario['expected']}")
    print(f"    Received warning: {warning!r}")
    print(f"    Received feedback: {feedback!r}")
    print(f"    Result: {'PASS' if is_pass else 'FAIL'}")

    return is_pass


def main() -> None:
    check_backend()
    all_passed = True

    print("\nAI webcam scenario validation uses synthetic posture payloads only.")
    print("It does not replace real webcam runtime validation.\n")

    for exercise_type in ACTIVE_EXERCISE_TYPES:
        print(f"[Exercise: {exercise_type}]")
        post_baseline_for_exercise(exercise_type)

        for scenario in SCENARIOS:
            if not run_scenario(exercise_type, scenario):
                all_passed = False

        print()

    if all_passed:
        print("All AI webcam posture scenarios passed for active exercises.")
        sys.exit(0)

    print("One or more AI webcam posture scenarios failed.")
    sys.exit(1)


if __name__ == "__main__":
    main()
