import argparse
import json
import time
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"


def now_ms() -> int:
    return int(time.time() * 1000)


def build_payload(
    rep_count: int,
    extension_angle: float,
    extension_status: str,
) -> dict[str, Any]:
    extension_percent = min(100.0, round((extension_angle / 80.0) * 100, 1))
    force_indicator = min(82.0, 42.0 + rep_count * 5.2)

    return {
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
        "extension_force_indicator": round(force_indicator, 1),
    }


def post_payload(base_url: str, payload: dict[str, Any]) -> dict[str, Any]:
    response = requests.post(
        f"{base_url}/api/finger-extension-data",
        json=payload,
        timeout=10,
    )
    response.raise_for_status()
    return response.json()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Send live Finger Extension demo payloads to the ReMotion backend."
    )
    parser.add_argument("--backend-url", default=BASE_URL)
    parser.add_argument("--reps", type=int, default=5)
    parser.add_argument("--interval-ms", type=int, default=500)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    reps = max(1, args.reps)
    interval_seconds = max(0, args.interval_ms) / 1000

    print(f"Backend URL: {args.backend_url}")
    print("Exercise type: finger_extension")
    print(f"Demo reps: {reps}")

    for rep_count in range(1, reps + 1):
        for extension_angle, extension_status in ((66.0, "EXTENDING"), (42.0, "RELEASING")):
            payload = build_payload(rep_count, extension_angle, extension_status)
            result = post_payload(args.backend_url, payload)
            print(json.dumps(result, indent=2, ensure_ascii=False))
            time.sleep(max(0.05, interval_seconds / 2))
        if rep_count < reps:
            time.sleep(interval_seconds)

    print("Live Finger Extension demo payloads sent.")


if __name__ == "__main__":
    main()
