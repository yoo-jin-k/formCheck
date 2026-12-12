// 화면에 쓰는 날짜 계산과 표기입니다. 한 주는 월요일에 시작합니다.
const dayNames = ['일', '월', '화', '수', '목', '금', '토'];

export type WeekDay = { name: string; date: Date; isToday: boolean };

export function getWeekDays(today: Date): WeekDay[] {
  // getDay()는 일요일이 0이므로 월요일이 0이 되도록 옮겨 이번 주 월요일까지의 날 수를 구합니다.
  const daysFromMonday = (today.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    // 시간이 아니라 날짜로 더해야 달이 바뀌는 주에도 맞습니다.
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysFromMonday + index);
    return { name: dayNames[date.getDay()], date, isToday: index === daysFromMonday };
  });
}

export function formatKoreanDate(date: Date): string {
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${dayNames[date.getDay()]}요일`;
}

// 기록의 YYYY-MM-DD 날짜를 현지 날짜로 바꿉니다.
// new Date('2026-12-12')는 세계 표준시 자정으로 읽혀 지역에 따라 전날이 될 수 있어 숫자로 나눠 만듭니다.
export function parseDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}
