ACTIVE_EXERCISE_TYPES = (
    "elbow_flexion",
    "front_arm_raise",
    "side_arm_raise",
    "circular_motion",
    "finger_extension",
)


def build_command(exercise_type: str) -> str:
    return "\n".join(
        [
            "backend\\.venv\\Scripts\\python.exe backend\\scripts\\mediapipe_posture_stream.py `",
            "  --backend-url http://127.0.0.1:8000 `",
            "  --patient-id P001 `",
            f"  --exercise-type {exercise_type} `",
            "  --camera-index 0 `",
            "  --interval-ms 500 `",
            "  --valid-payload-target 10 `",
            "  --invalid-frame-threshold 999 `",
            "  --no-preview",
        ]
    )


def main() -> None:
    print("ReMotion AI Webcam Demo Command Helper")
    print("This helper prints commands only; it does not open the webcam or call the backend.")
    print()
    print("Camera discovery:")
    print(
        "backend\\.venv\\Scripts\\python.exe "
        "backend\\scripts\\mediapipe_posture_stream.py --list-cameras"
    )
    print()

    for exercise_type in ACTIVE_EXERCISE_TYPES:
        print(f"[{exercise_type}]")
        print(build_command(exercise_type))
        print()


if __name__ == "__main__":
    main()
