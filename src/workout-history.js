import {
  compareWorkoutSets, dayKey, eventMessage, eventsWithRepetition, exerciseLabel, formatSetEquipment, importDraft, isTimedRecord, listImportedIds, listWorkouts,
  markImported, nextSetCue, pendingImports, validDay, workoutsCsv,
} from './workout-records.js';

// 이전 세트와 이번 세트에서 비교할 수 있는 항목과 다음 운동 안내를 표시합니다.
function renderComparison(detail, comparison, hold) {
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
      hold ? ['버틴 시간', 'count', '초'] : ['완료 반복', 'count', '회'],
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
  const cue = hold ? '' : nextSetCue(comparison);
  if (cue) section.appendChild(document.createElement('p')).textContent = cue;
}

const equipmentOptions = ['맨몸', '덤벨', '바벨', '케틀벨', '머신', '기타'];

// 기록 화면을 연결합니다. 기록은 로그인한 계정의 서버 저장소에서 읽고, 로그인 전 브라우저에 남긴 기록은 가져오기로 옮깁니다.
export function mountHistory(root, { onExit, currentReportId, onReview, api, onLoginRequired, storage = window.localStorage }) {
  const get = id => root.querySelector(`#${id}`);
  const monthInput = get('history-month');
  const calendar = get('history-calendar');
  const report = get('history-report');
  const download = get('history-download');
  const email = get('history-email');
  const shareStatus = get('history-share-status');
  const notice = get('history-notice');
  const noticeText = get('history-notice-text');
  const noticeAction = get('history-notice-action');
  const statusLine = get('history-status');
  let day = dayKey();
  let records = [];
  // 마지막으로 시작한 불러오기만 화면에 반영합니다. 늦게 도착한 이전 응답이 새 화면을 덮지 않게 하기 위해서입니다.
  let loadId = 0;
  let noticeHandler = null;
  // 수정, 삭제, 가져오기 중 하나가 진행 중이면 다른 변경 요청을 받지 않습니다.
  let busy = false;

  // 로그인 필요, 불러오기 실패, 가져오기 제안을 한 자리에서 안내합니다.
  function showNotice(text, actionLabel, handler) {
    noticeText.textContent = text;
    noticeAction.textContent = actionLabel;
    noticeAction.disabled = false;
    noticeHandler = handler;
    notice.hidden = false;
  }
  function hideNotice() {
    notice.hidden = true;
    noticeHandler = null;
  }
  noticeAction.addEventListener('click', () => noticeHandler?.());

  const requireLogin = message => onLoginRequired(message);
  function setExportEnabled() {
    download.disabled = email.disabled = !records.length;
  }
  function renderAll() {
    setExportEnabled();
    renderCalendar();
    renderReport();
  }

  // 1회 요청이 실패하면 이유에 맞춰 안내합니다. 로그인이 끊긴 경우(401)는 다시 로그인하도록 합니다.
  function handleError(error, message) {
    if (error.status === 401) {
      showNotice('로그인이 필요합니다. 다시 로그인한 뒤 진행해주세요.', '로그인', () => requireLogin(message));
      return;
    }
    statusLine.textContent = error.message;
  }

  // 수정 양식을 기록 카드 안에 엽니다. 운동 날짜와 세트별 장비, 중량만 바꿀 수 있습니다.
  function openEditor(article, record, actions) {
    actions.hidden = true;
    const form = article.insertBefore(document.createElement('form'), actions.nextSibling);
    form.className = 'record-edit';
    form.setAttribute('aria-label', `${record.day} ${exerciseLabel(record.exercise)} 기록 수정`);
    const dayLabel = form.appendChild(document.createElement('label'));
    dayLabel.append('운동 날짜 ');
    const dayInput = dayLabel.appendChild(document.createElement('input'));
    dayInput.type = 'date';
    dayInput.required = true;
    dayInput.value = record.day;

    const fields = record.sets.map((set, index) => {
      const row = form.appendChild(document.createElement('div'));
      row.className = 'record-edit-set';
      const equipmentLabel = row.appendChild(document.createElement('label'));
      equipmentLabel.append(`${index + 1}세트 장비 `);
      const select = equipmentLabel.appendChild(document.createElement('select'));
      // 장비를 기록하지 않은 세트는 그대로 둘 수 있게 빈 선택지를 둡니다.
      if (!set.equipment) select.add(new Option('기록 없음', ''));
      for (const name of equipmentOptions) select.add(new Option(name, name));
      select.value = set.equipment ?? '';
      const loadLabel = row.appendChild(document.createElement('label'));
      loadLabel.append('총 중량(kg) ');
      const load = loadLabel.appendChild(document.createElement('input'));
      Object.assign(load, { type: 'number', min: '0', max: '1000', step: '0.01' });
      load.value = Number.isFinite(set.loadKg) ? String(set.loadKg) : '';
      // 맨몸이거나 장비를 기록하지 않은 세트는 중량을 입력하지 않습니다.
      const syncLoad = () => {
        load.disabled = !select.value || select.value === '맨몸';
        if (load.disabled) load.value = '';
      };
      select.addEventListener('change', syncLoad);
      syncLoad();
      return { select, load };
    });

    const formStatus = document.createElement('p');
    formStatus.className = 'hint';
    formStatus.setAttribute('role', 'status');
    const buttons = form.appendChild(document.createElement('div'));
    buttons.className = 'actions';
    const save = buttons.appendChild(document.createElement('button'));
    save.type = 'submit';
    save.className = 'primary';
    save.textContent = '수정 저장';
    const cancel = buttons.appendChild(document.createElement('button'));
    cancel.type = 'button';
    cancel.textContent = '취소';
    form.append(formStatus);

    function close() {
      form.remove();
      actions.hidden = false;
      actions.querySelector('button')?.focus();
    }
    cancel.addEventListener('click', close);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || !form.reportValidity()) return;
      if (!validDay(dayInput.value)) {
        formStatus.textContent = '운동 날짜를 확인해주세요.';
        return;
      }
      const changes = {
        day: dayInput.value,
        sets: fields.map(({ select, load }) => select.value
          ? { equipment: select.value, loadKg: load.disabled || load.value === '' ? null : load.valueAsNumber }
          : {}),
      };
      busy = true;
      save.disabled = cancel.disabled = true;
      formStatus.textContent = '수정 내용을 저장하는 중입니다.';
      try {
        const updated = await api.updateWorkout(record.id, changes);
        records = records.map(item => item.id === updated.id ? updated : item);
        day = updated.day;
        monthInput.value = day.slice(0, 7);
        renderAll();
        statusLine.textContent = `${updated.day} ${exerciseLabel(updated.exercise)} 기록을 수정했습니다.`;
        report.querySelector('h3')?.focus();
      } catch (error) {
        if (error.status === 401) {
          formStatus.textContent = '로그인이 필요합니다.';
          requireLogin('기록을 수정하려면 다시 로그인해주세요.');
        } else {
          formStatus.textContent = error.message;
        }
        save.disabled = cancel.disabled = false;
      } finally {
        busy = false;
      }
    });
    dayInput.focus();
  }

  // 확인을 받은 뒤 서버에서 삭제합니다. 삭제한 기록은 되돌릴 수 없습니다.
  async function removeRecord(record, button) {
    if (busy) return;
    if (!window.confirm(`${record.day} ${exerciseLabel(record.exercise)} 기록을 삭제할까요? 삭제한 기록은 되돌릴 수 없습니다.`)) return;
    busy = true;
    button.disabled = true;
    statusLine.textContent = '기록을 삭제하는 중입니다.';
    try {
      await api.deleteWorkout(record.id);
    } catch (error) {
      // 다른 기기에서 이미 지운 기록(404)은 삭제된 것으로 처리합니다.
      if (error.status !== 404) {
        busy = false;
        button.disabled = false;
        handleError(error, '기록을 삭제하려면 다시 로그인해주세요.');
        return;
      }
    }
    busy = false;
    records = records.filter(item => item.id !== record.id);
    renderAll();
    statusLine.textContent = `${record.day} ${exerciseLabel(record.exercise)} 기록을 삭제했습니다.`;
    report.querySelector('h3')?.focus();
  }

  // 선택 날짜의 기록을 그립니다. 같은 탭에 연결된 현재 분석 결과에만 재생 이동을 제공합니다.
  function renderReport() {
    const title = document.createElement('h3');
    title.textContent = `${day} 운동 기록`;
    title.tabIndex = -1;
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
      header.textContent = `${exerciseLabel(record.exercise)} · ${record.source}`;
      const info = article.appendChild(document.createElement('p'));
      info.className = 'hint';
      const hold = isTimedRecord(record);
      const unit = hold ? '초' : '회';
      const plan = record.targetSets ? ` · 목표 ${record.targetSets}세트 × ${record.targetReps}${unit}` : '';
      info.textContent = `${record.sets.length}세트${plan}`;
      const actions = article.appendChild(document.createElement('div'));
      actions.className = 'actions record-actions';
      const edit = actions.appendChild(document.createElement('button'));
      edit.type = 'button';
      edit.textContent = '수정';
      edit.setAttribute('aria-label', `${exerciseLabel(record.exercise)} 기록 수정`);
      edit.addEventListener('click', () => openEditor(article, record, actions));
      const remove = actions.appendChild(document.createElement('button'));
      remove.type = 'button';
      remove.textContent = '삭제';
      remove.setAttribute('aria-label', `${exerciseLabel(record.exercise)} 기록 삭제`);
      remove.addEventListener('click', () => removeRecord(record, remove));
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
        const count = set.count === null ? '집계 불가' : `완료 ${set.count}${unit}`;
        const equipment = set.equipment ? ` · ${formatSetEquipment(set)}` : '';
        detail.appendChild(document.createElement('summary')).textContent =
          `${index + 1}세트 · ${count}${equipment}${record.source === '실시간 코칭' ? ` · 깊이 경고 ${warnings}건` : ''}`;
        renderComparison(detail, comparisons.get(record.id)[index], hold);
        const list = detail.appendChild(document.createElement('ul'));
        for (const event of events) {
          const item = list.appendChild(document.createElement('li'));
          const start = Number.isFinite(event.start) ? `${event.start.toFixed(2)}초` : '';
          const end = Number.isFinite(event.end) ? `${event.end.toFixed(2)}초` : '';
          const timing = event.kind === '완료 반복' && end
            ? `${start} · 완료 판정 ${end}` : [start, end].filter(Boolean).join('–');
          item.textContent = [event.repetition && `${event.repetition}회차`, timing, event.kind, eventMessage(event)]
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

  // 로그인 전 이 브라우저에 저장한 기록이 계정에 없으면 가져오기를 제안합니다. 브라우저의 원래 기록은 지우지 않습니다.
  function offerImport() {
    const pending = pendingImports(listWorkouts(storage), records, listImportedIds(storage));
    if (!pending.length) return;
    showNotice(`로그인 전 이 브라우저에 저장한 기록 ${pending.length}건이 있습니다. 내 계정으로 가져올까요?`,
      '내 계정으로 가져오기', () => importLocal(pending));
  }

  // 한 건씩 저장해 일부가 실패해도 나머지는 옮깁니다. 같은 ID는 서버가 중복 저장하지 않으므로 다시 시도해도 안전합니다.
  async function importLocal(pending) {
    if (busy) return;
    busy = true;
    noticeAction.disabled = true;
    let imported = 0;
    let failed = 0;
    try {
      for (const [index, record] of pending.entries()) {
        statusLine.textContent = `기록을 가져오는 중입니다. (${index + 1}/${pending.length})`;
        try {
          await api.createWorkout(importDraft(record));
          markImported(storage, [record.id]);
          imported++;
        } catch (error) {
          if (error.status === 401 || error.status === 0) throw error;
          failed++;
        }
      }
      statusLine.textContent = failed
        ? `${imported}건을 가져왔습니다. ${failed}건은 기록 형식을 확인할 수 없어 가져오지 못했습니다.`
        : `${imported}건을 내 계정으로 가져왔습니다.`;
    } catch (error) {
      handleError(error, '기록을 가져오려면 다시 로그인해주세요.');
      busy = false;
      return;
    }
    busy = false;
    const message = statusLine.textContent;
    await load();
    statusLine.textContent = message;
  }

  // 계정의 전체 기록을 불러옵니다. 이전 세트 비교가 지난 날짜의 기록도 쓰기 때문에 월별로 나눠 받지 않습니다.
  async function load() {
    const id = ++loadId;
    records = [];
    hideNotice();
    statusLine.textContent = '운동 기록을 불러오는 중입니다.';
    report.setAttribute('aria-busy', 'true');
    renderAll();
    try {
      const loaded = await api.listWorkouts();
      if (id !== loadId) return;
      records = loaded;
      statusLine.textContent = '';
      offerImport();
    } catch (error) {
      if (id !== loadId) return;
      statusLine.textContent = '';
      if (error.status === 401) {
        showNotice('로그인하면 계정에 저장한 운동 기록을 볼 수 있습니다.', '로그인',
          () => requireLogin('운동 기록을 보려면 로그인해주세요.'));
      } else {
        showNotice(error.message, '다시 시도', load);
      }
    } finally {
      if (id === loadId) report.removeAttribute('aria-busy');
    }
    renderAll();
  }

  // 선택한 월에 맞춰 날짜를 고릅니다. 기록은 이미 모두 받았으므로 월을 바꿀 때 다시 요청하지 않습니다.
  function selectMonth(selectedDay) {
    const today = dayKey();
    if (selectedDay) {
      day = selectedDay;
      monthInput.value = day.slice(0, 7);
    }
    if (!monthInput.value) monthInput.value = today.slice(0, 7);
    if (!day.startsWith(monthInput.value)) day = `${monthInput.value}-01`;
  }

  function open(selectedDay) {
    selectMonth(selectedDay);
    shareStatus.textContent = '';
    return load();
  }

  monthInput.addEventListener('change', () => {
    selectMonth();
    renderCalendar();
    renderReport();
  });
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
  return { open, reload: load };
}
