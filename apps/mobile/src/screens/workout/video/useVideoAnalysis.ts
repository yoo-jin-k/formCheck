// 앨범 영상 고르기, 관절 뽑기, 반복 세기를 차례로 진행하고 화면에 보여 줄 단계를 돌려줍니다.
import { useCallback, useEffect, useRef, useState } from 'react';

import { analyzeVideo, cancelVideoAnalysis, discardPickedVideo, pickVideo } from '../../../../modules/pose-camera';
import { countVideo } from '../../../workout/videoCount';
import type { VideoCount } from '../../../workout/videoCount';
import type { WorkoutPlan } from '../../../workout/types';

export type VideoStep =
  | { kind: 'picking' }
  | { kind: 'analyzing'; ratio: number }
  // path는 구간을 다시 보는 데 쓰는 임시 복사본입니다. 다른 영상을 고르거나 화면을 나가면 지웁니다.
  | { kind: 'done'; count: VideoCount; duration: number; size: { width: number; height: number }; path: string }
  | { kind: 'failed'; message: string };

const fallbackMessage = '영상을 분석하지 못했어요. 다른 영상을 골라 주세요.';

// onCancelFirstPick은 처음 영상 선택을 취소했을 때 부릅니다. 고를 영상이 없으면 카메라로 돌아갑니다.
export function useVideoAnalysis(plan: WorkoutPlan, onCancelFirstPick: () => void) {
  const [step, setStep] = useState<VideoStep>({ kind: 'picking' });
  const mounted = useRef(true);
  const analyzing = useRef(false);
  const picked = useRef(false);
  // 지금 들고 있는 임시 복사본입니다.
  const kept = useRef<string | null>(null);

  const release = useCallback(() => {
    if (kept.current) discardPickedVideo(kept.current);
    kept.current = null;
  }, []);

  const pick = useCallback(async () => {
    release();
    setStep({ kind: 'picking' });
    let path: string | null;
    try {
      path = await pickVideo();
    } catch (error) {
      if (mounted.current) setStep({ kind: 'failed', message: messageOf(error) });
      return;
    }
    if (!mounted.current) return;
    if (!path) {
      if (!picked.current) onCancelFirstPick();
      else setStep({ kind: 'failed', message: '영상을 고르지 않았어요.' });
      return;
    }
    picked.current = true;
    analyzing.current = true;
    setStep({ kind: 'analyzing', ratio: 0 });
    try {
      const video = await analyzeVideo(path, ratio => { if (mounted.current) setStep({ kind: 'analyzing', ratio }); });
      kept.current = path;
      if (!mounted.current) return release();
      setStep({
        kind: 'done', count: countVideo(plan.exercise, plan.loadKg, video), duration: video.duration,
        size: { width: video.width, height: video.height }, path,
      });
    } catch (error) {
      if (mounted.current) setStep({ kind: 'failed', message: messageOf(error) });
    } finally {
      analyzing.current = false;
    }
  }, [plan, onCancelFirstPick, release]);

  // 화면을 열면 바로 선택 화면을 띄웁니다. 화면을 나가면 하던 분석을 멈춥니다.
  useEffect(() => {
    mounted.current = true;
    pick();
    return () => {
      mounted.current = false;
      if (analyzing.current) cancelVideoAnalysis();
      release();
    };
    // 처음 한 번만 엽니다.
  }, []);

  return { step, pick, cancel: cancelVideoAnalysis };
}

// 모듈이 돌려준 문구는 사용자에게 보여 줄 수 있게 쓴 것입니다. 사용자가 멈춘 경우는 따로 알립니다.
function messageOf(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'CANCELLED') return '분석을 멈췄어요.';
  return typeof message === 'string' && code ? message : fallbackMessage;
}
