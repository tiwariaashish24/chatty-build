import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, MessageSquare, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import FooterWordmark from '@/components/FooterWordmark';

const AppFooter = ({ className = '' }) => {
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const scrollToTop = (event) => {
    const scrollContainer = event.currentTarget.closest('.overflow-y-auto');
    if (scrollContainer) {
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const linkClass =
    'text-[13px] text-muted-foreground transition-colors duration-150 hover:text-primary focus-visible:text-primary';

  return (
    <footer className={`w-full overflow-hidden border-t border-border/70 pt-12 pb-2 sm:pt-16 ${className}`}>
      {/* Upper minimal row: brand info left, 3 navigation columns right */}
      <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between lg:gap-16">
        {/* Brand Block */}
        <div className="max-w-xs space-y-3.5">
          <Link
            to="/chat"
            className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
            aria-label="Chatty messages"
          >
            <span
              className="grid size-8 shrink-0 place-items-center rounded-[9px] text-[#141414] light:text-white"
              style={{ background: 'var(--gold-gradient)' }}
            >
              <MessageSquare className="size-4" strokeWidth={2.2} />
            </span>
            <span className="text-[16px] font-semibold tracking-tight text-foreground">
              Chatty<span className="text-primary">.</span>
            </span>
          </Link>

          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Real-time direct messages, rooms, and calls built for calm, focused conversations.
          </p>

          <p className="text-[12px] text-text-subtle">
            © {new Date().getFullYear()} Chatty. All rights reserved.
          </p>
        </div>

        {/* 3 Minimal Navigation Columns (all valid, functional routes & actions) */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 sm:gap-12">
          <nav aria-label="Product" className="space-y-3">
            <h3 className="text-[12px] font-semibold tracking-wider text-foreground uppercase">
              Product
            </h3>
            <ul className="space-y-2.5">
              <li>
                <Link to="/chat" className={linkClass}>
                  Messages
                </Link>
              </li>
              <li>
                <Link to="/rooms" className={linkClass}>
                  Rooms
                </Link>
              </li>
              <li>
                <Link to="/friends" className={linkClass}>
                  Contacts
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Workspace" className="space-y-3">
            <h3 className="text-[12px] font-semibold tracking-wider text-foreground uppercase">
              Workspace
            </h3>
            <ul className="space-y-2.5">
              <li>
                <Link to="/dashboard" className={linkClass}>
                  Activity
                </Link>
              </li>
              <li>
                <Link to="/settings" className={linkClass}>
                  Settings
                </Link>
              </li>
              <li>
                <Link to="/friends" className={linkClass}>
                  Invite friends
                </Link>
              </li>
            </ul>
          </nav>

          <div className="space-y-3">
            <h3 className="text-[12px] font-semibold tracking-wider text-foreground uppercase">
              Preferences
            </h3>
            <ul className="space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className={`${linkClass} inline-flex items-center gap-1.5`}
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun className="size-3.5" />
                  ) : (
                    <Moon className="size-3.5" />
                  )}
                  <span>{resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/chat')}
                  className={linkClass}
                >
                  Quick search (Ctrl+K)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={scrollToTop}
                  className={`${linkClass} inline-flex items-center gap-1.5`}
                >
                  <ArrowUp className="size-3.5" />
                  <span>Back to top</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Generous whitespace before oversized centered CHATTY wordmark */}
      <div className="mt-14 flex justify-center sm:mt-20">
        <FooterWordmark bare showMeta={false} className="max-w-full" />
      </div>
    </footer>
  );
};

export default AppFooter;
