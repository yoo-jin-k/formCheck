// 무게 입력 카드입니다. 버튼으로 조금씩 바꾸거나 숫자를 눌러 직접 입력합니다.
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText, Card, StepButton } from '../../../components/ui';
import { colors, maxTextScale, size, spacing, typography } from '../../../theme';
import { parseLoad, planLimits } from '../../../workout/plan';

const { min, max, step } = planLimits.loadKg;
const emptyBarKg = 20;

// dumbbell이면 덤벨 무게를 받습니다. 빈 바에서 시작하지 않고 0kg(맨몸)에서 시작합니다.
type Props = { text: string; onChangeText: (text: string) => void; previous?: string; dumbbell?: boolean };

export default function WeightCard({ text, onChangeText, previous, dumbbell = false }: Props) {
  const load = parseLoad(text);
  const invalid = load === undefined;
  // 아직 입력하지 않았으면 일반적인 빈 바 무게부터 시작해 누르는 횟수를 줄입니다.
  const change = (amount: number) => onChangeText(String(load == null ? (dumbbell ? step : emptyBarKg) : Math.min(max, Math.max(min, load + amount))));
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="captionBold">무게</AppText>
        {previous ? <AppText variant="caption" color="textSecondary">지난번 {previous}</AppText> : null}
      </View>
      <View style={styles.row}>
        <StepButton outlined icon="minus" label={`무게 ${step}kg 줄이기`} onPress={() => change(-step)} />
        <View style={styles.value}>
          <View>
            {/* 입력칸은 글자 수에 맞춰 넓어지지 않아 숫자가 잘립니다. 같은 글자를 보이지 않게 깔아 폭을 맞춥니다. */}
            <AppText
              variant="display"
              maxFontSizeMultiplier={maxTextScale.panel}
              accessible={false}
              importantForAccessibility="no"
              style={styles.sizer}
            >
              {text || '0'}
            </AppText>
            <TextInput
              accessibilityLabel="무게(kg)"
              value={text}
              onChangeText={onChangeText}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textTertiary}
              maxLength={7}
              selectTextOnFocus
              maxFontSizeMultiplier={maxTextScale.panel}
              style={styles.input}
            />
          </View>
          <AppText color="textSecondary">kg</AppText>
        </View>
        <StepButton outlined icon="plus" label={`무게 ${step}kg 늘리기`} onPress={() => change(step)} />
      </View>
      <AppText variant="caption" color={invalid ? 'danger' : 'textSecondary'} center>
        {invalid ? '0에서 1000 사이로, 소수점 두 자리까지 입력해 주세요.'
          : load === 0 ? '0kg은 맨몸으로 기록해요.' : dumbbell ? '양손에 든 덤벨을 합친 무게예요.' : '바벨과 원판을 합친 무게예요.'}
      </AppText>
    </Card>
  );
}

// 여러 줄 입력이 아니므로 줄 높이를 빼야 숫자가 세로 가운데에 옵니다.
const { lineHeight: _lineHeight, ...displayText } = typography.display;

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 64 },
  value: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  sizer: { opacity: 0, minWidth: size.touch, paddingHorizontal: spacing.xs },
  input: { ...StyleSheet.absoluteFill, ...displayText, padding: 0, color: colors.text, textAlign: 'center' },
});
