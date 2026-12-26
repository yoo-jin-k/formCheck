// 화면에 여러 사람이 있을 때 운동하는 한 사람만 골라 계속 따라갑니다.
// 헬스장에서는 뒤로 사람이 자주 지나가므로, 두 명이 보인다는 이유만으로 측정을 멈추지 않게 합니다.
// 화면이나 카메라에 접근하지 않습니다. 시간 단위는 초이고, 거리와 크기는 픽셀 비율로 바꿔 몸통 길이와 비교합니다.
import { filterLivePoseCandidates, invertedTorso } from './pose-frame.js';

// 처음 고를 때 가장 큰 사람이 다음 사람보다 이 배율 이상 커야 운동하는 사람으로 봅니다.
// 비슷한 크기면 누구인지 알 수 없으므로 고르지 않고 보류하게 합니다.
const dominantRatio = 1.3;
// 같은 사람은 한 프레임(약 0.07초) 사이에 몸통 길이의 절반 안에서 움직입니다. 놓친 시간이 길수록 더 넓게 찾습니다.
const baseReach = .35;
const reachPerSecond = 3;
const maximumReach = 1.5;
// 이어지는 프레임에서 몸통이 이 배율보다 커지면 다른 사람으로 봅니다.
const maximumGrowth = 1.5;
// 운동하던 사람이 가장 작게 보였을 때의 이 비율보다 작으면 뒤에 있는 다른 사람으로 봅니다.
// 앞으로 숙이면 몸통이 짧아 보이지만 조금씩 줄어들며 최솟값도 함께 갱신되므로 계속 따라갈 수 있습니다.
const minimumSize = .75;
// 운동하던 사람이 잠깐 가려졌을 때 옆 사람으로 바로 넘어가지 않도록 이 시간 동안은 기다립니다.
const waitSeconds = 1.5;
// 이 시간 동안 못 찾으면 자리를 옮긴 것으로 보고 처음부터 다시 고릅니다. 앱이 위치를 다시 안내하는 시간과 같습니다.
const forgetSeconds = 10;

// 몸통이 수직에서 약 30도 넘게 기울어 보이면 누운 사람으로 봅니다. 발 쪽에서 비스듬히 찍거나 등받이를 세우면 누운 몸도 30~50도로 보입니다.
// 시험 영상에서 옆에 선 사람은 대부분 20도 안쪽이었습니다.
const lyingSlope = .58;

// 골반 중심과 몸통 길이로 사람의 위치와 크기를 나타냅니다. 다리는 앉으면 접히므로 크기에 쓰지 않습니다.
function describe(pose, width, height) {
  const middle = (left, right) => ({
    x: (pose[left].x + pose[right].x) / 2 * width,
    y: (pose[left].y + pose[right].y) / 2 * height,
  });
  const shoulder = middle(11, 12);
  const hip = middle(23, 24);
  const across = Math.abs(shoulder.x - hip.x);
  const down = Math.abs(shoulder.y - hip.y);
  return { pose, width, height, x: hip.x, y: hip.y, size: Math.hypot(across, down), lying: across > down * lyingSlope };
}

// 세트를 시작할 때 하나 만들고 프레임마다 select를 부릅니다.
// 한 명을 고르면 그 사람만, 구분할 수 없으면 후보 전체를, 운동하던 사람이 안 보이면 빈 목록을 돌려줍니다.
// 누워서 하는 운동(exercise.lying)은 누운 사람만 후보로 봅니다. 뒤로 지나가거나 옆에서 보조하는 사람은 서 있습니다.
export function createSubjectSelector(exercise) {
  let subject;
  let seenAt;
  let smallest;

  function follow(person, time) {
    // 몸이 거꾸로 추정된 프레임은 골반 위치가 틀리므로, 사람만 돌려주고 따라가는 위치는 그대로 둡니다.
    if (!exercise?.lying && invertedTorso(person)) return [person.pose];
    // 바닥에 들어오는 중의 잘린 자세를 먼저 고정하면 실제 준비 위치가 달라 첫 하강을 놓칩니다.
    // 준비 전에도 화면에는 후보를 전달하고, 팔을 편 자세를 확인한 뒤부터 위치를 고정합니다.
    if (!subject && exercise?.trackFromReady && !exercise.measure(person.pose, person.width, person.height)?.ready) return [person.pose];
    subject = person;
    seenAt = time;
    smallest = Math.min(smallest ?? person.size, person.size);
    return [person.pose];
  }

  // 직전 위치에서 가장 가까운 사람을 고릅니다. 크기나 거리가 크게 다르면 다른 사람입니다.
  function findSame(people, time) {
    const reach = subject.size * Math.min(maximumReach, baseReach + reachPerSecond * (time - seenAt));
    return people
      .map(person => ({ person, distance: Math.hypot(person.x - subject.x, person.y - subject.y) }))
      .filter(({ person, distance }) => distance <= reach &&
        person.size <= subject.size * maximumGrowth && person.size >= smallest * minimumSize)
      .sort((first, second) => first.distance - second.distance)[0]?.person;
  }

  // 가장 크게 보이는 사람을 고릅니다. 비슷한 크기가 둘 이상이면 모두 돌려줘 보류하게 합니다.
  function choose(people, time) {
    const sorted = [...people].sort((first, second) => second.size - first.size);
    if (!sorted.length) return [];
    if (sorted.length > 1 && sorted[0].size < sorted[1].size * dominantRatio) return sorted.map(person => person.pose);
    return follow(sorted[0], time);
  }

  // searching은 세트를 시작하기 전입니다. 이때는 매번 가장 큰 사람을 다시 골라, 먼저 잡힌 뒷사람을 따라가지 않게 합니다.
  function select(landmarks, width, height, time, { searching = false } = {}) {
    if (searching || (subject && (time - seenAt > forgetSeconds || time < seenAt))) reset();
    // 윗몸일으키기에서 상체가 수직이 되어도 골반과 무릎이 바닥 운동 조건을 만족하면 추적합니다.
    const everyone = landmarks.map(pose => describe(pose, width, height)).filter(person =>
      person.size > 0 && (!exercise?.lying || person.lying || exercise.seated?.(person.pose, width, height)));
    const visible = new Set(filterLivePoseCandidates(landmarks));
    const people = everyone.filter(person => visible.has(person.pose));
    if (!subject) return choose(people, time);

    const same = findSame(everyone, time);
    if (same) return follow(same, time);
    if (time - seenAt < waitSeconds) return [];
    return choose(people.filter(person => person.size >= smallest * minimumSize), time);
  }

  // 카메라 방향이 바뀌면 위치가 이어지지 않으므로 처음부터 다시 고릅니다.
  function reset() {
    subject = undefined;
    seenAt = undefined;
    smallest = undefined;
  }

  return { select, reset };
}
