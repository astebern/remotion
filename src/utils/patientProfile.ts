import {
  defaultPatientProfile,
  getPatientProfileById,
} from '../data/patientProfiles';
import type {PatientProfile} from '../types/remotion';

export const ACTIVE_PATIENT_STORAGE_KEY = 'remotion_active_patient_id';

export function getStoredActivePatientProfile(): PatientProfile {
  if (typeof window === 'undefined') {
    return defaultPatientProfile;
  }

  const storedPatientId = window.localStorage.getItem(
    ACTIVE_PATIENT_STORAGE_KEY,
  );

  return storedPatientId
    ? getPatientProfileById(storedPatientId)
    : defaultPatientProfile;
}

export function saveActivePatientId(patientId: string): PatientProfile {
  const patientProfile = getPatientProfileById(patientId);

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      ACTIVE_PATIENT_STORAGE_KEY,
      patientProfile.patient_id,
    );
  }

  return patientProfile;
}
