import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  Video,
  Square,
  Trash2,
  Send,
  RotateCcw,
  Loader2,
  X,
} from 'lucide-react';

const pickMimeType = (mode) => {
  const candidates =
    mode === 'video'
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
      : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/x-m4a', 'audio/aac'];
  return (
    candidates.find(
      (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type),
    ) || ''
  );
};

const extensionFor = (mimeType = '') => {
  if (mimeType.includes('mp4') || mimeType.includes('m4a') || mimeType.includes('aac')) return 'm4a';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('ogg')) return 'ogg';
  return 'webm';
};

const formatElapsed = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

const MediaRecorderDialog = ({ mode = 'audio', onClose, onRecorded }) => {
  const [phase, setPhase] = useState('starting'); // starting | recording | preview
  const [elapsed, setElapsed] = useState(0);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const discardedRef = useRef(false);
  const liveVideoRef = useRef(null);
  const isVideo = mode === 'video';

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const shutdown = useCallback(() => {
    discardedRef.current = true;
    clearTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    stopStream();
    setPreviewUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
  }, [clearTimer, stopStream]);

  const beginRecording = useCallback(
    (stream) => {
      const mimeType = pickMimeType(mode);
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        clearTimer();
        const type = recorder.mimeType || mimeType || (isVideo ? 'video/webm' : 'audio/webm');
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        recorderRef.current = null;
        stopStream();

        if (discardedRef.current) return;

        const url = URL.createObjectURL(blob);
        setPreviewBlob(blob);
        setPreviewUrl(url);
        setPhase('preview');
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((value) => value + 1), 1000);
      setPhase('recording');
    },
    [mode, isVideo, clearTimer, stopStream],
  );

  const startSession = useCallback(async () => {
    setPhase('starting');
    setError('');
    setElapsed(0);
    setPreviewBlob(null);
    setPreviewUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });

    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        isVideo ? { video: { facingMode: 'user' }, audio: true } : { audio: true },
      );
      streamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
      }
      beginRecording(stream);
    } catch {
      setError(
        isVideo
          ? 'Camera or microphone permission was denied.'
          : 'Microphone permission was denied.',
      );
    }
  }, [isVideo, beginRecording]);

  // Start recording as soon as the dialog opens (deferred so state
  // updates don't run synchronously inside the effect body).
  useEffect(() => {
    discardedRef.current = false;
    const timeoutId = setTimeout(startSession, 0);
    return () => {
      clearTimeout(timeoutId);
      shutdown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStop = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleRetake = () => {
    setPreviewBlob(null);
    startSession();
  };

  const handleSend = async () => {
    if (!previewBlob) return;
    const ext = isVideo
      ? previewBlob.type.includes('mp4')
        ? 'mp4'
        : 'webm'
      : extensionFor(previewBlob.type);
    const file = new File([previewBlob], `chatty-${mode}-${Date.now()}.${ext}`, {
      type: previewBlob.type || (isVideo ? 'video/webm' : 'audio/webm'),
    });
    setSending(true);
    try {
      await onRecorded(file, mode);
    } finally {
      setSending(false);
      shutdown();
      onClose();
    }
  };

  const handleDiscard = () => {
    shutdown();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isVideo ? 'Record video message' : 'Record voice message'}
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-border bg-surface-elevated shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className={`grid size-8 place-items-center rounded-full ${
                isVideo ? 'bg-primary/15 text-primary' : 'bg-[#10B981]/15 text-[#10B981]'
              }`}
            >
              {isVideo ? <Video className="size-4" /> : <Mic className="size-4" />}
            </span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {isVideo ? 'Video message' : 'Voice message'}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {phase === 'recording' && 'Recording…'}
                {phase === 'preview' && 'Preview before sending'}
                {phase === 'starting' && 'Requesting camera…'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDiscard}
            aria-label="Close recorder"
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {error ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm text-destructive">{error}</p>
              <button
                type="button"
                onClick={handleDiscard}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
              >
                Close
              </button>
            </div>
          ) : phase === 'starting' ? (
            <div className="flex flex-col items-center gap-3 py-10">
              <Loader2 className="size-7 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                {isVideo ? 'Starting camera…' : 'Starting microphone…'}
              </p>
            </div>
          ) : phase === 'recording' ? (
            <div className="flex flex-col items-center gap-4">
              {isVideo ? (
                <video
                  ref={liveVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="aspect-[4/3] w-full rounded-2xl bg-black object-cover"
                />
              ) : (
                <div className="relative grid size-28 place-items-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[#10B981]/25" />
                  <span className="absolute inset-3 animate-pulse rounded-full bg-[#10B981]/20" />
                  <span className="relative grid size-16 place-items-center rounded-full bg-[#10B981]/15 text-[#10B981]">
                    <Mic className="size-7" />
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-sm font-medium text-foreground tabular-nums">
                <span className="size-2 animate-pulse rounded-full bg-destructive" />
                {formatElapsed(elapsed)}
              </div>

              <button
                type="button"
                onClick={handleStop}
                className="flex items-center gap-2 rounded-full bg-destructive px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.03]"
              >
                <Square className="size-4 fill-current" />
                Stop
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              {isVideo ? (
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  className="aspect-[4/3] w-full rounded-2xl bg-black object-contain"
                />
              ) : (
                <div className="flex w-full flex-col items-center gap-3 rounded-2xl border border-border bg-surface-secondary p-5">
                  <Mic className="size-8 text-[#10B981]" />
                  <audio src={previewUrl} controls className="w-full" />
                </div>
              )}

              <div className="flex w-full items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleRetake}
                  className="flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <RotateCcw className="size-4" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={handleDiscard}
                  aria-label="Delete recording"
                  className="grid size-10 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={sending}
                  className="btn-gold-gradient flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-semibold"
                >
                  {sending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  Send
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MediaRecorderDialog;
