from typing import Literal, Optional

from pydantic import BaseModel, Field


ExerciseType = Literal[
    "elbow_flexion",
    "front_arm_raise",
    "side_arm_raise",
    "circular_motion",
    "grip_exercise",
    "finger_extension",
]


class IMUData(BaseModel):
    source: Literal["imu"] = "imu"
    patient_id: str = Field(default="P001")
    exercise_type: ExerciseType
    timestamp_ms: Optional[int] = None

    ax: float
    ay: float
    az: float
    gx: float
    gy: float
    gz: float

    pitch: Optional[float] = None
    roll: Optional[float] = None
    motion_status: str = "UNKNOWN"
    rep_count: int = 0


class GripData(BaseModel):
    source: Literal["grip"] = "grip"
    patient_id: str = Field(default="P001")
    exercise_type: Literal["grip_exercise"] = "grip_exercise"
    timestamp_ms: Optional[int] = None

    pressure_raw: int
    pressure_normalized: float
    grip_status: str
    grip_rep_count: int = 0
    peak_pressure: float = 0.0
    average_pressure: float = 0.0


class FingerExtensionData(BaseModel):
    source: Literal["finger_extension"] = "finger_extension"
    patient_id: str = Field(default="P001")
    exercise_type: Literal["finger_extension"] = "finger_extension"
    timestamp_ms: Optional[int] = None

    flex_raw: int
    flex_normalized: float
    extension_angle: float
    extension_percent: float
    extension_status: str
    extension_rep_count: int = 0
    peak_extension: float = 0.0
    average_extension: float = 0.0
    extension_force_indicator: float = 0.0


class PostureData(BaseModel):
    source: Literal["camera"] = "camera"
    patient_id: str = Field(default="P001")
    exercise_type: ExerciseType
    timestamp_ms: Optional[int] = None

    shoulder_raise_detected: bool = False
    body_tilt_detected: bool = False
    valid_camera_frame: bool = True

    left_shoulder_y: Optional[float] = None
    right_shoulder_y: Optional[float] = None
    trunk_tilt_angle: Optional[float] = None


class ExerciseResult(BaseModel):
    patient_id: str
    exercise_type: ExerciseType
    valid_repetition: int
    total_repetition: int
    average_rom: float
    grip_strength_indicator: Optional[float] = None
    extension_force_indicator: Optional[float] = None
    movement_quality_score: int
    posture_warning: str
    feedback: str
