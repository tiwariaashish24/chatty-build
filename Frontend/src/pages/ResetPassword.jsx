import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, MessageSquare } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { useAuth } from '@/hooks/use-auth';
import ChatWaveBackground from '@/components/ChatWaveBackground';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Label } from '@/components/ui/label.tsx';

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { updateUser } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await authService.resetPassword(token || '', password);
      // Backend clears session cookie; sync client state
      updateUser(null);
      setCompleted(true);
      toast.success(data.message || 'Password reset successfully!');
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || 'This reset link is invalid or has expired.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background p-4">
      <ChatWaveBackground />

      <Link
        to="/login"
        className="relative z-10 mb-6 inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
        aria-label="Back to Chatty login"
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
            className={`mx-auto mb-1 grid size-12 place-items-center rounded-[14px] border ${
              completed
                ? 'border-emerald-500/25 bg-emerald-500/12 text-[#10B981]'
                : 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
            }`}
          >
            {completed ? <CheckCircle2 className="size-6" /> : <KeyRound className="size-5" />}
          </div>
          <CardTitle className="text-[22px] font-semibold text-foreground">
            {completed ? 'Password updated' : 'Set a new password'}
          </CardTitle>
          <CardDescription>
            {completed
              ? 'Your password has been changed and previous sessions were signed out.'
              : 'Choose a strong password with at least 6 characters.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {!completed ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
                >
                  {errorMessage}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={6}
                    className="rounded-[10px] bg-surface-elevated pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-text-subtle hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  minLength={6}
                  className="rounded-[10px] bg-surface-elevated"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-gold-gradient flex h-11 w-full items-center justify-center gap-2 rounded-[10px] text-[14px] font-semibold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  'Reset password'
                )}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="btn-gold-gradient flex h-11 w-full items-center justify-center gap-2 rounded-[10px] text-[14px] font-semibold"
            >
              Continue to log in
            </button>
          )}

          {!completed && (
            <div className="border-t border-border pt-4 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
              >
                <ArrowLeft className="size-3.5" />
                Back to log in
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
};

export default ResetPassword;
