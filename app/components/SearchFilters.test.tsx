import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SearchFilters, { type FilterState } from './SearchFilters';

const defaultFilters: FilterState = {
  format: 'Manga',
  status: 'Finished',
  genre: 'Action',
  country: 'JP',
  sort: 'Title',
};

describe('SearchFilters', () => {
  it('resets to default values', () => {
    const onChange = vi.fn();

    render(
      <SearchFilters
        filters={defaultFilters}
        onChange={onChange}
        availableGenres={['All', 'Action', 'Comedy']}
        sortOptions={['Popularity', 'Title']}
        defaultSort="Popularity"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /reset/i }));

    expect(onChange).toHaveBeenCalledWith({
      format: 'All',
      status: 'All',
      genre: 'All',
      country: 'All',
      sort: 'Popularity',
    });
  });

  it('toggles listbox expanded state for dropdown trigger', () => {
    render(
      <SearchFilters
        filters={{ ...defaultFilters, sort: 'Popularity' }}
        onChange={vi.fn()}
        availableGenres={['All', 'Action', 'Comedy']}
      />,
    );

    const sortTrigger = screen.getByRole('button', { name: /popularity/i });
    expect(sortTrigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(sortTrigger);

    expect(screen.getByRole('button', { name: /popularity/i })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});
