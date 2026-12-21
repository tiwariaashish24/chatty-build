import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { userService } from '@/services/user.service';
import ChatWaveBackground from '@/components/ChatWaveBackground';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.tsx';
import { UserPlus, Check, MessageSquare, Loader2 } from 'lucide-react';

const Invite = () => {
  const { inviteCode } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [inviterName, setInviterName] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const handleAcceptInvite = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const data = await userService.acceptInvite(inviteCode);
      setInviterName(data.inviter);
      setAccepted(true);
      toast.success('Friend added successfully!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to accept invite');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Redirecting to sign in...
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background p-4">
      <ChatWaveBackground />

      <div className="relative z-10 mb-6 flex items-center gap-2.5">
        <div
          className="grid size-9 place-items-center rounded-[10px] text-[#141414] light:text-white"
          style={{ background: 'var(--gold-gradient)' }}
        >
          <MessageSquare className="size-[18px]" strokeWidth={2.2} />
        </div>
        <span className="text-lg font-semibold tracking-tight text-foreground">
          Chatty<span className="text-primary">.</span>
        </span>
      </div>

      <Card className="animate-soft-rise relative z-10 w-full max-w-md rounded-[16px] border-border bg-card shadow-2xl">
        <CardHeader className="text-center">
          <div
            className={`mx-auto mb-3 grid size-14 place-items-center rounded-[16px] border ${
              accepted
                ? 'border-emerald-500/25 bg-emerald-500/12 text-[#10B981]'
                : 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
            }`}
          >
            {accepted ? <Check className="size-7" /> : <UserPlus className="size-7" />}
          </div>
          <CardTitle className="text-[20px] font-semibold text-foreground">
            {accepted ? 'Invite accepted!' : 'You have been invited'}
          </CardTitle>
          <CardDescription>
            {accepted
              ? `You are now connected with ${inviterName}.`
              : 'Accept this invitation to add them to your contacts and start chatting.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!accepted ? (
            <>
              <button
                type="button"
                onClick={handleAcceptInvite}
                disabled={loading}
                className="btn-gold-gradient flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-semibold"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Accepting...
                  </>
                ) : (
                  'Accept invite'
                )}
              </button>
              <Button
                variant="ghost"
                onClick={() => navigate('/chat')}
                className="w-full rounded-[10px] text-muted-foreground"
              >
                Cancel
              </Button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="btn-gold-gradient flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-semibold"
            >
              <MessageSquare className="size-4" />
              Go to Messages
            </button>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Invite;
