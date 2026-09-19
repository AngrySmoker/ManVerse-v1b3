import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { desktopApi } from '../lib/desktop';
import type { View } from '../lib/navigation';

type UseAppChromeLayoutOptions = {
  currentView: View;
  isPhoneLayout: boolean;
};

type UseAppChromeLayoutResult = {
  isDesktop: boolean;
  navRef: RefObject<HTMLElement | null>;
  navHeight: number;
  showScrollTop: boolean;
};

export const useAppChromeLayout = ({
  currentView,
  isPhoneLayout,
}: UseAppChromeLayoutOptions): UseAppChromeLayoutResult => {
  const isDesktop = useMemo(
    () =>
      desktopApi.isAvailable &&
      !(typeof navigator !== 'undefined' && navigator.platform.toLowerCase().includes('mac')),
    [],
  );

  const navRef = useRef<HTMLElement | null>(null);
  const [navHeight, setNavHeight] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    if (isDesktop) {
      setNavHeight(0);
      return;
    }
    const node = navRef.current;
    if (!node) return;
    const update = () => setNavHeight(node.getBoundingClientRect().height || 0);
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isDesktop]);

  useEffect(() => {
    if (!isPhoneLayout) {
      setShowScrollTop(false);
      return;
    }
    const threshold = currentView === 'reader' ? 200 : Math.max(navHeight - 24, 120);
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > threshold);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [currentView, isPhoneLayout, navHeight]);

  useEffect(() => {
    if (isDesktop) return;
    if (typeof window === 'undefined') return;
    if (typeof CSS !== 'undefined' && CSS.supports('height: 100dvh')) return;
    const setAppHeight = () => {
      const viewport = window.visualViewport;
      const height = viewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty('--app-height', `${height}px`);
    };
    setAppHeight();
    window.addEventListener('resize', setAppHeight);
    window.visualViewport?.addEventListener('resize', setAppHeight);
    return () => {
      window.removeEventListener('resize', setAppHeight);
      window.visualViewport?.removeEventListener('resize', setAppHeight);
    };
  }, [isDesktop]);

  return {
    isDesktop,
    navRef,
    navHeight,
    showScrollTop,
  };
};
