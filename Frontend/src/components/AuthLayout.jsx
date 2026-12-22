import { Link, Outlet, useLocation } from 'react-router-dom';
import { Check, LogIn, MessageCircle, Sparkles, UserPlus } from 'lucide-react';
import AnimatedGridBackground from '@/components/AnimatedGridBackground';
import AuthFooter from '@/components/AuthFooter';

const AuthLayout = () => {
  const { pathname } = useLocation();
  const isWelcome = pathname === '/';
  const isSignup = pathname === '/signup';

  return (
    <div className="auth-page">
      {/* Section 1: Persistent animated grid stage + Welcome or Split Auth */}
      <div className={`auth-stage ${isWelcome ? 'is-welcome' : 'is-split'}`}>
        {/* Single persistent Canvas 2D grid — never remounts between /, /login, /signup */}
        <div className="auth-grid-layer" aria-hidden="true">
          <AnimatedGridBackground />
        </div>

        {/* Left / Welcome Area */}
        <div className="auth-showcase-pane">
          <div className="auth-showcase-inner">
            {/* Top Bar (logo left; Log In & Sign Up buttons right on Welcome) */}
            <header className="auth-topbar">
              <Link to="/" className="auth-brand auth-brand-gold" aria-label="Chatty home">
                <span className="auth-brand-icon">
                  <MessageCircle aria-hidden="true" />
                </span>
                <span>
                  chatty<span className="auth-brand-period">.</span>
                </span>
              </Link>

              {isWelcome && (
                <nav aria-label="Authentication" className="flex items-center gap-2.5">
                  <Link to="/login" className="auth-nav-outline">
                    <LogIn className="size-4" aria-hidden="true" />
                    <span>Log In</span>
                  </Link>
                  <Link to="/signup" className="auth-nav-primary">
                    <UserPlus className="size-4" aria-hidden="true" />
                    <span>Sign Up</span>
                  </Link>
                </nav>
              )}
            </header>

            {isWelcome ? (
              /* Centered Welcome Hero */
              <div className="auth-welcome-body animate-auth-in">
                <Outlet />
              </div>
            ) : (
              /* Split-Screen Left Branding Copy */
              <div key={isSignup ? 'signup-copy' : 'login-copy'} className="auth-split-copy animate-auth-in">
                <div className="auth-showcase-copy">
                  {isSignup && (
                    <span className="auth-eyebrow-gold">
                      <Sparkles size={14} aria-hidden="true" /> A little closer, every day
                    </span>
                  )}
                  <h2>
                    {isSignup ? (
                      <>
                        Make room
                        <br />
                        for good talks.
                      </>
                    ) : (
                      <>
                        Your people.
                        <br />
                        Your conversations.
                      </>
                    )}
                  </h2>
                  <p>
                    {isSignup
                      ? 'Bring your favorite people together in a space that feels like yours. The best conversations start here.'
                      : 'Thoughtful conversations, all in one place. Catch up with your people and pick up right where you left off.'}
                  </p>
                </div>

                <div className="auth-feature-list auth-feature-list-gold">
                  {isSignup ? (
                    <>
                      <div>
                        <span><Check size={14} aria-hidden="true" /></span> Create a space for your people
                      </div>
                      <div>
                        <span><Check size={14} aria-hidden="true" /></span> Share moments as they happen
                      </div>
                      <div>
                        <span><Check size={14} aria-hidden="true" /></span> Join the conversation in seconds
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <span><Check size={14} aria-hidden="true" /></span> Private, secure conversations
                      </div>
                      <div>
                        <span><Check size={14} aria-hidden="true" /></span> Spaces for every group
                      </div>
                      <div>
                        <span><Check size={14} aria-hidden="true" /></span> Stay close, wherever you are
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Charcoal Auth Form Panel (Login / Signup only) */}
        {!isWelcome && (
          <section className="auth-form-panel animate-auth-slide">
            <Link to="/" className="auth-brand auth-brand-gold auth-mobile-brand" aria-label="Chatty home">
              <span className="auth-brand-icon">
                <MessageCircle aria-hidden="true" />
              </span>
              <span>
                chatty<span className="auth-brand-period">.</span>
              </span>
            </Link>
            <div key={pathname} className="flex w-full flex-col items-center animate-auth-in">
              <Outlet />
            </div>
          </section>
        )}
      </div>

      {/* Section 2: Shared Compact Footer */}
      <AuthFooter />
    </div>
  );
};

export default AuthLayout;
