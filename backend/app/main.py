import uuid
import time
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.analysis import (
    build_exercise_result,
    calculate_quality_score,
    calculate_valid_repetition,
    get_posture_warning,
)
from app.data import DEVICE_STATUS, EXERCISES, PATIENT, WEEKLY_PROGRESS
from app.schemas import FingerExtensionData, IMUData, PostureData
from app.storage import (
    add_grip_record,
    add_finger_extension_record,
    add_imu_record,
    add_posture_record,
    add_session,
    add_session_result,
    get_latest_finger_extension,
    get_latest_finger_extension_after,
    get_latest_imu,
    get_latest_imu_after,
    get_latest_posture,
    get_patient_records,
    get_running_session,
    get_session,
    get_session_result,
    get_all_session_results,
    get_session_sensor_records,
    get_sensor_records_count,
    update_session,
)

IMU_EXERCISES = {
    "elbow_flexion",
    "front_arm_raise",
    "side_arm_raise",
    "circular_motion",
}
FINGER_EXTENSION_EXERCISE = "finger_extension"
LIVE_SENSOR_WINDOW_MS = 30_000
FINGER_EXTENSION_PEAK_THRESHOLD_DEG = 60.0
finger_extension_rep_states: dict[str, dict[str, Any]] = {}

app = FastAPI(
    title="ReMotion Backend API",
    description="Prototype API for IoT and AI-assisted post-stroke rehabilitation monitoring.",
    version="0.1.0",
)

# Frontend Vite bisa jalan di 3000 atau 5173.
# CORS diperlukan karena browser memblokir request lintas origin tanpa izin backend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def current_time_ms() -> int:
    return int(time.time() * 1000)


def build_ingestion_record(payload: dict[str, Any]) -> dict[str, Any]:
    received_at_ms = current_time_ms()
    record = {
        **payload,
        "received_at_ms": received_at_ms,
    }

    if record.get("timestamp_ms") is None:
        record["timestamp_ms"] = received_at_ms

    return record


def reset_finger_extension_rep_state(patient_id: str) -> None:
    finger_extension_rep_states[patient_id] = {
        "status": "BASELINE",
        "rep_count": 0,
        "peak_extension": 0.0,
    }


def normalize_finger_extension_record(record: dict[str, Any]) -> dict[str, Any]:
    patient_id = str(record.get("patient_id") or "P001")
    state = finger_extension_rep_states.setdefault(
        patient_id,
        {
            "status": "BASELINE",
            "rep_count": 0,
            "peak_extension": 0.0,
        },
    )

    try:
        extension_angle = float(record.get("extension_angle") or 0.0)
    except (TypeError, ValueError):
        extension_angle = 0.0

    previous_status = str(state.get("status") or "BASELINE")
    rep_count = int(state.get("rep_count") or 0)
    peak_extension = float(state.get("peak_extension") or 0.0)

    if extension_angle > FINGER_EXTENSION_PEAK_THRESHOLD_DEG:
        extension_status = "PEAK"
        peak_extension = max(peak_extension, extension_angle)
    else:
        if previous_status == "PEAK":
            rep_count += 1
        extension_status = "BASELINE"

    state["status"] = extension_status
    state["rep_count"] = rep_count
    state["peak_extension"] = peak_extension

    record["extension_status"] = extension_status
    record["extension_rep_count"] = rep_count
    record["peak_extension"] = max(
        float(record.get("peak_extension") or 0.0),
        peak_extension,
    )

    return record


def get_record_time_ms(record: dict[str, Any]) -> int:
    return int(record.get("received_at_ms") or record.get("timestamp_ms") or 0)


def build_live_sensor_status(records: list[dict[str, Any]]) -> dict[str, Any]:
    if not records:
        return {
            "state": "waiting",
            "last_received_at_ms": None,
            "latest_exercise_type": None,
        }

    latest_record = max(records, key=get_record_time_ms)
    last_received_at_ms = get_record_time_ms(latest_record)
    state = (
        "live"
        if current_time_ms() - last_received_at_ms <= LIVE_SENSOR_WINDOW_MS
        else "stale"
    )

    return {
        "state": state,
        "last_received_at_ms": last_received_at_ms,
        "latest_exercise_type": latest_record.get("exercise_type"),
    }


def get_target_reps(exercise_type: str) -> int:
    for exercise in EXERCISES:
        if exercise["id"] == exercise_type:
            return int(exercise.get("target_reps") or 0)

    return 0


def get_imu_rom_value(record: dict[str, Any]) -> float | None:
    pitch = record.get("pitch")
    roll = record.get("roll")

    if pitch is None and roll is None:
        return None

    return max(abs(float(pitch or 0.0)), abs(float(roll or 0.0)))


def calculate_session_average_rom(records: list[dict[str, Any]]) -> float | None:
    values = [
        value
        for value in (get_imu_rom_value(record) for record in records)
        if value is not None
    ]

    if not values:
        return None

    return round(sum(values) / len(values), 1)


def get_max_int(records: list[dict[str, Any]], field: str) -> int:
    if not records:
        return 0

    return max(int(record.get(field) or 0) for record in records)


def build_session_result(session: dict[str, Any]) -> dict[str, Any]:
    patient_id = session["patient_id"]
    exercise_type = session["exercise_type"]
    started_at_ms = int(session["started_at_ms"])
    ended_at_ms = int(session.get("ended_at_ms") or current_time_ms())
    duration_seconds = max(0, round((ended_at_ms - started_at_ms) / 1000))
    target_reps = get_target_reps(exercise_type)
    records = get_session_sensor_records(
        patient_id=patient_id,
        exercise_type=exercise_type,
        started_at_ms=started_at_ms,
        ended_at_ms=ended_at_ms,
    )
    posture = records["posture"][-1] if records["posture"] else None
    posture_warning = get_posture_warning(posture)
    posture_source = "live" if posture else "pending"

    extension_force_indicator = None
    average_rom = None

    if exercise_type == FINGER_EXTENSION_EXERCISE:
        finger_records = records["finger_extension"]
        live_finger_data = bool(finger_records)
        latest_finger = finger_records[-1] if live_finger_data else None
        recorded_reps = get_max_int(finger_records, "extension_rep_count")
        valid_repetition = min(recorded_reps, target_reps)
        extension_force_indicator = (
            float(latest_finger.get("extension_force_indicator"))
            if latest_finger and latest_finger.get("extension_force_indicator") is not None
            else None
        )
        data_sources = {
            "imu": "not_relevant",
            "finger_extension": "live" if live_finger_data else "pending",
            "posture": posture_source,
        }
        score_breakdown = {
            "repetition_score": round((valid_repetition / target_reps) * 100)
            if target_reps > 0 and live_finger_data
            else None,
            "rom_score": None,
            "extension_score": calculate_extension_score(extension_force_indicator),
            "posture_score": calculate_posture_score(posture_warning),
        }
        confidence = "medium" if live_finger_data else "low"
        movement_quality_score = calculate_quality_score(
            valid_repetition=valid_repetition,
            total_repetition=recorded_reps,
            average_rom=0.0,
            posture_warning=posture_warning,
            grip_strength_indicator=None,
            extension_force_indicator=extension_force_indicator,
        )
    else:
        imu_records = records["imu"]
        live_imu_data = bool(imu_records)
        recorded_reps = get_max_int(imu_records, "rep_count")
        valid_repetition = recorded_reps if live_imu_data else 0
        average_rom = calculate_session_average_rom(imu_records)
        data_sources = {
            "imu": "live" if live_imu_data else "pending",
            "finger_extension": "not_relevant",
            "posture": posture_source,
        }
        score_breakdown = {
            "repetition_score": round((valid_repetition / target_reps) * 100)
            if target_reps > 0 and live_imu_data
            else None,
            "rom_score": calculate_rom_score(average_rom),
            "extension_score": None,
            "posture_score": calculate_posture_score(posture_warning),
        }
        confidence = "medium" if live_imu_data else "low"
        movement_quality_score = calculate_quality_score(
            valid_repetition=valid_repetition,
            total_repetition=recorded_reps,
            average_rom=average_rom or 0.0,
            posture_warning=posture_warning,
            grip_strength_indicator=None,
            extension_force_indicator=None,
        )

    feedback = (
        "Ringkasan latihan berbasis data sesi. "
        "AI Kamera membantu konteks postur; sensor gerak menentukan metrik latihan."
    )

    if data_sources["imu"] == "pending" and data_sources["finger_extension"] == "pending":
        feedback = (
            "Ringkasan latihan berbasis data sesi. "
            "Belum ada data sensor gerak yang diterima selama sesi ini."
        )

    return {
        "session_id": session["session_id"],
        "patient_id": patient_id,
        "exercise_type": exercise_type,
        "status": "completed",
        "started_at_ms": started_at_ms,
        "ended_at_ms": ended_at_ms,
        "duration_seconds": duration_seconds,
        "valid_repetition": valid_repetition,
        "total_repetition": target_reps,
        "average_rom": average_rom,
        "grip_strength_indicator": None,
        "extension_force_indicator": extension_force_indicator,
        "movement_quality_score": movement_quality_score,
        "posture_warning": posture_warning,
        "feedback": feedback,
        "data_sources": data_sources,
        "score_breakdown": score_breakdown,
        "result_confidence": confidence,
    }


def build_stop_session_response(
    session: dict[str, Any],
    result: dict[str, Any] | None,
) -> dict[str, Any]:
    return {
        **session,
        "result": result,
        "session": session,
    }


def model_to_dict(value: Any) -> dict[str, Any]:
    if hasattr(value, "model_dump"):
        return value.model_dump()

    return dict(value)


def calculate_repetition_score(result: dict[str, Any]) -> int:
    total_repetition = int(result.get("total_repetition") or 0)
    valid_repetition = int(result.get("valid_repetition") or 0)

    if total_repetition <= 0:
        return 0

    return round((valid_repetition / total_repetition) * 100)


def calculate_rom_score(average_rom: float | int | None) -> int | None:
    if average_rom is None:
        return None

    return min(100, round((float(average_rom) / 75.0) * 100))


def estimate_imu_rom(imu: dict[str, Any] | None) -> float | None:
    if imu is None:
        return None

    pitch = imu.get("pitch")
    roll = imu.get("roll")

    if pitch is None and roll is None:
        return None

    return round(max(abs(float(pitch or 0.0)), abs(float(roll or 0.0))), 1)


def calculate_extension_score(extension_force_indicator: float | int | None) -> int | None:
    if extension_force_indicator is None:
        return None

    return min(100, round(float(extension_force_indicator)))


def calculate_posture_score(posture_warning: str) -> int | None:
    if posture_warning == "No posture data available":
        return None

    if posture_warning == "Posture acceptable":
        return 100

    if posture_warning == "Camera frame is unclear":
        return 0

    if "Shoulder compensation and body tilt" in posture_warning:
        return 60

    if "Shoulder compensation" in posture_warning or "Body tilt" in posture_warning:
        return 75

    return None


def build_result_confidence(
    relevant_movement_record: dict[str, Any] | None,
    posture: dict[str, Any] | None,
) -> str:
    if relevant_movement_record is None:
        return "low"

    if posture is None:
        return "medium"

    return "medium"


def build_finger_extension_feedback(
    finger_extension: dict[str, Any] | None,
    posture_warning: str,
) -> str:
    if finger_extension is None:
        return "Finger Extension sensor data is not available yet."

    if posture_warning == "No posture data available":
        return (
            "Finger extension demo data is available. "
            "AI webcam posture context is not available yet."
        )

    if posture_warning == "Posture acceptable":
        return (
            "Finger extension demo data is available. "
            "AI webcam posture context looks acceptable for exercise monitoring."
        )

    return (
        "Finger extension demo data is available. "
        f"AI webcam posture feedback: {posture_warning}."
    )


def build_fused_exercise_result_response(
    patient_id: str,
    exercise_type: str,
) -> dict[str, Any]:
    posture = get_latest_posture(patient_id, exercise_type)

    if exercise_type == FINGER_EXTENSION_EXERCISE:
        finger_extension = get_latest_finger_extension(patient_id)
        result = model_to_dict(
            build_exercise_result(
                patient_id=patient_id,
                exercise_type=exercise_type,
                imu=None,
                grip=None,
                finger_extension=finger_extension,
                posture=posture,
            )
        )
        result["average_rom"] = 0.0
        result["grip_strength_indicator"] = None
        result["feedback"] = build_finger_extension_feedback(
            finger_extension=finger_extension,
            posture_warning=result["posture_warning"],
        )
        data_sources = {
            "imu": "not_relevant",
            "finger_extension": "demo" if finger_extension else "missing",
            "posture": "live" if posture else "missing",
        }
        score_breakdown = {
            "repetition_score": calculate_repetition_score(result),
            "rom_score": None,
            "extension_score": calculate_extension_score(
                result.get("extension_force_indicator")
            ),
            "posture_score": calculate_posture_score(result["posture_warning"]),
        }
        confidence = build_result_confidence(finger_extension, posture)
    else:
        imu = get_latest_imu(patient_id, exercise_type)
        result = model_to_dict(
            build_exercise_result(
                patient_id=patient_id,
                exercise_type=exercise_type,
                imu=imu,
                grip=None,
                finger_extension=None,
                posture=posture,
            )
        )
        result["grip_strength_indicator"] = None
        result["extension_force_indicator"] = None

        if posture is None:
            result["feedback"] = (
                "Movement baseline data is available. "
                "AI webcam posture data is not available yet."
            )

        data_sources = {
            "imu": "baseline" if imu else "missing",
            "finger_extension": "not_relevant",
            "posture": "live" if posture else "missing",
        }
        score_breakdown = {
            "repetition_score": calculate_repetition_score(result),
            "rom_score": calculate_rom_score(result.get("average_rom")),
            "extension_score": None,
            "posture_score": calculate_posture_score(result["posture_warning"]),
        }
        confidence = build_result_confidence(imu, posture)

    result["data_sources"] = data_sources
    result["score_breakdown"] = score_breakdown
    result["result_confidence"] = confidence

    return result


@app.get("/")
def health_check():
    return {
        "status": "ok",
        "service": "ReMotion Backend API",
        "version": "0.1.0",
    }


@app.post("/api/session/start")
def start_session(payload: dict[str, Any]):
    patient_id = str(payload.get("patient_id") or "P001")
    exercise_type = str(payload.get("exercise_type") or "")

    if exercise_type not in IMU_EXERCISES and exercise_type != FINGER_EXTENSION_EXERCISE:
        raise HTTPException(status_code=400, detail="Unsupported exercise_type")

    if exercise_type == FINGER_EXTENSION_EXERCISE:
        reset_finger_extension_rep_state(patient_id)

    session = {
        "session_id": f"session-{uuid.uuid4().hex[:12]}",
        "patient_id": patient_id,
        "exercise_type": exercise_type,
        "status": "running",
        "started_at_ms": current_time_ms(),
    }

    return add_session(session)


@app.get("/api/session/current")
def get_current_session(patient_id: str = Query(default="P001")):
    session = get_running_session(patient_id)

    if session is None:
        return {
            "patient_id": patient_id,
            "status": "empty",
            "session": None,
        }

    return {
        "patient_id": patient_id,
        "status": "running",
        "session": session,
    }


@app.post("/api/session/stop")
def stop_session(payload: dict[str, Any]):
    patient_id = str(payload.get("patient_id") or "P001")
    session_id = str(payload.get("session_id") or "")
    session = get_session(patient_id, session_id)

    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    if session["status"] == "completed":
        existing_result = get_session_result(patient_id, session_id)

        return build_stop_session_response(session, existing_result)

    ended_at_ms = current_time_ms()
    completed_session = {
        **session,
        "status": "completed",
        "ended_at_ms": ended_at_ms,
        "duration_seconds": max(
            0,
            round((ended_at_ms - int(session["started_at_ms"])) / 1000),
        ),
    }
    update_session(completed_session)
    result = build_session_result(completed_session)
    add_session_result(result)

    return build_stop_session_response(completed_session, result)


@app.get("/api/session-result")
def get_completed_session_result(
    patient_id: str = Query(default="P001"),
    session_id: str | None = Query(default=None),
):
    result = get_session_result(patient_id, session_id)

    if result is None:
        raise HTTPException(status_code=404, detail="Session result not found")

    return result


@app.get("/api/exercises")
def get_exercises():
    return {
        "items": EXERCISES,
        "total": len(EXERCISES),
    }


@app.get("/api/device-status")
def get_device_status():
    return DEVICE_STATUS


@app.get("/api/sensor-records-count")
def get_sensor_records_count_endpoint():
    return get_sensor_records_count()


@app.get("/api/live-sensor-status")
def get_live_sensor_status(patient_id: str = Query(default="P001")):
    records = get_patient_records(patient_id)

    return {
        "patient_id": patient_id,
        "backend": {
            "state": "online",
        },
        "imu": build_live_sensor_status(records["imu"]),
        "finger_extension": build_live_sensor_status(records["finger_extension"]),
        "ai_camera": build_live_sensor_status(records["posture"]),
    }


@app.get("/api/session-live-data")
def get_session_live_data(
    patient_id: str = Query(default="P001"),
    exercise_type: str = Query(default="elbow_flexion"),
    session_started_at_ms: int = Query(default=0),
):
    pending_imu = {
        "source_state": "pending",
        "current_reps": 0,
        "average_rom": None,
        "motion_status": "WAITING",
        "last_received_at_ms": None,
        "ax": None,
        "ay": None,
        "az": None,
        "gx": None,
        "gy": None,
        "gz": None,
        "pitch": None,
        "roll": None,
    }
    pending_finger_extension = {
        "source_state": "pending",
        "current_reps": 0,
        "extension_angle": None,
        "extension_percent": None,
        "extension_status": "WAITING",
        "extension_force_indicator": None,
        "last_received_at_ms": None,
    }

    response = {
        "patient_id": patient_id,
        "exercise_type": exercise_type,
        "imu": pending_imu,
        "finger_extension": pending_finger_extension,
    }

    if exercise_type == FINGER_EXTENSION_EXERCISE:
        finger_extension = get_latest_finger_extension_after(
            patient_id=patient_id,
            session_started_at_ms=session_started_at_ms,
        )

        if finger_extension is not None:
            response["finger_extension"] = {
                "source_state": "live",
                "current_reps": int(finger_extension.get("extension_rep_count") or 0),
                "extension_angle": finger_extension.get("extension_angle"),
                "extension_percent": finger_extension.get("extension_percent"),
                "extension_status": str(
                    finger_extension.get("extension_status") or "UNKNOWN"
                ),
                "extension_force_indicator": finger_extension.get(
                    "extension_force_indicator"
                ),
                "last_received_at_ms": finger_extension.get("received_at_ms"),
            }

        return response

    imu = get_latest_imu_after(
        patient_id=patient_id,
        exercise_type=exercise_type,
        session_started_at_ms=session_started_at_ms,
    )

    if imu is not None:
        response["imu"] = {
            "source_state": "live",
            "current_reps": int(imu.get("rep_count") or 0),
            "average_rom": estimate_imu_rom(imu),
            "motion_status": str(imu.get("motion_status") or "UNKNOWN"),
            "last_received_at_ms": imu.get("received_at_ms"),
            "ax": imu.get("ax"),
            "ay": imu.get("ay"),
            "az": imu.get("az"),
            "gx": imu.get("gx"),
            "gy": imu.get("gy"),
            "gz": imu.get("gz"),
            "pitch": imu.get("pitch"),
            "roll": imu.get("roll"),
        }

    return response


@app.get("/api/dashboard-summary")
def get_dashboard_summary(patient_id: str = Query(default="P001")):
    latest_exercise_type = "elbow_flexion"

    latest_result = build_fused_exercise_result_response(
        patient_id=patient_id,
        exercise_type=latest_exercise_type,
    )

    return {
        "patient": PATIENT,
        "device_status": DEVICE_STATUS,
        "today_exercises": EXERCISES[:3],
        "latest_result": latest_result,
        "mode": "backend",
        "note": "Prototype backend summary uses in-memory data.",
    }


@app.post("/api/imu-data")
def receive_imu_data(payload: IMUData):
    record = build_ingestion_record(payload.model_dump())
    add_imu_record(record)

    return {
        "status": "received",
        "type": "imu",
        "data": record,
    }


@app.post("/api/grip-data")
def receive_grip_data(payload: dict[str, Any]):
    record = build_ingestion_record(payload)
    if record.get("source") == "finger_extension" or record.get("exercise_type") == "finger_extension":
        record = normalize_finger_extension_record(record)
        add_finger_extension_record(record)
        return {
            "status": "received",
            "type": "finger_extension",
            "data": record,
        }
        
    add_grip_record(record)
    return {
        "status": "received",
        "type": "grip",
        "data": record,
    }


@app.post("/api/finger-extension-data")
def receive_finger_extension_data(payload: FingerExtensionData):
    record = build_ingestion_record(payload.model_dump())
    record = normalize_finger_extension_record(record)
    add_finger_extension_record(record)

    return {
        "status": "received",
        "type": "finger_extension",
        "data": record,
    }


@app.post("/api/posture-data")
def receive_posture_data(payload: PostureData):
    record = build_ingestion_record(payload.model_dump())
    add_posture_record(record)
    return {
        "status": "received",
        "type": "posture",
        "data": record,
    }


@app.get("/api/exercise-result")
def get_exercise_result(
    patient_id: str = Query(default="P001"),
    exercise_type: str = Query(default="elbow_flexion"),
):
    return build_fused_exercise_result_response(
        patient_id=patient_id,
        exercise_type=exercise_type,
    )


@app.get("/api/session-history")
def get_session_history(patient_id: str = Query(default="P001")):
    return {
        "patient_id": patient_id,
        "sessions": get_all_session_results(patient_id)
    }


@app.get("/api/patient-progress")
def get_patient_progress(patient_id: str = Query(default="P001")):
    sessions = get_all_session_results(patient_id)
    
    if not sessions:
        return {
            "completed_session_count": 0,
            "total_valid_repetitions": 0,
            "total_duration_seconds": 0,
            "average_movement_quality": 0,
            "average_rom": 0,
            "average_extension_indicator": 0,
            "most_common_posture_warning": "Tidak ada",
            "latest_session_at_ms": 0,
            "data_basis": "no_session_data",
            "progress_message": "Belum ada histori sesi latihan resmi. Mulai dan selesaikan sesi latihan terlebih dahulu agar perkembangan dapat dihitung."
        }

    valid_reps = sum(s.get("valid_repetition", 0) for s in sessions)
    duration = sum(s.get("duration_seconds", 0) for s in sessions)
    
    roms = [s.get("average_rom") for s in sessions if s.get("average_rom") is not None]
    exts = [s.get("extension_force_indicator") for s in sessions if s.get("extension_force_indicator") is not None]
    quals = [s.get("movement_quality_score") for s in sessions if s.get("movement_quality_score") is not None]
    
    avg_rom = round(sum(roms) / len(roms)) if roms else 0
    avg_ext = round(sum(exts) / len(exts)) if exts else 0
    avg_qual = round(sum(quals) / len(quals)) if quals else 0
    
    warnings = [s.get("posture_warning") for s in sessions if s.get("posture_warning")]
    most_common_warning = max(set(warnings), key=warnings.count) if warnings else "Posture acceptable"
    
    latest_session_at_ms = max((s.get("ended_at_ms", 0) for s in sessions), default=0)

    return {
        "completed_session_count": len(sessions),
        "total_valid_repetitions": valid_reps,
        "total_duration_seconds": duration,
        "average_movement_quality": avg_qual,
        "average_rom": avg_rom,
        "average_extension_indicator": avg_ext,
        "most_common_posture_warning": most_common_warning,
        "latest_session_at_ms": latest_session_at_ms,
        "data_basis": "session_history",
        "progress_message": "Perkembangan dihitung dari sesi aktual."
    }


# Alias endpoint untuk berjaga-jaga jika frontend service memakai nama yang sedikit berbeda.
@app.get("/api/dashboard")
def get_dashboard_alias(patient_id: str = Query(default="P001")):
    return get_dashboard_summary(patient_id=patient_id)


@app.get("/api/status")
def get_status_alias():
    return get_device_status()
