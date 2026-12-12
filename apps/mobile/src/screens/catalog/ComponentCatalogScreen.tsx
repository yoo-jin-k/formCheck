// 공통 부품을 한 화면에서 확인하는 개발용 화면입니다. 배포용 앱에는 들어가는 길이 없습니다.
// 부품을 고치거나 추가하면 여기서 모든 상태를 눈으로 확인합니다.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen, Section } from '../../components/layout';
import {
  AppText, Badge, Button, Card, Checkbox, Chip, Icon, iconPaths, ListRow, ProgressBar, RadioCard, Segmented, StatRow, Stepper,
  TextField, Toggle,
} from '../../components/ui';
import type { IconName } from '../../components/ui';
import { spacing, typography } from '../../theme';
import type { TypographyName } from '../../theme';

const noop = () => {};
const segments = [{ value: 'one', label: '하나' }, { value: 'two', label: '둘' }, { value: 'three', label: '셋' }] as const;

export default function ComponentCatalogScreen() {
  return (
    <Screen edges={['bottom']}>
      <ButtonSamples />
      <InputSamples />
      <SelectionSamples />
      <DisplaySamples />
      <IconSamples />
      <TypographySamples />
    </Screen>
  );
}

function ButtonSamples() {
  return (
    <Section title="버튼">
      <Button label="primary" onPress={noop} />
      <Button label="secondary" kind="secondary" onPress={noop} />
      <Button label="outline" kind="outline" onPress={noop} />
      <Button label="비활성" disabled onPress={noop} />
      <Button label="아이콘과 글자" icon="camera" size="M" onPress={noop} />
      <View style={styles.wrap}><Button label="작은 버튼" kind="secondary" size="S" onPress={noop} /></View>
    </Section>
  );
}

function InputSamples() {
  const [text, setText] = useState('');
  return (
    <Section title="입력칸">
      <TextField label="레이블" placeholder="안내 문구" helper="도움말" value={text} onChangeText={setText} />
      <TextField label="오류 상태" defaultValue="abc" error="영문 소문자와 숫자 4~20자로 입력해 주세요" />
    </Section>
  );
}

function SelectionSamples() {
  const [segment, setSegment] = useState<(typeof segments)[number]['value']>('one');
  const [chip, setChip] = useState('전체');
  const [checked, setChecked] = useState(true);
  const [on, setOn] = useState(true);
  const [reps, setReps] = useState(8);
  const [card, setCard] = useState('첫 번째');
  return (
    <Section title="선택 요소">
      <Segmented options={segments} value={segment} onChange={setSegment} />
      <View style={styles.wrap}>
        {['전체', '올해', '이번 달'].map(label => <Chip key={label} label={label} selected={chip === label} onPress={() => setChip(label)} />)}
      </View>
      <Checkbox label="체크 상자" checked={checked} onChange={setChecked} />
      <ListRow icon="sound" title="켜고 끄기" trailing={<Toggle label="켜고 끄기" value={on} onChange={setOn} />} last />
      <Stepper label="반복 수" value={reps} unit="회" min={1} max={10} onChange={setReps} />
      {['첫 번째', '두 번째'].map(title => (
        <RadioCard key={title} title={title} description="보조 설명" selected={card === title} onPress={() => setCard(title)} />
      ))}
    </Section>
  );
}

function DisplaySamples() {
  return (
    <Section title="표시 요소">
      <View style={styles.wrap}>
        <Badge label="solid" kind="solid" />
        <Badge label="accent" kind="accent" />
        <Badge label="warn" kind="warn" />
        <Badge label="soft" kind="soft" />
        <Badge label="outline" />
      </View>
      <Card>
        <StatRow items={[{ value: '84°', label: '무릎 각도' }, { value: '31°', label: '상체 기울기' }, { value: '1.4초', label: '상승' }]} />
      </Card>
      <ProgressBar label="진행률 예시" ratio={0.6} />
      <View>
        <ListRow title="제목만 있는 행" value="값" onPress={noop} />
        <ListRow title="보조 글이 있는 행" caption="보조 설명" trailing={<Badge label="배지" kind="solid" />} onPress={noop} last />
      </View>
    </Section>
  );
}

function IconSamples() {
  return (
    <Section title="아이콘">
      <View style={[styles.wrap, styles.icons]}>
        {(Object.keys(iconPaths) as IconName[]).map(name => <Icon key={name} name={name} />)}
      </View>
    </Section>
  );
}

function TypographySamples() {
  return (
    <Section title="글자">
      {(Object.keys(typography) as TypographyName[]).map(name => <AppText key={name} variant={name}>{name} 글자</AppText>)}
    </Section>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  icons: { gap: spacing.md },
});
