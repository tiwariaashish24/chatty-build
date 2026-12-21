import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/contexts/ThemeContext';
import { userService } from '@/services/user.service';
import { authService } from '@/services/auth.service';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import AppFooter from '@/components/AppFooter';
import { Button } from '@/components/ui/button.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.tsx';
import { Textarea } from '@/components/ui/textarea.tsx';
import { Label } from '@/components/ui/label.tsx';
import {
  Camera,
  Save,
  LogOut,
  Copy,
  Check,
  Sun,
  Moon,
  Monitor,
  Link2,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';

const THEME_OPTIONS = [
  { id: 'dark', label: 'Dark', description: 'Charcoal & champagne gold', icon: Moon },
  { id: 'light', label: 'Light', description: 'Warm off-white & muted gold', icon: Sun },
  { id: 'system', label: 'System', description: 'Match OS appearance', icon: Monitor },
];

const Settings = () => {
  const { user, logout, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    username: user?.username || '',
    bio: user?.bio || '',
    profilePic: user?.profilePic || '',
    chatBackground: user?.chatBackground || '',
  });

  useEffect(() => {
    const loadInviteCode = async () => {
      try {
        const data = await userService.generateInviteCode();
        if (data?.inviteCode) setInviteCode(data.inviteCode);
      } catch (error) {
        console.error('Failed to load invite code:', error);
      }
    };
    loadInviteCode();
  }, []);

  const isDirty =
    formData.fullName !== (user?.fullName || '') ||
    formData.username !== (user?.username || '') ||
    formData.bio !== (user?.bio || '') ||
    formData.profilePic !== (user?.profilePic || '') ||
    formData.chatBackground !== (user?.chatBackground || '');

  const handleCopyInviteLink = async () => {
    if (!inviteCode) return;
    const inviteLink = `${window.location.origin}/invite/${inviteCode}`;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      toast.success('Invite link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy invite link');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const updatedUser = await userService.updateProfile(formData);
      updateUser(updatedUser);
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleResendVerification = async () => {
    setResendingVerify(true);
    try {
      const data = await authService.resendVerification();
      toast.success(data.message || 'Verification email sent!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send verification email');
    } finally {
      setResendingVerify(false);
    }
  };

  const readImageAsDataUrl = (file, field) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({ ...prev, [field]: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-4xl space-y-6 p-5 sm:p-8">
        {/* Page Header */}
        <header className="animate-soft-rise">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Personalize your profile, workspace theme, and invite preferences.
          </p>
        </header>

        {/* Profile Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border/70 pb-5">
            <CardTitle className="text-base font-semibold text-foreground">Profile</CardTitle>
            <CardDescription>How you appear to friends and room members</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Avatar Row */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
                <div className="relative w-fit">
                  <Avatar
                    src={formData.profilePic}
                    alt={formData.fullName || user?.fullName || 'User'}
                    size="xl"
                    className="size-20"
                  />
                  <label
                    htmlFor="profile-pic"
                    title="Upload profile photo"
                    className="btn-gold-gradient absolute right-0 bottom-0 grid size-7 cursor-pointer place-items-center rounded-full border-2 border-card"
                  >
                    <Camera className="size-3.5" />
                  </label>
                  <input
                    id="profile-pic"
                    type="file"
                    accept="image/*"
                    onChange={(e) => readImageAsDataUrl(e.target.files?.[0], 'profilePic')}
                    className="hidden"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold text-foreground">
                    {formData.fullName || user?.fullName || 'Your Name'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm text-muted-foreground">{user?.email || ''}</p>
                    <Badge variant={user?.isEmailVerified ? 'success' : 'gold'}>
                      {user?.isEmailVerified ? 'Verified' : 'Unverified'}
                    </Badge>
                    {!user?.isEmailVerified && (
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={resendingVerify}
                        className="text-xs font-medium text-primary hover:underline disabled:opacity-60"
                      >
                        {resendingVerify ? 'Sending…' : 'Resend link'}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground/80">
                    JPG, PNG, or GIF. Click the camera badge to change your photo.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input
                    id="fullName"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="rounded-xl bg-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="Choose a unique username"
                    className="rounded-xl bg-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="bio">Bio</Label>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formData.bio.length}/500
                  </span>
                </div>
                <Textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="Tell people a little about yourself..."
                  maxLength={500}
                  rows={3}
                  className="resize-none rounded-xl bg-input"
                />
              </div>

              {/* Chat Wallpaper */}
              <div className="space-y-2.5 border-t border-border/70 pt-5">
                <Label htmlFor="chat-background">Chat wallpaper</Label>
                <div className="flex flex-col gap-4 rounded-xl border border-border/70 bg-muted/30 p-4 sm:flex-row sm:items-center">
                  <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-background">
                    {formData.chatBackground ? (
                      <img
                        src={formData.chatBackground}
                        alt="Chat wallpaper preview"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center bg-surface-secondary text-text-subtle">
                        <ImageIcon className="size-5 opacity-60" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Customize the background texture shown behind your direct messages.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="chat-background"
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        <Camera className="size-3.5" />
                        Upload image
                      </label>
                      <input
                        id="chat-background"
                        type="file"
                        accept="image/*"
                        onChange={(e) => readImageAsDataUrl(e.target.files?.[0], 'chatBackground')}
                        className="hidden"
                      />
                      {formData.chatBackground && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => setFormData({ ...formData, chatBackground: '' })}
                          className="rounded-lg text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
                <p className="text-xs text-muted-foreground">
                  {isDirty ? 'You have unsaved changes.' : 'All changes are saved.'}
                </p>
                <Button
                  type="submit"
                  disabled={loading || !isDirty}
                  className="btn-gold-gradient rounded-[10px]"
                >
                  <Save className="size-4" />
                  {loading ? 'Saving...' : 'Save changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Appearance Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border/70 pb-5">
            <CardTitle className="text-base font-semibold text-foreground">Appearance</CardTitle>
            <CardDescription>Choose how Chatty looks across your workspace</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTheme(option.id)}
                    className={`flex flex-col items-start gap-2 rounded-[12px] border p-4 text-left transition-colors duration-150 ${
                      isSelected
                        ? 'border-[var(--gold-border)] bg-[var(--gold-selected)]'
                        : 'border-border bg-surface-elevated/50 hover:bg-accent'
                    }`}
                  >
                    <div
                      className={`grid size-8 place-items-center rounded-[8px] ${
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      <Icon className="size-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{option.label}</p>
                      <p className="text-xs text-muted-foreground">{option.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Invite Link Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border/70 pb-5">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Link2 className="size-4 text-primary" />
              Invite friends
            </CardTitle>
            <CardDescription>
              Share your unique link to add friends straight to your contacts list.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                value={inviteCode ? `${window.location.origin}/invite/${inviteCode}` : 'Generating link...'}
                readOnly
                aria-label="Personal invite link"
                className="flex-1 rounded-xl bg-input text-sm"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleCopyInviteLink}
                disabled={!inviteCode}
                className="shrink-0 rounded-xl"
              >
                {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
                {copied ? 'Copied' : 'Copy link'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Account / Sign Out */}
        <Card className="border-destructive/20 bg-card shadow-sm">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Sign out</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                End your current session on this device. You can sign back in anytime.
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              onClick={handleLogout}
              className="shrink-0 rounded-xl"
            >
              <LogOut className="size-4" />
              Sign out
            </Button>
          </CardContent>
        </Card>

        <AppFooter className="mt-10" />
      </div>
    </div>
  );
};

export default Settings;
