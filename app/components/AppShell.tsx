import React from 'react';
import DesktopTitleBar from './DesktopTitleBar';

interface AppShellProps {
  isDesktop: boolean;
  navHeight: number;
  children: React.ReactNode;
}

const AppShell: React.FC<AppShellProps> = ({ isDesktop, navHeight, children }) => {
  return (
    <div
      className={`app-canvas bg-background text-white min-h-[100dvh] min-h-app font-sans selection:bg-primary/30 transition-colors duration-300 flex flex-col ${
        isDesktop ? 'pt-9' : ''
      }`}
      style={
        !isDesktop
          ? ({
              '--nav-height': `${navHeight}px`,
              minHeight: 'var(--app-height)',
            } as React.CSSProperties)
          : undefined
      }
    >
      <div aria-hidden className="app-orb app-orb--one" />
      <div aria-hidden className="app-orb app-orb--two" />

      <div className="relative z-[1] flex min-h-[inherit] flex-col">
        <DesktopTitleBar />
        {children}
      </div>
    </div>
  );
};

export default AppShell;
