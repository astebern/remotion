import argparse
import json
import math
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import requests


# This prototype provides exercise posture monitoring only and does not replace physiotherapist evaluation.

ACTIVE_EXERCISE_TYPES = (
    "elbow_flexion",
    "front_arm_raise",
    "side_arm_raise",
    "circular_motion",
    "finger_extension",
)

DEFAULT_BACKEND_URL = "http://127.0.0.1:8000"
DEFAULT_PATIENT_ID = "P001"
DEFAULT_EXERCISE_TYPE = "elbow_flexion"
DEFAULT_CAMERA_INDEX = 0
DEFAULT_INTERVAL_MS = 500
DEFAULT_MAX_FRAMES = 0
DEFAULT_VALID_PAYLOAD_TARGET = 0
DEFAULT_MODEL_PATH = "backend/models/pose_landmarker.task"
DEFAULT_INVALID_FRAME_THRESHOLD = 5

LANDMARK_VISIBILITY_THRESHOLD = 0.5
SHOULDER_Y_DIFF_THRESHOLD = 0.05
BODY_TILT_THRESHOLD_DEGREES = 10.0
REQUEST_TIMEOUT_SECONDS = 5
LEFT_SHOULDER_INDEX = 11
RIGHT_SHOULDER_INDEX = 12
LEFT_HIP_INDEX = 23
RIGHT_HIP_INDEX = 24


@dataclass
class PostureStreamStats:
    frames_processed: int = 0
    valid_payloads_sent: int = 0
    invalid_payloads_sent: int = 0
    skipped_invalid_frames: int = 0
    consecutive_invalid_frames: int = 0
    stop_reason: str = "not_started"


def now_ms() -> int:
    return int(time.time() * 1000)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Stream MediaPipe posture summaries to the ReMotion backend.",
    )
    parser.add_argument("--backend-url", default=DEFAULT_BACKEND_URL)
    parser.add_argument("--patient-id", default=DEFAULT_PATIENT_ID)
    parser.add_argument(
        "--exercise-type",
        default=DEFAULT_EXERCISE_TYPE,
        choices=ACTIVE_EXERCISE_TYPES,
    )
    parser.add_argument("--camera-index", type=int, default=DEFAULT_CAMERA_INDEX)
    parser.add_argument("--interval-ms", type=int, default=DEFAULT_INTERVAL_MS)
    parser.add_argument("--max-frames", type=int, default=DEFAULT_MAX_FRAMES)
    parser.add_argument(
        "--valid-payload-target",
        type=int,
        default=DEFAULT_VALID_PAYLOAD_TARGET,
    )
    parser.add_argument("--model-path", default=DEFAULT_MODEL_PATH)
    parser.add_argument(
        "--invalid-frame-threshold",
        type=int,
        default=DEFAULT_INVALID_FRAME_THRESHOLD,
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--no-preview", action="store_true")
    parser.add_argument("--list-cameras", action="store_true")

    return parser.parse_args()


def print_runtime_summary(stats: PostureStreamStats) -> None:
    print(f"Frames processed: {stats.frames_processed}")
    print(f"Valid payloads sent: {stats.valid_payloads_sent}")
    print(f"Invalid payloads sent: {stats.invalid_payloads_sent}")
    print(f"Skipped invalid frames: {stats.skipped_invalid_frames}")
    print(f"Stop reason: {stats.stop_reason}")


def get_limit_stop_reason(
    args: argparse.Namespace,
    stats: PostureStreamStats,
) -> str | None:
    if (
        args.valid_payload_target > 0
        and stats.valid_payloads_sent >= args.valid_payload_target
    ):
        return "valid_payload_target_reached"

    if args.max_frames > 0 and stats.frames_processed >= args.max_frames:
        return "max_frames_reached"

    return None


def calculate_trunk_tilt_angle(
    left_shoulder: Any,
    right_shoulder: Any,
    left_hip: Any,
    right_hip: Any,
) -> float:
    shoulder_mid_x = (left_shoulder.x + right_shoulder.x) / 2
    shoulder_mid_y = (left_shoulder.y + right_shoulder.y) / 2
    hip_mid_x = (left_hip.x + right_hip.x) / 2
    hip_mid_y = (left_hip.y + right_hip.y) / 2

    dx = shoulder_mid_x - hip_mid_x
    dy = hip_mid_y - shoulder_mid_y

    # Prototype posture indicator only; this is not a clinical trunk angle measurement.
    if dy <= 0.001:
        return 0.0

    angle = abs(math.degrees(math.atan2(dx, dy)))
    clamped_angle = max(0.0, min(angle, 90.0))

    return round(clamped_angle, 2)


def is_visible(landmark: Any) -> bool:
    return float(getattr(landmark, "visibility", 0.0)) >= LANDMARK_VISIBILITY_THRESHOLD


def build_invalid_payload(patient_id: str, exercise_type: str) -> dict[str, Any]:
    return {
        "source": "camera",
        "patient_id": patient_id,
        "exercise_type": exercise_type,
        "shoulder_raise_detected": False,
        "body_tilt_detected": False,
        "valid_camera_frame": False,
        "left_shoulder_y": None,
        "right_shoulder_y": None,
        "trunk_tilt_angle": 0.0,
    }


def build_dry_run_payload(patient_id: str, exercise_type: str) -> dict[str, Any]:
    return {
        "source": "camera",
        "patient_id": patient_id,
        "exercise_type": exercise_type,
        "shoulder_raise_detected": False,
        "body_tilt_detected": False,
        "valid_camera_frame": True,
        "left_shoulder_y": 0.42,
        "right_shoulder_y": 0.44,
        "trunk_tilt_angle": 4.2,
    }


def build_payload_from_pose(
    pose_landmarks: list[Any] | None,
    patient_id: str,
    exercise_type: str,
) -> dict[str, Any]:
    if pose_landmarks is None:
        return build_invalid_payload(patient_id, exercise_type)

    if len(pose_landmarks) <= RIGHT_HIP_INDEX:
        return build_invalid_payload(patient_id, exercise_type)

    left_shoulder = pose_landmarks[LEFT_SHOULDER_INDEX]
    right_shoulder = pose_landmarks[RIGHT_SHOULDER_INDEX]
    left_hip = pose_landmarks[LEFT_HIP_INDEX]
    right_hip = pose_landmarks[RIGHT_HIP_INDEX]

    required_landmarks = (
        left_shoulder,
        right_shoulder,
        left_hip,
        right_hip,
    )
    valid_camera_frame = all(is_visible(landmark) for landmark in required_landmarks)

    shoulder_y_difference = abs(left_shoulder.y - right_shoulder.y)
    shoulder_raise_detected = (
        valid_camera_frame and shoulder_y_difference > SHOULDER_Y_DIFF_THRESHOLD
    )
    trunk_tilt_angle = (
        calculate_trunk_tilt_angle(
            left_shoulder,
            right_shoulder,
            left_hip,
            right_hip,
        )
        if valid_camera_frame
        else 0.0
    )
    body_tilt_detected = (
        valid_camera_frame and trunk_tilt_angle > BODY_TILT_THRESHOLD_DEGREES
    )

    return {
        "source": "camera",
        "patient_id": patient_id,
        "exercise_type": exercise_type,
        "shoulder_raise_detected": shoulder_raise_detected,
        "body_tilt_detected": body_tilt_detected,
        "valid_camera_frame": valid_camera_frame,
        "left_shoulder_y": round(float(left_shoulder.y), 4),
        "right_shoulder_y": round(float(right_shoulder.y), 4),
        "trunk_tilt_angle": trunk_tilt_angle,
    }


def post_posture_payload(backend_url: str, payload: dict[str, Any]) -> bool:
    endpoint = f"{backend_url.rstrip('/')}/api/posture-data"

    try:
        response = requests.post(
            endpoint,
            json=payload,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        print(f"Posture payload send failed: {exc}")
        print(f"Payload not confirmed: {json.dumps(payload, ensure_ascii=False)}")
        return False

    print(f"Posture payload sent: {json.dumps(payload, ensure_ascii=False)}")
    return True


def handle_posture_payload(
    backend_url: str,
    payload: dict[str, Any],
    stats: PostureStreamStats,
    invalid_frame_threshold: int,
) -> None:
    stats.frames_processed += 1

    if payload["valid_camera_frame"]:
        stats.consecutive_invalid_frames = 0
        if post_posture_payload(backend_url, payload):
            stats.valid_payloads_sent += 1
        return

    stats.consecutive_invalid_frames += 1
    threshold = max(invalid_frame_threshold, 1)

    if stats.consecutive_invalid_frames == threshold:
        if post_posture_payload(backend_url, payload):
            stats.invalid_payloads_sent += 1
        return

    stats.skipped_invalid_frames += 1
    if stats.consecutive_invalid_frames < threshold:
        print(
            "Skipping invalid frame "
            f"{stats.consecutive_invalid_frames}/{threshold}; "
            "waiting before sending invalid posture payload."
        )
    else:
        print(
            "Skipping sustained invalid frame; "
            "invalid posture payload was already sent at threshold."
        )


def run_dry_run(args: argparse.Namespace) -> None:
    use_default_single_frame = (
        args.max_frames <= 0 and args.valid_payload_target <= 0
    )
    stats = PostureStreamStats()

    try:
        while True:
            payload = build_dry_run_payload(args.patient_id, args.exercise_type)
            handle_posture_payload(
                args.backend_url,
                payload,
                stats,
                args.invalid_frame_threshold,
            )

            stop_reason = get_limit_stop_reason(args, stats)
            if stop_reason:
                stats.stop_reason = stop_reason
                break

            if use_default_single_frame:
                stats.stop_reason = "max_frames_reached"
                break

            time.sleep(max(args.interval_ms, 0) / 1000)
    finally:
        print_runtime_summary(stats)


def load_opencv_dependency() -> Any:
    try:
        import cv2
    except ImportError as exc:
        raise SystemExit(
            "OpenCV dependency is not installed. "
            "Run: backend\\.venv\\Scripts\\python.exe -m pip install -r backend\\requirements.txt"
        ) from exc

    return cv2


def load_mediapipe_dependencies() -> tuple[Any, Any, Any]:
    try:
        import mediapipe as mp
        from mediapipe.tasks import python
        from mediapipe.tasks.python import vision
    except ImportError as exc:
        raise SystemExit(
            "MediaPipe Tasks dependency is not installed. "
            "Run: backend\\.venv\\Scripts\\python.exe -m pip install -r backend\\requirements.txt"
        ) from exc

    return mp, python, vision


def load_webcam_dependencies() -> tuple[Any, Any, Any, Any]:
    cv2 = load_opencv_dependency()
    mp, python, vision = load_mediapipe_dependencies()

    return cv2, mp, python, vision


def list_cameras() -> None:
    cv2 = load_opencv_dependency()

    print("Scanning camera indexes 0 to 5...")
    for camera_index in range(6):
        capture = cv2.VideoCapture(camera_index)
        is_available = capture.isOpened()

        if is_available:
            width = capture.get(cv2.CAP_PROP_FRAME_WIDTH)
            height = capture.get(cv2.CAP_PROP_FRAME_HEIGHT)
            fps = capture.get(cv2.CAP_PROP_FPS)
            print(
                f"Camera index {camera_index}: available "
                f"(width={width:.0f}, height={height:.0f}, fps={fps:.1f})"
            )
        else:
            print(f"Camera index {camera_index}: unavailable")

        capture.release()

    print("Use --camera-index <index> to select an integrated or external webcam.")


def create_pose_landmarker(model_path: str, python_tasks: Any, vision: Any) -> Any:
    resolved_model_path = Path(model_path)
    if not resolved_model_path.is_file():
        print("MediaPipe PoseLandmarker model not found.")
        print(
            "Download pose_landmarker.task and place it at "
            "backend/models/pose_landmarker.task"
        )
        raise SystemExit(0)

    base_options = python_tasks.BaseOptions(
        model_asset_path=str(resolved_model_path),
    )
    options = vision.PoseLandmarkerOptions(
        base_options=base_options,
        running_mode=vision.RunningMode.VIDEO,
    )

    return vision.PoseLandmarker.create_from_options(options)


def run_webcam(args: argparse.Namespace) -> None:
    cv2 = load_opencv_dependency()
    capture = cv2.VideoCapture(args.camera_index)
    if not capture.isOpened():
        print(f"Unable to open camera index {args.camera_index}.")
        print("Run with --list-cameras to see available webcam indexes.")
        capture.release()
        raise SystemExit(1)

    mp, python_tasks, vision = load_mediapipe_dependencies()
    landmarker = create_pose_landmarker(args.model_path, python_tasks, vision)

    stats = PostureStreamStats()
    last_sent_ms = 0

    print("Press Q to quit.")

    try:
        while True:
            success, frame = capture.read()
            if not success:
                print("Camera frame read failed.")
                stats.stop_reason = "camera_ended"
                break

            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            current_ms = now_ms()
            mp_image = mp.Image(
                image_format=mp.ImageFormat.SRGB,
                data=rgb_frame,
            )
            result = landmarker.detect_for_video(mp_image, current_ms)

            if current_ms - last_sent_ms >= max(args.interval_ms, 0):
                pose_landmarks = (
                    result.pose_landmarks[0]
                    if result.pose_landmarks
                    else None
                )
                payload = build_payload_from_pose(
                    pose_landmarks,
                    args.patient_id,
                    args.exercise_type,
                )
                handle_posture_payload(
                    args.backend_url,
                    payload,
                    stats,
                    args.invalid_frame_threshold,
                )
                last_sent_ms = current_ms

                stop_reason = get_limit_stop_reason(args, stats)
                if stop_reason:
                    stats.stop_reason = stop_reason
                    break

            if not args.no_preview:
                cv2.imshow("ReMotion MediaPipe Posture Stream", frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    stats.stop_reason = "user_quit"
                    break
    finally:
        capture.release()
        landmarker.close()
        if not args.no_preview:
            cv2.destroyAllWindows()
        print_runtime_summary(stats)


def main() -> None:
    args = parse_args()

    if args.list_cameras:
        list_cameras()
        return

    print(f"Backend URL: {args.backend_url}")
    print(f"Exercise type: {args.exercise_type}")
    print(f"Camera index: {args.camera_index}")

    if args.dry_run:
        print("Dry run enabled: using synthetic posture payload without webcam.")
        run_dry_run(args)
        return

    print("Tip: use --list-cameras to find integrated/external webcam indexes.")
    run_webcam(args)


if __name__ == "__main__":
    main()
