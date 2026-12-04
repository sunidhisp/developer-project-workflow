import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext';
import RegisterPage from './RegisterPage';

function renderPage(register = vi.fn()) {
  render(
    <AuthContext.Provider value={{ user: null, register }}>
      <MemoryRouter><RegisterPage /></MemoryRouter>
    </AuthContext.Provider>,
  );
  return register;
}

describe('RegisterPage validation', () => {
  it('blocks a weak password and an invalid username before calling the API', async () => {
    const register = renderPage();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/username/i), 'a!');
    await user.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/full name/i), 'Asha');
    await user.type(screen.getByLabelText(/^password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account|sign up|register/i }));
    expect(register).not.toHaveBeenCalled();
    expect(screen.getAllByText(/characters/i).length).toBeGreaterThan(0);
  });
});
