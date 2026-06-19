import type {PatientProfile} from '../types/remotion';

export const patientProfiles: PatientProfile[] = [
  {
    patient_id: 'P001',
    name: 'Budi Santoso',
    label: 'P001 - Budi Santoso',
  },
  {
    patient_id: 'P002',
    name: 'Pasien Demo 2',
    label: 'P002 - Pasien Demo 2',
  },
  {
    patient_id: 'P_TEST',
    name: 'Testing Lokal',
    label: 'P_TEST - Testing Lokal',
    is_test_profile: true,
  },
];

export const defaultPatientProfile = patientProfiles[0];

export function getPatientProfileById(patientId: string): PatientProfile {
  return (
    patientProfiles.find((profile) => profile.patient_id === patientId) ??
    defaultPatientProfile
  );
}
