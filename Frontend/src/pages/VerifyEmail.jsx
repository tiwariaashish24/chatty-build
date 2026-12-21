import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Loader2, Mail, MessageSquare, XCircle } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useAuth } from '@/hooks/use-auth';
import ChatWaveBackground from '@/components/ChatWaveBackground';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.tsx';

const VerifyEmail = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('Verifying your email address...');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      return undefined;
    }

    authService
      .verifyEmail(token)
      .then((data) => {
        if (!active) return;
        setStatus('success');
        setMessage(data.message || 'Your email address has been verified.');
        if (data.user) {
          updateUser(data.user);
        }
      })
      .catch((error) => {
        if (!active) return;
        setStatus('error');
        setMessage(
          error.response?.data?.message || 'This verification link is invalid or has expired.',
        );
      });

    return () => {
      active = false;
    };
    // Only re-verify when the route token changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleResend = async () => {
    setResending(true);
    try {
      const data = await authService.resendVerification();
      toast.success(data.message || 'Verification email sent!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send verification email');
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background p-4">
      <ChatWaveBackground />

      <Link
        to={user ? '/chat' : '/login'}
        className="relative z-10 mb-6 inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
        aria-label="Chatty home"
      >
        <span
          className="grid size-9 place-items-center rounded-[10px] text-[#141414] light:text-white"
          style={{ background: 'var(--gold-gradient)' }}
        >
          <MessageSquare className="size-[18px]" strokeWidth={2.2} />
        </span>
        <span className="text-lg font-semibold tracking-tight text-foreground">
          Chatty<span className="text-primary">.</span>
        </span>
      </Link>

      <Card className="animate-soft-rise relative z-10 w-full max-w-md rounded-[16px] border-border bg-card shadow-2xl">
        <CardHeader className="space-y-2 text-center">
          <div
            className={`mx-auto mb-1 grid size-14 place-items-center rounded-[16px] border ${
              status === 'success'
                ? 'border-emerald-500/25 bg-emerald-500/12 text-[#10B981]'
                : status === 'error'
                  ? 'border-destructive/25 bg-destructive/12 text-destructive'
                  : 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
            }`}
          >
            {status === 'verifying' && <Loader2 className="size-6 animate-spin" />}
            {status === 'success' && <CheckCircle2 className="size-7" />}
            {status === 'error' && <XCircle className="size-7" />}
          </div>
          <CardTitle className="text-[22px] font-semibold text-foreground">
            {status === 'verifying'
              ? 'Verifying email'
              : status === 'success'
                ? 'Email verified!'
                : 'Verification failed'}
          </CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {status === 'success' && (
            <button
              type="button"
              onClick={() => navigate(user ? '/chat' : '/login', { replace: true })}
              className="btn-gold-gradient flex h-11 w-full items-center justify-center gap-2 rounded-[10px] text-[14px] font-semibold"
            >
              {user ? 'Go to Messages' : 'Log in to Chatty'}
            </button>
          )}

          {status === 'error' && (
            <>
              {user && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="btn-gold-gradient flex h-11 w-full items-center justify-center gap-2 rounded-[10px] text-[14px] font-semibold"
                >
                  {resending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Sending link...
                    </>
                  ) : (
                    <>
                      <Mail className="size-4" />
                      Resend verification email
                    </>
                  )}
                </button>
              )}
              <Button
                variant="outline"
                onClick={() => navigate(user ? '/settings' : '/login', { replace: true })}
                className="w-full rounded-[10px]"
              >
                {user ? 'Go to Settings' : 'Back to log in'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
};

export default VerifyEmail;
