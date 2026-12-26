import { holdReasonLabel } from './hold-reasons.js';

const storageKey = 'formcheck.workouts.v1';

// 운동 날짜는 UTC 변환 없이 브라우저 현지 날짜를 사용합니다.
export function dayKey(date = new Date()) {
  const two = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// 기존 저장 형식을 읽습니다. 기록 목록으로 해석할 수 없는 값은 빈 목록으로 표시합니다.
export function listWorkouts(storage) {
  try {
    const data = JSON.parse(storage.getItem(storageKey) ?? '[]');
    return Array.isArray(data) ? data.filter(record =>
      record && typeof record.id === 'string' && typeof record.day === 'string' && Array.isArray(record.sets)) : [];
  } catch {
    return [];
  }
}

// 달력에 있는 YYYY-MM-DD 날짜인지 확인합니다. 서버로 보내기 전에도 같은 규칙을 씁니다.
export function validDay(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(day).toJSON()?.slice(0, 10) === day;
}

// 기록 목록 전체를 바꿔 씁니다. 앱이 서버의 기록을 휴대폰 목록에 합칠 때 씁니다.
export function replaceWorkouts(storage, records) {
  storage.setItem(storageKey, JSON.stringify(records));
}

// 이름을 통일하기 전에 저장한 기록도 같은 운동으로 보여 주고 비교하도록 지금 이름으로 바꿉니다. 저장된 값은 그대로 둡니다.
const renamedExercises = { '글루트 브리지': '힙 브리지', '포워드 런지': '런지' };

export function exerciseLabel(name) {
  return Object.hasOwn(renamedExercises, name) ? renamedExercises[name] : name;
}

// 운동 날짜와 실제 저장 시각을 따로 기록해 지난 날짜의 운동도 저장할 수 있습니다.
export function saveWorkout(storage, draft, date = new Date(), day = dayKey(date)) {
  if (!validDay(day)) throw new RangeError('기록 날짜를 확인해주세요.');
  const records = listWorkouts(storage);
  const record = {
    ...draft,
    id: crypto.randomUUID(),
    day,
    createdAt: date.toISOString(),
  };
  storage.setItem(storageKey, JSON.stringify([...records, record]));
  return record;
}

// 로그인 전 이 브라우저에 저장한 기록 중 아직 계정에 없는 기록을 찾습니다. 같은 ID로 비교하므로 여러 번 가져와도 중복되지 않습니다.
// 이미 가져온 뒤 계정에서 삭제한 기록은 다시 제안하지 않습니다.
export function pendingImports(localRecords, accountRecords, importedIds = []) {
  const saved = new Set([...accountRecords.map(record => record.id), ...importedIds]);
  return localRecords.filter(record => !saved.has(record.id));
}

// 계정으로 가져온 브라우저 기록의 ID를 보관합니다. 브라우저의 원래 기록은 지우지 않습니다.
const importedKey = 'formcheck.workouts.imported.v1';

export function listImportedIds(storage) {
  try {
    const ids = JSON.parse(storage.getItem(importedKey) ?? '[]');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function markImported(storage, ids) {
  storage.setItem(importedKey, JSON.stringify([...new Set([...listImportedIds(storage), ...ids])]));
}

// 브라우저 기록을 서버 기록 형식으로 옮깁니다. 원래 ID와 저장 시각을 유지해 같은 날짜 안의 순서를 보존합니다.
export function importDraft(record) {
  const { id, createdAt, day, exercise, source, targetSets, targetReps, sets } = record;
  // 새 맨몸 운동은 이름과 함께 종목 코드를 보냅니다. 기존 기록의 전송 형식은 유지합니다.
  return { id, createdAt, day, exercise, ...bodyweightCode(record.exerciseKey), source, targetSets, targetReps, sets };
}

// 앱 동기화와 웹 영상 저장에 동일한 종목 코드를 사용합니다.
export function bodyweightCode(key) {
  return ['jumpingjack', 'situp', 'sideplank'].includes(key) ? { exerciseKey: key } : {};
}

// 코드가 없던 기록도 종목 이름으로 초 단위를 복원합니다.
export function isTimedRecord(record) {
  return record.exerciseKey ? ['sideplank', 'plank'].includes(record.exerciseKey)
    : ['사이드 플랭크', '플랭크'].includes(record.exercise);
}

// 완료 반복 하나를 저장 형식으로 바꿉니다. 영상 분석과 실시간 코칭이 같은 형식을 쓰도록 이 함수만 사용합니다.
// 시각은 offset을 뺀 초, angle은 최저점 관절 각도(도), depth는 기준 자세 길이 대비 최대 이동 비율,
// torsoLean은 최대 깊이에서 상체가 수직선에서 기운 각도(도)입니다. 하강과 상승 시간은 start, peak, end로 계산합니다.
// 측정하지 못한 지표는 항목을 넣지 않아 0과 "측정 없음"을 구분합니다.
export function repetitionEvent(rep, offset = 0) {
  const time = value => Math.max(0, value - offset);
  const round = (value, digits) => Number(value.toFixed(digits));
  const event = { kind: '완료 반복', start: time(rep.start), end: time(rep.end) };
  if (Number.isFinite(rep.bottom)) event.peak = time(rep.bottom);
  if (Number.isFinite(rep.minimum)) event.angle = round(rep.minimum, 1);
  if (Number.isFinite(rep.depth)) event.depth = round(rep.depth, 3);
  if (Number.isFinite(rep.torsoLean)) event.torsoLean = round(rep.torsoLean, 1);
  if (rep.assessment) event.assessment = rep.assessment;
  if (rep.feedback) event.message = rep.feedback;
  return event;
}

// 관찰 안내를 화면과 CSV에 보여 줄 문구로 바꿉니다. 판단 보류만 이유 코드로 저장되어 있습니다.
export function eventMessage(event) {
  return event.kind === '판단 보류' ? holdReasonLabel(event.message) : event.message;
}

function csvCell(value) {
  const text = String(value ?? '');
  // Excel에서 사용자 입력이 수식으로 해석되지 않도록 텍스트로 고정합니다.
  const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

// 시간이 하나의 완료 반복과 겹치는 관찰에만 회차를 연결합니다.
export function eventsWithRepetition(events) {
  const completed = events.filter(event => event.kind === '완료 반복')
    .sort((a, b) => a.start - b.start);
  return events.map(event => {
    if (event.kind === '완료 반복') return { ...event, repetition: completed.indexOf(event) + 1 };
    const matches = completed.flatMap((rep, index) =>
      rep.start < (event.end ?? event.start) && event.start < rep.end ? [index + 1] : []);
    return { ...event, repetition: matches.length === 1 ? matches[0] : undefined };
  });
}

export function formatSetEquipment(set) {
  if (!set.equipment) return '기록 없음';
  if (set.equipment === '맨몸') return set.equipment;
  return `${set.equipment} · ${Number.isFinite(set.loadKg) ? `${set.loadKg} kg` : '중량 미입력'}`;
}

function setStats(set, source) {
  const events = set.events ?? [];
  return {
    count: set.count,
    warnings: source === '실시간 코칭' ? events.filter(event => event.kind === '깊이 경고').length : null,
    holds: events.filter(event => event.kind === '판단 보류').length,
    equipment: formatSetEquipment(set),
  };
}

// 운동과 분석 방식이 같은 직전 세트를 찾습니다. 같은 세션 안에서는 세트 순서를 유지합니다.
export function compareWorkoutSets(records) {
  const latestByExercise = new Map();
  const comparisons = new Map();
  // 같은 날짜의 세션은 저장 순서대로 비교합니다.
  for (const record of [...records].sort((a, b) => a.day.localeCompare(b.day))) {
    const key = JSON.stringify([exerciseLabel(record.exercise), record.source]);
    const sets = record.sets.map((set, index) => {
      const previous = latestByExercise.get(key);
      const current = { day: record.day, number: index + 1, ...setStats(set, record.source) };
      latestByExercise.set(key, current);
      return { previous, current };
    });
    comparisons.set(record.id, sets);
  }
  return comparisons;
}

export function nextSetCue({ current, previous }) {
  if (current.holds || current.count == null) return '다음 세트는 필요한 관절이 화면에 들어오는지 먼저 확인해 보세요.';
  if (current.warnings) return '다음 세트는 첫 반복과 비슷한 깊이로 움직여 보세요.';
  if (previous?.count != null && current.count < previous.count) return '다음 세트는 같은 목표 반복 수로 진행해 보세요.';
  return '';
}

// 세트 요약과 관찰을 CSV로 내보냅니다. 완료 판정 시각과 경고 구간 종료는 별도 열을 사용합니다.
export function workoutsCsv(records) {
  const timed = records.some(isTimedRecord);
  const rows = [[
    '날짜', '운동', '입력', '목표 세트', timed ? '목표(회 또는 초)' : '목표 반복', '세트', timed ? '완료(회 또는 초)' : '완료 반복',
    '구분', '시작(초)', '구간 종료(초)', '최저·최고점(초)', '관절 각도(°)', '안내', '회차', '완료 판정 시각(초)',
    '장비', '총 중량(kg)', '정규화 깊이', '상체 기울기(°)',
  ]];
  // 버티기 기록이 섞이면 기존 열 순서를 유지하고 행 끝에 단위를 표시합니다.
  if (timed) rows[0].push('단위');
  for (const record of records) {
    const unit = timed ? [isTimedRecord(record) ? '초' : '회'] : [];
    for (const [index, set] of record.sets.entries()) {
      const base = [record.day, exerciseLabel(record.exercise), record.source, record.targetSets, record.targetReps, index + 1, set.count];
      const equipment = [set.equipment, Number.isFinite(set.loadKg) ? set.loadKg : ''];
      rows.push([...base, '세트 요약', '', '', '', '', '', '', '', ...equipment, '', '', ...unit]);
      for (const event of eventsWithRepetition(set.events ?? [])) {
        const seconds = time => Number.isFinite(time) ? time.toFixed(2) : '';
        const completed = event.kind === '완료 반복';
        rows.push([
          ...base, event.kind, seconds(event.start), completed ? '' : seconds(event.end), seconds(event.peak),
          Number.isFinite(event.angle) ? Math.round(event.angle) : '', eventMessage(event), event.repetition,
          completed ? seconds(event.end) : '',
          ...equipment,
          Number.isFinite(event.depth) ? event.depth.toFixed(3) : '',
          Number.isFinite(event.torsoLean) ? event.torsoLean.toFixed(1) : '', ...unit,
        ]);
      }
    }
  }
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}

// 다음 실행에 적용할 기본 목표는 운동 기록과 별도 키로 저장합니다.
// exercise는 exercises.js의 운동 이름입니다. 운동마다 알맞은 횟수와 휴식이 달라 따로 기억합니다.
const planKey = exercise => `formcheck.${exercise}-plan.v1`;

export function validPlan(plan) {
  return Boolean(plan && Number.isInteger(plan.sets) && plan.sets >= 1 && plan.sets <= 20 &&
    Number.isInteger(plan.reps) && plan.reps >= 1 && plan.reps <= 100 &&
    (plan.restSeconds === undefined ||
      (Number.isInteger(plan.restSeconds) && plan.restSeconds >= 0 && plan.restSeconds <= 600)));
}

export function loadPlan(storage, exercise = 'squat') {
  try {
    const plan = JSON.parse(storage.getItem(planKey(exercise)) ?? 'null');
    return validPlan(plan) ? plan : null;
  } catch {
    return null;
  }
}

export function savePlan(storage, plan, exercise = 'squat') {
  if (!validPlan(plan)) throw new RangeError('세트 또는 반복 범위를 확인해주세요.');
  storage.setItem(planKey(exercise), JSON.stringify(plan));
}

// 이름을 붙인 루틴은 기본 목표와 별도로 관리합니다.
const routineKey = 'formcheck.squat-routines.v1';

export function listRoutines(storage) {
  try {
    const routines = JSON.parse(storage.getItem(routineKey) ?? '[]');
    return Array.isArray(routines) ? routines.filter(routine =>
      typeof routine?.name === 'string' && validPlan(routine.plan)) : [];
  } catch {
    return [];
  }
}

// 같은 이름을 보호하고 수정 시 기존 위치의 루틴만 교체합니다.
export function saveRoutine(storage, name, plan, previousName = null) {
  const title = name.trim();
  if (!title || title.length > 40) throw new RangeError('루틴 이름을 1~40자로 입력해주세요.');
  if (!validPlan(plan)) throw new RangeError('세트, 반복 또는 휴식 범위를 확인해주세요.');
  const routines = listRoutines(storage);
  const index = routines.findIndex(routine => routine.name === previousName);
  if (previousName !== null && index < 0) throw new RangeError('수정할 루틴을 찾을 수 없습니다.');
  if (routines.some((routine, i) => i !== index && routine.name === title)) {
    throw new RangeError('같은 이름의 루틴이 이미 있습니다.');
  }
  const routine = { name: title, plan };
  if (index < 0) routines.push(routine);
  else routines[index] = routine;
  storage.setItem(routineKey, JSON.stringify(routines));
  return title;
}

// 이름이 일치하는 루틴을 제거하고 기록과 기본 목표는 유지합니다.
export function deleteRoutine(storage, name) {
  const routines = listRoutines(storage);
  const remaining = routines.filter(routine => routine.name !== name);
  if (remaining.length === routines.length) throw new RangeError('삭제할 루틴을 찾을 수 없습니다.');
  storage.setItem(routineKey, JSON.stringify(remaining));
}
