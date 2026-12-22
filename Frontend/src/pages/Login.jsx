import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, LogIn } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input.tsx';
import { Label } from '@/components/ui/label';

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleChange = (event) => {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      const success = await login(formData);
      if (success) {
        navigate(location.state?.from?.pathname || '/chat', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Card className="auth-card">
        <CardHeader className="space-y-2 px-0 pb-2">
          <div className="space-y-2">
            <CardTitle className="flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-foreground">
              <span className="grid size-8 shrink-0 place-items-center rounded-[9px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                <LogIn className="size-4" aria-hidden="true" />
              </span>
              <span>Welcome back</span>
            </CardTitle>
            <CardDescription className="text-base">
              Sign in to pick up where your conversations left off.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="px-0">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={6}
              />
            </div>

            <Button type="submit" size="lg" className="btn-gold-gradient w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Log In'}
              {!loading && <ArrowRight data-icon="inline-end" />}
            </Button>
          </form>

          <div className="auth-secure-note">
            <LockKeyhole size={14} aria-hidden="true" />
            <span>Your conversations stay private and secure</span>
          </div>

          <p className="auth-switch-copy">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="auth-text-link">Sign up</Link>
          </p>
        </CardContent>
      </Card>

      <p className="auth-legal">By continuing, you agree to keep conversations kind and respectful.</p>
    </>
  );
};

export default Login;
