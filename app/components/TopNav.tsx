import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { getShellSectionMotion } from '../lib/motion';

interface TopNavProps {
  navRef: React.RefObject<HTMLElement | null>;
  isDesktop: boolean;
  isPhoneLayout: boolean;
  children: React.ReactNode;
}

const TopNav: React.FC<TopNavProps> = ({ navRef, isDesktop, isPhoneLayout, children }) => {
  const reducedMotion = useReducedMotion();
  const navMotion = getShellSectionMotion(0, Boolean(reducedMotion));

  return (
    <motion.nav
      ref={navRef as React.Ref<HTMLElement>}
      initial={navMotion.initial}
      animate={navMotion.animate}
      transition={navMotion.transition}
      className={`glass-surface z-[60] border-x-0 border-t-0 rounded-none ${
        isDesktop
          ? 'sticky top-9'
          : isPhoneLayout
            ? 'relative'
            : 'fixed top-0 left-0 right-0'
      }`}
      style={
        isDesktop
          ? undefined
          : {
              paddingTop: 'var(--safe-top)',
              paddingLeft: 'var(--safe-left)',
              paddingRight: 'var(--safe-right)',
            }
      }
    >
      <div className="relative max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8">{children}</div>
    </motion.nav>
  );
};

export default TopNav;
