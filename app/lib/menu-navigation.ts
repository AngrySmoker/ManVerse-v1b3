import type React from 'react';

const MENU_ITEM_SELECTOR =
  '[data-menu-item="true"]:not([disabled]):not([aria-disabled="true"])';

const getMenuItems = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR));

const focusMenuItem = (items: HTMLElement[], index: number) => {
  if (items.length === 0) return;
  const nextIndex = Math.max(0, Math.min(index, items.length - 1));
  items[nextIndex]?.focus();
};

export const focusFirstMenuItem = (container: HTMLElement | null) => {
  if (!container) return;
  const items = getMenuItems(container);
  items[0]?.focus();
};

export const handleMenuKeyDown = (
  event: React.KeyboardEvent<HTMLElement>,
  onClose?: () => void,
) => {
  const container = event.currentTarget;
  const items = getMenuItems(container);
  if (!items.length) return;

  const activeIndex = items.findIndex((item) => item === document.activeElement);

  if (event.key === 'Escape') {
    event.preventDefault();
    onClose?.();
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    focusMenuItem(items, activeIndex < 0 ? 0 : activeIndex + 1);
    return;
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault();
    focusMenuItem(items, activeIndex < 0 ? items.length - 1 : activeIndex - 1);
    return;
  }

  if (event.key === 'Home') {
    event.preventDefault();
    focusMenuItem(items, 0);
    return;
  }

  if (event.key === 'End') {
    event.preventDefault();
    focusMenuItem(items, items.length - 1);
  }
};
