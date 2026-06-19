import argparse
import json
import math
import time
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"
ACTIVE_IMU_EXERCISES = {
    "elbow_flexion",
    "front_arm_raise",
    "side_arm_raise",
    "circular_motion",
}


def now_ms() -> int:
    return int(time.time() * 1000)


def build_payload(exercise_type: str, rep_count: int) -> dict[str, Any]:
    pitch = min(72.0, 28.0 + rep_count * 7.5)
    roll = 4.0 + math.sin(rep_count) * 2.0

    return {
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
        "motion_status": "MOVING" if rep_count > 0 else "IDLE",
        "rep_count": rep_count,
    }


def post_imu_payload(base_url: str, payload: dict[str, Any]) -> dict[str, Any]:
    response = requests.post(f"{base_url}/api/imu-data", json=payload, timeout=10)
    response.raise_for_status()
    return response.json()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Send live IMU demo payloads to the ReMotion backend."
    )
    parser.add_argument("--backend-url", default=BASE_URL)
    parser.add_argument("--exercise-type", default="elbow_flexion")
    parser.add_argument("--reps", type=int, default=5)
    parser.add_argument("--interval-ms", type=int, default=500)
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    if args.exercise_type not in ACTIVE_IMU_EXERCISES:
        allowed = ", ".join(sorted(ACTIVE_IMU_EXERCISES))
        raise SystemExit(f"Unsupported IMU exercise type. Use one of: {allowed}")

    reps = max(1, args.reps)
    interval_seconds = max(0, args.interval_ms) / 1000

    print(f"Backend URL: {args.backend_url}")
    print(f"Exercise type: {args.exercise_type}")
    print(f"Demo reps: {reps}")

    for rep_count in range(1, reps + 1):
        payload = build_payload(args.exercise_type, rep_count)
        result = post_imu_payload(args.backend_url, payload)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        if rep_count < reps:
            time.sleep(interval_seconds)

    print("Live IMU demo payloads sent.")


if __name__ == "__main__":
    main()
