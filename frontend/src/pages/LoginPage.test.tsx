import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/auth-context';
import { ServicesProvider } from '../context/services-context';
import { ADMIN_USER, createFakeServices, REGULAR_USER } from '../test/fakes';

function renderApp(initialEntries: string[], bundle = createFakeServices()) {
  render(
    <ServicesProvider value={bundle.services}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </ServicesProvider>,
  );
  return bundle;
}

describe('LoginPage and AuthProvider', () => {
  it('[happy path] logs in a valid admin, stores only JWT, and navigates to overview', async () => {
    const user = userEvent.setup();
    const bundle = renderApp(['/login']);

    await user.type(screen.getByLabelText(/username/i), 'admin');
    await user.type(screen.getByLabelText(/password/i), 'admin12345');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /overview/i })).toBeInTheDocument();
    });

    expect(bundle.services.authApi.login).toHaveBeenCalledWith({
      username: 'admin',
      password: 'admin12345',
    });
    expect(bundle.services.tokenStorage.getToken()).toBe('fake-jwt-token');
    expect(screen.getByText('admin')).toBeInTheDocument();
  });

  it('[unhappy path] shows validation messages for empty fields without calling login', async () => {
    const user = userEvent.setup();
    const bundle = renderApp(['/login']);

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Please enter your username.')).toBeInTheDocument();
    expect(screen.getByText('Please enter your password.')).toBeInTheDocument();
    expect(bundle.services.authApi.login).not.toHaveBeenCalled();
  });

  it('[unhappy path] displays inline error alert when credentials are invalid', async () => {
    const user = userEvent.setup();
    const bundle = createFakeServices({
      authApi: {
        login: vi.fn(async () => {
          throw new Error('Invalid username or password');
        }),
      },
    });
    renderApp(['/login'], bundle);

    await user.type(screen.getByLabelText(/username/i), 'admin');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Invalid username or password');
    expect(bundle.services.tokenStorage.getToken()).toBeNull();
  });

  it('[unhappy path] blocks non-admin user with 403 screen and allows Sign Out', async () => {
    const user = userEvent.setup();
    const bundle = createFakeServices({
      authApi: {
        login: vi.fn(async () => ({ token: 'user-jwt', user: REGULAR_USER })),
      },
    });
    renderApp(['/login'], bundle);

    await user.type(screen.getByLabelText(/username/i), 'alice');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/403 - Access Forbidden/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
    expect(bundle.services.tokenStorage.getToken()).toBeNull();
  });

  it('[happy path] restores authenticated admin session via GET /auth/me on mount', async () => {
    const bundle = createFakeServices({
      initialToken: 'persisted-jwt',
      authApi: {
        getMe: vi.fn(async () => ADMIN_USER),
      },
    });
    renderApp(['/'], bundle);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /overview/i })).toBeInTheDocument();
    });
    expect(bundle.services.authApi.getMe).toHaveBeenCalledTimes(1);
  });

  it('[unhappy path] clears expired token and redirects to /login when GET /auth/me fails', async () => {
    const bundle = createFakeServices({
      initialToken: 'expired-jwt',
      authApi: {
        getMe: vi.fn(async () => {
          throw new Error('Unauthorized');
        }),
      },
    });
    renderApp(['/'], bundle);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
    expect(bundle.services.tokenStorage.getToken()).toBeNull();
  });

  it('[happy path] clears token and redirects to /login when clicking Sign Out in header', async () => {
    const user = userEvent.setup();
    const bundle = createFakeServices({ initialToken: 'valid-jwt' });
    renderApp(['/'], bundle);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /overview/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
    expect(bundle.services.tokenStorage.getToken()).toBeNull();
  });

  it('[unhappy path] redirects to /login when 401 unauthorized handler fires', async () => {
    const bundle = createFakeServices({ initialToken: 'valid-jwt' });
    renderApp(['/'], bundle);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /overview/i })).toBeInTheDocument();
    });

    act(() => {
      bundle.triggerUnauthorized();
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
    expect(bundle.services.tokenStorage.getToken()).toBeNull();
  });
});
