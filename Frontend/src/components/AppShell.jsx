import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { useSocket } from '@/hooks/use-socket';
import { useTheme } from '@/contexts/ThemeContext';
import { authService } from '@/services/auth.service';
import Avatar from '@/components/ui/Avatar';
import { Button } from '@/components/ui/button.tsx';
import {
  MessageSquare,
  Hash,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  MailWarning,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'chat', label: 'Messages', icon: MessageSquare, path: '/chat' },
      { id: 'rooms', label: 'Rooms', icon: Hash, path: '/rooms' },
      { id: 'friends', label: 'Contacts', icon: Users, path: '/friends' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { id: 'dashboard', label: 'Activity', icon: BarChart3, path: '/dashboard' },
      { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

const AppShell = ({ children }) => {
  const { user, logout } = useAuth();
  const { socket, onlineUsers = [] } = useSocket();
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const activeNav = ALL_NAV_ITEMS.find((item) => item.path === location.pathname);
  const isConnected = Boolean(socket?.connected);

  useEffect(() => {
    try {
      localStorage.setItem('sidebar-collapsed', String(isCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [isCollapsed]);

  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const handleResendVerification = async () => {
    setResendingVerification(true);
    try {
      const data = await authService.resendVerification();
      toast.success(data.message || 'Verification email sent!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send verification email');
    } finally {
      setResendingVerification(false);
    }
  };

  const showVerifyBanner = user?.isEmailVerified === false && !bannerDismissed;

  const renderSidebarContent = ({ collapsed = false, onItemClick }) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-sidebar-border ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            navigate('/chat');
            onItemClick?.();
          }}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
          aria-label="Go to messages"
          title="Chatty"
        >
          <div
            className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[#141414] shadow-sm light:text-white"
            style={{ background: 'var(--gold-gradient)' }}
          >
            <MessageSquare className="size-[18px]" strokeWidth={2.2} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[15px] font-semibold tracking-tight text-foreground">
                  Chatty
                </span>
                <span className="size-1.5 rounded-full bg-primary" />
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span
                  className={`size-1.5 rounded-full ${
                    isConnected ? 'bg-[#10B981]' : 'bg-text-subtle'
                  }`}
                />
                <span>
                  {isConnected ? `${Math.max(onlineUsers.length, 1)} online` : 'Workspace'}
                </span>
              </div>
            </div>
          )}
        </button>

        {!onItemClick && !collapsed && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setIsCollapsed(true)}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="text-text-subtle hover:bg-sidebar-accent hover:text-foreground"
          >
            <PanelLeftClose className="size-4" />
          </Button>
        )}

        {onItemClick && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onItemClick}
            aria-label="Close navigation menu"
            className="text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            <X className="size-4.5" />
          </Button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {!onItemClick && collapsed && (
        <div className="flex justify-center pt-3">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="text-text-subtle hover:bg-sidebar-accent hover:text-foreground"
          >
            <PanelLeftOpen className="size-4" />
          </Button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav
        aria-label="Primary"
        className={`flex-1 overflow-y-auto py-4 ${collapsed ? 'space-y-4 px-2' : 'space-y-6 px-3'}`}
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-medium tracking-wider text-text-subtle uppercase">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      navigate(item.path);
                      onItemClick?.();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={`group relative flex w-full items-center rounded-[10px] text-[13.5px] font-medium transition-colors duration-150 ${
                      collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
                    } ${
                      isActive
                        ? 'bg-[var(--gold-selected)] text-foreground'
                        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 bottom-2 left-0 w-[2.5px] rounded-r-full bg-primary"
                      />
                    )}
                    <Icon
                      className={`size-[18px] shrink-0 transition-colors duration-150 ${
                        isActive
                          ? 'text-primary'
                          : 'text-text-subtle group-hover:text-foreground'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Controls */}
      <div className={`shrink-0 space-y-2 border-t border-sidebar-border ${collapsed ? 'p-2' : 'p-3'}`}>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          className={`flex w-full items-center rounded-[10px] text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-sidebar-accent hover:text-foreground ${
            collapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
          }`}
        >
          {collapsed ? (
            resolvedTheme === 'dark' ? (
              <Moon className="size-4 text-primary" />
            ) : (
              <Sun className="size-4 text-primary" />
            )
          ) : (
            <>
              <span className="flex items-center gap-2.5">
                {resolvedTheme === 'dark' ? (
                  <Moon className="size-4 text-primary" />
                ) : (
                  <Sun className="size-4 text-primary" />
                )}
                <span>{resolvedTheme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
              </span>
              <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                Toggle
              </span>
            </>
          )}
        </button>

        {/* User Profile Card */}
        {collapsed ? (
          <div className="flex flex-col items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => navigate('/settings')}
              aria-label="Open profile settings"
              title={user?.fullName || 'Profile settings'}
              className="rounded-full transition-opacity hover:opacity-85"
            >
              <Avatar
                src={user?.profilePic}
                alt={user?.fullName || 'User'}
                size="sm"
                online
                ringClassName="ring-sidebar"
              />
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="text-text-subtle hover:bg-destructive/12 hover:text-destructive"
            >
              <LogOut className="size-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-[12px] border border-border/80 bg-secondary/50 p-2">
            <button
              type="button"
              onClick={() => {
                navigate('/settings');
                onItemClick?.();
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left transition-opacity hover:opacity-90"
              aria-label="Open profile settings"
            >
              <Avatar
                src={user?.profilePic}
                alt={user?.fullName || 'User'}
                size="md"
                online
                ringClassName="ring-sidebar"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold leading-tight text-foreground">
                  {user?.fullName || 'Account'}
                </p>
                <p className="truncate text-[11px] text-text-subtle">
                  {user?.email || ''}
                </p>
              </div>
              <ChevronRight className="size-3.5 shrink-0 text-text-subtle" />
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="shrink-0 text-text-subtle hover:bg-destructive/12 hover:text-destructive"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      {/* Desktop / Tablet Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out md:flex ${
          isCollapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        {renderSidebarContent({ collapsed: isCollapsed })}
      </aside>

      {/* Mobile Top Header */}
      <header className="fixed top-0 right-0 left-0 z-40 flex h-14 items-center justify-between border-b border-sidebar-border bg-sidebar px-3 md:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            <Menu className="size-5" />
          </Button>
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="grid size-7 shrink-0 place-items-center rounded-lg text-[#141414] light:text-white"
              style={{ background: 'var(--gold-gradient)' }}
            >
              <MessageSquare className="size-3.5" strokeWidth={2.2} />
            </div>
            <span className="truncate text-sm font-semibold text-foreground">
              {activeNav?.label || 'Chatty'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
            className="text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            {resolvedTheme === 'dark' ? (
              <Moon className="size-4 text-primary" />
            ) : (
              <Sun className="size-4 text-primary" />
            )}
          </Button>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            aria-label="Open profile settings"
            className="rounded-full"
          >
            <Avatar
              src={user?.profilePic}
              alt={user?.fullName || 'User'}
              size="sm"
              online
              ringClassName="ring-sidebar"
            />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/65 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="h-full w-[268px] max-w-[84vw] border-r border-sidebar-border bg-sidebar shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {renderSidebarContent({
              collapsed: false,
              onItemClick: () => setIsMobileMenuOpen(false),
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pt-14 md:pt-0">
        {showVerifyBanner && (
          <div
            role="status"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--gold-border)] bg-[var(--gold-selected)] px-4 py-2 text-xs text-foreground"
          >
            <div className="flex min-w-0 items-center gap-2">
              <MailWarning className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">
                Please verify your email address ({user?.email}) to secure your account.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendingVerification}
                className="font-semibold text-primary hover:underline disabled:opacity-60"
              >
                {resendingVerification ? 'Sending…' : 'Resend link'}
              </button>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss verification notice"
                className="rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</div>
      </main>
    </div>
  );
};

export default AppShell;
