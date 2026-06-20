import {
  cloneDefaultExercises,
  getDefaultExerciseConfig,
} from './imuExerciseConfig';
import type {
  ImuAxisMode,
  ImuBackendPayload,
  ImuExerciseConfig,
  ImuExerciseType,
  ImuGyroOffsets,
  ImuMotionStatus,
  ImuProcessedData,
  ImuProcessorTuning,
  ImuRawPayload,
  ImuRepState,
  ImuSignalInfo,
} from './imuTypes';

const GYRO_CALIBRATION_SAMPLE_COUNT = 120;

const DEFAULT_TUNING: ImuProcessorTuning = {
  repCooldownMs: 400,
  filterAlpha: 0.92,
  noiseDeadband: 3.0,
  signalSmoothing: 0.2,
  startConfirmMs: 150,
  returnConfirmMs: 150,
};

interface ImuProcessorOptions {
  patientId?: string | null;
  exercises?: ImuExerciseConfig[];
  tuning?: Partial<ImuProcessorTuning>;
}

interface ImuAngles {
  accPitch: number;
  accRoll: number;
}

interface PlaneValidationResult {
  ok: boolean;
  reason: string;
}

interface RepProcessResult {
  note: string;
}

interface GyroCalibrationSample {
  gx: number;
  gy: number;
  gz: number;
}

export function calculateAccelAngles(
  ax: number,
  ay: number,
  az: number,
): ImuAngles {
  return {
    accRoll: Math.atan2(ay, az) * 180.0 / Math.PI,
    accPitch: Math.atan2(-ax, Math.sqrt(ay * ay + az * az)) * 180.0 / Math.PI,
  };
}

export class ImuProcessor {
  private exercises: ImuExerciseConfig[];

  private exerciseType: ImuExerciseType;

  private patientId: string | null;

  private tuning: ImuProcessorTuning;

  private latestRaw: ImuRawPayload | null = null;

  private latestProcessed: ImuProcessedData | null = null;

  private pitch = 0;

  private roll = 0;

  private accPitch = 0;

  private accRoll = 0;

  private baselinePitch = 0;

  private baselineRoll = 0;

  private baselineSet = false;

  private lastSensorTimestamp: number | null = null;

  private angleInitialized = false;

  private gyroOffsetX = 0;

  private gyroOffsetY = 0;

  private gyroOffsetZ = 0;

  private isGyroCalibrating = false;

  private gyroCalibrationSamples: GyroCalibrationSample[] = [];

  private repState: ImuRepState = 'IDLE';

  private repCount = 0;

  private invalidRepCount = 0;

  private currentPeakSignal = 0;

  private lastPeakSignal = 0;

  private totalValidPeakSignal = 0;

  private repStartTimeMs = 0;

  private lastRepDurationMs = 0;

  private totalValidDurationMs = 0;

  private lastRepTimeMs = 0;

  private totalQualityScore = 0;

  private movementQualityScore = 0;

  private lastRepScore = 0;

  private feedbackText = 'ready';

  private smoothedSignal = 0;

  private startCandidateSinceMs: number | null = null;

  private returnCandidateSinceMs: number | null = null;

  private activeDynamicReturnThreshold = 0;

  private latestPrimarySignal = 0;

  private latestSecondarySignal = 0;

  private latestReturnRatio = 0;

  private circularActive = false;

  private circularLastThetaDeg: number | null = null;

  private circularAccumDeg = 0;

  private circularPeakRadius = 0;

  private circularStartTimeMs = 0;

  private circularRadiusSamples: number[] = [];

  constructor(
    exerciseType: ImuExerciseType = 'elbow_flexion',
    options: ImuProcessorOptions = {},
  ) {
    this.exercises = options.exercises?.map((exercise) => ({...exercise})) ??
      cloneDefaultExercises();
    this.exerciseType = exerciseType;
    this.patientId = options.patientId ?? null;
    this.tuning = {
      ...DEFAULT_TUNING,
      ...options.tuning,
    };
    this.activeDynamicReturnThreshold = this.getCurrentExercise().returnThreshold;
  }

  processRaw(raw: ImuRawPayload): ImuProcessedData | null {
    if (raw.source !== 'imu_raw') {
      return null;
    }

    const ax = Number(raw.ax);
    const ay = Number(raw.ay);
    const az = Number(raw.az);
    const gx = Number(raw.gx);
    const gy = Number(raw.gy);
    const gz = Number(raw.gz);
    const timestampMs = Number(raw.timestamp_ms);

    if ([ax, ay, az, gx, gy, gz, timestampMs].some(Number.isNaN)) {
      return null;
    }

    this.latestRaw = raw;

    if (this.isGyroCalibrating) {
      this.collectGyroCalibrationSample(gx, gy, gz);
    }

    const angles = calculateAccelAngles(ax, ay, az);
    this.accPitch = angles.accPitch;
    this.accRoll = angles.accRoll;

    if (!this.angleInitialized) {
      this.pitch = this.accPitch;
      this.roll = this.accRoll;
      this.angleInitialized = true;
    }

    let dt = 0.05;
    if (this.lastSensorTimestamp !== null) {
      dt = (timestampMs - this.lastSensorTimestamp) / 1000.0;
    }

    if (dt <= 0 || dt > 0.2) {
      dt = 0.05;
    }

    this.lastSensorTimestamp = timestampMs;

    const alpha = this.getFilterAlpha();
    const gxCorrected = gx - this.gyroOffsetX;
    const gyCorrected = gy - this.gyroOffsetY;
    const gzCorrected = gz - this.gyroOffsetZ;
    const gxDeg = gxCorrected * 180.0 / Math.PI;
    const gyDeg = gyCorrected * 180.0 / Math.PI;

    this.roll = alpha * (this.roll + gxDeg * dt) + (1.0 - alpha) * this.accRoll;
    this.pitch =
      alpha * (this.pitch + gyDeg * dt) + (1.0 - alpha) * this.accPitch;

    if (!this.baselineSet) {
      this.baselinePitch = this.pitch;
      this.baselineRoll = this.roll;
      this.baselineSet = true;
    }

    const deltaPitch = this.pitch - this.baselinePitch;
    const deltaRoll = this.roll - this.baselineRoll;
    const gyroMag = Math.sqrt(
      gxCorrected * gxCorrected +
        gyCorrected * gyCorrected +
        gzCorrected * gzCorrected,
    );
    const signalInfo = this.getExerciseSignal(
      deltaPitch,
      deltaRoll,
      gyroMag,
      timestampMs,
    );
    const signal = this.getFilteredSignal(signalInfo.rawSignal);

    this.latestPrimarySignal = signalInfo.primarySignal;
    this.latestSecondarySignal = signalInfo.secondarySignal;

    const movementStatus = this.getMovementStatus(signal);
    const dominantAxis = this.getDominantAxis(deltaPitch, deltaRoll);
    const repResult = this.processExerciseRep(signal, signalInfo, timestampMs);
    const avgPeak =
      this.repCount > 0 ? this.totalValidPeakSignal / this.repCount : 0;
    const avgDuration =
      this.repCount > 0 ? this.totalValidDurationMs / this.repCount : 0;
    const cfg = this.getCurrentExercise();

    this.latestProcessed = {
      source: 'imu_processed_web_v2',
      patient_id: this.patientId,
      exercise_type: cfg.exerciseType,
      movement_type: cfg.movementType,
      timestamp_ms: timestampMs,
      ax,
      ay,
      az,
      gx,
      gy,
      gz,
      pitch: round(this.pitch, 2),
      roll: round(this.roll, 2),
      delta_pitch: round(deltaPitch, 2),
      delta_roll: round(deltaRoll, 2),
      raw_movement_signal: round(signalInfo.rawSignal, 2),
      movement_signal: round(signal, 2),
      axis_mode: cfg.axisMode,
      primary_axis: signalInfo.primaryAxis,
      direction: cfg.direction,
      dominant_axis: dominantAxis,
      motion_status: movementStatus,
      rep_state: this.repState,
      rep_count: this.repCount,
      invalid_rep_count: this.invalidRepCount,
      current_peak_signal: round(this.currentPeakSignal, 2),
      last_peak_signal: round(this.lastPeakSignal, 2),
      average_peak_signal: round(avgPeak, 2),
      last_rep_duration_ms: this.lastRepDurationMs,
      average_rep_duration_ms: Math.round(avgDuration),
      movement_quality_score: round(this.movementQualityScore, 1),
      feedback: this.feedbackText,
      gyro_offset_x: round(this.gyroOffsetX, 6),
      gyro_offset_y: round(this.gyroOffsetY, 6),
      gyro_offset_z: round(this.gyroOffsetZ, 6),
      gyro_mag: round(gyroMag, 4),
      abs_delta_pitch: round(Math.abs(deltaPitch), 2),
      abs_delta_roll: round(Math.abs(deltaRoll), 2),
      primary_signal: round(signalInfo.primarySignal, 2),
      secondary_signal: round(signalInfo.secondarySignal, 2),
      dynamic_return_threshold: round(this.activeDynamicReturnThreshold, 2),
      return_ratio: round(this.latestReturnRatio, 3),
      circular_accum_deg: round(this.circularAccumDeg, 1),
      circular_peak_radius: round(this.circularPeakRadius, 2),
      circular_active: this.circularActive,
      processor_note: repResult.note,
    };

    return this.latestProcessed;
  }

  setBaseline(): void {
    if (!this.angleInitialized) {
      this.baselineSet = false;
      this.feedbackText = 'waiting for imu baseline';
      return;
    }

    this.baselinePitch = this.pitch;
    this.baselineRoll = this.roll;
    this.baselineSet = true;
    this.repState = 'IDLE';
    this.currentPeakSignal = 0;
    this.feedbackText = 'baseline set';
  }

  resetSession(): void {
    this.repState = 'IDLE';
    this.repCount = 0;
    this.invalidRepCount = 0;
    this.currentPeakSignal = 0;
    this.lastPeakSignal = 0;
    this.totalValidPeakSignal = 0;
    this.repStartTimeMs = 0;
    this.lastRepDurationMs = 0;
    this.totalValidDurationMs = 0;
    this.lastRepTimeMs = 0;
    this.totalQualityScore = 0;
    this.movementQualityScore = 0;
    this.lastRepScore = 0;
    this.feedbackText = 'session reset';
    this.smoothedSignal = 0;
    this.startCandidateSinceMs = null;
    this.returnCandidateSinceMs = null;
    this.activeDynamicReturnThreshold =
      this.getCurrentExercise().returnThreshold ?? 0;
    this.latestPrimarySignal = 0;
    this.latestSecondarySignal = 0;
    this.latestReturnRatio = 0;
    this.resetCircularState();
  }

  setExercise(exerciseType: ImuExerciseType): void {
    this.exerciseType = exerciseType;
    this.resetSession();
    this.setBaseline();
  }

  setPatientId(patientId: string | null): void {
    this.patientId = patientId;
  }

  setTuning(tuning: Partial<ImuProcessorTuning>): void {
    this.tuning = {
      ...this.tuning,
      ...tuning,
    };
  }

  startGyroCalibration(): void {
    this.isGyroCalibrating = true;
    this.gyroCalibrationSamples = [];
    this.feedbackText = 'calibrating';
  }

  getLatestProcessed(): ImuProcessedData | null {
    return this.latestProcessed;
  }

  getCurrentExercise(): ImuExerciseConfig {
    return (
      this.exercises.find(
        (exercise) => exercise.exerciseType === this.exerciseType,
      ) ?? getDefaultExerciseConfig(this.exerciseType)
    );
  }

  getGyroOffsets(): ImuGyroOffsets {
    return {
      gyroOffsetX: this.gyroOffsetX,
      gyroOffsetY: this.gyroOffsetY,
      gyroOffsetZ: this.gyroOffsetZ,
    };
  }

  toBackendPayload(patientId: string): ImuBackendPayload | null {
    if (!this.latestProcessed) {
      return null;
    }

    return {
      source: 'imu',
      patient_id: patientId,
      exercise_type: this.latestProcessed.exercise_type,
      timestamp_ms: this.latestProcessed.timestamp_ms,
      ax: this.latestProcessed.ax,
      ay: this.latestProcessed.ay,
      az: this.latestProcessed.az,
      gx: this.latestProcessed.gx,
      gy: this.latestProcessed.gy,
      gz: this.latestProcessed.gz,
      pitch: this.latestProcessed.pitch,
      roll: this.latestProcessed.roll,
      motion_status: this.latestProcessed.motion_status,
      rep_count: this.latestProcessed.rep_count,
    };
  }

  private collectGyroCalibrationSample(gx: number, gy: number, gz: number) {
    this.gyroCalibrationSamples.push({gx, gy, gz});

    if (this.gyroCalibrationSamples.length < GYRO_CALIBRATION_SAMPLE_COUNT) {
      return;
    }

    const sum = this.gyroCalibrationSamples.reduce(
      (accumulator, sample) => ({
        gx: accumulator.gx + sample.gx,
        gy: accumulator.gy + sample.gy,
        gz: accumulator.gz + sample.gz,
      }),
      {gx: 0, gy: 0, gz: 0},
    );

    this.gyroOffsetX = sum.gx / this.gyroCalibrationSamples.length;
    this.gyroOffsetY = sum.gy / this.gyroCalibrationSamples.length;
    this.gyroOffsetZ = sum.gz / this.gyroCalibrationSamples.length;
    this.isGyroCalibrating = false;
    this.gyroCalibrationSamples = [];
    this.feedbackText = 'gyro calibrated';
    this.setBaseline();
  }

  private getExerciseSignal(
    deltaPitch: number,
    deltaRoll: number,
    gyroMag: number,
    timestampMs: number,
  ): ImuSignalInfo {
    const cfg = this.getCurrentExercise();

    if (cfg.movementType === 'circular_path') {
      const radius = Math.sqrt(deltaPitch * deltaPitch + deltaRoll * deltaRoll);

      return {
        rawSignal: radius,
        primarySignal: Math.abs(deltaPitch),
        secondarySignal: Math.abs(deltaRoll),
        primaryAxis: 'PITCH_ROLL_PATH',
        radius,
        thetaDeg: Math.atan2(deltaRoll, deltaPitch) * 180.0 / Math.PI,
        gyroMag,
        timestampMs,
      };
    }

    const primaryAxis = this.resolvePrimaryAxis(cfg, deltaPitch, deltaRoll);
    const primaryRaw = primaryAxis === 'ROLL' ? deltaRoll : deltaPitch;
    const secondaryRaw = primaryAxis === 'ROLL' ? deltaPitch : deltaRoll;
    const primarySignal =
      cfg.direction === 1 || cfg.direction === -1
        ? Math.max(0, cfg.direction * primaryRaw)
        : Math.abs(primaryRaw);

    return {
      rawSignal: primarySignal,
      primarySignal,
      secondarySignal: Math.abs(secondaryRaw),
      primaryAxis,
      primaryRaw,
      secondaryRaw,
      radius: Math.sqrt(deltaPitch * deltaPitch + deltaRoll * deltaRoll),
      thetaDeg: Math.atan2(deltaRoll, deltaPitch) * 180.0 / Math.PI,
      gyroMag,
      timestampMs,
    };
  }

  private resolvePrimaryAxis(
    cfg: ImuExerciseConfig,
    deltaPitch: number,
    deltaRoll: number,
  ): Extract<ImuAxisMode, 'PITCH' | 'ROLL'> {
    const configured = cfg.primaryAxis || cfg.axisMode || 'AUTO';

    if (configured === 'PITCH' || configured === 'ROLL') {
      return configured;
    }

    return Math.abs(deltaPitch) >= Math.abs(deltaRoll) ? 'PITCH' : 'ROLL';
  }

  private getFilteredSignal(rawSignal: number): number {
    const deadband = this.getNoiseDeadband();
    const smoothing = this.getSignalSmoothing();
    let deadbandedSignal = rawSignal;

    if (deadbandedSignal < deadband) {
      deadbandedSignal = 0;
    }

    this.smoothedSignal =
      (1.0 - smoothing) * this.smoothedSignal + smoothing * deadbandedSignal;

    if (this.smoothedSignal < deadband) {
      this.smoothedSignal = 0;
    }

    return this.smoothedSignal;
  }

  private getMovementStatus(signal: number): ImuMotionStatus {
    const cfg = this.getCurrentExercise();

    if (cfg.movementType === 'circular_path') {
      if (!this.circularActive && signal < this.getCircularRadiusMin()) {
        return 'BASELINE';
      }

      if (this.circularActive) {
        return 'CIRCULAR';
      }

      return 'MOVING';
    }

    if (signal < cfg.returnThreshold) {
      return 'BASELINE';
    }

    if (signal < cfg.peakThreshold) {
      return 'MOVING';
    }

    return 'LARGE MOVE';
  }

  private getDominantAxis(
    deltaPitch: number,
    deltaRoll: number,
  ): 'PITCH' | 'ROLL' {
    return Math.abs(deltaPitch) >= Math.abs(deltaRoll) ? 'PITCH' : 'ROLL';
  }

  private processExerciseRep(
    signal: number,
    signalInfo: ImuSignalInfo,
    timestampMs: number,
  ): RepProcessResult {
    const cfg = this.getCurrentExercise();

    if (cfg.movementType === 'circular_path') {
      return this.processCircularRep(signal, signalInfo, timestampMs);
    }

    return this.processLinearRep(signal, signalInfo, timestampMs);
  }

  private processLinearRep(
    signal: number,
    signalInfo: ImuSignalInfo,
    timestampMs: number,
  ): RepProcessResult {
    const cfg = this.getCurrentExercise();
    let note = 'linear';
    const dynamicReturn = Math.max(
      cfg.returnThreshold ?? 0,
      this.currentPeakSignal * (cfg.dynamicReturnRatio ?? 0),
    );
    this.activeDynamicReturnThreshold = dynamicReturn;
    this.latestReturnRatio =
      this.currentPeakSignal > 0 ? signal / this.currentPeakSignal : 0;

    switch (this.repState) {
      case 'IDLE':
        if (
          signal >= cfg.startThreshold &&
          timestampMs - this.lastRepTimeMs > this.getRepCooldownMs()
        ) {
          if (this.startCandidateSinceMs === null) {
            this.startCandidateSinceMs = timestampMs;
          }

          if (timestampMs - this.startCandidateSinceMs >= this.getStartConfirmMs()) {
            this.repState = 'MOVING';
            this.repStartTimeMs = timestampMs;
            this.currentPeakSignal = signal;
            this.activeDynamicReturnThreshold = Math.max(
              cfg.returnThreshold,
              this.currentPeakSignal * (cfg.dynamicReturnRatio ?? 0),
            );
            this.startCandidateSinceMs = null;
            this.returnCandidateSinceMs = null;
            note = 'linear_start';
          }
        } else {
          this.startCandidateSinceMs = null;
        }
        break;

      case 'MOVING':
        if (signal > this.currentPeakSignal) {
          this.currentPeakSignal = signal;
        }

        this.activeDynamicReturnThreshold = Math.max(
          cfg.returnThreshold,
          this.currentPeakSignal * (cfg.dynamicReturnRatio ?? 0),
        );

        if (signal >= cfg.peakThreshold) {
          this.repState = 'PEAK';
          this.returnCandidateSinceMs = null;
          note = 'linear_peak';
        }

        if (signal <= this.activeDynamicReturnThreshold) {
          if (this.returnCandidateSinceMs === null) {
            this.returnCandidateSinceMs = timestampMs;
          }

          if (
            timestampMs - this.returnCandidateSinceMs >=
            this.getReturnConfirmMs()
          ) {
            this.invalidRepCount += 1;
            this.lastRepDurationMs = Math.max(0, timestampMs - this.repStartTimeMs);
            this.feedbackText = this.makeFeedback(
              false,
              this.currentPeakSignal,
              this.lastRepDurationMs,
              'no peak',
            );
            this.currentPeakSignal = 0;
            this.repState = 'IDLE';
            this.startCandidateSinceMs = null;
            this.returnCandidateSinceMs = null;
            note = 'linear_invalid_return_before_peak';
          }
        } else {
          this.returnCandidateSinceMs = null;
        }
        break;

      case 'PEAK':
        if (signal > this.currentPeakSignal) {
          this.currentPeakSignal = signal;
        }

        this.activeDynamicReturnThreshold = Math.max(
          cfg.returnThreshold,
          this.currentPeakSignal * (cfg.dynamicReturnRatio ?? 0),
        );
        this.latestReturnRatio =
          this.currentPeakSignal > 0 ? signal / this.currentPeakSignal : 0;

        if (signal <= this.activeDynamicReturnThreshold) {
          if (this.returnCandidateSinceMs === null) {
            this.returnCandidateSinceMs = timestampMs;
          }

          if (
            timestampMs - this.returnCandidateSinceMs >=
            this.getReturnConfirmMs()
          ) {
            this.lastRepDurationMs = Math.max(0, timestampMs - this.repStartTimeMs);
            const validAmplitude = this.currentPeakSignal >= cfg.minValidPeak;
            const validDuration =
              this.lastRepDurationMs >= cfg.minDurationMs &&
              this.lastRepDurationMs <= cfg.maxDurationMs;
            const validPlane = this.validateLinearPlane(signalInfo);
            const validRep = validAmplitude && validDuration && validPlane.ok;

            if (
              validRep &&
              timestampMs - this.lastRepTimeMs > this.getRepCooldownMs()
            ) {
              this.repCount += 1;
              this.lastPeakSignal = this.currentPeakSignal;
              this.totalValidPeakSignal += this.currentPeakSignal;
              this.totalValidDurationMs += this.lastRepDurationMs;
              this.lastRepTimeMs = timestampMs;
              this.updateQualityScore(
                true,
                this.currentPeakSignal,
                this.lastRepDurationMs,
                validPlane,
              );
              this.feedbackText = this.makeFeedback(
                true,
                this.currentPeakSignal,
                this.lastRepDurationMs,
              );
              note = 'linear_valid_rep';
            } else {
              this.invalidRepCount += 1;
              this.feedbackText = this.makeFeedback(
                false,
                this.currentPeakSignal,
                this.lastRepDurationMs,
                validPlane.reason,
              );
              note = 'linear_invalid_rep';
            }

            this.currentPeakSignal = 0;
            this.activeDynamicReturnThreshold = cfg.returnThreshold;
            this.repState = 'IDLE';
            this.startCandidateSinceMs = null;
            this.returnCandidateSinceMs = null;
          }
        } else {
          this.returnCandidateSinceMs = null;
        }
        break;

      case 'CIRCULAR':
        break;
    }

    if (
      this.repState === 'IDLE' &&
      signal < cfg.returnThreshold &&
      this.repCount === 0 &&
      this.invalidRepCount === 0
    ) {
      this.feedbackText = 'ready';
    }

    return {note};
  }

  private validateLinearPlane(signalInfo: ImuSignalInfo): PlaneValidationResult {
    const cfg = this.getCurrentExercise();
    const secondaryMax = cfg.secondaryAxisMax ?? 9999;
    const dominanceRatio = cfg.primaryDominanceRatio ?? 0;

    if (secondaryMax > 0 && signalInfo.secondarySignal > secondaryMax) {
      return {ok: false, reason: 'secondary too high'};
    }

    if (dominanceRatio > 0) {
      const ratio =
        signalInfo.secondarySignal > 0
          ? signalInfo.primarySignal / signalInfo.secondarySignal
          : 999;

      if (ratio < dominanceRatio) {
        return {ok: false, reason: 'wrong plane'};
      }
    }

    return {ok: true, reason: 'ok'};
  }

  private processCircularRep(
    signal: number,
    signalInfo: ImuSignalInfo,
    timestampMs: number,
  ): RepProcessResult {
    const cfg = this.getCurrentExercise();
    const radius = signalInfo.radius;
    let note = 'circular';

    this.activeDynamicReturnThreshold = this.getCircularReturnRadius();
    this.latestReturnRatio =
      this.circularPeakRadius > 0 ? radius / this.circularPeakRadius : 0;

    if (!this.circularActive) {
      if (
        radius >= this.getCircularRadiusMin() &&
        timestampMs - this.lastRepTimeMs > this.getRepCooldownMs()
      ) {
        if (this.startCandidateSinceMs === null) {
          this.startCandidateSinceMs = timestampMs;
        }

        if (timestampMs - this.startCandidateSinceMs >= this.getStartConfirmMs()) {
          this.circularActive = true;
          this.repState = 'CIRCULAR';
          this.circularStartTimeMs = timestampMs;
          this.circularLastThetaDeg = signalInfo.thetaDeg;
          this.circularAccumDeg = 0;
          this.circularPeakRadius = radius;
          this.circularRadiusSamples = [radius];
          this.currentPeakSignal = radius;
          this.startCandidateSinceMs = null;
          this.returnCandidateSinceMs = null;
          note = 'circular_start';
        }
      } else {
        this.startCandidateSinceMs = null;
        if (this.repCount === 0 && this.invalidRepCount === 0) {
          this.feedbackText = 'ready';
        }
      }

      return {note};
    }

    const theta = signalInfo.thetaDeg;
    const deltaTheta = this.angleDiffDeg(theta, this.circularLastThetaDeg);
    this.circularLastThetaDeg = theta;

    if (Math.abs(deltaTheta) < 80) {
      this.circularAccumDeg += Math.abs(deltaTheta);
    }

    this.circularPeakRadius = Math.max(this.circularPeakRadius, radius);
    this.currentPeakSignal = this.circularPeakRadius;
    this.circularRadiusSamples.push(radius);

    if (radius <= this.getCircularReturnRadius() && this.circularAccumDeg >= 180) {
      if (this.returnCandidateSinceMs === null) {
        this.returnCandidateSinceMs = timestampMs;
      }

      if (timestampMs - this.returnCandidateSinceMs >= this.getReturnConfirmMs()) {
        this.lastRepDurationMs = Math.max(
          0,
          timestampMs - this.circularStartTimeMs,
        );
        const validRotation =
          this.circularAccumDeg >= this.getCircularMinRotationDeg();
        const validRadius =
          this.circularPeakRadius >= this.getCircularRadiusMin() &&
          this.circularPeakRadius <= this.getCircularRadiusMax();
        const validDuration =
          this.lastRepDurationMs >= cfg.minDurationMs &&
          this.lastRepDurationMs <= cfg.maxDurationMs;
        const validRep = validRotation && validRadius && validDuration;

        if (validRep) {
          this.repCount += 1;
          this.lastPeakSignal = this.circularPeakRadius;
          this.totalValidPeakSignal += this.circularPeakRadius;
          this.totalValidDurationMs += this.lastRepDurationMs;
          this.lastRepTimeMs = timestampMs;
          this.updateQualityScore(true, this.circularPeakRadius, this.lastRepDurationMs, {
            ok: true,
            reason: 'ok',
          });
          this.feedbackText = 'good';
          note = 'circular_valid_rep';
        } else {
          this.invalidRepCount += 1;
          this.feedbackText = this.makeCircularFeedback(
            validRotation,
            validRadius,
            validDuration,
          );
          note = 'circular_invalid_rep';
        }

        this.resetCircularState();
      }
    } else {
      this.returnCandidateSinceMs = null;
    }

    if (timestampMs - this.circularStartTimeMs > cfg.maxDurationMs + 2000) {
      this.invalidRepCount += 1;
      this.feedbackText = 'too slow';
      this.resetCircularState();
      note = 'circular_timeout';
    }

    return {note};
  }

  private resetCircularState(): void {
    this.circularActive = false;
    this.circularLastThetaDeg = null;
    this.circularAccumDeg = 0;
    this.circularPeakRadius = 0;
    this.circularStartTimeMs = 0;
    this.circularRadiusSamples = [];
    this.currentPeakSignal = 0;
    this.repState = 'IDLE';
    this.startCandidateSinceMs = null;
    this.returnCandidateSinceMs = null;
  }

  private angleDiffDeg(current: number, previous: number | null): number {
    if (previous === null || previous === undefined) {
      return 0;
    }

    let diff = current - previous;

    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;

    return diff;
  }

  private calculateAmplitudeScore(peakSignal: number): number {
    const cfg = this.getCurrentExercise();

    if (peakSignal < cfg.minValidPeak) {
      return 0;
    }

    if (peakSignal >= cfg.idealMinPeak && peakSignal <= cfg.idealMaxPeak) {
      return 45;
    }

    if (peakSignal < cfg.idealMinPeak) {
      const score = mapRange(
        peakSignal,
        cfg.minValidPeak,
        cfg.idealMinPeak,
        25,
        45,
      );

      return clamp(score, 25, 45);
    }

    const over = peakSignal - cfg.idealMaxPeak;
    const score = 45 - over * 0.4;

    return clamp(score, 25, 45);
  }

  private calculateDurationScore(durationMs: number): number {
    const cfg = this.getCurrentExercise();

    if (durationMs < cfg.minDurationMs) {
      return 10;
    }

    if (durationMs > cfg.maxDurationMs) {
      return 18;
    }

    return 35;
  }

  private updateQualityScore(
    validRep: boolean,
    peakSignal: number,
    durationMs: number,
    planeResult: PlaneValidationResult,
  ): void {
    if (!validRep) {
      return;
    }

    const amplitudeScore = this.calculateAmplitudeScore(peakSignal);
    const durationScore = this.calculateDurationScore(durationMs);
    const completionScore = 20;
    const planePenalty = planeResult && planeResult.ok === false ? 10 : 0;

    this.lastRepScore =
      amplitudeScore + durationScore + completionScore - planePenalty;
    this.totalQualityScore += this.lastRepScore;
    this.movementQualityScore =
      this.repCount > 0 ? this.totalQualityScore / this.repCount : 0;

    const invalidPenalty = this.invalidRepCount * 2;
    this.movementQualityScore = clamp(
      this.movementQualityScore - invalidPenalty,
      0,
      100,
    );
  }

  private makeFeedback(
    validRep: boolean,
    peakSignal: number,
    durationMs: number,
    reason = '',
  ): string {
    const cfg = this.getCurrentExercise();

    if (!validRep) {
      if (reason === 'wrong plane') return 'wrong plane';
      if (reason === 'secondary too high') return 'too much compensation';
      if (reason === 'no peak') return 'too small';
      if (peakSignal < cfg.minValidPeak) return 'too small';
      if (durationMs < cfg.minDurationMs) return 'too fast';
      if (durationMs > cfg.maxDurationMs) return 'too slow';
      return 'invalid';
    }

    if (this.invalidRepCount >= 3 && this.invalidRepCount > this.repCount) {
      return 'many invalid';
    }

    if (durationMs < cfg.minDurationMs + 200) {
      return 'slow down';
    }

    if (peakSignal < cfg.idealMinPeak) {
      return 'move wider';
    }

    if (peakSignal > cfg.idealMaxPeak) {
      return 'too wide';
    }

    return 'good';
  }

  private makeCircularFeedback(
    validRotation: boolean,
    validRadius: boolean,
    validDuration: boolean,
  ): string {
    if (!validRotation) return 'not full circle';
    if (!validRadius) return 'radius invalid';
    if (!validDuration) return 'tempo invalid';
    return 'invalid';
  }

  private getRepCooldownMs(): number {
    return Number.isFinite(this.tuning.repCooldownMs)
      ? this.tuning.repCooldownMs
      : DEFAULT_TUNING.repCooldownMs;
  }

  private getFilterAlpha(): number {
    if (!Number.isFinite(this.tuning.filterAlpha)) {
      return DEFAULT_TUNING.filterAlpha;
    }

    return clamp(this.tuning.filterAlpha, 0.8, 0.99);
  }

  private getNoiseDeadband(): number {
    if (!Number.isFinite(this.tuning.noiseDeadband)) {
      return DEFAULT_TUNING.noiseDeadband;
    }

    return clamp(this.tuning.noiseDeadband, 0, 30);
  }

  private getSignalSmoothing(): number {
    if (!Number.isFinite(this.tuning.signalSmoothing)) {
      return DEFAULT_TUNING.signalSmoothing;
    }

    return clamp(this.tuning.signalSmoothing, 0.05, 1);
  }

  private getStartConfirmMs(): number {
    if (!Number.isFinite(this.tuning.startConfirmMs)) {
      return DEFAULT_TUNING.startConfirmMs;
    }

    return clamp(this.tuning.startConfirmMs, 0, 2000);
  }

  private getReturnConfirmMs(): number {
    if (!Number.isFinite(this.tuning.returnConfirmMs)) {
      return DEFAULT_TUNING.returnConfirmMs;
    }

    return clamp(this.tuning.returnConfirmMs, 0, 2000);
  }

  private getCircularRadiusMin(): number {
    const value = this.getCurrentExercise().circularRadiusMin;

    return Number.isFinite(value) ? Number(value) : 10;
  }

  private getCircularRadiusMax(): number {
    const value = this.getCurrentExercise().circularRadiusMax;

    return Number.isFinite(value) ? Number(value) : 170;
  }

  private getCircularMinRotationDeg(): number {
    const value = this.getCurrentExercise().circularMinRotationDeg;

    return Number.isFinite(value) ? Number(value) : 300;
  }

  private getCircularReturnRadius(): number {
    const value = this.getCurrentExercise().circularReturnRadius;

    return Number.isFinite(value) ? Number(value) : 10;
  }
}

function round(value: number, digits = 2): number {
  const factor = Math.pow(10, digits);

  return Math.round(Number(value) * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function mapRange(
  x: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
): number {
  if (inMax - inMin === 0) {
    return outMin;
  }

  return ((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
}
