import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { getPageTransitionMotion } from '../lib/motion';

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
}

const PageTransition: React.FC<PageTransitionProps> = ({ children, className }) => {
  const reducedMotion = useReducedMotion();
  const motionConfig = getPageTransitionMotion(Boolean(reducedMotion));

  return (
    <motion.div
      initial={motionConfig.initial}
      animate={motionConfig.animate}
      exit={motionConfig.exit}
      transition={motionConfig.transition}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export default PageTransition;
