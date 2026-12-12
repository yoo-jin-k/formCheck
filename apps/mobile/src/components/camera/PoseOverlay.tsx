// 미리보기 위에 인식한 관절과 연결선을 그립니다. 연결선은 가는 View를 두 관절의 각도만큼 돌려 그립니다.
import { StyleSheet, View } from 'react-native';

import { jointVisible } from '@formcheck/core/squat.js';

import type { Landmark } from '../../pose/frame';
import { bodyConnections, bodyJoints, fillTransform } from '../../pose/skeleton';
import { colors } from '../../theme';

type Props = {
  pose: Landmark[] | null | undefined;
  frame: { width: number; height: number };
  view: { width: number; height: number };
  // 판정이 보류된 프레임은 흐리게 그려 사용자가 인식이 불안정하다는 것을 알게 합니다.
  dimmed?: boolean;
};

const lineWidth = 4;
const jointSize = 10;

export default function PoseOverlay({ pose, frame, view, dimmed }: Props) {
  if (!pose || !frame.width || !view.width) return null;
  const project = fillTransform(frame, view);
  const color = dimmed ? colors.poseDimmed : colors.inverse;

  const lines = bodyConnections.flatMap(([from, to]) => {
    if (!jointVisible(pose[from]) || !jointVisible(pose[to])) return [];
    const a = project(pose[from].x, pose[from].y);
    const b = project(pose[to].x, pose[to].y);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    // 선의 중심을 두 관절의 가운데에 두고 회전합니다.
    return [(
      <View
        key={`${from}-${to}`}
        style={[styles.line, {
          width: length, backgroundColor: color,
          left: (a.x + b.x) / 2 - length / 2, top: (a.y + b.y) / 2 - lineWidth / 2,
          transform: [{ rotate: `${angle}rad` }],
        }]}
      />
    )];
  });

  const joints = bodyJoints.flatMap(index => {
    if (!jointVisible(pose[index])) return [];
    const point = project(pose[index].x, pose[index].y);
    const position = { left: point.x - jointSize / 2, top: point.y - jointSize / 2 };
    return [<View key={index} style={[styles.joint, position, { borderColor: color }]} />];
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {lines}
      {joints}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', height: lineWidth, borderRadius: lineWidth / 2 },
  joint: {
    position: 'absolute', width: jointSize, height: jointSize, borderRadius: jointSize / 2,
    borderWidth: 2, backgroundColor: colors.text,
  },
});
