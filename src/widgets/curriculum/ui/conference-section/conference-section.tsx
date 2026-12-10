import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useNavigate } from 'react-router';

import conferenceThumbnail1 from '@/shared/assets/conference-banner-img/1.webp';
import conferenceThumbnail2 from '@/shared/assets/conference-banner-img/2.webp';
import conferenceThumbnail3 from '@/shared/assets/conference-banner-img/3.webp';
import RightArrowIcon from '@/shared/assets/icons/ic_arrow_right_black.svg?react';
import Button from '@/shared/components/button/button';
import usePrefersReducedMotion from '@/shared/hooks/use-prefers-reduced-motion';

import * as styles from './conference-section.css';

const IMAGES = [conferenceThumbnail1, conferenceThumbnail2, conferenceThumbnail3];
const SLIDES = [...IMAGES, conferenceThumbnail1];
const INTERVAL_MS = 3000;

const ConferenceSection = () => {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(0);
  const [animated, setAnimated] = useState(true);
  const reducedMotion = usePrefersReducedMotion();
  // startTimer가 렌더 값에 묶이지 않도록 ref로 읽음(설정 변경은 아래 effect가 타이머를 다시 시작해 반영함)
  const reducedMotionRef = useRef(reducedMotion);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = () => {
    // 이미 돌고 있는 타이머를 먼저 멈춤. 복귀 대기 중 설정이 바뀌면 두 번 불려 타이머가 겹칠 수 있음
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    // 움직임 줄이기 설정이면 자동 넘김을 하지 않음
    if (reducedMotionRef.current) {
      return;
    }
    timerRef.current = setInterval(() => {
      setCurrent((prev) => prev + 1);
    }, INTERVAL_MS);
  };

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
    startTimer();
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (current >= IMAGES.length) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      const id = setTimeout(() => {
        setAnimated(false);
        setCurrent(0);
        startTimer();
      }, 600);
      return () => clearTimeout(id);
    }
    if (!animated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAnimated(true);
    }
  }, [current, animated]);

  const handleDotClick = (index: number) => {
    setAnimated(true);
    setCurrent(index);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    startTimer();
  };

  const dotIndex = current >= IMAGES.length ? 0 : current;

  return (
    <div className={styles.wrapper}>
      <div className={styles.sliderWrapper}>
        <div
          className={styles.sliderTrack}
          style={{
            transform: `translateX(-${current * 100}%)`,
            transition: animated ? undefined : 'none',
          }}
        >
          {SLIDES.map((src, i) => (
            <div key={i} className={styles.sliderSlide}>
              <img
                src={src}
                alt={`컨퍼런스 ${(i % IMAGES.length) + 1}`}
                className={styles.sliderImage}
              />
            </div>
          ))}
        </div>
        <div className={styles.dotsWrapper}>
          {IMAGES.map((_, i) => (
            <button
              key={i}
              type="button"
              className={clsx(styles.dot, i === dotIndex && styles.dotActive)}
              onClick={() => handleDotClick(i)}
              aria-label={`이미지 ${i + 1}로 이동`}
            />
          ))}
        </div>
      </div>
      <div className={styles.content}>
        <h2 className={styles.title}>ADV 기업 컨택 및 컨퍼런스 진행</h2>
        <p className={styles.description}>
          {`BOAZ 컨퍼런스는 1년 간의 여정을 마무리하는 마침표입니다. 지금까지 배우고 탐구했던 모든 것을 담아 하나의 프로젝트로 선보입니다. 또한, 다양한 기업과의 컨택을 통해 협업 기회를 모색할 수 있습니다.`}
        </p>
        <Button preset="medium_white" hasIcon responsive onClick={() => navigate('/archive')}>
          자세히 보기
          <RightArrowIcon className={styles.buttonIcon} />
        </Button>
      </div>
    </div>
  );
};

export default ConferenceSection;
