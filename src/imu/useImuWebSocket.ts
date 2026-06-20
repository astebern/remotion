import {useCallback, useEffect, useRef, useState} from 'react';
import {ImuProcessor} from './imuProcessor';
import type {
  ImuBackendPayload,
  ImuExerciseType,
  ImuProcessedData,
  ImuRawPayload,
} from './imuTypes';

export type ImuWebSocketStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

interface UseImuWebSocketOptions {
  esp32Ip: string;
  patientId: string;
  exerciseType: ImuExerciseType;
  shouldPostToBackend: boolean;
  onBackendPayload?: (payload: ImuBackendPayload) => Promise<void> | void;
}

interface UseImuWebSocketResult {
  status: ImuWebSocketStatus;
  message: string;
  latestProcessed: ImuProcessedData | null;
  processedCount: number;
  postedCount: number;
  ignoredCount: number;
  lastMessageAt: Date | null;
  connect: () => void;
  disconnect: () => void;
  setBaseline: () => void;
  resetSession: () => void;
}

function normalizeWebSocketUrl(esp32Ip: string): string {
  const trimmed = esp32Ip.trim();

  if (!trimmed) {
    throw new Error('Masukkan IP ESP32 terlebih dahulu.');
  }

  if (trimmed.startsWith('ws://') || trimmed.startsWith('wss://')) {
    return trimmed;
  }

  const host = trimmed.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

  return `ws://${host}:81`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? value
    : fallback;
}

function normalizeRawPayload(value: unknown): ImuRawPayload | null {
  if (!isRecord(value) || value.source !== 'imu_raw') {
    return null;
  }

  return {
    source: 'imu_raw',
    timestamp_ms: asNumber(value.timestamp_ms, Date.now()),
    ax: asNumber(value.ax, 0),
    ay: asNumber(value.ay, 0),
    az: asNumber(value.az, 0),
    gx: asNumber(value.gx, 0),
    gy: asNumber(value.gy, 0),
    gz: asNumber(value.gz, 0),
    temperature:
      typeof value.temperature === 'number' && Number.isFinite(value.temperature)
        ? value.temperature
        : undefined,
  };
}

export function useImuWebSocket({
  esp32Ip,
  patientId,
  exerciseType,
  shouldPostToBackend,
  onBackendPayload,
}: UseImuWebSocketOptions): UseImuWebSocketResult {
  const processorRef = useRef(new ImuProcessor(exerciseType, {patientId}));
  const socketRef = useRef<WebSocket | null>(null);
  const patientIdRef = useRef(patientId);
  const shouldPostToBackendRef = useRef(shouldPostToBackend);
  const onBackendPayloadRef = useRef(onBackendPayload);
  const isPostingRef = useRef(false);

  const [status, setStatus] = useState<ImuWebSocketStatus>('idle');
  const [message, setMessage] = useState(
    'IMU belum terhubung. Masukkan IP ESP32 lalu tekan Connect IMU.',
  );
  const [latestProcessed, setLatestProcessed] =
    useState<ImuProcessedData | null>(null);
  const [processedCount, setProcessedCount] = useState(0);
  const [postedCount, setPostedCount] = useState(0);
  const [ignoredCount, setIgnoredCount] = useState(0);
  const [lastMessageAt, setLastMessageAt] = useState<Date | null>(null);

  useEffect(() => {
    shouldPostToBackendRef.current = shouldPostToBackend;
  }, [shouldPostToBackend]);

  useEffect(() => {
    onBackendPayloadRef.current = onBackendPayload;
  }, [onBackendPayload]);

  useEffect(() => {
    patientIdRef.current = patientId;
    processorRef.current.setPatientId(patientId);
  }, [patientId]);

  useEffect(() => {
    processorRef.current.setExercise(exerciseType);
    processorRef.current.setPatientId(patientId);
    setLatestProcessed(null);
    setProcessedCount(0);
    setPostedCount(0);
    setIgnoredCount(0);
  }, [exerciseType, patientId]);

  const disconnect = useCallback(() => {
    const socket = socketRef.current;

    if (socket) {
      socket.onopen = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.onmessage = null;
      socket.close();
    }

    socketRef.current = null;
    setStatus('disconnected');
    setMessage('IMU terputus.');
  }, []);

  const connect = useCallback(() => {
    try {
      const url = normalizeWebSocketUrl(esp32Ip);
      const existingSocket = socketRef.current;

      if (existingSocket) {
        existingSocket.onopen = null;
        existingSocket.onclose = null;
        existingSocket.onerror = null;
        existingSocket.onmessage = null;
        existingSocket.close();
      }

      setStatus('connecting');
      setMessage(`Menghubungkan ke ${url}...`);

      const socket = new WebSocket(url);
      socketRef.current = socket;

      socket.onopen = () => {
        setStatus('connected');
        setMessage('IMU terhubung. Menunggu payload imu_raw dari ESP32.');
      };

      socket.onclose = () => {
        if (socketRef.current === socket) {
          socketRef.current = null;
        }

        setStatus((currentStatus) =>
          currentStatus === 'error' ? currentStatus : 'disconnected',
        );
        setMessage('Koneksi IMU ditutup.');
      };

      socket.onerror = () => {
        setStatus('error');
        setMessage(
          'Koneksi IMU gagal. Periksa IP ESP32 dan pastikan WebSocket port 81 aktif.',
        );
      };

      socket.onmessage = (event) => {
        let parsed: unknown;

        try {
          parsed = JSON.parse(String(event.data));
        } catch {
          setIgnoredCount((count) => count + 1);
          return;
        }

        const rawPayload = normalizeRawPayload(parsed);

        if (!rawPayload) {
          setIgnoredCount((count) => count + 1);
          return;
        }

        const processed = processorRef.current.processRaw(rawPayload);

        if (!processed) {
          setIgnoredCount((count) => count + 1);
          return;
        }

        setLatestProcessed(processed);
        setProcessedCount((count) => count + 1);
        setLastMessageAt(new Date());
        setMessage(
          shouldPostToBackendRef.current
            ? 'Data IMU diterima. Payload terproses siap dikirim ke backend.'
            : 'Data IMU diterima. Payload akan dikirim saat sesi backend berjalan.',
        );

        const backendPayload = processorRef.current.toBackendPayload(
          patientIdRef.current,
        );

        if (
          !backendPayload ||
          !shouldPostToBackendRef.current ||
          !onBackendPayloadRef.current ||
          isPostingRef.current
        ) {
          return;
        }

        isPostingRef.current = true;
        void Promise.resolve(onBackendPayloadRef.current(backendPayload))
          .then(() => {
            setPostedCount((count) => count + 1);
            setMessage('Payload IMU terproses dan dikirim ke backend.');
          })
          .catch(() => {
            setMessage(
              'Payload IMU terproses, tetapi belum bisa dikirim ke backend.',
            );
          })
          .finally(() => {
            isPostingRef.current = false;
          });
      };
    } catch (error) {
      setStatus('error');
      setMessage(
        error instanceof Error
          ? error.message
          : 'Koneksi IMU belum bisa dibuat.',
      );
    }
  }, [esp32Ip]);

  const setBaseline = useCallback(() => {
    processorRef.current.setBaseline();
    setLatestProcessed(processorRef.current.getLatestProcessed());
    setMessage('Baseline IMU disetel dari posisi saat ini.');
  }, []);

  const resetSession = useCallback(() => {
    processorRef.current.resetSession();
    setLatestProcessed(processorRef.current.getLatestProcessed());
    setProcessedCount(0);
    setPostedCount(0);
    setIgnoredCount(0);
    setMessage('Hitungan prosesor IMU direset untuk sesi baru.');
  }, []);

  useEffect(() => {
    return () => {
      const socket = socketRef.current;

      if (socket) {
        socket.onopen = null;
        socket.onclose = null;
        socket.onerror = null;
        socket.onmessage = null;
        socket.close();
      }
    };
  }, []);

  return {
    status,
    message,
    latestProcessed,
    processedCount,
    postedCount,
    ignoredCount,
    lastMessageAt,
    connect,
    disconnect,
    setBaseline,
    resetSession,
  };
}
