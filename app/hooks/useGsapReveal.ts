import type { RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useGSAP } from '@gsap/react';
import gsap, { ensureGsapRegistered, GSAP_DURATION, GSAP_EASE } from '../lib/gsap';

type UseGsapRevealOptions = {
  selector?: string;
  y?: number;
  duration?: number;
  stagger?: number;
  delay?: number;
  dependencies?: ReadonlyArray<unknown>;
};

export const useGsapReveal = (
  scopeRef: RefObject<HTMLElement | null>,
  options: UseGsapRevealOptions = {},
) => {
  const reducedMotion = Boolean(useReducedMotion());
  ensureGsapRegistered();

  useGSAP(
    () => {
      if (reducedMotion || !scopeRef.current) return;

      const targets = gsap.utils.toArray<HTMLElement>(
        options.selector ?? '[data-gsap-reveal]',
        scopeRef.current,
      );

      if (!targets.length) return;

      const tween = gsap.fromTo(
        targets,
        { autoAlpha: 0, y: options.y ?? 16 },
        {
          autoAlpha: 1,
          y: 0,
          duration: options.duration ?? GSAP_DURATION.md,
          stagger: options.stagger ?? 0.06,
          delay: options.delay ?? 0,
          ease: GSAP_EASE.emphasized,
          overwrite: 'auto',
          clearProps: 'opacity,transform',
        },
      );

      return () => {
        tween.kill();
      };
    },
    {
      scope: scopeRef,
      dependencies: [reducedMotion, ...(options.dependencies ?? [])],
    },
  );
};
