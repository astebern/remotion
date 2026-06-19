import sys
import time
import requests

BASE_URL = "http://127.0.0.1:8000"
PATIENT_ID = "P001"
EXERCISE_TYPE = "elbow_flexion"

def now_ms() -> int:
    return int(time.time() * 1000)

def check_backend():
    try:
        response = requests.get(f"{BASE_URL}/", timeout=5)
        response.raise_for_status()
        print("Backend health OK:", response.json())
    except Exception as e:
        print(f"Error connecting to backend: {e}")
        sys.exit(1)

def post_imu_baseline():
    payload = {
        "source": "imu",
        "patient_id": PATIENT_ID,
        "exercise_type": EXERCISE_TYPE,
        "timestamp_ms": now_ms(),
        "ax": 0.12, "ay": 0.05, "az": 9.81,
        "gx": 0.10, "gy": 0.32, "gz": 0.05,
        "pitch": 68.0, "roll": 4.8,
        "motion_status": "MOVING",
        "rep_count": 10,
    }
    response = requests.post(f"{BASE_URL}/api/imu-data", json=payload, timeout=5)
    response.raise_for_status()
    print("Baseline IMU posted.")

def test_scenario(name: str, payload_data: dict, expected_warning: str) -> bool:
    payload = {
        "source": "camera",
        "patient_id": PATIENT_ID,
        "exercise_type": EXERCISE_TYPE,
        "timestamp_ms": now_ms(),
        **payload_data
    }
    # Post scenario posture
    post_res = requests.post(f"{BASE_URL}/api/posture-data", json=payload, timeout=5)
    post_res.raise_for_status()

    # Get exercise result
    get_res = requests.get(
        f"{BASE_URL}/api/exercise-result?patient_id={PATIENT_ID}&exercise_type={EXERCISE_TYPE}",
        timeout=5
    )
    get_res.raise_for_status()
    result = get_res.json()

    warning = result.get("posture_warning")
    feedback = result.get("feedback")
    print(f"\n[Scenario: {name}]")
    print(f"  Sent payload: {payload_data}")
    print(f"  Received warning: '{warning}'")
    print(f"  Received feedback: '{feedback}'")

    if warning == expected_warning:
        print(f"  Result: PASS")
        return True
    else:
        print(f"  Result: FAIL (Expected '{expected_warning}')")
        return False

def main():
    check_backend()
    post_imu_baseline()

    scenarios = [
        (
            "normal posture",
            {
                "valid_camera_frame": True,
                "shoulder_raise_detected": False,
                "body_tilt_detected": False,
                "left_shoulder_y": 0.42,
                "right_shoulder_y": 0.42,
                "trunk_tilt_angle": 2.0,
            },
            "Posture acceptable"
        ),
        (
            "shoulder compensation",
            {
                "valid_camera_frame": True,
                "shoulder_raise_detected": True,
                "body_tilt_detected": False,
                "left_shoulder_y": 0.40,
                "right_shoulder_y": 0.45,
                "trunk_tilt_angle": 3.0,
            },
            "Shoulder compensation detected"
        ),
        (
            "body tilt (flag)",
            {
                "valid_camera_frame": True,
                "shoulder_raise_detected": False,
                "body_tilt_detected": True,
                "left_shoulder_y": 0.42,
                "right_shoulder_y": 0.42,
                "trunk_tilt_angle": 4.0,
            },
            "Body tilt detected"
        ),
        (
            "body tilt (angle)",
            {
                "valid_camera_frame": True,
                "shoulder_raise_detected": False,
                "body_tilt_detected": False,
                "left_shoulder_y": 0.42,
                "right_shoulder_y": 0.42,
                "trunk_tilt_angle": 12.0,
            },
            "Body tilt detected"
        ),
        (
            "invalid frame",
            {
                "valid_camera_frame": False,
                "shoulder_raise_detected": True,
                "body_tilt_detected": True,
                "left_shoulder_y": 0.42,
                "right_shoulder_y": 0.42,
                "trunk_tilt_angle": 25.0,
            },
            "Camera frame is unclear"
        ),
        (
            "combined shoulder + body tilt",
            {
                "valid_camera_frame": True,
                "shoulder_raise_detected": True,
                "body_tilt_detected": True,
                "left_shoulder_y": 0.40,
                "right_shoulder_y": 0.45,
                "trunk_tilt_angle": 5.0,
            },
            "Shoulder compensation and body tilt detected"
        ),
    ]

    all_passed = True
    for name, data, expected in scenarios:
        if not test_scenario(name, data, expected):
            all_passed = False

    if all_passed:
        print("\nAll posture scenarios verified successfully.")
        sys.exit(0)
    else:
        print("\nOne or more scenarios failed.")
        sys.exit(1)

if __name__ == "__main__":
    main()
