// 화면 크기와 글자 크기에 따른 배치 기준입니다. 화면마다 다른 숫자를 쓰지 않도록 기준은 여기서만 정합니다.
// 폭은 대부분 남는 공간을 나눠 쓰는 방식(flex)으로 맞추고, 배치 자체가 달라져야 할 때만 이 값을 씁니다.
import { useWindowDimensions } from 'react-native';

// 아이폰 SE처럼 세로가 짧은 화면입니다. 카메라를 볼 공간이 모자라 덜 중요한 값을 숨깁니다.
const shortScreenHeight = 700;
// 글자를 이만큼 키우면 나란히 놓은 글자와 버튼이 한 줄에 들어가지 않아 위아래로 놓습니다.
const largeTextScale = 1.35;

export function useResponsive() {
  const { width, height, fontScale } = useWindowDimensions();
  return { width, height, fontScale, shortScreen: height < shortScreenHeight, largeText: fontScale >= largeTextScale };
}
