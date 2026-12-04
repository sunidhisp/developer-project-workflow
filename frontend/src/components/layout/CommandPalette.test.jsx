import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import CommandPalette from './CommandPalette';

vi.mock('../../api/projects', () => ({
  projectsApi: { list: vi.fn().mockResolvedValue([{ id: 7, name: 'Checkout Revamp' }]) },
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ isAdmin: false }) }));

function setup(props = {}) {
  const onClose = vi.fn();
  render(<MemoryRouter><CommandPalette onClose={onClose} onShowShortcuts={vi.fn()} {...props} /></MemoryRouter>);
  return { onClose, user: userEvent.setup() };
}

describe('CommandPalette', () => {
  it('filters commands and projects as you type', async () => {
    const { user } = setup();
    await user.type(screen.getByRole('combobox'), 'check');
    expect(await screen.findByRole('option', { name: 'Checkout Revamp' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Dashboard' })).not.toBeInTheDocument();
  });

  it('runs the highlighted command with Enter and closes', async () => {
    const { user, onClose } = setup();
    await user.type(screen.getByRole('combobox'), 'projects{Enter}');
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const { user, onClose } = setup();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('offers project actions only inside a project', () => {
    setup({ projectId: '7' });
    expect(screen.getByRole('option', { name: /New task in this project/ })).toBeInTheDocument();
  });
});
