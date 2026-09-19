import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildUrl,
  loadStoredNavState,
  mergeReaderState,
  parseRouteFromParams,
  persistScrollForView,
  resolveInitialState,
  saveNavState,
  type NavState,
  type NavOptions,
  type View,
} from '../lib/navigation';

type InitializeOptions = {
  ignoreStored?: boolean;
};

type UseAppNavigationResult = {
  currentView: View;
  viewData: unknown;
  navigate: (view: View, data?: unknown, options?: NavOptions) => void;
  handleBack: () => void;
  initializeFromParams: (params: URLSearchParams, options?: InitializeOptions) => void;
};

export const useAppNavigation = (): UseAppNavigationResult => {
  const [currentView, setCurrentView] = useState<View>('home');
  const [viewData, setViewData] = useState<unknown>(null);
  const historyIndexRef = useRef(0);

  const initializeFromParams = useCallback(
    (params: URLSearchParams, options: InitializeOptions = {}) => {
      const initialState = resolveInitialState(params, options);
      setCurrentView(initialState.view);
      setViewData(initialState.data ?? null);
      historyIndexRef.current = initialState.index ?? 0;
      saveNavState(initialState);
      if (typeof window !== 'undefined') {
        window.history.replaceState(initialState, '', buildUrl(initialState.view, initialState.data));
      }
    },
    [],
  );

  const navigate = useCallback(
    (view: View, data?: unknown, options: NavOptions = {}) => {
      if (!options.replace && view === currentView && data === viewData) {
        window.scrollTo(0, 0);
        return;
      }

      persistScrollForView(currentView);
      window.scrollTo(0, 0);

      const nextIndex = options.replace ? historyIndexRef.current : historyIndexRef.current + 1;
      const state = {
        app: true,
        view,
        data,
        index: nextIndex,
      } as const;
      const url = buildUrl(view, data);

      if (options.replace) {
        window.history.replaceState(state, '', url);
      } else {
        window.history.pushState(state, '', url);
      }

      historyIndexRef.current = nextIndex;
      saveNavState(state);
      setViewData(data ?? null);
      setCurrentView(view);
    },
    [currentView, viewData],
  );

  const handleBack = useCallback(() => {
    if (historyIndexRef.current > 0) {
      window.history.back();
      return;
    }
    navigate('home', undefined, { replace: true });
  }, [navigate]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state =
        typeof event.state === 'object' &&
        event.state !== null &&
        'app' in event.state &&
        (event.state as { app?: unknown }).app
          ? (event.state as { app: true; view: View; data?: unknown; index?: number })
          : null;

      const storedState = loadStoredNavState();
      const fallback = mergeReaderState(
        parseRouteFromParams(new URLSearchParams(window.location.search)),
        storedState,
      );

      const nextState: NavState =
        state && state.app
          ? {
              app: true,
              view: state.view,
              data: state.data,
              index: state.index ?? 0,
            }
          : {
              app: true,
              view: fallback.view,
              data: fallback.data,
              index: Math.max(0, historyIndexRef.current - 1),
            };

      historyIndexRef.current = nextState.index;
      saveNavState(nextState);
      setCurrentView(nextState.view);
      setViewData(nextState.data ?? null);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return {
    currentView,
    viewData,
    navigate,
    handleBack,
    initializeFromParams,
  };
};
