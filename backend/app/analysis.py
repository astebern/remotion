from typing import Any
from app.schemas import ExerciseResult


def clamp(value: int, min_value: int = 0, max_value: int = 100) -> int:
    return max(min_value, min(value, max_value))


def get_posture_warning(posture: dict[str, Any] | None) -> str:
    if posture is None:
        return "No posture data available"

    if posture.get("valid_camera_frame") is False:
        return "Camera frame is unclear"

    shoulder_raise = posture.get("shoulder_raise_detected") is True
    
    trunk_tilt = posture.get("trunk_tilt_angle")
    trunk_tilt_angle = float(trunk_tilt) if trunk_tilt is not None else 0.0
    body_tilt = (posture.get("body_tilt_detected") is True) or (trunk_tilt_angle > 10.0)

    if shoulder_raise and body_tilt:
        return "Shoulder compensation and body tilt detected"
    elif shoulder_raise:
        return "Shoulder compensation detected"
    elif body_tilt:
        return "Body tilt detected"

    return "Posture acceptable"


def estimate_rom(imu: dict[str, Any] | None) -> float:
    if imu is None:
        return 0.0

    pitch = abs(float(imu.get("pitch") or 0.0))
    roll = abs(float(imu.get("roll") or 0.0))

    return round(max(pitch, roll), 1)


def calculate_valid_repetition(total_repetition: int, posture_warning: str) -> int:
    if total_repetition <= 0:
        return 0

    penalty = 0

    if "Shoulder compensation" in posture_warning:
        penalty += 1

    if "Body tilt" in posture_warning:
        penalty += 1

    if "Camera frame is unclear" in posture_warning:
        penalty += 2

    return max(0, total_repetition - penalty)


def calculate_quality_score(
    valid_repetition: int,
    total_repetition: int,
    average_rom: float,
    posture_warning: str,
    grip_strength_indicator: float | None,
    extension_force_indicator: float | None,
) -> int:
    score = 45

    if total_repetition > 0:
        score += int((valid_repetition / total_repetition) * 25)

    if average_rom >= 65:
        score += 15
    elif average_rom >= 40:
        score += 10
    elif average_rom > 0:
        score += 5

    if posture_warning == "Posture acceptable":
        score += 10
    elif posture_warning == "No posture data available":
        score += 3
    else:
        score -= 8

    if extension_force_indicator is not None:
        if extension_force_indicator >= 70:
            score += 10
        elif extension_force_indicator >= 40:
            score += 6
        elif extension_force_indicator > 0:
            score += 3
    elif grip_strength_indicator is not None:
        if grip_strength_indicator >= 70:
            score += 10
        elif grip_strength_indicator >= 40:
            score += 6
        elif grip_strength_indicator > 0:
            score += 3

    return clamp(score)


def generate_feedback(
    valid_repetition: int,
    total_repetition: int,
    movement_quality_score: int,
    posture_warning: str,
) -> str:
    if total_repetition == 0:
        return "Not enough exercise data to analyze."

    if "Camera frame is unclear" in posture_warning:
        return "Camera frame is unclear. Please adjust camera position or lighting."

    if "Shoulder compensation and body tilt" in posture_warning:
        return "Shoulder compensation and body tilt detected. Suggest slower movement with a relaxed shoulder and keeping the trunk upright."

    if "Shoulder compensation" in posture_warning:
        return "Shoulder compensation detected. Suggest slower movement and relaxed shoulder."

    if "Body tilt" in posture_warning:
        return "Body tilt detected. Suggest keeping the trunk upright."

    if posture_warning == "Posture acceptable":
        return "Posture looks acceptable for prototype monitoring."

    if valid_repetition < total_repetition:
        return "Some repetitions were invalid. Suggest slower, more controlled movements."

    if movement_quality_score >= 80:
        return "Great job! Movement is stable and posture is correct."

    return "Exercise completed. Posture looks acceptable for prototype monitoring."


def build_exercise_result(
    patient_id: str,
    exercise_type: str,
    imu: dict[str, Any] | None,
    grip: dict[str, Any] | None,
    finger_extension: dict[str, Any] | None,
    posture: dict[str, Any] | None,
) -> ExerciseResult:
    posture_warning = get_posture_warning(posture)
    grip_strength_indicator = None
    extension_force_indicator = None

    if finger_extension:
        extension_force_indicator = float(finger_extension.get("extension_force_indicator", 55.0))
    elif grip:
        grip_strength_indicator = float(grip.get("average_pressure", 45.0))

    if exercise_type == "finger_extension":
        total_repetition = int(finger_extension.get("extension_rep_count", 0)) if finger_extension else 0
        average_rom = 0.0
    elif exercise_type == "grip_exercise":
        total_repetition = int(grip.get("grip_rep_count", 0)) if grip else 0
        average_rom = 0.0
    else:
        total_repetition = int(imu.get("rep_count", 0)) if imu else 0
        average_rom = estimate_rom(imu)

    valid_repetition = calculate_valid_repetition(total_repetition, posture_warning)

    movement_quality_score = calculate_quality_score(
        valid_repetition=valid_repetition,
        total_repetition=total_repetition,
        average_rom=average_rom,
        posture_warning=posture_warning,
        grip_strength_indicator=grip_strength_indicator,
        extension_force_indicator=extension_force_indicator,
    )

    feedback = generate_feedback(
        valid_repetition=valid_repetition,
        total_repetition=total_repetition,
        movement_quality_score=movement_quality_score,
        posture_warning=posture_warning,
    )

    return ExerciseResult(
        patient_id=patient_id,
        exercise_type=exercise_type,
        valid_repetition=valid_repetition,
        total_repetition=total_repetition,
        average_rom=average_rom,
        grip_strength_indicator=grip_strength_indicator,
        extension_force_indicator=extension_force_indicator,
        movement_quality_score=movement_quality_score,
        posture_warning=posture_warning,
        feedback=feedback,
    )