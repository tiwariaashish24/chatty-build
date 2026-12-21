import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import SocketContext from './socket-context';
import { useAuth } from '@/hooks/use-auth';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export const SocketProvider = ({ children }) => {
  const [onlineUsers, setOnlineUsers] = useState([]);
  const { user } = useAuth();
  const userId = user?._id ? String(user._id) : undefined;
  const socket = useMemo(
    () => (userId ? io(SOCKET_URL, { withCredentials: true, autoConnect: false }) : null),
    [userId],
  );

  useEffect(() => {
    if (!socket || !userId) return undefined;

    const handleConnect = () => {
      socket.emit('userConnected', userId);
    };
    const handleOnlineUsers = (userIds) => {
      if (!Array.isArray(userIds)) return;
      setOnlineUsers(Array.from(new Set(userIds.map(String))));
    };
    const handleUserOnline = ({ userId: onlineUserId }) => {
      if (!onlineUserId) return;
      const normalizedId = String(onlineUserId);
      setOnlineUsers((currentUsers) =>
        currentUsers.includes(normalizedId)
          ? currentUsers
          : [...currentUsers, normalizedId],
      );
    };
    const handleUserOffline = ({ userId: offlineUserId }) => {
      if (!offlineUserId) return;
      const normalizedId = String(offlineUserId);
      setOnlineUsers((currentUsers) =>
        currentUsers.filter((currentUserId) => currentUserId !== normalizedId),
      );
    };
    const handleDisconnect = () => setOnlineUsers([]);

    socket.on('connect', handleConnect);
    socket.on('onlineUsers', handleOnlineUsers);
    socket.on('userOnline', handleUserOnline);
    socket.on('userOffline', handleUserOffline);
    socket.on('disconnect', handleDisconnect);
    socket.connect();

    return () => {
      socket.disconnect();
      socket.removeAllListeners();
    };
  }, [socket, userId]);

  const joinRoom = useCallback(
    (roomId) => socket?.emit('joinRoom', roomId),
    [socket],
  );
  const leaveRoom = useCallback(
    (roomId) => socket?.emit('leaveRoom', roomId),
    [socket],
  );
  const sendTyping = useCallback(
    (roomId, typingUserId) => socket?.emit('typing', { roomId, userId: typingUserId }),
    [socket],
  );
  const stopTyping = useCallback(
    (roomId, typingUserId) => socket?.emit('stopTyping', { roomId, userId: typingUserId }),
    [socket],
  );
  const value = useMemo(
    () => ({ socket, onlineUsers, joinRoom, leaveRoom, sendTyping, stopTyping }),
    [socket, onlineUsers, joinRoom, leaveRoom, sendTyping, stopTyping],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};
