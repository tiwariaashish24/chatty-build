import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/contexts/AuthContext';
import { SocketProvider } from '@/contexts/SocketContext';
import { CallProvider } from '@/contexts/CallContext';
import CallOverlay from '@/components/calls/CallOverlay';
import { ThemeProvider } from '@/contexts/ThemeContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/hooks/use-auth';
import AppShell from '@/components/AppShell';
import Chat from '@/pages/Chat';
import Login from '@/pages/Login';
import Rooms from '@/pages/Rooms';
import Signup from '@/pages/Signup';
import Friends from '@/pages/Friends';
import Dashboard from '@/pages/Dashboard';
import Settings from '@/pages/Settings';
import Invite from '@/pages/Invite';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import VerifyEmail from '@/pages/VerifyEmail';
import './App.css';

const LoadingScreen = () => (
  <div className="route-loading" role="status" aria-label="Loading">
    <span className="route-loading-spinner" />
  </div>
);

const HomeRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return <Navigate to={user ? '/chat' : '/login'} replace />;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/chat" replace />;

  return children;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomeRedirect />} />
    <Route
      path="/login"
      element={
        <PublicRoute>
          <Login />
        </PublicRoute>
      }
    />
    <Route
      path="/signup"
      element={
        <PublicRoute>
          <Signup />
        </PublicRoute>
      }
    />
    <Route
      path="/forgot-password"
      element={
        <PublicRoute>
          <ForgotPassword />
        </PublicRoute>
      }
    />
    <Route path="/reset-password/:token" element={<ResetPassword />} />
    <Route path="/verify-email/:token" element={<VerifyEmail />} />
    <Route
      path="/chat"
      element={
        <ProtectedRoute>
          <AppShell currentPage="chat">
            <Chat />
          </AppShell>
        </ProtectedRoute>
      }
    />
    <Route
      path="/rooms"
      element={
        <ProtectedRoute>
          <AppShell currentPage="rooms">
            <Rooms />
          </AppShell>
        </ProtectedRoute>
      }
    />
    <Route
      path="/friends"
      element={
        <ProtectedRoute>
          <AppShell currentPage="friends">
            <Friends />
          </AppShell>
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard"
      element={
        <ProtectedRoute>
          <AppShell currentPage="dashboard">
            <Dashboard />
          </AppShell>
        </ProtectedRoute>
      }
    />
    <Route
      path="/settings"
      element={
        <ProtectedRoute>
          <AppShell currentPage="settings">
            <Settings />
          </AppShell>
        </ProtectedRoute>
      }
    />
    <Route path="/invite/:inviteCode" element={<Invite />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

const App = () => (
  <BrowserRouter>
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <CallProvider>
            <AppRoutes />
            <CallOverlay />
          </CallProvider>
          <Toaster
            position="top-center"
            toastOptions={{ style: { pointerEvents: 'none' } }}
          />
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  </BrowserRouter>
);

export default App;
