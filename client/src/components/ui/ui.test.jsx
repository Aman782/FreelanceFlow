import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import StatusBadge from '../projects/StatusBadge.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { EmptyState } from './Feedback.jsx';
import { Pagination } from './ListControls.jsx';

describe('Pagination', () => {
  it('describes the current range and moves between pages', async () => {
    const onPageChange = vi.fn();
    render(<Pagination meta={{ page: 2, limit: 10, total: 42, totalPages: 5 }} onPageChange={onPageChange} itemLabel="clients" />);

    expect(screen.getByRole('navigation')).toHaveTextContent('Showing 11–20 of 42 clients');
    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('disables Previous on the first page', () => {
    render(<Pagination meta={{ page: 1, limit: 10, total: 42, totalPages: 5 }} onPageChange={() => {}} />);
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
  });

  it('is hidden when everything fits on one page', () => {
    const { container } = render(<Pagination meta={{ page: 1, limit: 10, total: 3, totalPages: 1 }} onPageChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ConfirmDialog', () => {
  it('shows an error from onConfirm instead of closing', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('This client has 2 projects.'));
    render(<ConfirmDialog open title="Delete client?" message="Sure?" onConfirm={onConfirm} onCancel={() => {}} />);

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This client has 2 projects.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('Small components', () => {
  it('StatusBadge shows a readable label', () => {
    render(<StatusBadge status="on_hold" />);
    expect(screen.getByText('On hold')).toBeInTheDocument();
  });

  it('EmptyState renders its title, description and action', () => {
    render(<EmptyState title="No clients yet" description="Add one." action={<button type="button">Add client</button>} />);
    expect(screen.getByText('No clients yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add client' })).toBeInTheDocument();
  });
});
