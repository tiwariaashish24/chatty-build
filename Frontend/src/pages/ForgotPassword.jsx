import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Mail, MessageSquare, CheckCircle2, Loader2 } from 'lucide-react';
import { authService } from '@/services/auth.service';
import ChatWaveBackground from '@/components/ChatWaveBackground';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Label } from '@/components/ui/label.tsx';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim() || submitting) return;

    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setSubmitted(true);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not process request');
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
              submitted
                ? 'border-emerald-500/25 bg-emerald-500/12 text-[#10B981]'
                : 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
            }`}
          >
            {submitted ? <CheckCircle2 className="size-6" /> : <Mail className="size-5" />}
          </div>
          <CardTitle className="text-[22px] font-semibold text-foreground">
            {submitted ? 'Check your email' : 'Forgot your password?'}
          </CardTitle>
          <CardDescription>
            {submitted
              ? 'If an account exists for that email address, we sent a password reset link. It expires in 1 hour.'
              : "Enter your account email and we'll send you a secure link to reset your password."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-email">Email address</Label>
                <Input
                  id="reset-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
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
                    Sending link...
                  </>
                ) : (
                  'Send reset link'
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="rounded-[10px] border border-border bg-surface-elevated p-3 text-center text-xs text-muted-foreground">
                Didn&apos;t see it? Check your spam folder or try again in a few minutes.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="h-10 w-full rounded-[10px] border border-border bg-transparent text-[13px] font-medium text-foreground transition-colors hover:bg-accent"
              >
                Try another email
              </button>
            </div>
          )}

          <div className="border-t border-border pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
            >
              <ArrowLeft className="size-3.5" />
              Back to log in
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default ForgotPassword;
