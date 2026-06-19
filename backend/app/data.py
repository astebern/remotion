from typing import Any

EXERCISES: list[dict[str, Any]] = [
    {
        "id": "elbow_flexion",
        "exercise_type": "elbow_flexion",
        "title": "Elbow Flexion-Extension",
        "description": "Latihan menekuk dan meluruskan siku untuk melatih kontrol lengan.",
        "target_reps": 10,
        "estimated_duration": "2-3 menit",
        "primary_sensor": "imu",
        "sensor": "imu",
        "instruction": "Tekuk siku secara perlahan, lalu luruskan kembali ke posisi awal.",
        "warning_notes": "Jaga bahu tetap rileks dan hindari badan ikut miring.",
    },
    {
        "id": "front_arm_raise",
        "exercise_type": "front_arm_raise",
        "title": "Front Arm Raise",
        "description": "Latihan mengangkat lengan ke depan untuk melatih kontrol bahu dan lengan.",
        "target_reps": 8,
        "estimated_duration": "3 menit",
        "primary_sensor": "imu",
        "sensor": "imu_camera",
        "instruction": "Angkat lengan ke depan secara perlahan, lalu turunkan kembali.",
        "warning_notes": "Hindari mengangkat bahu terlalu tinggi.",
    },
    {
        "id": "side_arm_raise",
        "exercise_type": "side_arm_raise",
        "title": "Side Arm Raise",
        "description": "Latihan mengangkat lengan ke samping tubuh.",
        "target_reps": 8,
        "estimated_duration": "3 menit",
        "primary_sensor": "imu",
        "sensor": "imu_camera",
        "instruction": "Angkat lengan ke samping secara perlahan, lalu turunkan kembali.",
        "warning_notes": "Jaga badan tetap tegak dan tidak miring.",
    },
    {
        "id": "circular_motion",
        "exercise_type": "circular_motion",
        "title": "Circular Motion",
        "description": "Latihan gerakan melingkar untuk melatih koordinasi dan smoothness.",
        "target_reps": 8,
        "estimated_duration": "2-3 menit",
        "primary_sensor": "imu",
        "sensor": "imu",
        "instruction": "Lakukan gerakan melingkar secara perlahan dan stabil.",
        "warning_notes": "Jaga kecepatan tetap konsisten.",
    },
    {
        "id": "finger_extension",
        "exercise_type": "finger_extension",
        "title": "Finger Extension",
        "description": "Latihan ekstensi jari untuk melenturkan tangan.",
        "target_reps": 10,
        "estimated_duration": "2 menit",
        "primary_sensor": "finger_extension",
        "sensor": "finger_extension",
        "instruction": "Buka jari perlahan hingga flex sensor merekam ekstensi maksimal, lalu rileks.",
        "warning_notes": "Jangan dipaksakan jika tangan terasa nyeri.",
    },
]

DEVICE_STATUS: dict[str, str] = {
    "wearable": "connected",
    "finger_extension": "ready",
    "webcam": "ready",
    "backend": "online",
    "mode": "backend",
}

PATIENT: dict[str, str] = {
    "patient_id": "P001",
    "name": "Budi Santoso",
    "program": "Upper-limb rehabilitation",
}

WEEKLY_PROGRESS: list[dict[str, int | str]] = [
    {"day": "Mon", "rom": 55, "extension_force_indicator": 42, "movement_quality": 68, "adherence": 1},
    {"day": "Tue", "rom": 58, "extension_force_indicator": 44, "movement_quality": 70, "adherence": 1},
    {"day": "Wed", "rom": 60, "extension_force_indicator": 45, "movement_quality": 72, "adherence": 1},
    {"day": "Thu", "rom": 63, "extension_force_indicator": 49, "movement_quality": 74, "adherence": 1},
    {"day": "Fri", "rom": 66, "extension_force_indicator": 51, "movement_quality": 75, "adherence": 1},
    {"day": "Sat", "rom": 68, "extension_force_indicator": 54, "movement_quality": 76, "adherence": 0},
    {"day": "Sun", "rom": 70, "extension_force_indicator": 55, "movement_quality": 78, "adherence": 1},
]
