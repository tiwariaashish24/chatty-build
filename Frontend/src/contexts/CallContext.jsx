import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { useSocket } from '@/hooks/use-socket';
import CallContext from './call-context';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const toId = (value) => (typeof value === 'string' ? value : value?._id);

export const CallProvider = ({ children }) => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [call, setCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [duration, setDuration] = useState(0);

  const callRef = useRef(null);
  const peersRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const ringTimerRef = useRef(null);
  const connectedAtRef = useRef(null);

  const updateCall = useCallback((patch) => {
    const current = callRef.current || {};
    const next = typeof patch === 'function' ? patch(current) : { ...current, ...patch };
    callRef.current = next;
    setCall(next);
  }, []);

  const cleanupCall = useCallback(() => {
    if (ringTimerRef.current) {
      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    peersRef.current.forEach(({ pc }) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    peersRef.current.clear();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    connectedAtRef.current = null;
    callRef.current = null;
    setCall(null);
    setLocalStream(null);
    setRemoteStreams({});
    setIsMuted(false);
    setIsCameraOff(false);
    setDuration(0);
  }, []);

  const acquireMedia = useCallback(async (callType) => {
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video',
      });
    } catch (error) {
      if (callType === 'video') {
        toast('Camera unavailable, continuing with audio only');
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
      throw error;
    }
  }, []);

  const sendSignal = useCallback(
    (peerId, payload) => {
      const current = callRef.current;
      if (!socket || !current) return;
      if (current.mode === 'direct') {
        socket.emit('call:signal', { to: peerId, callId: current.callId, ...payload });
      } else {
        socket.emit('groupCall:signal', { callId: current.callId, to: peerId, ...payload });
      }
    },
    [socket],
  );

  const createPeerConnection = useCallback(
    (peerId) => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing.pc;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const peer = { pc, pendingIce: [] };
      peersRef.current.set(peerId, peer);

      if (localStreamRef.current) {
        localStreamRef.current
          .getTracks()
          .forEach((track) => pc.addTrack(track, localStreamRef.current));
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(peerId, { type: 'ice', candidate: event.candidate });
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0];
        if (!stream) return;
        setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
        if (callRef.current && callRef.current.status !== 'active') {
          connectedAtRef.current = Date.now();
          updateCall({ status: 'active' });
        }
      };

      return pc;
    },
    [sendSignal, updateCall],
  );

  const flushPendingIce = useCallback(async (peerId) => {
    const peer = peersRef.current.get(peerId);
    if (!peer || !peer.pc.remoteDescription) return;
    const pending = peer.pendingIce;
    peer.pendingIce = [];
    for (const candidate of pending) {
      try {
        await peer.pc.addIceCandidate(candidate);
      } catch {
        // ignore stale candidates
      }
    }
  }, []);

  const handleSignal = useCallback(
    async (from, data) => {
      const current = callRef.current;
      const fromId = toId(from);
      if (!current || !fromId || fromId === toId(user?._id)) return;

      const pc = createPeerConnection(fromId);
      try {
        if (data.type === 'offer' && data.sdp) {
          await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
          await flushPendingIce(fromId);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal(fromId, { type: 'answer', sdp: answer.sdp });
        } else if (data.type === 'answer' && data.sdp) {
          await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
          await flushPendingIce(fromId);
        } else if (data.type === 'ice' && data.candidate) {
          if (pc.remoteDescription) {
            try {
              await pc.addIceCandidate(data.candidate);
            } catch {
              // ignore
            }
          } else {
            const peer = peersRef.current.get(fromId);
            if (peer) peer.pendingIce.push(data.candidate);
          }
        }
      } catch (error) {
        console.error('WebRTC signal error:', error);
      }
    },
    [callRef, createPeerConnection, flushPendingIce, sendSignal, user?._id],
  );

  const startOffer = useCallback(
    async (peerId) => {
      const pc = createPeerConnection(peerId);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal(peerId, { type: 'offer', sdp: offer.sdp });
      } catch (error) {
        console.error('Failed to create offer:', error);
      }
    },
    [createPeerConnection, sendSignal],
  );

  const removePeer = useCallback(
    (peerId) => {
      const peer = peersRef.current.get(peerId);
      if (peer) {
        try {
          peer.pc.close();
        } catch {
          // ignore
        }
        peersRef.current.delete(peerId);
      }
      setRemoteStreams((prev) => {
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
    },
    [],
  );

  // ---------- Public call actions ----------

  const startDirectCall = useCallback(
    async (targetUser, callType = 'video') => {
      if (!socket || !user) return;
      if (callRef.current || incomingCall) {
        toast.error('You are already in a call');
        return;
      }
      const targetId = toId(targetUser);
      if (!targetId || targetId === toId(user)) return;

      let stream;
      try {
        stream = await acquireMedia(callType);
      } catch {
        toast.error('Could not access microphone or camera');
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      updateCall({
        status: 'outgoing',
        mode: 'direct',
        callType,
        callId,
        peerUser: targetUser,
        participants: [{ userId: targetId, user: targetUser }],
        room: null,
      });

      socket.emit('call:initiate', {
        callId,
        calleeId: targetId,
        callType,
        caller: { _id: user._id, fullName: user.fullName, profilePic: user.profilePic },
      });

      ringTimerRef.current = setTimeout(() => {
        if (callRef.current?.status === 'outgoing') {
          socket.emit('call:cancel', { callId });
          toast.error('No answer');
          cleanupCall();
        }
      }, 45000);
    },
    [socket, user, incomingCall, acquireMedia, updateCall, cleanupCall],
  );

  const startGroupCall = useCallback(
    async (room, callType = 'video') => {
      if (!socket || !user) return;
      if (callRef.current || incomingCall) {
        toast.error('You are already in a call');
        return;
      }

      let stream;
      try {
        stream = await acquireMedia(callType);
      } catch {
        toast.error('Could not access microphone or camera');
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      socket.emit('groupCall:start', {
        roomId: room._id,
        callType,
        caller: { _id: user._id, fullName: user.fullName, profilePic: user.profilePic },
      });
    },
    [socket, user, incomingCall, acquireMedia],
  );

  const acceptCall = useCallback(async () => {
    const incoming = incomingCall;
    if (!incoming || !socket) return;
    setIncomingCall(null);

    if (incoming.mode === 'group') {
      let stream;
      try {
        stream = await acquireMedia(incoming.callType);
      } catch {
        toast.error('Could not access microphone or camera');
        return;
      }
      localStreamRef.current = stream;
      setLocalStream(stream);
      updateCall({
        status: 'connecting',
        mode: 'group',
        callType: incoming.callType,
        callId: incoming.callId,
        room: incoming.room,
        participants: [],
      });
      socket.emit('groupCall:join', { callId: incoming.callId });
      return;
    }

    let stream;
    try {
      stream = await acquireMedia(incoming.callType);
    } catch {
      toast.error('Could not access microphone or camera');
      socket.emit('call:reject', { callId: incoming.callId, callerId: incoming.from._id });
      return;
    }

    localStreamRef.current = stream;
    setLocalStream(stream);
    updateCall({
      status: 'connecting',
      mode: 'direct',
      callType: incoming.callType,
      callId: incoming.callId,
      peerUser: incoming.from,
      participants: [{ userId: toId(incoming.from), user: incoming.from }],
      room: null,
    });
    socket.emit('call:accept', { callId: incoming.callId, callerId: incoming.from._id });
  }, [incomingCall, socket, acquireMedia, updateCall]);

  const declineCall = useCallback(() => {
    const incoming = incomingCall;
    if (!incoming) return;
    setIncomingCall(null);
    if (incoming.mode === 'direct' && socket) {
      socket.emit('call:reject', { callId: incoming.callId, callerId: incoming.from._id });
    }
    // For group calls, simply ignore the invite — the call continues without you.
  }, [incomingCall, socket]);

  const endCall = useCallback(() => {
    const current = callRef.current;
    if (current && socket) {
      if (current.mode === 'direct') {
        socket.emit('call:end', { callId: current.callId });
      } else {
        socket.emit('groupCall:leave', { callId: current.callId });
      }
    }
    cleanupCall();
  }, [socket, cleanupCall]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setIsMuted(next);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isCameraOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setIsCameraOff(next);
  }, [isCameraOff]);

  // ---------- Socket event handlers ----------

  useEffect(() => {
    if (!socket || !user) return undefined;

    const handleCallIncoming = ({ callId, callType, from }) => {
      if (callRef.current) {
        socket.emit('call:reject', { callId, callerId: from?._id, reason: 'busy' });
        return;
      }
      setIncomingCall({ mode: 'direct', callId, callType, from, room: null });
    };

    const handleCallAccepted = ({ callId }) => {
      const current = callRef.current;
      if (!current || current.callId !== callId || current.status !== 'outgoing') return;
      if (ringTimerRef.current) {
        clearTimeout(ringTimerRef.current);
        ringTimerRef.current = null;
      }
      updateCall({ status: 'connecting' });
      const peerId = toId(current.peerUser);
      startOffer(peerId);
    };

    const handleCallRejected = ({ callId, reason }) => {
      if (callRef.current?.callId !== callId) return;
      toast.error(reason === 'busy' ? 'User is busy' : 'Call declined');
      cleanupCall();
    };

    const handleCallCancelled = ({ callId }) => {
      if (callRef.current?.callId !== callId) return;
      toast('Call cancelled');
      cleanupCall();
    };

    const handleCallEnded = ({ callId }) => {
      if (callRef.current?.callId !== callId) return;
      toast('Call ended');
      cleanupCall();
    };

    const handleCallBusy = ({ callId }) => {
      if (callRef.current?.callId === callId) {
        toast.error('You are already in a call');
        cleanupCall();
      }
    };

    const handleCallSignal = (data) => {
      const current = callRef.current;
      if (!current || current.mode !== 'direct' || current.callId !== data.callId) return;
      handleSignal(data.from, data);
    };

    const handleGroupIncoming = ({ callId, callType, room, from, participants }) => {
      if (callRef.current) return; // already in a call — ignore invite
      setIncomingCall({
        mode: 'group',
        callId,
        callType,
        room,
        from,
        participants: participants || [],
      });
    };

    const handleGroupStarted = ({ callId, callType, room }) => {
      updateCall({
        status: 'connecting',
        mode: 'group',
        callType,
        callId,
        room,
        participants: [],
      });
    };

    const handleGroupJoined = ({ callId, peers }) => {
      const current = callRef.current;
      if (!current || current.callId !== callId) return;
      const mapped = (peers || []).map((peer) => ({
        userId: toId(peer.userId),
        user: peer.user,
      }));
      updateCall({ participants: mapped });
    };

    const handleGroupPeerJoined = ({ callId, userId: peerId, user: peerUser }) => {
      const current = callRef.current;
      if (!current || current.callId !== callId || current.mode !== 'group') return;
      const id = toId(peerId);
      updateCall((c) => ({
        ...c,
        participants: [
          ...(c.participants || []).filter((p) => p.userId !== id),
          { userId: id, user: peerUser },
        ],
      }));
      // Existing members initiate the offer to the newcomer (deterministic, avoids glare).
      startOffer(id);
    };

    const handleGroupPeerLeft = ({ callId, userId: peerId }) => {
      const current = callRef.current;
      if (!current || current.callId !== callId) return;
      const id = toId(peerId);
      removePeer(id);
      updateCall((c) => ({
        ...c,
        participants: (c.participants || []).filter((p) => p.userId !== id),
      }));
    };

    const handleGroupSignal = (data) => {
      const current = callRef.current;
      if (!current || current.mode !== 'group' || current.callId !== data.callId) return;
      if (data.to && toId(data.to) !== toId(user?._id)) return;
      handleSignal(data.from, data);
    };

    const handleGroupError = ({ message }) => {
      toast.error(message || 'Call error');
      if (!callRef.current) cleanupCall();
    };

    const handleGroupBusy = () => {
      toast.error('You are already in a call');
      cleanupCall();
    };

    const handleSocketDisconnect = () => {
      if (callRef.current) cleanupCall();
    };

    socket.on('call:incoming', handleCallIncoming);
    socket.on('call:accepted', handleCallAccepted);
    socket.on('call:rejected', handleCallRejected);
    socket.on('call:cancelled', handleCallCancelled);
    socket.on('call:ended', handleCallEnded);
    socket.on('call:busy', handleCallBusy);
    socket.on('call:signal', handleCallSignal);
    socket.on('groupCall:incoming', handleGroupIncoming);
    socket.on('groupCall:started', handleGroupStarted);
    socket.on('groupCall:joined', handleGroupJoined);
    socket.on('groupCall:peer-joined', handleGroupPeerJoined);
    socket.on('groupCall:peer-left', handleGroupPeerLeft);
    socket.on('groupCall:signal', handleGroupSignal);
    socket.on('groupCall:error', handleGroupError);
    socket.on('groupCall:busy', handleGroupBusy);
    socket.on('disconnect', handleSocketDisconnect);

    return () => {
      socket.off('call:incoming', handleCallIncoming);
      socket.off('call:accepted', handleCallAccepted);
      socket.off('call:rejected', handleCallRejected);
      socket.off('call:cancelled', handleCallCancelled);
      socket.off('call:ended', handleCallEnded);
      socket.off('call:busy', handleCallBusy);
      socket.off('call:signal', handleCallSignal);
      socket.off('groupCall:incoming', handleGroupIncoming);
      socket.off('groupCall:started', handleGroupStarted);
      socket.off('groupCall:joined', handleGroupJoined);
      socket.off('groupCall:peer-joined', handleGroupPeerJoined);
      socket.off('groupCall:peer-left', handleGroupPeerLeft);
      socket.off('groupCall:signal', handleGroupSignal);
      socket.off('groupCall:error', handleGroupError);
      socket.off('groupCall:busy', handleGroupBusy);
      socket.off('disconnect', handleSocketDisconnect);
    };
  }, [
    socket,
    user,
    updateCall,
    cleanupCall,
    startOffer,
    handleSignal,
    removePeer,
  ]);

  // End any active call when the user logs out (deferred to avoid
  // synchronous setState inside the effect body).
  useEffect(() => {
    if (user) return undefined;
    const timeoutId = setTimeout(cleanupCall, 0);
    return () => clearTimeout(timeoutId);
  }, [user, cleanupCall]);

  // Call timer
  useEffect(() => {
    if (call?.status !== 'active') return undefined;
    if (!connectedAtRef.current) connectedAtRef.current = Date.now();
    const timer = setInterval(() => {
      setDuration(Math.floor((Date.now() - connectedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [call?.status]);

  const value = useMemo(
    () => ({
      call,
      incomingCall,
      localStream,
      remoteStreams,
      isMuted,
      isCameraOff,
      duration,
      isInCall: Boolean(call),
      hasIncomingCall: Boolean(incomingCall),
      startDirectCall,
      startGroupCall,
      acceptCall,
      declineCall,
      endCall,
      toggleMute,
      toggleCamera,
    }),
    [
      call,
      incomingCall,
      localStream,
      remoteStreams,
      isMuted,
      isCameraOff,
      duration,
      startDirectCall,
      startGroupCall,
      acceptCall,
      declineCall,
      endCall,
      toggleMute,
      toggleCamera,
    ],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};
