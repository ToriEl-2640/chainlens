import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { EnvironmentPage } from './EnvironmentPage';

beforeEach(() => localStorage.clear());

describe('EnvironmentPage', () => {
  it('shows "Data unavailable" for every metric and never 0', () => {
    render(<EnvironmentPage />);
    const table = screen.getByLabelText('Evidence coverage table');
    expect(within(table).getAllByText('Data unavailable')).toHaveLength(5);
    expect(within(table).queryByText(/^0(\s|$)/)).toBeNull();
  });

  it('rejects an incomplete record and saves nothing', () => {
    render(<EnvironmentPage />);
    const form = screen.getByRole('form', { name: 'Add record' });
    fireEvent.change(within(form).getByLabelText(/Value as published/), { target: { value: '12' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Add record' }));
    expect(within(form).getAllByRole('alert').length).toBeGreaterThan(0);
    expect(screen.getByText('No records yet')).toBeInTheDocument();
    expect(localStorage.getItem('chainlens.records.v1')).toBeNull();
  });

  it('rejects a source with a non-http URL', () => {
    render(<EnvironmentPage />);
    const form = screen.getByRole('form', { name: 'Add source' });
    fireEvent.change(within(form).getByLabelText('Organisation or author'), { target: { value: 'Org' } });
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Title' } });
    fireEvent.change(within(form).getByLabelText('Original publication URL'), { target: { value: 'javascript:alert(1)' } });
    fireEvent.change(within(form).getByLabelText('Publication date'), { target: { value: '2025-01-01' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Add source' }));
    expect(screen.getByText('No sources registered')).toBeInTheDocument();
  });
});
