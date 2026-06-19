import argparse
import json
import time
from typing import Any

import requests


BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"


def now_ms() -> int:
    return int(time.time() * 1000)


def build_payload(rep_count: int) -> dict[str, Any]:
    extension_percent = min(85.0, 35.0 + rep_count * 7.5)
    extension_angle = round((extension_percent / 100) * 60, 1)
    force_indicator = min(82.0, 42.0 + rep_count * 5.2)

    return {
        "source": "finger_extension",
        "patient_id": PATIENT_ID,
        "exercise_type": "finger_extension",
        "timestamp_ms": now_ms(),
        "flex_raw": 1500 + rep_count * 55,
        "flex_normalized": round(extension_percent, 1),
        "extension_angle": extension_angle,
        "extension_percent": round(extension_percent, 1),
        "extension_status": "EXTENDING" if rep_count > 0 else "IDLE",
        "extension_rep_count": rep_count,
        "peak_extension": round(min(90.0, extension_percent + 8), 1),
        "average_extension": round(max(0.0, extension_percent - 6), 1),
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
        payload = build_payload(rep_count)
        result = post_payload(args.backend_url, payload)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        if rep_count < reps:
            time.sleep(interval_seconds)

    print("Live Finger Extension demo payloads sent.")


if __name__ == "__main__":
    main()
