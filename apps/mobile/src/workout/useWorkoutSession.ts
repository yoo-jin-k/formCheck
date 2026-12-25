// 운동 진행 상태(session.ts)를 화면과 연결합니다. 시계, 음성, 앱 전환을 여기서 처리하고 화면은 상태만 그립니다.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { exercises } from '@formcheck/core/exercises.js';
import { createLiveCoach } from '@formcheck/core/live-coach.js';
import { createVoiceCues, finishCue, restCue } from '@formcheck/core/voice-cues.js';

import type { VoiceMode } from '../storage/settings';
import type { PoseFrame } from '../pose/frame';
import { equipmentFor } from './plan';
import { createWorkoutSession } from './session';
import type { SessionSnapshot } from './session';
import { speak, stopSpeaking } from './speech';
import type { Coach, WorkoutPlan } from './types';

const tickMilliseconds = 200;
const nowSeconds = () => Date.now() / 1000;

export function useWorkoutSession(plan: WorkoutPlan, voiceMode: VoiceMode) {
  const voiceModeRef = useRef(voiceMode);
  voiceModeRef.current = voiceMode;

  const createCues = () => createVoiceCues({ getMode: () => voiceModeRef.current, targetReps: plan.targetReps });
  const [session] = useState(() => createWorkoutSession({
    plan, equipment: equipmentFor(plan.exercise, plan.loadKg), createCoach: () => (createLiveCoach as (exercise: unknown) => Coach)(exercises[plan.exercise]),
  }));
  const cues = useRef<ReturnType<typeof createCues> | null>(null);
  cues.current ??= createCues();
  const [state, setState] = useState(session.snapshot);
  const previous = useRef(state);

  // 상태가 바뀐 순간에 읽을 문장을 고른 뒤 화면에 반영합니다. 모든 동작은 이 함수로 끝납니다.
  const publish = useCallback((frameTime?: number) => {
    const before = previous.current;
    const next = session.snapshot();
    previous.current = next;
    if (next.setNumber !== before.setNumber && next.phase === 'positioning') cues.current = createCues();
    announce(before, next, frameTime);
    setState(next);
  }, [session]);

  function announce(before: SessionSnapshot, next: SessionSnapshot, frameTime?: number) {
    const mode = voiceModeRef.current;
    if (next.phase === 'finished') {
      if (before.phase !== 'finished') speak(finishCue(mode));
      return;
    }
    if (before.phase === 'resting' && next.restLeft !== before.restLeft) speak(restCue(mode, next.restLeft));
    // 카운트다운 동안에는 준비 안내를 읽는 중이므로 새 문장을 고르지 않습니다.
    const coaching = next.phase !== 'countdown' || before.phase === 'positioning';
    if (frameTime === undefined || !next.coach || !coaching) return;
    const counted = next.coach.count > (before.coach?.count ?? 0);
    speak(cues.current!.next(next.coach, frameTime), counted);
  }

  useEffect(() => {
    const timer = setInterval(() => {
      const { phase } = previous.current;
      if (phase === 'finished' || phase === 'paused' || phase === 'loading') return;
      session.tick(nowSeconds());
      publish();
    }, tickMilliseconds);
    return () => clearInterval(timer);
  }, [session, publish]);

  // 전화가 오거나 다른 앱으로 가면 카메라가 꺼지므로 세트를 멈춰 둡니다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'background') return;
      session.pause();
      stopSpeaking();
      publish();
    });
    return () => subscription.remove();
  }, [session, publish]);

  useEffect(() => stopSpeaking, []);

  const run = (action: () => void) => () => { action(); publish(); };
  return {
    state,
    pushFrame: useCallback((frame: PoseFrame) => {
      session.pushFrame(frame, nowSeconds());
      publish(frame.time);
    }, [session, publish]),
    cameraReady: useCallback(() => { session.cameraReady(); publish(); }, [session, publish]),
    pause: run(() => { session.pause(); stopSpeaking(); }),
    resume: run(session.resume),
    restartSet: run(session.restartSet),
    endSet: run(() => session.endSet(nowSeconds())),
    finish: run(session.finish),
    skipRest: run(session.skipRest),
    adjustRest: (seconds: number) => run(() => session.adjustRest(seconds, nowSeconds()))(),
    submitManualCount: (count: number | null) => run(() => session.submitManualCount(count))(),
  };
}
