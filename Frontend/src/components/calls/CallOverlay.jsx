import { useEffect, useRef } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Users } from 'lucide-react';
import { useCall } from '@/hooks/use-call';
import { useAuth } from '@/hooks/use-auth';
import Avatar from '@/components/ui/Avatar';

const formatDuration = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const VideoTile = ({ stream, name, profilePic, isLocal, isAudioOnly, muted }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const showVideo = stream && !isAudioOnly;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[14px] border border-border bg-card">
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || muted}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-sidebar">
          <Avatar src={profilePic} alt={name} size="xl" />
          <span className="text-sm font-medium text-foreground">{name}</span>
        </div>
      )}
      <span className="absolute bottom-2.5 left-2.5 rounded-[7px] border border-white/10 bg-black/60 px-2.5 py-0.5 text-xs text-[#F5F5F5]">
        {name}
        {isLocal ? ' (You)' : ''}
      </span>
    </div>
  );
};

const IncomingCallCard = ({ incoming, onAccept, onDecline }) => {
  const isGroup = incoming.mode === 'group';
  const callerName = incoming.from?.fullName || 'Someone';
  const roomName = incoming.room?.name;

  const callKind = incoming.callType === 'video' ? 'video' : 'voice';
  const subtitle = isGroup
    ? `${callKind === 'video' ? 'Video' : 'Voice'} group call${roomName ? ` in #${roomName}` : ''}`
    : `Incoming ${callKind} call`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
      <div className="animate-soft-rise w-full max-w-sm rounded-[20px] border border-[var(--gold-border)] bg-card p-8 text-center shadow-2xl">
        <div className="relative mx-auto mb-5 w-fit">
          <Avatar
            src={incoming.from?.profilePic}
            alt={callerName}
            size="xl"
            className="ring-2 ring-primary/40"
          />
          <span
            className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full text-[#141414]"
            style={{ background: 'var(--gold-gradient)' }}
          >
            {isGroup ? (
              <Users className="size-4" />
            ) : incoming.callType === 'video' ? (
              <Video className="size-4" />
            ) : (
              <Phone className="size-4" />
            )}
          </span>
        </div>

        <h2 className="text-[18px] font-semibold text-foreground">
          {isGroup ? `${callerName} started a group call` : callerName}
        </h2>
        <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p>

        <div className="mt-7 flex items-center justify-center gap-5">
          <button
            type="button"
            onClick={onDecline}
            aria-label="Decline call"
            className="grid size-14 place-items-center rounded-full bg-destructive text-white shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95"
          >
            <PhoneOff className="size-6" />
          </button>
          <button
            type="button"
            onClick={onAccept}
            aria-label={isGroup ? 'Join call' : 'Accept call'}
            className="grid size-14 place-items-center rounded-full bg-[#10B981] text-white shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95"
          >
            {isGroup ? (
              <Users className="size-6" />
            ) : incoming.callType === 'video' ? (
              <Video className="size-6" />
            ) : (
              <Phone className="size-6" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

const ActiveCallWindow = ({ call, onEnd }) => {
  const {
    localStream,
    remoteStreams,
    isMuted,
    isCameraOff,
    duration,
    toggleMute,
    toggleCamera,
  } = useCall();
  const { user } = useAuth();

  const isAudioOnly = call.callType === 'audio';
  const statusLabel =
    call.status === 'outgoing'
      ? `Calling ${call.peerUser?.fullName || ''}…`
      : call.status === 'connecting'
        ? 'Connecting…'
        : call.status === 'active'
          ? formatDuration(duration)
          : '';

  const title =
    call.mode === 'group' ? call.room?.name || 'Group call' : call.peerUser?.fullName || 'Call';

  const participantCount = 1 + (call.participants?.length || 0);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-background">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-sidebar px-6">
        <div className="flex items-center gap-3">
          {call.mode === 'group' ? (
            <div className="grid size-10 place-items-center rounded-full border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
              <Users className="size-5" />
            </div>
          ) : (
            <Avatar src={call.peerUser?.profilePic} alt={call.peerUser?.fullName} size="md" />
          )}
          <div>
            <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
            <p className="text-[12px] text-muted-foreground">
              {statusLabel}
              {call.mode === 'group' && call.status === 'active'
                ? ` · ${participantCount} in call`
                : ''}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-muted-foreground">
          {call.callType === 'video' ? 'Video call' : 'Voice call'}
        </span>
      </div>

      {/* Video grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div
          className={`mx-auto grid h-full max-w-6xl gap-4 ${
            call.mode === 'group' && (call.participants?.length || 0) > 2
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          <VideoTile
            stream={localStream}
            name={user?.fullName || 'You'}
            profilePic={user?.profilePic}
            isLocal
            isAudioOnly={isAudioOnly || isCameraOff}
          />

          {(call.participants || []).map((participant) => (
            <VideoTile
              key={participant.userId}
              stream={remoteStreams[participant.userId]}
              name={participant.user?.fullName || 'Participant'}
              profilePic={participant.user?.profilePic}
              isAudioOnly={isAudioOnly}
            />
          ))}

          {call.mode === 'group' &&
            Object.keys(remoteStreams)
              .filter((id) => !(call.participants || []).some((p) => p.userId === id))
              .map((id) => (
                <VideoTile key={id} stream={remoteStreams[id]} name="Participant" isAudioOnly={isAudioOnly} />
              ))}
        </div>

        {call.mode === 'group' &&
          call.status === 'active' &&
          (call.participants?.length || 0) === 0 && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              You&apos;re the only one in this call — invite others from the room.
            </p>
          )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 border-t border-border bg-sidebar px-6 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? 'Unmute' : 'Mute'}
          title={isMuted ? 'Unmute' : 'Mute'}
          className={`grid size-12 place-items-center rounded-full border transition-colors duration-150 ${
            isMuted
              ? 'border-destructive bg-destructive text-white'
              : 'border-border bg-surface-elevated text-foreground hover:bg-accent'
          }`}
        >
          {isMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
        </button>

        {call.callType === 'video' && (
          <button
            type="button"
            onClick={toggleCamera}
            aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
            title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
            className={`grid size-12 place-items-center rounded-full border transition-colors duration-150 ${
              isCameraOff
                ? 'border-destructive bg-destructive text-white'
                : 'border-border bg-surface-elevated text-foreground hover:bg-accent'
            }`}
          >
            {isCameraOff ? <VideoOff className="size-5" /> : <Video className="size-5" />}
          </button>
        )}

        <button
          type="button"
          onClick={onEnd}
          aria-label="End call"
          title="End call"
          className="grid size-14 place-items-center rounded-full bg-destructive text-white shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95"
        >
          <PhoneOff className="size-6" />
        </button>
      </div>
    </div>
  );
};

const CallOverlay = () => {
  const { call, incomingCall, acceptCall, declineCall, endCall } = useCall();

  return (
    <>
      {incomingCall && !call && (
        <IncomingCallCard incoming={incomingCall} onAccept={acceptCall} onDecline={declineCall} />
      )}
      {call && <ActiveCallWindow call={call} onEnd={endCall} />}
    </>
  );
};

export default CallOverlay;
