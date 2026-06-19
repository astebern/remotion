import {
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type {ExerciseType, PostureData} from '../types/remotion';
import {analyzePostureLandmarks} from '../utils/postureAnalysis';

const TASKS_VISION_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const POSE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let landmarkerPromise: Promise<PoseLandmarker> | null = null;

async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = FilesetResolver.forVisionTasks(
      TASKS_VISION_WASM_URL,
    ).then((vision) =>
      PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: POSE_LANDMARKER_MODEL_URL,
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }),
    );
  }

  return landmarkerPromise;
}

export async function analyzeBrowserVideoFrame(
  videoElement: HTMLVideoElement,
  patientId: string,
  exerciseType: ExerciseType,
): Promise<PostureData> {
  if (videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    throw new Error('Camera preview is not ready yet.');
  }

  const landmarker = await getPoseLandmarker();
  const result = landmarker.detectForVideo(videoElement, performance.now());
  const landmarks = result.landmarks[0] as NormalizedLandmark[] | undefined;

  return analyzePostureLandmarks(landmarks, patientId, exerciseType);
}
