import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, MessageSquare, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import FooterWordmark from '@/components/FooterWordmark';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const INFO_CONTENT = {
  privacy: {
    title: 'Privacy & Security',
    description: 'How Chatty keeps your account and conversations protected.',
    body: 'Sessions use HTTP-only, SameSite Strict cookies, passwords are salted and hashed with bcrypt, and verification and password-reset tokens are stored strictly as SHA-256 hashes with expiration windows.',
  },
  terms: {
    title: 'Terms of Use',
    description: 'Simple guidelines for using Chatty.',
    body: 'By creating an account or signing in, you agree to keep conversations respectful, avoid unauthorized access attempts, and safeguard your login credentials.',
  },
  support: {
    title: 'Support & Account Help',
    description: 'Quick ways to regain access or get help.',
    body: 'Forgot your password? Use the password reset flow from the login screen to receive a single-use 1-hour reset link. Verify your email address from the banner or Settings once signed in.',
  },
};

const AuthFooter = () => {
  const { resolvedTheme, setTheme } = useTheme();
  const [infoKey, setInfoKey] = useState(null);

  const activeInfo = infoKey ? INFO_CONTENT[infoKey] : null;

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const linkClass =
    'text-[13px] text-muted-foreground transition-colors duration-150 hover:text-primary focus-visible:text-primary';

  return (
    <footer className="w-full overflow-x-clip border-t border-border bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col justify-between px-6 pt-10 pb-4 sm:px-8 md:min-h-[380px] md:pt-12 md:pb-5">
        {/* Upper row: Brand left, minimal navigation columns right */}
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between md:gap-12">
          {/* Left: Brand, description, copyright */}
          <div className="max-w-xs space-y-3">
            <Link
              to="/login"
              onClick={scrollToTop}
              className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
              aria-label="Chatty home"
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
              Thoughtful real-time conversations, rooms, and calls built for calm clarity.
            </p>

            <p className="text-[12px] text-text-subtle">
              © {new Date().getFullYear()} Chatty. All rights reserved.
            </p>
          </div>

          {/* Right: 3 minimal navigation columns (valid routes & interactive dialogs/actions) */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 sm:gap-12">
            <nav aria-label="Product" className="space-y-3">
              <h3 className="text-[12px] font-semibold tracking-wider text-foreground uppercase">
                Product
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <Link to="/login" onClick={scrollToTop} className={linkClass}>
                    Log in
                  </Link>
                </li>
                <li>
                  <Link to="/signup" onClick={scrollToTop} className={linkClass}>
                    Sign up
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className={linkClass}>
                    Reset password
                  </Link>
                </li>
              </ul>
            </nav>

            <nav aria-label="Legal" className="space-y-3">
              <h3 className="text-[12px] font-semibold tracking-wider text-foreground uppercase">
                Legal
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoKey('privacy')}
                    className={linkClass}
                  >
                    Privacy &amp; Security
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoKey('terms')}
                    className={linkClass}
                  >
                    Terms of Use
                  </button>
                </li>
              </ul>
            </nav>

            <div className="space-y-3">
              <h3 className="text-[12px] font-semibold tracking-wider text-foreground uppercase">
                Support
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoKey('support')}
                    className={linkClass}
                  >
                    Account help
                  </button>
                </li>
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

        {/* Lower centered oversized CHATTY wordmark */}
        <div className="mt-8 flex justify-center sm:mt-10">
          <FooterWordmark
            bare
            showMeta={false}
            spotlightVariant="champagne-pink"
            className="w-full max-w-5xl"
          />
        </div>
      </div>

      <Dialog open={Boolean(activeInfo)} onOpenChange={(open) => !open && setInfoKey(null)}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{activeInfo?.title}</DialogTitle>
            <DialogDescription>{activeInfo?.description}</DialogDescription>
          </DialogHeader>
          <p className="text-sm leading-relaxed text-muted-foreground">{activeInfo?.body}</p>
        </DialogContent>
      </Dialog>
    </footer>
  );
};

export default AuthFooter;
