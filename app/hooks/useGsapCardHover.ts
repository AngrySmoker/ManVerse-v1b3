import { useEffect, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import gsap, { ensureGsapRegistered, GSAP_DURATION, GSAP_EASE } from '../lib/gsap';

type UseGsapCardHoverOptions = {
  disabled?: boolean;
  imageSelector?: string;
  sheenSelector?: string;
};

export const useGsapCardHover = (
  cardRef: RefObject<HTMLElement | null>,
  options: UseGsapCardHoverOptions = {},
) => {
  const reducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (reducedMotion || options.disabled) return;

    const cardElement = cardRef.current;
    if (!cardElement) return;

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      !window.matchMedia('(hover: hover)').matches
    ) {
      return;
    }

    ensureGsapRegistered();

    const image = cardElement.querySelector<HTMLElement>(
      options.imageSelector ?? '[data-gsap-card-image]',
    );
    const sheen = cardElement.querySelector<HTMLElement>(
      options.sheenSelector ?? '[data-gsap-card-sheen]',
    );

    if (!image) return;

    gsap.set(image, { transformOrigin: '50% 50%' });
    if (sheen) {
      gsap.set(sheen, { opacity: 0.62 });
    }

    const onEnter = () => {
      gsap.to(image, {
        scale: 1.08,
        duration: GSAP_DURATION.lg,
        ease: GSAP_EASE.standard,
        overwrite: 'auto',
      });
      if (sheen) {
        gsap.to(sheen, {
          opacity: 0.88,
          duration: GSAP_DURATION.md,
          ease: GSAP_EASE.soft,
          overwrite: 'auto',
        });
      }
    };

    const onLeave = () => {
      gsap.to(image, {
        scale: 1,
        duration: GSAP_DURATION.md,
        ease: GSAP_EASE.soft,
        overwrite: 'auto',
      });
      if (sheen) {
        gsap.to(sheen, {
          opacity: 0.62,
          duration: GSAP_DURATION.sm,
          ease: GSAP_EASE.soft,
          overwrite: 'auto',
        });
      }
    };

    cardElement.addEventListener('pointerenter', onEnter);
    cardElement.addEventListener('pointerleave', onLeave);

    return () => {
      cardElement.removeEventListener('pointerenter', onEnter);
      cardElement.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(image);
      if (sheen) {
        gsap.killTweensOf(sheen);
      }
    };
  }, [cardRef, reducedMotion, options.disabled, options.imageSelector, options.sheenSelector]);
};
