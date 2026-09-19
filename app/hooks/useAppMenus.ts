import { useCallback, useState } from 'react';

export const useAppMenus = () => {
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLoginMenu, setShowLoginMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNavMenu, setShowNavMenu] = useState(false);
  const [showSearchSourceMenu, setShowSearchSourceMenu] = useState(false);

  const closeAllMenus = useCallback(() => {
    setShowThemeMenu(false);
    setShowNotifications(false);
    setShowLoginMenu(false);
    setShowProfileMenu(false);
    setShowNavMenu(false);
    setShowSearchSourceMenu(false);
  }, []);

  const closeAuthMenus = useCallback(() => {
    setShowLoginMenu(false);
    setShowProfileMenu(false);
  }, []);

  return {
    showThemeMenu,
    setShowThemeMenu,
    showNotifications,
    setShowNotifications,
    showLoginMenu,
    setShowLoginMenu,
    showProfileMenu,
    setShowProfileMenu,
    showNavMenu,
    setShowNavMenu,
    showSearchSourceMenu,
    setShowSearchSourceMenu,
    closeAllMenus,
    closeAuthMenus,
  };
};
