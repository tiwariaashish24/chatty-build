import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, UserPlus } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input.tsx';
import { Label } from '@/components/ui/label';

const Signup = () => {
  const [formData, setFormData] = useState({ fullName: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleChange = (event) => {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      const success = await signup(formData);
      if (success) navigate('/chat');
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
                <UserPlus className="size-4" aria-hidden="true" />
              </span>
              <span>Create your account</span>
            </CardTitle>
            <CardDescription className="text-base">
              A welcoming space for the people you care about.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="px-0">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Alex Morgan"
                value={formData.fullName}
                onChange={handleChange}
                required
              />
            </div>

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
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={6}
              />
              <p className="text-xs text-muted-foreground">Use at least 6 characters.</p>
            </div>

            <Button type="submit" size="lg" className="btn-gold-gradient w-full" disabled={loading}>
              {loading ? 'Creating account…' : 'Sign Up'}
              {!loading && <ArrowRight data-icon="inline-end" />}
            </Button>
          </form>

          <div className="auth-secure-note">
            <LockKeyhole size={14} aria-hidden="true" />
            <span>Your details are protected and never public</span>
          </div>

          <p className="auth-switch-copy">
            Already have an account?{' '}
            <Link to="/login" className="auth-text-link">Log in</Link>
          </p>
        </CardContent>
      </Card>

      <p className="auth-legal">By creating an account, you agree to keep conversations kind and respectful.</p>
    </>
  );
};

export default Signup;
