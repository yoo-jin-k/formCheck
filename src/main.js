import './style.scss';
import { createHoldCoach } from './hold-coach.js';
import { summarize } from './squat.js';
import { exercises } from './exercises.js';
import { holdReason, holdReasonLabel, joinHoldReasons } from './hold-reasons.js';
import { drawPose } from './overlay.js';
import { mountLiveMode } from './live-mode.js';
import { mountHistory } from './workout-history.js';
import { bodyweightCode, dayKey, repetitionEvent } from './workout-records.js';
import { createApiClient } from './api-client.js';
import { mountAuthDialog } from './auth-dialog.js';
import { displayPoseStatus, playbackPoseStatus } from './pose-status.js';
import { highlightTimeline, mergeExcluded, moveTimelineCursor, renderTimeline } from './timeline.js';

const get = id => document.getElementById(id);
const video = get('video');
const overlay = get('overlay');
const filePoseStatus = get('file-pose-status');
const saveFileReport = get('save-file-report');
const fileRecordDay = get('file-record-day');
const fileOpenRecord = get('file-open-record');
const file = get('file');
const videoDropZone = get('video-drop-zone');
const exerciseInput = get('exercise');
const setup = get('setup');
const changeSetup = get('change-setup');
const overlayToggle = get('overlay-toggle');
const analyze = get('analyze');
const cancel = get('cancel');
const progress = get('progress');
const status = get('status');
const result = get('result');
const resultStatus = get('result-status');
const timeline = get('timeline');
const seek = get('seek');
const play = get('play');
const sampleInterval = 0.125;
const frameCanvas = document.createElement('canvas');
// 영상 선택, 분석 작업, 재생 화면이 공유하는 상태입니다. selection은 이전 파일의 비동기 응답을 구분합니다.
let source;
let selection = 0;
let loading;
let job;
let ready = false;
let frames = [];
let connections = [];
let reportRows = [];
let fileReport;
let savedFileReportId;
let activeRow;

// 영상 설정과 관절 오버레이의 표시 상태를 관리합니다.
changeSetup.addEventListener('click', () => {
  setup.hidden = !setup.hidden;
  changeSetup.setAttribute('aria-expanded', String(!setup.hidden));
  changeSetup.textContent = setup.hidden ? '영상 바꾸기' : '영상 설정 닫기';
  if (!setup.hidden) exerciseInput.focus();
});

overlayToggle.addEventListener('click', () => {
  overlay.hidden = !overlay.hidden;
  overlayToggle.setAttribute('aria-pressed', String(!overlay.hidden));
  renderPlayback();
});

// 영상 준비 및 분석 상태를 기준으로 각 조작 버튼의 활성 여부를 갱신합니다.
function ui() {
  analyze.disabled = !ready || Boolean(job);
  exerciseInput.disabled = Boolean(job);
  cancel.hidden = !job;
  progress.hidden = !job;
  play.disabled = seek.disabled = !ready || Boolean(job);
}

// 영상 교체와 화면 종료 시 재생을 중단하고 기존 로컬 URL을 해제합니다.
function clearSource() {
  video.pause();
  video.removeAttribute('src');
  video.load();
  if (source) URL.revokeObjectURL(source);
  source = undefined;
}

// 디코딩 이벤트를 기다리며 취소, 오류, 타임아웃 모두에서 이벤트 리스너를 해제합니다.
function waitFor(event, operation, signal) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout);
      video.removeEventListener(event, success);
      video.removeEventListener('error', failure);
      signal?.removeEventListener('abort', abort);
    };
    const success = () => { cleanup(); resolve(); };
    const failure = () => { cleanup(); reject(new Error('영상 디코딩에 실패했습니다.')); };
    const abort = () => { cleanup(); reject(new DOMException('취소', 'AbortError')); };
    const timeout = setTimeout(failure, 10000);
    video.addEventListener(event, success);
    video.addEventListener('error', failure);
    signal?.addEventListener('abort', abort);
    if (signal?.aborted) abort();
    else operation();
  });
}

// 두 입력 방식에 같은 파일 검증과 미리보기 초기화 흐름을 적용합니다.
async function loadVideo(selected) {
  const current = ++selection;
  loading?.abort();
  job?.abort();
  ready = false;
  frames = [];
  clearSource();
  get('preview').hidden = true;
  clearResult();
  ui();
  if (!/\.(mp4|webm|mov)$/i.test(selected.name) || selected.size > 100_000_000) {
    status.textContent = 'MP4, WebM, MOV 형식의 100 MB 이하 영상을 선택하세요.';
    return;
  }

  status.textContent = '영상을 여는 중입니다.';
  loading = new AbortController();
  try {
    source = URL.createObjectURL(selected);
    await waitFor('loadeddata', () => { video.src = source; }, loading.signal);
    if (selection !== current) return;
    if (!Number.isFinite(video.duration) || video.duration < 2 || video.duration > 60) {
      throw new Error('2~60초 길이의 영상을 선택하세요.');
    }
    seek.max = video.duration;
    overlay.width = video.videoWidth;
    overlay.height = video.videoHeight;
    frameCanvas.width = video.videoWidth;
    frameCanvas.height = video.videoHeight;
    get('preview').hidden = false;
    ready = true;
    status.textContent = '영상을 확인하고 분석을 시작하세요.';
    renderPlayback();
  } catch (error) {
    if (selection !== current) return;
    clearSource();
    status.textContent = error.message;
  } finally {
    if (selection === current) {
      loading = undefined;
      ui();
    }
  }
}

file.addEventListener('change', () => {
  const selected = file.files[0];
  if (selected) loadVideo(selected);
});

// 파일을 영역에 놓으면 입력란에도 반영해 선택한 파일명이 표시되도록 합니다.
videoDropZone.addEventListener('dragover', event => {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  videoDropZone.classList.add('is-dragging');
});
videoDropZone.addEventListener('dragleave', event => {
  if (!videoDropZone.contains(event.relatedTarget)) videoDropZone.classList.remove('is-dragging');
});
videoDropZone.addEventListener('drop', event => {
  videoDropZone.classList.remove('is-dragging');
  const files = event.dataTransfer?.files;
  if (!files?.length) return;
  event.preventDefault();
  if (files.length !== 1) {
    status.textContent = '영상 파일은 한 번에 한 개만 놓아주세요.';
    return;
  }
  file.files = files;
  loadVideo(files[0]);
});

// 파일을 영역 밖에 놓아도 브라우저가 현재 작업 화면을 영상으로 바꾸지 않게 합니다.
for (const name of ['dragover', 'drop']) {
  window.addEventListener(name, event => {
    if (!get('file-mode').hidden && event.dataTransfer?.types.includes('Files')) event.preventDefault();
  });
}

// 재생 위치에 가장 가까운 분석 프레임으로 그래프, 상태 배지, 관절 표시를 동기화합니다.
function renderPlayback() {
  const time = video.currentTime;
  seek.value = time;
  moveTimelineCursor(timeline, time, video.duration);
  const currentRow = reportRows.find(({ start, end }) => time >= start && time <= end);
  if (currentRow !== activeRow) {
    activeRow?.row.classList.remove('is-active');
    activeRow?.button.removeAttribute('aria-current');
    currentRow?.row.classList.add('is-active');
    currentRow?.button.setAttribute('aria-current', 'true');
    highlightTimeline(timeline, currentRow, video.duration);
    activeRow = currentRow;
  }
  get('time').value = `${time.toFixed(2)}초`;
  play.textContent = video.paused ? '재생' : '일시 정지';
  const sample = frames[Math.min(frames.length - 1, Math.round(time / sampleInterval))];
  const frame = sample && Math.abs(sample.time - time) <= sampleInterval ? sample : null;
  if (fileReport) {
    displayPoseStatus(filePoseStatus, playbackPoseStatus(frame, currentRow, time, sampleInterval), currentRow?.feedback);
  }
  if (overlay.hidden) return;
  const pose = frame?.pose;
  drawPose(overlay, pose, connections);
}

// 재생 중에 화면을 갱신하고 일시정지 이후에는 반복 예약을 중단합니다.
function paintPlayback() {
  renderPlayback();
  if (video.paused) return;
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(paintPlayback);
  else requestAnimationFrame(paintPlayback);
}

video.addEventListener('play', paintPlayback);
for (const event of ['pause', 'seeked', 'ended']) video.addEventListener(event, renderPlayback);
seek.addEventListener('input', () => { video.currentTime = Number(seek.value); });
play.addEventListener('click', async () => {
  if (!video.paused) video.pause();
  else {
    try { await video.play(); }
    catch { status.textContent = '영상을 재생할 수 없습니다.'; }
  }
});

const seconds = time => `${time.toFixed(2)}초`;

exerciseInput.addEventListener('change', () => {
  get('guide').textContent = exercises[exerciseInput.value].guide;
  frames = [];
  clearResult();
  if (ready) status.textContent = '선택한 운동으로 분석을 시작하세요.';
  renderPlayback();
});

// 입력이나 운동 종목이 바뀌면 이전 결과와 캘린더의 영상 연결을 초기화합니다.
function clearResult() {
  fileReport = undefined;
  savedFileReportId = undefined;
  filePoseStatus.hidden = true;
  saveFileReport.disabled = true;
  fileOpenRecord.hidden = true;
  get('file-save-status').textContent = '';
  timeline.hidden = true;
  get('report-heading').hidden = true;
  get('result-panel').hidden = true;
  get('intro').hidden = false;
  get('workspace').classList.remove('has-report');
  setup.hidden = false;
  changeSetup.hidden = true;
  overlayToggle.hidden = true;
  highlightTimeline(timeline);
  reportRows = [];
  activeRow = undefined;
  result.replaceChildren();
  resultStatus.replaceChildren();
}

// 완료 반복과 판단 보류를 화면에 표시하고, 캘린더에 저장할 결과 초안을 구성합니다.
function showResult({ repetitions, excluded, secondsHeld }, exercise) {
  const count = exercise.hold ? secondsHeld : frames.some(frame => !frame.reason) ? repetitions.length : null;
  get('results-title').textContent = exercise.hold ? '버티기 결과' : '반복 결과';
  const groups = mergeExcluded(excluded, sampleInterval);
  fileReport = {
    source: '영상 분석',
    exercise: exerciseInput.selectedOptions[0].textContent,
    ...bodyweightCode(exerciseInput.value),
    sets: [{
      count,
      events: [
        ...repetitions.map(rep => repetitionEvent(exercise.countOnly ? { ...rep, depth: undefined } : rep)),
        ...groups.map(gap => ({
          kind: '판단 보류', start: gap.start, end: gap.end, message: joinHoldReasons(gap.reasons),
        })),
      ].sort((a, b) => a.start - b.start),
    }],
  };
  saveFileReport.disabled = false;
  fileRecordDay.disabled = false;
  fileRecordDay.value = dayKey();
  filePoseStatus.hidden = false;
  // 버티기에서는 관절 누락뿐 아니라 자세 이탈로 멈춘 구간도 포함합니다.
  const totalExcluded = exercise.hold
    ? groups.reduce((sum, group) => sum + Math.min(video.duration, group.end + sampleInterval) - group.start, 0)
    : frames.filter(frame => frame.reason).reduce(
      (total, frame) => total + Math.min(sampleInterval, video.duration - frame.time), 0);
  const stats = document.createElement('dl');
  stats.className = 'report-stats';
  for (const [label, value, warning] of [
    [exercise.hold ? '버틴 시간' : '완료 반복', count === null ? '판단 불가' : `${count}${exercise.hold ? '초' : '회'}`, false],
    ['판단 보류', totalExcluded ? `약 ${totalExcluded.toFixed(1)}초` : '없음', totalExcluded > 0],
  ]) {
    const group = stats.appendChild(document.createElement('div'));
    group.className = warning ? 'stat stat-warning' : 'stat';
    group.appendChild(document.createElement('dt')).textContent = label;
    group.appendChild(document.createElement('dd')).textContent = value;
  }
  resultStatus.replaceChildren(stats);
  get('report-exercise').textContent = exerciseInput.selectedOptions[0].textContent;
  get('report-heading').hidden = false;
  get('result-panel').hidden = false;
  get('intro').hidden = true;
  get('workspace').classList.add('has-report');
  setup.hidden = true;
  changeSetup.hidden = false;
  changeSetup.setAttribute('aria-expanded', 'false');
  changeSetup.textContent = '영상 바꾸기';
  overlayToggle.hidden = false;

  if (frames.some(frame => !frame.reason)) {
    renderTimeline(timeline, {
      frames, repetitions, excluded: groups, duration: video.duration,
      label: exerciseInput.value === 'lunge' ? '양쪽 무릎 중 더 작은 각도' : `${exercise.angleLabel} 각도`,
      seek: time => { video.currentTime = time; },
    });
  }

  if (repetitions.length) {
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    const table = document.createElement('table');
    table.setAttribute('aria-labelledby', 'results-title');
    const header = table.createTHead().insertRow();
    for (const title of ['반복', '시작 시각', '완료 판정 시각', `최소 ${exercise.angleLabel} 각도`, '자세 관찰']) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = title;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [index, { start, end, minimum, bottom, feedback }] of repetitions.entries()) {
      const row = body.insertRow();
      const button = document.createElement('button');
      button.textContent = `${index + 1}회`;
      button.setAttribute('aria-label', `${index + 1}회 ${exercise.peakLabel ?? '최저점'}으로 이동`);
      button.addEventListener('click', () => { video.currentTime = bottom; });
      row.insertCell().append(button);
      row.insertCell().textContent = seconds(start);
      row.insertCell().textContent = seconds(end);
      row.insertCell().textContent = minimum === null ? '판단 보류' : `${Math.round(minimum)}°`;
      row.insertCell().textContent = feedback ?? '';
      reportRows.push({ row, button, start, end, bottom, feedback, assessment: repetitions[index].assessment });
    }
    scroll.append(table);
    result.append(scroll);
  } else if (!exercise.hold) {
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = '기준을 충족한 완료 반복이 없습니다.';
    result.append(hint);
  }
  const review = groups.reduce((longest, group) => {
    // 첫 샘플만 놓친 경우에는 상세 목록에 남기고 대표 촬영 안내는 표시하지 않습니다.
    if (group.start === 0 && group.end === 0) return longest;
    return !longest || group.end - group.start > longest.end - longest.start ? group : longest;
  }, null);
  if (review) {
    const callout = result.appendChild(document.createElement('aside'));
    callout.className = 'review-callout';
    const title = callout.appendChild(document.createElement('h3'));
    title.textContent = '다시 볼 구간';
    const reasons = callout.appendChild(document.createElement('p'));
    reasons.className = 'hint';
    reasons.textContent = holdReasonLabel(joinHoldReasons(review.reasons));
    const guide = callout.appendChild(document.createElement('p'));
    guide.className = 'hint';
    if (review.reasons.includes(holdReason.multiplePeople)) {
      guide.textContent = '다시 찍을 때는 운동하는 사람 한 명만 화면에 들어오게 해주세요.';
    } else if (review.reasons.includes(holdReason.torsoFlipped)) {
      guide.textContent = '다시 찍을 때는 가장 높게 섰을 때도 머리 위와 발 아래에 여백이 남도록 카메라를 두세요.';
    } else {
      guide.textContent = get('guide').textContent;
    }
    const jump = callout.appendChild(document.createElement('button'));
    jump.textContent = `${seconds(review.start)} 장면 보기`;
    jump.addEventListener('click', () => {
      video.pause();
      video.currentTime = review.start;
    });
  }
  if (groups.length) {
    const details = result.appendChild(document.createElement('details'));
    details.className = 'gap-list';
    details.appendChild(document.createElement('summary')).textContent =
      `판단 보류 상세 · ${groups.length}개 구간`;
    const list = details.appendChild(document.createElement('ul'));
    for (const { start, end, reasons } of groups) {
      const item = list.appendChild(document.createElement('li'));
      const button = item.appendChild(document.createElement('button'));
      button.textContent = `${seconds(start)}–${seconds(end)} · ${holdReasonLabel(joinHoldReasons(reasons))}`;
      button.addEventListener('click', () => { video.currentTime = start; });
    }
  }
  const note = result.appendChild(document.createElement('p'));
  note.className = 'hint';
  note.textContent = '완료 판정 시각은 앱이 시작 자세의 허용 범위로 돌아왔다고 판정한 시점입니다. 각도와 깊이는 촬영 방향의 영향을 받는 영상 평면 추정치입니다.';
  if (document.activeElement === document.body || document.activeElement === analyze) {
    get('report-title').focus();
  }
}

// 영상 시각을 일정 간격으로 탐색해 자세를 측정합니다. 모든 프레임을 처리한 뒤 결과를 공개합니다.
analyze.addEventListener('click', async () => {
  if (job || !ready) return;
  const current = selection;
  const exercise = exercises[exerciseInput.value];
  job = new AbortController();
  const { signal } = job;
  let detector;
  let retryDetector;
  const padded = document.createElement('canvas');
  frames = [];
  renderPlayback();
  clearResult();
  video.pause();
  progress.value = 0;
  status.textContent = '자세 추정 모델을 불러오는 중입니다.';
  ui();
  try {
    const pose = await import('./pose.js');
    signal.throwIfAborted();
    detector = await pose.createPoseDetector(signal);
    signal.throwIfAborted();
    connections = pose.connections;
    const samples = [];
    let previousPose;
    const duration = video.duration;
    const context = frameCanvas.getContext('2d');
    status.textContent = '영상에서 자세를 분석하는 중입니다.';
    for (let time = 0; time < duration; time += sampleInterval) {
      signal.throwIfAborted();
      if (video.currentTime !== time || video.seeking) {
        await waitFor('seeked', () => { video.currentTime = time; }, signal);
      }
      signal.throwIfAborted();
      context.drawImage(video, 0, 0);
      let sample = pose.detectFrame(detector, frameCanvas, video.currentTime, time * 1000, exercise);
      // 스쿼트 몸통 방향이 뒤집혀 추정되면 여백을 추가해 재측정하고, 복구에 실패하면 보류합니다.
      if (exercise.retryInverted && pose.invertedTorso(sample)) {
        let recovered;
        if (previousPose) {
          retryDetector ??= await pose.createPoseDetector(signal, 'IMAGE');
          signal.throwIfAborted();
          recovered = pose.retrySquatFrame(retryDetector, padded, frameCanvas, video.currentTime, exercise, previousPose);
        }
        sample = recovered ?? { time: sample.time, angle: null, reason: holdReason.torsoFlipped };
      }
      if (!sample.reason) previousPose = sample.pose;
      samples.push(sample);
      progress.value = time / duration;
    }
    frames = samples;
    if (exercise.hold) {
      // 버티기 영상도 앱과 같은 준비 시간과 자세 이탈 기준을 적용합니다.
      const coach = createHoldCoach(exercise);
      for (const sample of samples) coach.push(sample);
      const { count, events } = coach.report();
      const excluded = events.map(({ start, end, message }) => ({ start, end, reason: message }));
      showResult({ repetitions: [], excluded, secondsHeld: count }, exercise);
    } else {
      showResult(summarize(samples, exercise), exercise);
    }
    video.currentTime = 0;
    renderPlayback();
    status.textContent = '분석을 완료했습니다. 결과를 선택해 해당 위치로 이동할 수 있습니다.';
  } catch (error) {
    if (current !== selection) return;
    clearResult();
    status.textContent = signal.aborted ? '분석을 취소했습니다.' :
      '분석을 완료하지 못했습니다. 인터넷 연결과 영상 재생을 확인한 뒤 다시 시도하세요.';
  } finally {
    try {
      try { detector?.close(); }
      finally { retryDetector?.close(); }
    }
    finally {
      job = undefined;
      ui();
    }
  }
});

cancel.addEventListener('click', () => {
  job?.abort();
  status.textContent = '분석을 취소하는 중입니다.';
});
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  loading?.abort();
  job?.abort();
  clearSource();
});

// 계정 API와 로그인 대화상자를 준비합니다. 배포 주소가 다르면 VITE_API_BASE_URL로 API 주소를 지정합니다.
const api = createApiClient({ baseUrl: import.meta.env.VITE_API_BASE_URL ?? '' });
const auth = mountAuthDialog(get('auth-dialog'), { api });
const authButton = get('auth-button');
const authUser = get('auth-user');
const requireLogin = message => auth.open(message);

// 상단에 로그인 상태를 표시합니다. 로그인하면 아이디와 로그아웃 버튼을, 로그아웃 상태에서는 로그인 버튼을 보여줍니다.
function renderAuth(user) {
  authUser.hidden = !user;
  authUser.textContent = user ? `${user.username ?? '사용자'} 님` : '';
  authButton.textContent = user ? '로그아웃' : '로그인';
}
authButton.addEventListener('click', async () => {
  if (!api.user) return auth.open();
  authButton.disabled = true;
  try {
    await api.logout();
  } finally {
    authButton.disabled = false;
  }
});
renderAuth(null);

// 선택 날짜에 분석 요약을 계정에 저장하고 현재 열린 영상과 저장 기록을 연결합니다.
// 저장 중에 다른 영상을 고르면 이전 결과의 응답은 화면에 반영하지 않습니다.
saveFileReport.addEventListener('click', async () => {
  if (!fileReport || saveFileReport.disabled || !fileRecordDay.reportValidity()) return;
  const saveStatus = get('file-save-status');
  if (!api.user) {
    saveStatus.textContent = '로그인하면 캘린더에 저장할 수 있습니다. 로그인한 뒤 다시 저장해주세요.';
    requireLogin('분석 결과를 저장하려면 로그인해주세요.');
    return;
  }
  const report = fileReport;
  saveFileReport.disabled = fileRecordDay.disabled = true;
  saveStatus.textContent = '기록을 저장하는 중입니다.';
  try {
    const record = await api.createWorkout({ ...report, day: fileRecordDay.value });
    if (fileReport !== report) return;
    savedFileReportId = record.id;
    fileOpenRecord.hidden = false;
    saveStatus.textContent = `${record.day} 운동 기록에 저장했습니다.`;
    fileOpenRecord.focus();
  } catch (error) {
    if (fileReport !== report) return;
    saveFileReport.disabled = fileRecordDay.disabled = false;
    if (error.status === 401) {
      saveStatus.textContent = '로그인이 만료되었습니다. 다시 로그인한 뒤 저장해주세요.';
      requireLogin('분석 결과를 저장하려면 다시 로그인해주세요.');
    } else {
      saveStatus.textContent = `기록을 저장하지 못했습니다. ${error.message}`;
    }
  }
});

const enterLive = get('enter-live');
const fileMode = get('file-mode');
const liveMode = get('live-mode');
const historyMode = get('history-mode');
const enterHistory = get('enter-history');
// 운동 기록에서 나갈 때 진입했던 분석 화면으로 돌아가기 위해 화면 출처를 보관합니다.
let historyFromLive = false;
function exitHistory() {
  historyMode.hidden = true;
  liveMode.hidden = !historyFromLive;
  fileMode.hidden = historyFromLive;
  if (historyFromLive) get('live-open-record').focus();
  else if (!fileOpenRecord.hidden) fileOpenRecord.focus();
  else enterHistory.focus();
}
const history = mountHistory(historyMode, {
  api,
  onLoginRequired: requireLogin,
  onExit: exitHistory,
  currentReportId: () => savedFileReportId,
  onReview(time) {
    historyFromLive = false;
    exitHistory();
    video.pause();
    video.currentTime = time;
    play.focus();
    get('preview').scrollIntoView({ block: 'nearest' });
  },
});
function openHistory(day) {
  historyFromLive = !liveMode.hidden;
  job?.abort();
  video.pause();
  fileMode.hidden = true;
  liveMode.hidden = true;
  historyMode.hidden = false;
  history.open(day);
  get('history-title').focus();
}
enterHistory.addEventListener('click', () => {
  if (liveMode.hidden) openHistory();
});
fileOpenRecord.addEventListener('click', () => openHistory(fileRecordDay.value));
const stopLive = mountLiveMode(liveMode, {
  api,
  onLoginRequired: requireLogin,
  onOpenRecord: openHistory,
  onExit() {
    liveMode.hidden = true;
    enterHistory.hidden = false;
    fileMode.hidden = false;
    enterLive.focus();
  },
});
enterLive.addEventListener('click', () => {
  job?.abort();
  video.pause();
  fileMode.hidden = true;
  enterHistory.hidden = true;
  liveMode.hidden = false;
  get('live-title').focus();
});
window.addEventListener('pagehide', stopLive);

// 로그인 상태가 바뀌면 상단 표시를 갱신하고, 운동 기록 화면이 열려 있으면 그 계정의 기록으로 다시 불러옵니다.
api.subscribe(user => {
  renderAuth(user);
  if (!historyMode.hidden) history.reload();
});
// 페이지를 열 때 이전 로그인을 이어갑니다. 실패하면 로그아웃 상태로 시작합니다.
api.restore();
