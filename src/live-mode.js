import { startLiveCamera, cameraErrorMessage } from './live-camera.js';
import { createLiveCoach } from './live-coach.js';
import { drawPose } from './overlay.js';
import { dayKey, deleteRoutine, eventsWithRepetition, formatSetEquipment, listRoutines, loadPlan, savePlan, saveRoutine } from './workout-records.js';
import { displayPoseStatus, livePoseStatus } from './pose-status.js';
import { createSpeaker } from './speech.js';
import { createVoiceCues, loadVoiceMode, restCue, saveVoiceMode } from './voice-cues.js';

const squatDepthJoints = [23, 24, 25, 26, 27, 28];
const voiceHints = {
  off: '화면 안내만 표시합니다.',
  count: '반복 횟수, 목표 달성, 휴식 종료를 읽어 줍니다.',
  full: '횟수와 함께 깊이와 상체 각도 안내, 시작 전 복압 알림을 읽어 줍니다. 허리 굽힘은 카메라로 판정하지 않습니다.',
};

// 실시간 화면의 루틴, 카메라 세션, 휴식, 세트 저장을 연결합니다. 반복 판정은 코칭 모듈에서 수행합니다.
// 기록은 로그인한 계정에 저장합니다. 루틴과 기본 목표는 지금처럼 이 브라우저에만 저장합니다.
export function mountLiveMode(root, { onExit, onOpenRecord, api, onLoginRequired }) {
  const get = id => root.querySelector(`#${id}`);
  const video = get('live-video');
  const overlay = get('live-overlay');
  const start = get('live-start');
  const finish = get('live-finish');
  const status = get('live-status');
  const warningLabel = get('live-warning');
  const summary = get('live-summary');
  const count = get('live-count');
  const countRegion = get('live-count-region');
  const preview = get('live-preview');
  const poseStatus = get('live-pose-status');
  const targetSets = get('live-target-sets');
  const targetReps = get('live-target-reps');
  const restSeconds = get('live-rest-seconds');
  const equipment = get('live-equipment');
  const load = get('live-load-kg');
  const rest = get('live-rest');
  const countdown = get('live-rest-countdown');
  const skipRest = get('live-skip-rest');
  const restStatus = get('live-rest-status');
  const planStatus = get('live-plan-status');
  const saveGoal = get('save-live-plan');
  const routineSelect = get('live-routine');
  const routineName = get('live-routine-name');
  const loadRoutine = get('load-live-routine');
  const editRoutine = get('edit-live-routine');
  const removeRoutine = get('delete-live-routine');
  const cancelEdit = get('cancel-live-routine-edit');
  const saveRoutineButton = get('save-live-routine');
  const routineStatus = get('live-routine-status');
  let routines = listRoutines(window.localStorage);
  let editingName = null;
  let planBeforeEdit;
  const savedGoal = loadPlan(window.localStorage);
  function applyPlan(goal) {
    targetSets.value = goal.sets;
    targetReps.value = goal.reps;
    restSeconds.value = goal.restSeconds ?? restSeconds.defaultValue;
  }
  if (savedGoal) applyPlan(savedGoal);
  const save = get('live-save');
  const saveStatus = get('live-save-status');
  const recordDay = get('live-record-day');
  const openRecord = get('live-open-record');
  let savedDay;
  recordDay.value = dayKey();

  // 음성 안내 방식은 이 브라우저에 저장해 다음 운동에도 유지합니다. 세트 중에 바꾸면 다음 안내부터 반영됩니다.
  const speaker = createSpeaker();
  const voiceInputs = [...root.querySelectorAll('input[name="live-voice"]')];
  const voiceTest = get('live-voice-test');
  const voiceHint = get('live-voice-hint');
  let voiceMode = speaker.supported ? loadVoiceMode(window.localStorage) : 'off';
  function showVoiceMode() {
    for (const input of voiceInputs) {
      input.checked = input.value === voiceMode;
      input.disabled = !speaker.supported && input.value !== 'off';
    }
    voiceTest.disabled = !speaker.supported || voiceMode === 'off';
    voiceHint.textContent = speaker.supported
      ? voiceHints[voiceMode]
      : '이 브라우저는 음성 안내를 지원하지 않습니다. 화면 안내만 표시합니다.';
  }
  for (const input of voiceInputs) {
    input.addEventListener('change', () => {
      voiceMode = input.value;
      if (voiceMode === 'off') speaker.stop();
      try {
        saveVoiceMode(window.localStorage, voiceMode);
      } catch {
        // 저장 공간을 쓸 수 없어도 이번 운동에서는 고른 방식을 그대로 씁니다.
      }
      showVoiceMode();
    });
  }
  // 기기에 한국어 음성이 없으면 다른 언어 음성으로 읽힐 수 있어 미리 들어 보게 합니다.
  voiceTest.addEventListener('click', () => {
    speaker.speak(voiceMode === 'full' ? '하나. 둘. 조금 더 앉아 주세요' : '하나. 둘. 셋');
    if (!speaker.hasKoreanVoice()) {
      voiceHint.textContent = '한국어 음성을 찾지 못했습니다. 기기 설정에서 한국어 음성을 추가하면 더 자연스럽게 들립니다.';
    }
  });
  showVoiceMode();
  const sets = [];
  let session;
  let plan;
  let restInterval;

  // 종료 또는 화면 이탈 시 휴식 타이머를 정리해 다음 화면에 이전 타이머의 상태가 남지 않게 합니다.
  function clearRest() {
    clearInterval(restInterval);
    restInterval = undefined;
    rest.hidden = true;
    start.disabled = false;
    restStatus.textContent = '';
  }

  // 시간이 다 되어 끝난 경우에만 음성으로 알립니다. 건너뛰기는 사용자가 직접 누른 것이라 읽지 않습니다.
  function finishRest(timedOut = false) {
    const focusWasOnSkip = document.activeElement === skipRest;
    clearRest();
    if (timedOut === true) speaker.speak(restCue(voiceMode, 0));
    restStatus.textContent = '다음 세트를 시작할 수 있습니다.';
    if (focusWasOnSkip) start.focus();
  }

  // 탭이 잠시 비활성화되어도 남은 시간이 밀리지 않도록 종료 시각을 기준으로 계산합니다.
  function startRest() {
    if (!plan.restSeconds) return;
    const deadline = performance.now() + plan.restSeconds * 1000;
    let announced;
    function tick() {
      const seconds = Math.ceil((deadline - performance.now()) / 1000);
      if (seconds <= 0) {
        finishRest(true);
        return;
      }
      // 250ms마다 확인하므로 같은 초를 여러 번 지나갈 수 있어, 초마다 한 번만 읽습니다.
      if (seconds !== announced) {
        announced = seconds;
        const line = restCue(voiceMode, seconds);
        if (line) speaker.speak(line);
      }
      const minutes = Math.floor(seconds / 60);
      const remainder = String(seconds % 60).padStart(2, '0');
      const label = `남은 휴식 ${minutes}:${remainder}`;
      if (countdown.textContent !== label) countdown.textContent = label;
    }
    rest.hidden = false;
    start.disabled = true;
    tick();
    restInterval = setInterval(tick, 250);
    skipRest.focus();
  }
  skipRest.addEventListener('click', () => finishRest());

  // 화면 입력을 검증하고 이번 세션에서 유지할 세트, 반복, 휴식 설정을 읽습니다.
  function readPlan() {
    if (!targetSets.reportValidity() || !targetReps.reportValidity() || !restSeconds.reportValidity()) return null;
    return { sets: targetSets.valueAsNumber, reps: targetReps.valueAsNumber, restSeconds: restSeconds.valueAsNumber };
  }

  // 세트 진행 상태를 표시하고 운동 중 목표나 장비가 변경되지 않도록 입력을 잠급니다.
  function showPlan(completed = 0) {
    const planned = plan?.sets ?? targetSets.value;
    const reps = plan?.reps ?? targetReps.value;
    const goal = session && completed >= Number(reps) ? ' · 반복 목표 달성' : '';
    const progress = session
      ? `진행 ${sets.length + 1} / ${planned}세트 · 목표 ${reps}회`
      : `완료 ${sets.length} / ${planned}세트 · 세트당 목표 ${reps}회`;
    if (planStatus.textContent !== progress + goal) planStatus.textContent = progress + goal;
    const locked = Boolean(session || sets.length);
    targetSets.disabled = targetReps.disabled = restSeconds.disabled = locked;
    saveGoal.disabled = locked || editingName !== null;
    routineName.disabled = saveRoutineButton.disabled = locked;
    routineSelect.disabled = locked || editingName !== null || !routines.length;
    loadRoutine.disabled = editRoutine.disabled = removeRoutine.disabled = routineSelect.disabled || !routineSelect.value;
    equipment.disabled = Boolean(session || (plan && sets.length >= plan.sets));
    load.disabled = equipment.disabled || equipment.value === '맨몸';
  }

  function setStatus(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  // 진행 중인 카메라 요청을 취소하고 미리보기 및 임시 상태를 정리합니다.
  function stop() {
    clearRest();
    const current = session;
    session = undefined;
    current?.controller.abort();
    preview.hidden = true;
    start.hidden = Boolean(plan && sets.length >= plan.sets);
    finish.hidden = true;
    drawPose(overlay, null);
    warningLabel.hidden = true;
    delete status.dataset.warning;
    delete status.dataset.phase;
    if (!sets.length) plan = undefined;
    showPlan();
  }

  // 완료한 세트를 세션에 추가하고 경고 회차를 표시한 뒤 다음 세트나 저장으로 안내합니다.
  function updateSummary(setRecord, held) {
    sets.push(setRecord);
    showPlan();
    summary.hidden = false;
    save.disabled = false;
    recordDay.disabled = false;
    const complete = sets.length >= plan.sets;
    const measured = setRecord.count === null ? '집계 불가' : `완료 ${setRecord.count}회`;
    get('live-summary-count').textContent = `${measured} · 판단 보류 ${held}구간`;
    get('live-next').textContent = complete
      ? '목표 세트를 모두 진행했습니다. 오늘 운동 기록에 저장할 수 있습니다.'
      : held ? '다음 세트는 머리와 발끝이 모두 보이는 측면에서 시작해보세요.'
      : '다음 세트도 같은 위치에서 시작해 반복 깊이를 맞춰보세요.';
    const list = get('live-set-list');
    list.replaceChildren(...sets.map((set, index) => {
      const item = document.createElement('li');
      const warnings = eventsWithRepetition(set.events).filter(event => event.kind === '깊이 경고');
      item.textContent = `${index + 1}세트 · ${formatSetEquipment(set)} · ${set.count === null ? '집계 불가' : `${set.count}회`} · 깊이 경고 ${warnings.length}건`;
      if (warnings.length) {
        const list = item.appendChild(document.createElement('ul'));
        for (const warning of warnings) {
          const reason = warning.repetition ? `${warning.repetition}회차 · ${warning.message}` : warning.message;
          list.appendChild(document.createElement('li')).textContent = reason;
        }
      }
      return item;
    }));
    start.textContent = '다음 세트 시작';
    start.hidden = complete;
    if (complete) save.focus();
    else if (plan.restSeconds) startRest();
    else start.focus();
  }

  get('live-plan').addEventListener('submit', event => {
    event.preventDefault();
    if (!start.hidden) start.click();
  });
  // 저장한 루틴으로 선택 목록을 다시 만들고 사용 가능한 조작 버튼을 갱신합니다.
  function renderRoutines(selected = '') {
    routineSelect.replaceChildren(new Option('루틴 선택', ''), ...routines.map(({ name }) => new Option(name, name)));
    routineSelect.value = selected;
    showPlan();
  }
  routineSelect.addEventListener('change', () => showPlan());
  function finishEdit() {
    editingName = null;
    planBeforeEdit = undefined;
    routineName.value = '';
    saveRoutineButton.textContent = '루틴 저장';
    cancelEdit.hidden = true;
    showPlan();
  }
  // 편집을 시작할 때 이전 입력을 보관합니다. 취소하면 저장 내용과 편집 전 입력을 유지합니다.
  editRoutine.addEventListener('click', () => {
    if (editRoutine.disabled) return;
    const routine = routines.find(({ name }) => name === routineSelect.value);
    if (!routine) return;
    editingName = routine.name;
    planBeforeEdit = { sets: targetSets.value, reps: targetReps.value, restSeconds: restSeconds.value };
    routineName.value = routine.name;
    applyPlan(routine.plan);
    saveRoutineButton.textContent = '변경 저장';
    cancelEdit.hidden = false;
    routineStatus.textContent = '이름이나 목표 설정을 바꾼 뒤 변경 저장을 누르세요.';
    showPlan();
    routineName.focus();
  });
  cancelEdit.addEventListener('click', () => {
    if (!planBeforeEdit) return;
    applyPlan(planBeforeEdit);
    finishEdit();
    routineStatus.textContent = '루틴 수정을 취소했습니다.';
    editRoutine.focus();
  });
  // 선택 루틴만 삭제합니다. 이미 저장한 운동 기록은 루틴과 별개입니다.
  removeRoutine.addEventListener('click', () => {
    if (removeRoutine.disabled) return;
    const name = routineSelect.value;
    if (!window.confirm(`“${name}” 루틴을 삭제하시겠습니까?`)) return;
    try {
      deleteRoutine(window.localStorage, name);
      routines = listRoutines(window.localStorage);
      renderRoutines();
      routineStatus.textContent = `${name} 루틴을 삭제했습니다.`;
      (routineSelect.disabled ? routineName : routineSelect).focus();
    } catch (error) {
      routineStatus.textContent = error instanceof RangeError ? error.message : '루틴을 삭제할 수 없습니다.';
    }
  });
  loadRoutine.addEventListener('click', () => {
    const routine = routines.find(({ name }) => name === routineSelect.value);
    if (!routine || loadRoutine.disabled) return;
    applyPlan(routine.plan);
    showPlan();
    routineStatus.textContent = `${routine.name} 루틴을 불러왔습니다.`;
  });
  get('live-routines').addEventListener('submit', event => {
    event.preventDefault();
    if (saveRoutineButton.disabled) return;
    const goal = readPlan();
    if (!goal || !routineName.reportValidity()) return;
    try {
      const name = saveRoutine(window.localStorage, routineName.value, goal, editingName);
      routines = listRoutines(window.localStorage);
      finishEdit();
      renderRoutines(name);
      routineStatus.textContent = `${name} 루틴을 저장했습니다.`;
    } catch (error) {
      routineStatus.textContent = error instanceof RangeError ? error.message : '루틴을 저장할 수 없습니다. 브라우저 저장 공간을 확인해주세요.';
    }
  });
  saveGoal.addEventListener('click', () => {
    if (saveGoal.disabled) return;
    const goal = readPlan();
    if (!goal) return;
    const note = get('save-plan-status');
    try {
      savePlan(window.localStorage, goal);
      note.textContent = '다음 운동에도 쓸 목표를 저장했습니다.';
    } catch {
      note.textContent = '목표를 저장할 수 없습니다. 브라우저 저장 공간을 확인해주세요.';
    }
  });
  targetSets.addEventListener('input', () => showPlan());
  targetReps.addEventListener('input', () => showPlan());
  equipment.addEventListener('change', () => {
    load.value = '';
    showPlan();
  });
  renderRoutines();

  // 세트 시작 시점의 장비와 중량을 고정하고 새 카메라 세션을 엽니다.
  start.addEventListener('click', () => {
    if (session || start.disabled || !load.reportValidity()) return;
    if (editingName !== null) {
      routineStatus.textContent = '루틴 변경을 저장하거나 수정을 취소한 뒤 운동을 시작하세요.';
      saveRoutineButton.focus();
      return;
    }
    plan ??= readPlan();
    if (!plan || sets.length >= plan.sets) return;
    clearRest();
    // 버튼을 누른 이 순간에 음성 출력을 열어 두어야 모바일 브라우저에서도 이후 안내가 들립니다.
    if (voiceMode !== 'off') speaker.unlock();
    const current = {
      controller: new AbortController(),
      coach: createLiveCoach(),
      voice: createVoiceCues({ getMode: () => voiceMode, targetReps: plan.reps }),
      equipment: equipment.value,
      loadKg: load.disabled || load.value === '' ? null : load.valueAsNumber,
    };
    session = current;
    count.textContent = '0회';
    countRegion.hidden = false;
    summary.hidden = true;
    saveStatus.textContent = '';
    openRecord.hidden = true;
    if (!sets.length) recordDay.value = dayKey();
    displayPoseStatus(poseStatus, 'preparing');
    start.hidden = true;
    finish.hidden = false;
    finish.textContent = '카메라 닫기';
    showPlan();
    finish.focus();
    startLiveCamera({
      video,
      signal: current.controller.signal,
      onStatus: setStatus,
      onPreview() { preview.hidden = false; },
      // 현재 카메라 세션에서 받은 프레임만 처리해 중단된 세션이 화면을 갱신하지 않게 합니다.
      onFrame(frame, connections, width, height) {
        if (session !== current) return;
        finish.textContent = '세트 종료';
        if (overlay.width !== width || overlay.height !== height) {
          overlay.width = width;
          overlay.height = height;
        }
        const next = current.coach.push(frame);
        const line = current.voice.next(next, frame.time);
        if (line) speaker.speak(line);
        drawPose(overlay, frame.pose, connections, next.highlightDepth ? squatDepthJoints : []);
        displayPoseStatus(poseStatus, livePoseStatus(next), next.warningReason);
        warningLabel.hidden = !next.warning;
        status.dataset.warning = String(next.warning);
        const measured = `${next.count}회`;
        if (count.textContent !== measured) count.textContent = measured;
        if (next.cue) setStatus(next.cue);
        status.dataset.phase = next.phase;
        showPlan(next.count);
      },
      onError(error) {
        if (session !== current) return;
        stop();
        summary.hidden = !sets.length;
        countRegion.hidden = true;
        setStatus(error.name === 'CameraUnavailable' ? error.message : cameraErrorMessage(error));
        start.focus();
      },
    });
  });

  // 카메라를 닫고, 반복이나 판단 보류가 관찰된 경우에만 세트 요약을 남깁니다.
  finish.addEventListener('click', () => {
    if (!session) return;
    const { held, targetDepth } = session.coach.read();
    const setRecord = { ...session.coach.report(), equipment: session.equipment, loadKg: session.loadKg };
    const currentPlan = plan;
    stop();
    if (targetDepth === undefined && !held) {
      countRegion.hidden = true;
      summary.hidden = !sets.length;
      setStatus('카메라를 닫았습니다.');
      start.focus();
      return;
    }
    plan = currentPlan;
    setStatus('세트를 종료했습니다.');
    updateSummary(setRecord, held);
  });

  // 선택한 날짜에 모아둔 세트를 계정에 저장합니다. 저장이 성공한 뒤에만 세션의 세트 목록을 비워, 실패해도 다시 저장할 수 있습니다.
  // 저장 중에는 다음 세트 시작을 막아 응답을 기다리는 동안 세트 목록이 바뀌지 않게 합니다.
  let saving = false;
  save.addEventListener('click', async () => {
    if (saving || !sets.length || session || !recordDay.reportValidity()) return;
    if (!api.user) {
      saveStatus.textContent = '로그인하면 캘린더에 저장할 수 있습니다. 로그인한 뒤 다시 저장해주세요.';
      onLoginRequired('운동 기록을 저장하려면 로그인해주세요.');
      return;
    }
    saving = true;
    save.disabled = recordDay.disabled = start.disabled = true;
    saveStatus.textContent = '운동 기록을 저장하는 중입니다.';
    try {
      const record = await api.createWorkout({
        exercise: '맨몸 스쿼트', source: '실시간 코칭',
        targetSets: plan.sets, targetReps: plan.reps, sets: [...sets], day: recordDay.value,
      });
      clearRest();
      sets.length = 0;
      plan = undefined;
      savedDay = record.day;
      openRecord.hidden = false;
      saveStatus.textContent = `${savedDay} 운동 기록에 저장했습니다.`;
      openRecord.focus();
      start.hidden = false;
      start.textContent = '새 운동 시작';
      showPlan();
    } catch (error) {
      save.disabled = recordDay.disabled = false;
      if (error.status === 401) {
        saveStatus.textContent = '로그인이 만료되었습니다. 다시 로그인한 뒤 저장해주세요.';
        onLoginRequired('운동 기록을 저장하려면 다시 로그인해주세요.');
      } else {
        saveStatus.textContent = `운동 기록을 저장하지 못했습니다. ${error.message}`;
      }
    } finally {
      saving = false;
      // 휴식 타이머가 아직 돌고 있으면 시작 버튼 잠금을 유지합니다.
      start.disabled = restInterval !== undefined;
    }
  });
  openRecord.addEventListener('click', () => onOpenRecord(savedDay));

  get('exit-live').addEventListener('click', () => {
    stop();
    speaker.stop();
    countRegion.hidden = true;
    summary.hidden = !sets.length;
    start.textContent = sets.length ? '다음 세트 시작' : '카메라 켜기';
    setStatus('카메라를 켜면 브라우저에서 자세를 확인합니다.');
    onExit();
  });

  return stop;
}
