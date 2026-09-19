import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

let gsapRegistered = false;

export const GSAP_DURATION = {
  xs: 0.14,
  sm: 0.22,
  md: 0.32,
  lg: 0.46,
  xl: 0.68,
} as const;

export const GSAP_EASE = {
  standard: 'power3.out',
  emphasized: 'expo.out',
  soft: 'sine.out',
} as const;

export const ensureGsapRegistered = () => {
  if (gsapRegistered) return;
  gsap.registerPlugin(useGSAP);
  gsapRegistered = true;
};

export default gsap;
