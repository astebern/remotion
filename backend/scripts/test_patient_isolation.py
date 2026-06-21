import argparse
import json
import math
import sys
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


BASE_URL = "http://127.0.0.1:8000"


def now_ms() -> int:
    return int(time.time() * 1000)


def request_json(
    method: str,
    url: str,
    payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    request = Request(
        url,
        data=body,
        method=method,
        headers={"Content-Type": "application/json"},
    )

    try:
        with urlopen(request, timeout=10) as response:
            response_body = response.read().decode("utf-8")
            return json.loads(response_body) if response_body else {}
    except HTTPError as error:
        error_body = error.read().decode("utf-8", errors="replace")
        raise AssertionError(
            f"{method} {url} failed with HTTP {error.code}: {error_body}"
        ) from error
    except URLError as error:
        raise AssertionError(f"{method} {url} failed: {error}") from error


def make_url(base_url: str, path: str, params: dict[str, str] | None = None) -> str:
    if not params:
        return f"{base_url}{path}"

    return f"{base_url}{path}?{urlencode(params)}"


def start_session(
    base_url: str,
    patient_id: str,
    exercise_type: str,
) -> dict[str, Any]:
    return request_json(
        "POST",
        make_url(base_url, "/api/session/start"),
        {
            "patient_id": patient_id,
            "exercise_type": exercise_type,
        },
    )


def stop_session(
    base_url: str,
    patient_id: str,
    session_id: str,
) -> dict[str, Any]:
    return request_json(
        "POST",
        make_url(base_url, "/api/session/stop"),
        {
            "patient_id": patient_id,
            "session_id": session_id,
        },
    )


def fetch_session_result(
    base_url: str,
    patient_id: str,
    session_id: str,
) -> dict[str, Any]:
    return request_json(
        "GET",
        make_url(
            base_url,
            "/api/session-result",
            {
                "patient_id": patient_id,
                "session_id": session_id,
            },
        ),
    )


def fetch_session_history(base_url: str, patient_id: str) -> dict[str, Any]:
    return request_json(
        "GET",
        make_url(base_url, "/api/session-history", {"patient_id": patient_id}),
    )


def fetch_patient_progress(base_url: str, patient_id: str) -> dict[str, Any]:
    return request_json(
        "GET",
        make_url(base_url, "/api/patient-progress", {"patient_id": patient_id}),
    )


def send_imu_payload(
    base_url: str,
    patient_id: str,
    exercise_type: str,
    rep_count: int,
) -> None:
    pitch = min(72.0, 30.0 + rep_count * 8.0)
    roll = 4.0 + math.sin(rep_count) * 2.0
    payload = {
        "source": "imu",
        "patient_id": patient_id,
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
    request_json("POST", make_url(base_url, "/api/imu-data"), payload)


def send_finger_extension_payload(
    base_url: str,
    patient_id: str,
    rep_count: int,
) -> None:
    for extension_angle, extension_status in ((66.0, "EXTENDING"), (42.0, "RELEASING")):
        extension_percent = min(100.0, round((extension_angle / 80.0) * 100, 1))
        payload = {
            "source": "finger_extension",
            "patient_id": patient_id,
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
        request_json("POST", make_url(base_url, "/api/finger-extension-data"), payload)


def assert_equal(actual: Any, expected: Any, message: str) -> None:
    if actual != expected:
        raise AssertionError(f"{message}: expected {expected!r}, got {actual!r}")


def assert_true(value: bool, message: str) -> None:
    if not value:
        raise AssertionError(message)


def assert_history_isolated(
    history: dict[str, Any],
    expected_patient_id: str,
    expected_session_id: str,
    expected_count: int,
) -> None:
    sessions = history.get("sessions", [])

    assert_equal(
        len(sessions),
        expected_count,
        f"{expected_patient_id} session-history count",
    )
    assert_true(
        all(session.get("patient_id") == expected_patient_id for session in sessions),
        f"{expected_patient_id} history contains a different patient_id",
    )
    assert_true(
        any(session.get("session_id") == expected_session_id for session in sessions),
        f"{expected_patient_id} history is missing session {expected_session_id}",
    )


def assert_progress(
    progress: dict[str, Any],
    expected_patient_id: str,
    expected_repetitions: int,
    expected_sessions: int,
) -> None:
    assert_equal(
        progress.get("completed_session_count"),
        expected_sessions,
        f"{expected_patient_id} completed_session_count",
    )
    assert_equal(
        progress.get("total_valid_repetitions"),
        expected_repetitions,
        f"{expected_patient_id} total_valid_repetitions",
    )
    assert_equal(
        progress.get("data_basis"),
        "session_history",
        f"{expected_patient_id} data_basis",
    )


def run_patient_a_scenario(base_url: str, patient_id: str) -> dict[str, Any]:
    session = start_session(base_url, patient_id, "elbow_flexion")
    session_id = session["session_id"]
    assert_equal(session["status"], "running", "Patient A start status")

    for rep_count in range(1, 4):
        send_imu_payload(base_url, patient_id, "elbow_flexion", rep_count)
        time.sleep(0.05)

    stop_response = stop_session(base_url, patient_id, session_id)
    assert_equal(stop_response["status"], "completed", "Patient A stop status")

    result = fetch_session_result(base_url, patient_id, session_id)
    history = fetch_session_history(base_url, patient_id)
    progress = fetch_patient_progress(base_url, patient_id)

    assert_equal(result["exercise_type"], "elbow_flexion", "Patient A exercise_type")
    assert_equal(result["valid_repetition"], 3, "Patient A valid_repetition")
    assert_equal(result["data_sources"]["imu"], "live", "Patient A IMU source")
    assert_equal(
        result["data_sources"]["finger_extension"],
        "not_relevant",
        "Patient A finger source",
    )
    assert_history_isolated(history, patient_id, session_id, 1)
    assert_progress(progress, patient_id, 3, 1)

    return {
        "patient_id": patient_id,
        "session_id": session_id,
        "result": result,
        "history": history,
        "progress": progress,
    }


def run_patient_b_scenario(base_url: str, patient_id: str) -> dict[str, Any]:
    session = start_session(base_url, patient_id, "finger_extension")
    session_id = session["session_id"]
    assert_equal(session["status"], "running", "Patient B start status")

    for rep_count in range(1, 3):
        send_finger_extension_payload(base_url, patient_id, rep_count)
        time.sleep(0.05)

    stop_response = stop_session(base_url, patient_id, session_id)
    assert_equal(stop_response["status"], "completed", "Patient B stop status")

    result = fetch_session_result(base_url, patient_id, session_id)
    history = fetch_session_history(base_url, patient_id)
    progress = fetch_patient_progress(base_url, patient_id)

    assert_equal(result["exercise_type"], "finger_extension", "Patient B exercise_type")
    assert_equal(result["valid_repetition"], 2, "Patient B valid_repetition")
    assert_equal(
        result["data_sources"]["finger_extension"],
        "live",
        "Patient B finger source",
    )
    assert_equal(result["data_sources"]["imu"], "not_relevant", "Patient B IMU source")
    assert_history_isolated(history, patient_id, session_id, 1)
    assert_progress(progress, patient_id, 2, 1)

    return {
        "patient_id": patient_id,
        "session_id": session_id,
        "result": result,
        "history": history,
        "progress": progress,
    }


def assert_cross_patient_isolation(
    base_url: str,
    patient_a: dict[str, Any],
    patient_b: dict[str, Any],
) -> None:
    patient_a_id = patient_a["patient_id"]
    patient_b_id = patient_b["patient_id"]
    patient_a_session_id = patient_a["session_id"]
    patient_b_session_id = patient_b["session_id"]
    patient_a_history = fetch_session_history(base_url, patient_a_id)
    patient_b_history = fetch_session_history(base_url, patient_b_id)
    patient_a_progress = fetch_patient_progress(base_url, patient_a_id)
    patient_b_progress = fetch_patient_progress(base_url, patient_b_id)
    patient_a_session_ids = {
        session.get("session_id") for session in patient_a_history.get("sessions", [])
    }
    patient_b_session_ids = {
        session.get("session_id") for session in patient_b_history.get("sessions", [])
    }

    assert_true(
        patient_b_session_id not in patient_a_session_ids,
        "Patient A history contains Patient B session",
    )
    assert_true(
        patient_a_session_id not in patient_b_session_ids,
        "Patient B history contains Patient A session",
    )
    assert_progress(patient_a_progress, patient_a_id, 3, 1)
    assert_progress(patient_b_progress, patient_b_id, 2, 1)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Validate ReMotion multi-patient session isolation."
    )
    parser.add_argument("--backend-url", default=BASE_URL)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    run_id = now_ms()
    patient_a_id = f"P_ISO_A_{run_id}"
    patient_b_id = f"P_ISO_B_{run_id}"

    health = request_json("GET", make_url(args.backend_url, "/"))
    assert_equal(health.get("status"), "ok", "Backend health")

    patient_a = run_patient_a_scenario(args.backend_url, patient_a_id)
    patient_b = run_patient_b_scenario(args.backend_url, patient_b_id)
    assert_cross_patient_isolation(args.backend_url, patient_a, patient_b)

    print("PATIENT ISOLATION TEST PASSED")
    print("Patient A scenario:")
    print(
        json.dumps(
            {
                "patient_id": patient_a_id,
                "session_id": patient_a["session_id"],
                "exercise_type": patient_a["result"]["exercise_type"],
                "valid_repetition": patient_a["result"]["valid_repetition"],
                "completed_session_count": patient_a["progress"][
                    "completed_session_count"
                ],
                "total_valid_repetitions": patient_a["progress"][
                    "total_valid_repetitions"
                ],
            },
            indent=2,
            ensure_ascii=False,
        )
    )
    print("Patient B scenario:")
    print(
        json.dumps(
            {
                "patient_id": patient_b_id,
                "session_id": patient_b["session_id"],
                "exercise_type": patient_b["result"]["exercise_type"],
                "valid_repetition": patient_b["result"]["valid_repetition"],
                "completed_session_count": patient_b["progress"][
                    "completed_session_count"
                ],
                "total_valid_repetitions": patient_b["progress"][
                    "total_valid_repetitions"
                ],
            },
            indent=2,
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    try:
        main()
    except AssertionError as error:
        print(f"PATIENT ISOLATION TEST FAILED: {error}", file=sys.stderr)
        sys.exit(1)
