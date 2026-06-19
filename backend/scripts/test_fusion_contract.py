import json
import sys
import time
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"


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


def seed_contract_demo_data() -> None:
    post_json(
        "/api/imu-data",
        {
            "source": "imu",
            "patient_id": PATIENT_ID,
            "exercise_type": "elbow_flexion",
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
    print("Contract demo data seeded.")


def get_exercise_result(exercise_type: str) -> dict[str, Any]:
    return get_json(
        f"/api/exercise-result?patient_id={PATIENT_ID}&exercise_type={exercise_type}"
    )


def assert_contract(condition: bool, message: str, errors: list[str]) -> None:
    if not condition:
        errors.append(message)


def validate_common_contract(
    result: dict[str, Any],
    label: str,
    errors: list[str],
) -> None:
    assert_contract("data_sources" in result, f"{label} missing data_sources", errors)
    assert_contract(
        "score_breakdown" in result,
        f"{label} missing score_breakdown",
        errors,
    )
    assert_contract(
        "result_confidence" in result,
        f"{label} missing result_confidence",
        errors,
    )
    assert_contract(
        result.get("result_confidence") in {"high", "medium", "low"},
        f"{label} has invalid result_confidence",
        errors,
    )


def main() -> None:
    check_backend()
    seed_contract_demo_data()

    elbow_result = get_exercise_result("elbow_flexion")
    finger_result = get_exercise_result("finger_extension")
    errors: list[str] = []

    validate_common_contract(elbow_result, "elbow_flexion", errors)
    validate_common_contract(finger_result, "finger_extension", errors)

    elbow_sources = elbow_result.get("data_sources", {})
    finger_sources = finger_result.get("data_sources", {})

    assert_contract(
        elbow_sources.get("finger_extension") == "not_relevant",
        "elbow_flexion.data_sources.finger_extension must be not_relevant",
        errors,
    )
    assert_contract(
        elbow_result.get("extension_force_indicator") is None,
        "elbow_flexion.extension_force_indicator must be null",
        errors,
    )
    assert_contract(
        finger_sources.get("imu") == "not_relevant",
        "finger_extension.data_sources.imu must be not_relevant",
        errors,
    )
    assert_contract(
        finger_result.get("extension_force_indicator") is not None,
        "finger_extension.extension_force_indicator must exist when finger data exists",
        errors,
    )

    print("\nExample elbow_flexion result:")
    print(json.dumps(elbow_result, indent=2, ensure_ascii=False))
    print("\nExample finger_extension result:")
    print(json.dumps(finger_result, indent=2, ensure_ascii=False))

    if errors:
        print("\nFusion contract validation failed:")
        for error in errors:
            print(f"- {error}")
        sys.exit(1)

    print("\nFusion contract validation passed.")


if __name__ == "__main__":
    main()
