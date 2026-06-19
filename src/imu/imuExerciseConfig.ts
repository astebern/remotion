import type {ImuExerciseConfig, ImuExerciseType} from './imuTypes';

export const DEFAULT_EXERCISES: ImuExerciseConfig[] = [
  {
    exerciseType: 'elbow_flexion',
    displayName: 'Elbow Flex',
    movementType: 'linear_peak_return',
    primaryAxis: 'PITCH',
    axisMode: 'PITCH',
    direction: -1,
    startThreshold: 25,
    peakThreshold: 80,
    returnThreshold: 18,
    minValidPeak: 90,
    idealMinPeak: 120,
    idealMaxPeak: 160,
    secondaryAxisMax: 360,
    primaryDominanceRatio: 0,
    dynamicReturnRatio: 0.00,
    minDurationMs: 1000,
    maxDurationMs: 7000,
  },
  {
    exerciseType: 'front_arm_raise',
    displayName: 'Front Raise',
    movementType: 'linear_peak_return',
    primaryAxis: 'PITCH',
    axisMode: 'PITCH',
    direction: 0,
    startThreshold: 20,
    peakThreshold: 55,
    returnThreshold: 18,
    minValidPeak: 50,
    idealMinPeak: 65,
    idealMaxPeak: 120,
    secondaryAxisMax: 80,
    primaryDominanceRatio: 1.15,
    dynamicReturnRatio: 0.12,
    minDurationMs: 900,
    maxDurationMs: 7000,
  },
  {
    exerciseType: 'side_arm_raise',
    displayName: 'Side Raise',
    movementType: 'linear_peak_return',
    primaryAxis: 'ROLL',
    axisMode: 'ROLL',
    direction: 0,
    startThreshold: 20,
    peakThreshold: 55,
    returnThreshold: 18,
    minValidPeak: 50,
    idealMinPeak: 65,
    idealMaxPeak: 120,
    secondaryAxisMax: 80,
    primaryDominanceRatio: 1.15,
    dynamicReturnRatio: 0.12,
    minDurationMs: 900,
    maxDurationMs: 7000,
  },
  {
    exerciseType: 'circular_motion',
    displayName: 'Circular',
    movementType: 'circular_path',
    primaryAxis: 'AUTO',
    axisMode: 'AUTO',
    direction: 0,
    startThreshold: 8,
    peakThreshold: 18,
    returnThreshold: 7,
    minValidPeak: 16,
    idealMinPeak: 22,
    idealMaxPeak: 80,
    secondaryAxisMax: 999,
    primaryDominanceRatio: 0,
    dynamicReturnRatio: 0.12,
    circularRadiusMin: 10,
    circularRadiusMax: 170,
    circularMinRotationDeg: 300,
    circularReturnRadius: 10,
    minDurationMs: 1200,
    maxDurationMs: 9000,
  },
];

export function cloneDefaultExercises(): ImuExerciseConfig[] {
  return DEFAULT_EXERCISES.map((exercise) => ({...exercise}));
}

export function getDefaultExerciseConfig(
  exerciseType: ImuExerciseType,
): ImuExerciseConfig {
  return (
    DEFAULT_EXERCISES.find((exercise) => exercise.exerciseType === exerciseType) ??
    DEFAULT_EXERCISES[0]
  );
}
