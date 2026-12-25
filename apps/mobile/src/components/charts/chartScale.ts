// 그래프의 축 범위와 눈금을 정합니다. 화면에 의존하지 않아 Node 테스트로 확인합니다.

// 값이 들어갈 범위를 사람이 읽기 쉬운 눈금(1, 2, 2.5, 5의 10배수)으로 넓힙니다. ticks는 아래에서 위로 3~5개입니다.
// fromZero가 true면 아래 끝을 0으로 둡니다. 막대는 길이로 크기를 읽으므로 항상 0에서 시작해야 합니다.
export function niceScale(values: (number | null)[], fromZero: boolean): { min: number; max: number; ticks: number[] } {
  const present = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (!present.length) return { min: 0, max: 1, ticks: [0, 1] };
  let low = fromZero ? Math.min(0, ...present) : Math.min(...present);
  let high = Math.max(...present);
  if (high === low) {
    // 값이 하나뿐이거나 모두 같으면 위아래로 여유를 둬 점이 가운데에 오게 합니다.
    const pad = Math.abs(high) * 0.1 || 1;
    high += pad;
    if (!fromZero) low -= pad;
  }
  const step = niceStep((high - low) / 3);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const ticks: number[] = [];
  for (let tick = min; tick <= max + step / 2; tick += step) ticks.push(Number(tick.toFixed(6)));
  return { min, max, ticks };
}

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10) * power;
}

// 누른 x 위치에서 가장 가까운 칸 번호입니다. 칸은 count개가 같은 폭으로 나뉩니다.
export function nearestIndex(x: number, width: number, count: number): number {
  if (count <= 0 || width <= 0) return -1;
  return Math.min(count - 1, Math.max(0, Math.floor((x / width) * count)));
}
