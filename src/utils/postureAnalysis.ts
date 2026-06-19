import type {ExerciseType, PostureData} from '../types/remotion';

const LEFT_SHOULDER_INDEX = 11;
const RIGHT_SHOULDER_INDEX = 12;
const LEFT_HIP_INDEX = 23;
const RIGHT_HIP_INDEX = 24;
const LANDMARK_VISIBILITY_THRESHOLD = 0.5;
const SHOULDER_RAISE_THRESHOLD = 0.06;
const BODY_TILT_THRESHOLD_DEGREES = 10;
const MIN_TRUNK_HEIGHT = 0.02;

export interface PoseLandmarkPoint {
  x: number;
  y: number;
  visibility?: number;
  presence?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function hasVisibleLandmark(landmark: PoseLandmarkPoint | undefined): boolean {
  if (!landmark) {
    return false;
  }

  const visibility = landmark.visibility ?? landmark.presence ?? 1;

  return (
    Number.isFinite(landmark.x) &&
    Number.isFinite(landmark.y) &&
    visibility >= LANDMARK_VISIBILITY_THRESHOLD
  );
}

function calculateTrunkTiltAngle(
  leftShoulder: PoseLandmarkPoint,
  rightShoulder: PoseLandmarkPoint,
  leftHip: PoseLandmarkPoint,
  rightHip: PoseLandmarkPoint,
): number {
  const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
  const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
  const hipMidX = (leftHip.x + rightHip.x) / 2;
  const hipMidY = (leftHip.y + rightHip.y) / 2;
  const dx = shoulderMidX - hipMidX;
  const dy = hipMidY - shoulderMidY;

  if (dy <= MIN_TRUNK_HEIGHT) {
    return 0;
  }

  const angle = Math.abs((Math.atan2(dx, dy) * 180) / Math.PI);

  return Number(clamp(angle, 0, 90).toFixed(1));
}

export function createInvalidPosturePayload(
  patientId: string,
  exerciseType: ExerciseType,
): PostureData {
  return {
    source: 'camera',
    patient_id: patientId,
    exercise_type: exerciseType,
    timestamp_ms: Date.now(),
    shoulder_raise_detected: false,
    body_tilt_detected: false,
    valid_camera_frame: false,
    left_shoulder_y: 0,
    right_shoulder_y: 0,
    trunk_tilt_angle: 0,
  };
}

export function analyzePostureLandmarks(
  landmarks: PoseLandmarkPoint[] | undefined,
  patientId: string,
  exerciseType: ExerciseType,
): PostureData {
  const leftShoulder = landmarks?.[LEFT_SHOULDER_INDEX];
  const rightShoulder = landmarks?.[RIGHT_SHOULDER_INDEX];
  const leftHip = landmarks?.[LEFT_HIP_INDEX];
  const rightHip = landmarks?.[RIGHT_HIP_INDEX];
  const validCameraFrame =
    hasVisibleLandmark(leftShoulder) &&
    hasVisibleLandmark(rightShoulder) &&
    hasVisibleLandmark(leftHip) &&
    hasVisibleLandmark(rightHip);

  if (!validCameraFrame) {
    return createInvalidPosturePayload(patientId, exerciseType);
  }

  const trunkTiltAngle = calculateTrunkTiltAngle(
    leftShoulder,
    rightShoulder,
    leftHip,
    rightHip,
  );
  const shoulderRaiseDetected =
    Math.abs(leftShoulder.y - rightShoulder.y) > SHOULDER_RAISE_THRESHOLD;

  return {
    source: 'camera',
    patient_id: patientId,
    exercise_type: exerciseType,
    timestamp_ms: Date.now(),
    shoulder_raise_detected: shoulderRaiseDetected,
    body_tilt_detected: trunkTiltAngle > BODY_TILT_THRESHOLD_DEGREES,
    valid_camera_frame: true,
    left_shoulder_y: Number(leftShoulder.y.toFixed(3)),
    right_shoulder_y: Number(rightShoulder.y.toFixed(3)),
    trunk_tilt_angle: trunkTiltAngle,
  };
}
