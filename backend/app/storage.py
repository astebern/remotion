from typing import Any

imu_records: list[dict[str, Any]] = []
grip_records: list[dict[str, Any]] = []
finger_extension_records: list[dict[str, Any]] = []
posture_records: list[dict[str, Any]] = []
session_records: list[dict[str, Any]] = []
session_result_records: list[dict[str, Any]] = []


def add_imu_record(record: dict[str, Any]) -> dict[str, Any]:
    imu_records.append(record)
    return record


def add_grip_record(record: dict[str, Any]) -> dict[str, Any]:
    grip_records.append(record)
    return record


def add_finger_extension_record(record: dict[str, Any]) -> dict[str, Any]:
    finger_extension_records.append(record)
    return record


def add_posture_record(record: dict[str, Any]) -> dict[str, Any]:
    posture_records.append(record)
    return record


def get_latest_imu(patient_id: str, exercise_type: str) -> dict[str, Any] | None:
    matches = [
        item
        for item in imu_records
        if item["patient_id"] == patient_id and item["exercise_type"] == exercise_type
    ]
    return matches[-1] if matches else None


def get_latest_imu_after(
    patient_id: str,
    exercise_type: str,
    session_started_at_ms: int,
) -> dict[str, Any] | None:
    matches = [
        item
        for item in imu_records
        if item["patient_id"] == patient_id
        and item["exercise_type"] == exercise_type
        and int(item.get("received_at_ms") or item.get("timestamp_ms") or 0)
        >= session_started_at_ms
    ]
    return matches[-1] if matches else None


def get_latest_grip(patient_id: str) -> dict[str, Any] | None:
    matches = [
        item
        for item in grip_records
        if item["patient_id"] == patient_id
    ]
    return matches[-1] if matches else None


def get_latest_finger_extension(patient_id: str) -> dict[str, Any] | None:
    matches = [
        item
        for item in finger_extension_records
        if item["patient_id"] == patient_id
    ]
    return matches[-1] if matches else None


def get_latest_finger_extension_after(
    patient_id: str,
    session_started_at_ms: int,
) -> dict[str, Any] | None:
    matches = [
        item
        for item in finger_extension_records
        if item["patient_id"] == patient_id
        and item.get("exercise_type") == "finger_extension"
        and int(item.get("received_at_ms") or item.get("timestamp_ms") or 0)
        >= session_started_at_ms
    ]
    return matches[-1] if matches else None


def get_latest_posture(patient_id: str, exercise_type: str) -> dict[str, Any] | None:
    matches = [
        item
        for item in posture_records
        if item["patient_id"] == patient_id and item["exercise_type"] == exercise_type
    ]
    return matches[-1] if matches else None


def get_patient_records(patient_id: str) -> dict[str, list[dict[str, Any]]]:
    return {
        "imu": [item for item in imu_records if item["patient_id"] == patient_id],
        "grip": [item for item in grip_records if item["patient_id"] == patient_id],
        "finger_extension": [item for item in finger_extension_records if item["patient_id"] == patient_id],
        "posture": [item for item in posture_records if item["patient_id"] == patient_id],
    }


def add_session(record: dict[str, Any]) -> dict[str, Any]:
    session_records.append(record)
    return record


def get_running_session(patient_id: str) -> dict[str, Any] | None:
    matches = [
        item
        for item in session_records
        if item["patient_id"] == patient_id and item["status"] == "running"
    ]
    return matches[-1] if matches else None


def get_session(patient_id: str, session_id: str) -> dict[str, Any] | None:
    matches = [
        item
        for item in session_records
        if item["patient_id"] == patient_id and item["session_id"] == session_id
    ]
    return matches[-1] if matches else None


def update_session(record: dict[str, Any]) -> dict[str, Any]:
    for index, item in enumerate(session_records):
        if item["session_id"] == record["session_id"]:
            session_records[index] = record
            break

    return record


def add_session_result(record: dict[str, Any]) -> dict[str, Any]:
    session_result_records.append(record)
    return record


def get_session_result(
    patient_id: str,
    session_id: str | None = None,
) -> dict[str, Any] | None:
    matches = [
        item
        for item in session_result_records
        if item["patient_id"] == patient_id
        and (session_id is None or item["session_id"] == session_id)
    ]
    return matches[-1] if matches else None


def get_all_session_results(patient_id: str) -> list[dict[str, Any]]:
    return [
        item
        for item in session_result_records
        if item["patient_id"] == patient_id
    ]



def get_session_sensor_records(
    patient_id: str,
    exercise_type: str,
    started_at_ms: int,
    ended_at_ms: int,
) -> dict[str, list[dict[str, Any]]]:
    def is_in_session(record: dict[str, Any]) -> bool:
        record_time_ms = int(
            record.get("received_at_ms") or record.get("timestamp_ms") or 0
        )
        return started_at_ms <= record_time_ms <= ended_at_ms

    return {
        "imu": [
            item
            for item in imu_records
            if item["patient_id"] == patient_id
            and item["exercise_type"] == exercise_type
            and is_in_session(item)
        ],
        "finger_extension": [
            item
            for item in finger_extension_records
            if item["patient_id"] == patient_id
            and item.get("exercise_type") == "finger_extension"
            and is_in_session(item)
        ],
        "posture": [
            item
            for item in posture_records
            if item["patient_id"] == patient_id
            and item["exercise_type"] == exercise_type
            and is_in_session(item)
        ],
    }


def get_sensor_records_count() -> dict[str, int]:
    imu_count = len(imu_records)
    grip_count = len(grip_records)
    finger_extension_count = len(finger_extension_records)
    posture_count = len(posture_records)

    return {
        "imu_records": imu_count,
        "grip_records": grip_count,
        "finger_extension_records": finger_extension_count,
        "posture_records": posture_count,
        "total_records": imu_count + grip_count + finger_extension_count + posture_count,
    }
