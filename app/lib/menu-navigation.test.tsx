import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { focusFirstMenuItem, handleMenuKeyDown } from './menu-navigation';

const MenuFixture: React.FC<{ onClose?: () => void }> = ({ onClose }) => (
  <div role="menu" onKeyDown={(event) => handleMenuKeyDown(event, onClose)} data-testid="menu">
    <button data-menu-item="true" type="button">
      One
    </button>
    <button data-menu-item="true" type="button" disabled>
      Disabled
    </button>
    <button data-menu-item="true" type="button">
      Two
    </button>
    <button data-menu-item="true" type="button">
      Three
    </button>
  </div>
);

describe('menu-navigation', () => {
  it('focuses first enabled item', () => {
    render(<MenuFixture />);

    focusFirstMenuItem(screen.getByTestId('menu'));

    expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
  });

  it('moves focus with arrow and home/end keys', () => {
    render(<MenuFixture />);

    const menu = screen.getByTestId('menu');
    const first = screen.getByRole('button', { name: 'One' });
    const second = screen.getByRole('button', { name: 'Two' });
    const third = screen.getByRole('button', { name: 'Three' });

    first.focus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(second).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(third).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(second).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'End' });
    expect(third).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Home' });
    expect(first).toHaveFocus();
  });

  it('invokes close callback on escape', () => {
    const onClose = vi.fn();
    render(<MenuFixture onClose={onClose} />);

    fireEvent.keyDown(screen.getByTestId('menu'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
