import type {ExerciseDefinition} from '../types/remotion';

const defaultImageSrc =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDWfhI740OMhGCH9lkLTP8dEb2Kx5NP6_CujhPjY3tJ2EHtyGah3ew3-23d1a6-8wWk5ywVjslKiLa8XANpEfLrVtdfEtkOYiJfatxNVsCAxyhRJRcuzfurAH1X4kttJoH3arysq3bigSO7xaPnJUnC3CW-M0dQTm53wXZbFcupaLc2jBndmaionj87MLAfAIdfNQEVbjTgAOEiA1H8pYss6NnaJ0XNphDLAzpZ0RydcTGpiup3hx7Eo2vb-b-H41YtZfLJZP83';

const gripImageSrc =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuCdFe03If8qN0NrQ2WTmkmU2U_KeLi-qwScBNH1dju9Kr6P69n4AKBG3jtmIW_sUgpGeWQOvkVUNyvA-dUTBX9KK8EMJ5V-4DyLqqgtXMu96GQC-VIY8oMkIFhT5ZIj7bm-KopcwgOtZu7JPUdSXTupwWnceiigL3JmlqstQ7MIypih5E7djQl4uLi_wZjgTFHyL1sg3WbpG0Z5fc8rdKqwO1qVGq1mp0LYUErpndDCSIGtd8NL3XoDbe9Fc5Z0dnANvRTkm9LE';

export const exerciseDefinitions: ExerciseDefinition[] = [
  {
    id: 'elbow_flexion',
    title: 'Elbow Flexion',
    description:
      'Bend and straighten the elbow slowly while keeping the shoulder relaxed.',
    target_reps: 10,
    estimated_duration_minutes: 5,
    primary_sensor: 'imu',
    instructions: [
      'Start with the arm relaxed at the side.',
      'Bend the elbow toward the shoulder in a smooth motion.',
      'Lower the forearm with the same controlled speed.',
    ],
    warning_notes: [
      'Avoid lifting the shoulder.',
      'Stop if sharp pain appears.',
    ],
    image_src: '/images/elbow_flexion_male_1782023730020.jpg',
  },
  {
    id: 'front_arm_raise',
    title: 'Front Arm Raise',
    description:
      'Raise the arm forward to shoulder height with controlled posture.',
    target_reps: 8,
    estimated_duration_minutes: 6,
    primary_sensor: 'camera',
    instructions: [
      'Stand or sit tall with the arm at the side.',
      'Lift the arm forward slowly.',
      'Return to the starting position without dropping the arm.',
    ],
    warning_notes: [
      'Keep the trunk upright.',
      'Avoid shrugging the shoulder.',
    ],
    image_src: '/images/front_arm_raise_no_dumbbell_1782023622254.jpg',
  },
  {
    id: 'side_arm_raise',
    title: 'Side Arm Raise',
    description:
      'Raise the arm outward to the side while watching for shoulder compensation.',
    target_reps: 8,
    estimated_duration_minutes: 6,
    primary_sensor: 'camera',
    instructions: [
      'Begin with the arm relaxed at the side.',
      'Raise the arm out to the side in a slow arc.',
      'Lower the arm gently with control.',
    ],
    warning_notes: [
      'Keep the neck relaxed.',
      'Do not lean the trunk away from the moving arm.',
    ],
    image_src: '/images/side_arm_raise_front_pov_1782022811531.jpg',
  },
  {
    id: 'circular_motion',
    title: 'Circular Motion',
    description:
      'Trace a slow circle with the hand to train coordination and range control.',
    target_reps: 8,
    estimated_duration_minutes: 5,
    primary_sensor: 'imu',
    instructions: [
      'Hold the arm in a comfortable forward position.',
      'Trace a small circle with the hand.',
      'Reverse direction after each set.',
    ],
    warning_notes: [
      'Keep circles small if fatigue appears.',
      'Avoid rapid swinging.',
    ],
    image_src: '/images/circular_motion_male_no_accents_1782024216529.jpg',
  },
  {
    id: 'finger_extension',
    title: 'Finger Extension',
    description:
      'Open the fingers against the flex sensor, hold briefly, and relax slowly.',
    target_reps: 10,
    estimated_duration_minutes: 3,
    primary_sensor: 'finger_extension',
    instructions: [
      'Place the hand relaxed.',
      'Extend the fingers steadily until the flex sensor records maximum extension.',
      'Release slowly until the hand is relaxed.',
    ],
    warning_notes: [
      'Avoid breath holding.',
      'Stop if hand pain or numbness increases.',
    ],
    image_src: '/images/finger_extension_no_accents_1782024228103.jpg',
  },
];

export const todaysExerciseId = 'elbow_flexion';
