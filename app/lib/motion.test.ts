import { describe, expect, it } from 'vitest';
import {
  getCardEntranceMotion,
  getFilterRailMotion,
  getPageTransitionMotion,
  getShellSectionMotion,
} from './motion';

describe('motion tokens', () => {
  it('uses reduced-motion-safe page transitions', () => {
    const reduced = getPageTransitionMotion(true);

    expect(reduced.initial).toEqual({ opacity: 0 });
    expect(reduced.animate).toEqual({ opacity: 1 });
    expect(reduced.exit).toEqual({ opacity: 0 });
  });

  it('caps stagger delay for cards', () => {
    const motion = getCardEntranceMotion(99, false);

    expect(motion.transition.delay).toBeCloseTo(0.4, 5);
  });

  it('applies staggered shell section delays', () => {
    const first = getShellSectionMotion(0, false);
    const later = getShellSectionMotion(10, false);

    expect(first.transition.delay).toBe(0);
    expect(later.transition.delay).toBeCloseTo(0.36, 5);
  });

  it('uses compact reduced-motion rail transitions', () => {
    const reduced = getFilterRailMotion(true);

    expect(reduced.initial).toEqual({ opacity: 0 });
    expect(reduced.animate).toEqual({ opacity: 1 });
    expect(reduced.exit).toEqual({ opacity: 0 });
  });
});
