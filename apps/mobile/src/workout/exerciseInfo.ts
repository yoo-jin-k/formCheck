// 운동마다 다른 이름과 화면 문구입니다. 판정 규칙은 공용 코드(exercises.js)에 있고, 여기에는 앱 화면에 쓰는 것만 둡니다.
// 운동을 추가할 때는 이 표와 운동 선택 목록(ExerciseSelectScreen)을 함께 고칩니다.
import type { Equipment, ExerciseKey } from './types';

// 무게를 넣는 방법입니다. bodyweight는 무게를 받지 않고 늘 맨몸으로 기록합니다.
// barbell과 dumbbell은 0kg이면 맨몸, 그보다 무거우면 각각 바벨과 덤벨로 기록합니다.
export type LoadKind = 'barbell' | 'dumbbell' | 'bodyweight';

type ExerciseInfo = {
  title: string;
  // 저장된 기록의 이름이 이 말로 끝나면 이 운동의 기록입니다.
  recordSuffix: string;
  angleLabel: string;
  // 누워서 하면 상체 기울기를 재지 않으므로 화면에서도 뺍니다.
  showsTorsoLean: boolean;
  // 자세를 비교하지 않고 횟수만 세는 운동에서 시작 전에 알릴 내용입니다.
  countOnlyNotice?: { title: string; description: string };
  // 촬영 안내는 배치가 같은 운동끼리 묶어, '다음부터 보지 않기'도 묶음마다 따로 기억합니다.
  cameraSetup: CameraSetup;
  load: LoadKind;
  // 바닥 운동의 시작 자세 확인 문구입니다. 공용 코드의 isStanding과 같은 조건(position.ready)을 봅니다.
  startPose?: { passed: string; guide: string };
  // 반복 수 대신 버틴 시간(초)을 재는 운동입니다. 기록의 count와 목표 반복 칸에 초가 들어갑니다.
  hold?: boolean;
  // 촬영 안내에 덧붙일 이 운동만의 한 줄입니다.
  cameraTip?: string;
};

// standing은 서서 옆모습, lying은 벤치에 누운 모습, floor는 바닥에 엎드리거나 누운 옆모습입니다.
export type CameraSetup = 'standing' | 'front' | 'lying' | 'floor';

export const exerciseInfo: Record<ExerciseKey, ExerciseInfo> = {
  squat: { title: '백스쿼트', recordSuffix: '스쿼트', angleLabel: '무릎 각도', showsTorsoLean: true, cameraSetup: 'standing', load: 'barbell' },
  deadlift: {
    title: '데드리프트', recordSuffix: '데드리프트', angleLabel: '엉덩이 각도', showsTorsoLean: true, cameraSetup: 'standing', load: 'barbell',
    countOnlyNotice: {
      title: '횟수만 세고 자세는 판단하지 않아요',
      description: '목표 횟수를 채우면 세트가 자동으로 끝나요. 일찍 끝내면 바벨을 놓고 일어서는 동작이 1회로 더 세어질 수 있어요.',
    },
  },
  // 상체 기울기는 받친 자세를 확인할 때만 쓰고 저장하지 않습니다.
  press: {
    title: '오버헤드 프레스', recordSuffix: '오버헤드 프레스', angleLabel: '팔꿈치 각도', showsTorsoLean: false, cameraSetup: 'standing', load: 'barbell',
    // 손이 화면 위로 나가면 다 민 순간을 놓칩니다.
    cameraTip: '팔을 머리 위로 다 뻗어도 손과 바벨이 화면에 들어오게 해 주세요',
    countOnlyNotice: {
      title: '횟수만 세고 자세는 판단하지 않아요',
      description: '바를 어깨 앞에 받친 채 잠시 멈추면 세기 시작해요. 머리 위로 다 밀었다가 어깨로 내려오면 1회예요.',
    },
  },
  bench: {
    title: '벤치프레스', recordSuffix: '벤치프레스', angleLabel: '팔꿈치 각도', showsTorsoLean: false, cameraSetup: 'lying', load: 'barbell',
    countOnlyNotice: {
      title: '횟수만 세고 자세는 판단하지 않아요',
      description: '원판이 팔을 오래 가리면 빠뜨릴 수 있어요. 무거운 무게는 앱과 관계없이 안전바나 보조자와 함께 해 주세요.',
    },
  },
  pushup: {
    title: '푸시업', recordSuffix: '푸시업', angleLabel: '팔꿈치 각도', showsTorsoLean: false, cameraSetup: 'floor', load: 'bodyweight',
    startPose: { passed: '팔을 펴고 몸을 곧게 폈어요', guide: '팔을 펴고 머리부터 발끝까지 곧게 펴 주세요' },
  },
  // 상체 기울기는 스쿼트 측정(squatDepth)에서만 재므로 런지에서는 보여 주지 않습니다.
  lunge: { title: '런지', recordSuffix: '런지', angleLabel: '앞다리 무릎 각도', showsTorsoLean: false, cameraSetup: 'standing', load: 'dumbbell' },
  bridge: {
    title: '힙 브리지', recordSuffix: '브리지', angleLabel: '고관절 각도', showsTorsoLean: false, cameraSetup: 'floor', load: 'bodyweight',
    startPose: { passed: '엉덩이를 바닥에 내렸어요', guide: '무릎을 세우고 엉덩이를 바닥에 내려 주세요' },
  },
  calf: { title: '카프 레이즈', recordSuffix: '카프 레이즈', angleLabel: '발목 각도', showsTorsoLean: false, cameraSetup: 'standing', load: 'dumbbell' },
  jumpingjack: {
    title: '점핑잭', recordSuffix: '점핑잭', angleLabel: '팔 벌림 각도', showsTorsoLean: false, cameraSetup: 'front', load: 'bodyweight',
    cameraTip: '양팔을 벌리고 뛰어도 손과 발이 잘리지 않게 여백을 두세요',
    countOnlyNotice: {
      title: '양손과 발이 함께 움직여야 세요',
      description: '정면을 보고 양발을 모아 시작하세요. 두 손을 머리 위로 올리며 발을 벌렸다가 팔을 내리며 발을 모으면 1회예요.',
    },
  },
  situp: {
    title: '윗몸일으키기', recordSuffix: '윗몸일으키기', angleLabel: '상체 들림 각도', showsTorsoLean: false, cameraSetup: 'floor', load: 'bodyweight',
    startPose: { passed: '등을 바닥에 내렸어요', guide: '무릎을 세우고 바닥에 누워 주세요' },
    cameraTip: '옆에서 어깨와 골반, 무릎, 발목이 일어날 때도 보이게 해 주세요',
    countOnlyNotice: {
      title: '상체를 세웠다가 누우면 1회예요',
      description: '발과 엉덩이를 바닥에 두세요. 어깨만 조금 드는 크런치는 세지 않아요.',
    },
  },
  sideplank: {
    title: '사이드 플랭크', recordSuffix: '사이드 플랭크', angleLabel: '몸 일직선 각도', showsTorsoLean: false, cameraSetup: 'floor', load: 'bodyweight', hold: true,
    startPose: { passed: '옆으로 몸을 곧게 폈어요', guide: '한쪽 아래팔이나 손으로 짚고 무릎과 몸을 곧게 펴 주세요' },
    cameraTip: '가슴이 카메라를 향하도록 옆으로 돌아 한 팔로 짚고 골반이 처지지 않게 해 주세요',
  },
  plank: {
    title: '플랭크', recordSuffix: '플랭크', angleLabel: '몸 일직선 각도', showsTorsoLean: false, cameraSetup: 'floor', load: 'bodyweight', hold: true,
    startPose: { passed: '몸을 곧게 폈어요', guide: '바닥을 짚고 머리부터 발끝까지 곧게 펴 주세요' },
  },
};

// 기록 값의 단위입니다. 종목 코드가 없는 예전 기록은 반복 수로 봅니다.
export function countUnit(exercise: string | null | undefined): '회' | '초' {
  return exercise && exercise in exerciseInfo && exerciseInfo[exercise as ExerciseKey].hold ? '초' : '회';
}

// 기록 화면은 종목을 이름으로 묶으므로, 이름으로 버틴 시간을 재는 운동인지 찾습니다.
export const isHoldExerciseName = (name: string) => Object.values(exerciseInfo).some(info => info.hold && info.title === name);

// 반복 수나 버틴 시간을 단위와 함께 씁니다.
export const formatCount = (exercise: string | null | undefined, value: number) => `${value}${countUnit(exercise)}`;

// 무게(kg)로 기록할 기구를 정합니다. 무게를 입력하지 않은 바벨 운동은 예전처럼 바벨로 남깁니다.
export function equipmentOf(exercise: ExerciseKey, loadKg: number | null): Equipment {
  const { load } = exerciseInfo[exercise];
  if (load === 'bodyweight' || loadKg === 0) return '맨몸';
  if (load === 'dumbbell') return loadKg === null ? '맨몸' : '덤벨';
  return '바벨';
}
