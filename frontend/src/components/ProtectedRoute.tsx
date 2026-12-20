import { Button, Result, Spin } from 'antd';
import { ReactNode } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth-context';

export interface ProtectedRouteProps {
  children?: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { status, isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  if (status === 'loading') {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        role="status"
        aria-label="Restoring session"
      >
        <Spin size="large" tip="Restoring session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    const handleSignOut = () => {
      logout();
      navigate('/login', { replace: true });
    };

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <Result
          status="403"
          title="403 - Access Forbidden"
          subTitle={`Signed in as "${user?.username ?? 'unknown'}" (role: ${user?.role ?? 'USER'}). An administrator account is required to view this dashboard.`}
          extra={
            <Button type="primary" onClick={handleSignOut} aria-label="Sign Out">
              Sign Out
            </Button>
          }
        />
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
