import { compareWorkoutSets, dayKey, eventsWithRepetition, formatSetEquipment, listWorkouts, nextSetCue, workoutsCsv } from './workout-records.js';

// 이전 세트와 이번 세트에서 비교할 수 있는 항목과 다음 운동 안내를 표시합니다.
function renderComparison(detail, comparison) {
  const { previous, current } = comparison;
  const section = detail.appendChild(document.createElement('div'));
  section.className = 'set-comparison';
  if (previous) {
    const table = section.appendChild(document.createElement('table'));
    table.createCaption().textContent = `이전 세트 비교 · ${previous.day} · ${previous.number}세트`;
    const header = table.createTHead().insertRow();
    for (const title of ['항목', '이전', '이번']) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = title;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [label, key, unit] of [
      ['장비·총 중량', 'equipment', ''],
      ['완료 반복', 'count', '회'],
      ['깊이 경고', 'warnings', '건'],
      ['판단 보류', 'holds', '건'],
    ]) {
      if (key === 'warnings' && current.warnings === null) continue;
      if (key === 'equipment' && previous.equipment === '기록 없음' && current.equipment === '기록 없음') continue;
      const row = body.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = label;
      row.append(heading);
      for (const set of [previous, current]) {
        row.insertCell().textContent = set[key] == null ? '집계 불가' : `${set[key]}${unit}`;
      }
    }
  } else {
    section.appendChild(document.createElement('p')).textContent = '같은 운동·분석 방식으로 저장한 이전 세트가 없습니다.';
  }
  const cue = nextSetCue(comparison);
  if (cue) section.appendChild(document.createElement('p')).textContent = cue;
}

export function mountHistory(root, { onExit, currentReportId, onReview }) {
  const get = id => root.querySelector(`#${id}`);
  const monthInput = get('history-month');
  const calendar = get('history-calendar');
  const report = get('history-report');
  const download = get('history-download');
  const email = get('history-email');
  const shareStatus = get('history-share-status');
  let day = dayKey();
  let records = [];

  // 선택 날짜의 기록을 그립니다. 같은 탭에 연결된 현재 분석 결과에만 재생 이동을 제공합니다.
  function renderReport() {
    const title = document.createElement('h3');
    title.textContent = `${day} 운동 기록`;
    report.replaceChildren(title);
    const selected = records.filter(record => record.day === day);
    if (!selected.length) {
      const empty = report.appendChild(document.createElement('p'));
      empty.className = 'hint';
      empty.textContent = '저장된 운동이 없습니다.';
      return;
    }

    const comparisons = compareWorkoutSets(records);
    for (const record of selected.toReversed()) {
      const article = report.appendChild(document.createElement('article'));
      article.className = 'history-record';
      const header = article.appendChild(document.createElement('h3'));
      header.textContent = `${record.exercise} · ${record.source}`;
      const info = article.appendChild(document.createElement('p'));
      info.className = 'hint';
      const plan = record.targetSets ? ` · 목표 ${record.targetSets}세트 × ${record.targetReps}회` : '';
      info.textContent = `${record.sets.length}세트${plan}`;
      const canReview = record.id === currentReportId();
      if (record.source === '영상 분석' && !canReview) {
        const hint = article.appendChild(document.createElement('p'));
        hint.className = 'hint';
        hint.textContent = '구간을 다시 보려면 영상 분석에서 원본을 열고 분석하세요.';
      }
      record.sets.forEach((set, index) => {
        const detail = article.appendChild(document.createElement('details'));
        detail.className = 'gap-list';
        const events = eventsWithRepetition(set.events ?? []);
        const warnings = events.filter(event => event.kind === '깊이 경고').length;
        const count = set.count === null ? '집계 불가' : `완료 ${set.count}회`;
        const equipment = set.equipment ? ` · ${formatSetEquipment(set)}` : '';
        detail.appendChild(document.createElement('summary')).textContent =
          `${index + 1}세트 · ${count}${equipment}${record.source === '실시간 코칭' ? ` · 깊이 경고 ${warnings}건` : ''}`;
        renderComparison(detail, comparisons.get(record.id)[index]);
        const list = detail.appendChild(document.createElement('ul'));
        for (const event of events) {
          const item = list.appendChild(document.createElement('li'));
          const start = Number.isFinite(event.start) ? `${event.start.toFixed(2)}초` : '';
          const end = Number.isFinite(event.end) ? `${event.end.toFixed(2)}초` : '';
          const timing = event.kind === '완료 반복' && end
            ? `${start} · 완료 판정 ${end}` : [start, end].filter(Boolean).join('–');
          item.textContent = [event.repetition && `${event.repetition}회차`, timing, event.kind, event.message]
            .filter(Boolean).join(' · ');
          const time = event.peak ?? event.start;
          if (canReview && Number.isFinite(time)) {
            const jump = item.appendChild(document.createElement('button'));
            jump.textContent = `${time.toFixed(2)}초 영상 보기`;
            jump.addEventListener('click', () => onReview(time));
          }
        }
        if (!events.length) list.appendChild(document.createElement('li')).textContent = '기록된 안내가 없습니다.';
      });
    }
  }

  // 브라우저 현지 월의 날짜와 기록 건수를 표시합니다.
  function renderCalendar() {
    calendar.replaceChildren();
    const [year, month] = monthInput.value.split('-').map(Number);
    if (!year || !month) return;
    for (const name of ['일', '월', '화', '수', '목', '금', '토']) {
      const heading = calendar.appendChild(document.createElement('span'));
      heading.className = 'calendar-weekday';
      heading.textContent = name;
    }
    const firstDay = new Date(year, month - 1, 1).getDay();
    for (let i = 0; i < firstDay; i++) calendar.appendChild(document.createElement('span'));
    const last = new Date(year, month, 0).getDate();
    const counts = new Map();
    for (const record of records) counts.set(record.day, (counts.get(record.day) ?? 0) + 1);
    for (let date = 1; date <= last; date++) {
      const key = dayKey(new Date(year, month - 1, date));
      const button = calendar.appendChild(document.createElement('button'));
      const count = counts.get(key) ?? 0;
      button.textContent = String(date);
      button.setAttribute('aria-label', `${key}, 운동 기록 ${count}건`);
      button.setAttribute('aria-pressed', String(key === day));
      button.classList.toggle('has-record', Boolean(count));
      button.addEventListener('click', () => {
        day = key;
        renderCalendar();
        calendar.querySelector('[aria-pressed="true"]')?.focus();
        renderReport();
      });
    }
  }

  function open(selectedDay) {
    records = listWorkouts(window.localStorage);
    const today = dayKey();
    if (selectedDay) {
      day = selectedDay;
      monthInput.value = day.slice(0, 7);
    }
    if (!monthInput.value) monthInput.value = today.slice(0, 7);
    if (!day.startsWith(monthInput.value)) day = `${monthInput.value}-01`;
    download.disabled = !records.length;
    email.disabled = !records.length;
    renderCalendar();
    renderReport();
  }

  monthInput.addEventListener('change', () => open());
  get('exit-history').addEventListener('click', onExit);
  // 다운로드와 메일 공유에 같은 UTF-8 CSV 파일을 사용합니다.
  function exportFile() {
    return new File([workoutsCsv(records)], 'formcheck-workouts.csv', { type: 'text/csv;charset=utf-8' });
  }

  function downloadFile(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  download.addEventListener('click', () => downloadFile(exportFile()));
  email.addEventListener('click', async () => {
    const file = exportFile();
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: 'FormCheck 운동 기록', files: [file] });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    downloadFile(file);
    shareStatus.textContent = 'CSV를 내려받았습니다. 열린 메일 초안에 파일을 첨부해 전송하세요.';
    const subject = encodeURIComponent('FormCheck 운동 기록');
    const body = encodeURIComponent('내려받은 formcheck-workouts.csv 파일을 첨부해주세요.');
    const draft = document.createElement('a');
    draft.href = `mailto:?subject=${subject}&body=${body}`;
    draft.click();
  });
  return { open };
}
