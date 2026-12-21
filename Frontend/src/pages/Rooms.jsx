import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { useSocket } from '@/hooks/use-socket';
import { useCall } from '@/hooks/use-call';
import { roomService } from '@/services/room.service';
import { messageService } from '@/services/message.service';
import ChatWaveBackground from '@/components/ChatWaveBackground';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button.tsx';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input.tsx';
import { Label } from '@/components/ui/label';
import {
  ArrowLeft,
  Plus,
  Search,
  MessageSquare,
  Hash,
  Lock,
  Trash2,
  Send,
  Users,
  X,
  Loader2,
  Phone,
  Video,
} from 'lucide-react';

const getId = (value) => (typeof value === 'string' ? value : value?._id);

const formatShortTime = (dateValue) => {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const getDayKey = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

const formatDayLabel = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (getDayKey(date) === getDayKey(now)) return 'Today';
  if (getDayKey(date) === getDayKey(yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
};

const Rooms = () => {
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState(null);
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showMembersPanel, setShowMembersPanel] = useState(false);
  const [newRoomData, setNewRoomData] = useState({
    name: '',
    description: '',
    type: 'text',
    isPrivate: false,
  });
  const [loading, setLoading] = useState(true);

  const messagesEndRef = useRef(null);
  const composerRef = useRef(null);
  const { user } = useAuth();
  const { joinRoom, leaveRoom, socket, onlineUsers = [] } = useSocket();
  const { startGroupCall, isInCall } = useCall();
  const navigate = useNavigate();
  const currentUserId = getId(user);

  const loadRooms = useCallback(async () => {
    try {
      const data = await roomService.getUserRooms();
      setRooms(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load rooms');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRoomMessages = useCallback(async (roomId) => {
    setMessagesLoading(true);
    try {
      const data = await messageService.getRoomMessages(roomId);
      setMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load room messages');
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    roomService
      .getUserRooms()
      .then((data) => {
        if (active) setRooms(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load rooms');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedRoomId = selectedRoom?._id;
  useEffect(() => {
    if (!selectedRoomId) return undefined;
    joinRoom(selectedRoomId);
    let active = true;
    messageService
      .getRoomMessages(selectedRoomId)
      .then((data) => {
        if (active) setMessages(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load room messages');
      })
      .finally(() => {
        if (active) setMessagesLoading(false);
      });
    return () => {
      active = false;
      leaveRoom(selectedRoomId);
    };
  }, [selectedRoomId, joinRoom, leaveRoom]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [newMessage]);

  useEffect(() => {
    if (!socket || !selectedRoom) return undefined;

    const handleReceiveMessage = (message) => {
      if (message.roomId && getId(message.roomId) !== selectedRoom._id) return;
      setMessages((current) =>
        current.some((m) => m._id === message._id) ? current : [...current, message],
      );
    };
    const handleMessageDeleted = ({ messageId }) => {
      setMessages((current) =>
        current.map((m) => (m._id === messageId ? { ...m, isDeleted: true } : m)),
      );
    };
    const handleMessageEdited = (updatedMessage) => {
      setMessages((current) =>
        current.map((m) => (m._id === updatedMessage._id ? updatedMessage : m)),
      );
    };

    socket.on('receiveRoomMessage', handleReceiveMessage);
    socket.on('messageDeleted', handleMessageDeleted);
    socket.on('messageEdited', handleMessageEdited);

    return () => {
      socket.off('receiveRoomMessage', handleReceiveMessage);
      socket.off('messageDeleted', handleMessageDeleted);
      socket.off('messageEdited', handleMessageEdited);
    };
  }, [socket, selectedRoom]);

  const handleCreateRoom = async (event) => {
    event.preventDefault();
    if (!newRoomData.name.trim()) return;
    setCreatingRoom(true);
    try {
      const room = await roomService.createRoom({
        ...newRoomData,
        name: newRoomData.name.trim(),
        description: newRoomData.description.trim(),
      });
      setMessages([]);
      setSelectedRoom(room);
      if (window.matchMedia('(max-width: 767px)').matches) {
        setShowSidebar(false);
      }
      setShowCreateModal(false);
      setNewRoomData({ name: '', description: '', type: 'text', isPrivate: false });
      await loadRooms();
      toast.success(`Created #${room.name}`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not create room');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleSendMessage = async (event) => {
    event?.preventDefault();
    if (!newMessage.trim() || !selectedRoom || sending) return;

    setSending(true);
    try {
      const message = await messageService.sendRoomMessage(selectedRoom._id, {
        text: newMessage.trim(),
      });
      setMessages((current) =>
        current.some((m) => m._id === message._id) ? current : [...current, message],
      );
      setNewMessage('');
      composerRef.current?.focus();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!roomToDelete) return;
    setDeletingRoom(true);
    try {
      await roomService.deleteRoom(roomToDelete._id);
      setMessages([]);
      setSelectedRoom(null);
      setShowSidebar(true);
      setRoomToDelete(null);
      await loadRooms();
      toast.success('Room deleted');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not delete room');
    } finally {
      setDeletingRoom(false);
    }
  };

  const filteredRooms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return rooms;
    return rooms.filter((room) =>
      `${room.name || ''} ${room.description || ''}`.toLowerCase().includes(query),
    );
  }, [rooms, searchQuery]);

  const selectRoom = (room) => {
    if (selectedRoom?._id === room._id) {
      loadRoomMessages(room._id);
    } else {
      setMessages([]);
      setMessagesLoading(true);
    }
    setSelectedRoom(room);
    if (window.matchMedia('(max-width: 767px)').matches) {
      setShowSidebar(false);
    }
  };

  const roomCreatorId = getId(selectedRoom?.createdBy);
  const rawMembers = selectedRoom?.members;
  const memberList = useMemo(() => {
    if (!Array.isArray(rawMembers)) return [];
    return rawMembers.filter((m) => typeof m === 'object' && m !== null);
  }, [rawMembers]);

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-background">
      {/* Rooms Sidebar */}
      <section
        aria-label="Rooms list"
        className={`${
          showSidebar ? 'flex' : 'hidden md:flex'
        } h-full w-full shrink-0 flex-col border-r border-border bg-sidebar md:w-[324px] lg:w-[348px]`}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate text-[20px] font-semibold tracking-tight text-foreground">
              Rooms
            </h1>
            <span className="rounded-full border border-border bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {rooms.length}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => navigate('/chat')}
            aria-label="Open direct messages"
            title="Open direct messages"
            className="rounded-[9px] text-muted-foreground hover:bg-accent hover:text-primary"
          >
            <MessageSquare className="size-4" />
          </Button>
        </div>

        {/* Create & Search */}
        <div className="shrink-0 space-y-2.5 border-b border-border p-3">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-gold-gradient flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-[13.5px] font-semibold"
          >
            <Plus className="size-4" strokeWidth={2.3} />
            Create Room
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-subtle" />
            <Input
              type="search"
              placeholder="Search rooms..."
              aria-label="Search rooms"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-9 rounded-[10px] border-border bg-surface-secondary pl-9 text-[13px] shadow-none placeholder:text-text-subtle focus-visible:border-[var(--gold-border)] focus-visible:ring-1 focus-visible:ring-primary/25"
            />
          </div>
        </div>

        {/* Room List */}
        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {loading ? (
            <div className="space-y-1 p-1">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="flex items-center gap-3 rounded-[12px] p-2.5">
                  <div className="size-10 shrink-0 animate-pulse rounded-[10px] bg-surface-elevated" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-surface-elevated" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-surface-elevated/65" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
              <div className="mb-3 grid size-11 place-items-center rounded-[12px] border border-border bg-surface-secondary text-text-subtle">
                <Hash className="size-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {rooms.length === 0
                  ? 'No rooms yet. Create one to get started.'
                  : 'No rooms match your search.'}
              </p>
            </div>
          ) : (
            filteredRooms.map((room) => {
              const isSelected = selectedRoom?._id === room._id;
              return (
                <button
                  key={room._id}
                  type="button"
                  onClick={() => selectRoom(room)}
                  className={`group relative flex w-full items-center gap-3 rounded-[12px] border p-2.5 text-left transition-colors duration-150 ${
                    isSelected
                      ? 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-foreground'
                      : 'border-transparent hover:bg-accent'
                  }`}
                >
                  <div
                    className={`grid size-10 shrink-0 place-items-center rounded-[10px] border transition-colors ${
                      isSelected
                        ? 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
                        : 'border-border bg-surface-elevated text-text-subtle group-hover:text-foreground'
                    }`}
                  >
                    {room.isPrivate ? <Lock className="size-4" /> : <Hash className="size-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-[14px] font-semibold text-foreground">
                        {room.name}
                      </h3>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-text-subtle tabular-nums">
                        <Users className="size-3" />
                        {room.members?.length ?? 0}
                      </span>
                    </div>
                    <p className="truncate text-[12.5px] text-muted-foreground">
                      {room.description || (room.isPrivate ? 'Private room' : 'Public room')}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Active Room Pane */}
      <section
        className={`${
          !showSidebar ? 'flex' : 'hidden md:flex'
        } relative min-h-0 min-w-0 flex-1 flex-col bg-background`}
      >
        {selectedRoom ? (
          <>
            {/* Room Header */}
            <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-sidebar px-4 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <Button
                  type="button"
                  onClick={() => setShowSidebar(true)}
                  aria-label="Show rooms"
                  title="Show rooms"
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0 text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
                >
                  <ArrowLeft className="size-[18px]" />
                </Button>
                <div className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                  {selectedRoom.isPrivate ? (
                    <Lock className="size-4" />
                  ) : (
                    <Hash className="size-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-[15px] font-semibold text-foreground">
                      {selectedRoom.name}
                    </h2>
                    <Badge
                      variant={selectedRoom.isPrivate ? 'gold' : 'default'}
                      className="hidden sm:inline-flex"
                    >
                      {selectedRoom.isPrivate ? 'Private' : 'Public'}
                    </Badge>
                  </div>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {selectedRoom.description ||
                      `${selectedRoom.members?.length ?? 0} member${
                        (selectedRoom.members?.length ?? 0) === 1 ? '' : 's'
                      }`}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => startGroupCall(selectedRoom, 'audio')}
                  disabled={isInCall}
                  aria-label="Start voice call"
                  title="Start voice call"
                  className="rounded-[9px] text-muted-foreground hover:bg-accent hover:text-primary"
                >
                  <Phone className="size-[17px]" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => startGroupCall(selectedRoom, 'video')}
                  disabled={isInCall}
                  aria-label="Start video call"
                  title="Start video call"
                  className="rounded-[9px] text-muted-foreground hover:bg-accent hover:text-primary"
                >
                  <Video className="size-[18px]" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowMembersPanel((prev) => !prev)}
                  aria-label="Toggle members list"
                  title="Members"
                  className={`hidden gap-1.5 rounded-[9px] sm:inline-flex ${
                    showMembersPanel
                      ? 'bg-[var(--gold-selected)] text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <Users className="size-4" />
                  <span className="tabular-nums">{selectedRoom.members?.length ?? 0}</span>
                </Button>
                {roomCreatorId === currentUserId && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    onClick={() => setRoomToDelete(selectedRoom)}
                    aria-label="Delete room"
                    title="Delete room"
                    className="rounded-[9px]"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </header>

            <div className="relative flex min-h-0 flex-1 overflow-hidden">
              <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <ChatWaveBackground />

                <div className="relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                  {messagesLoading ? (
                    <div className="flex h-full items-center justify-center">
                      <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                        Loading room messages...
                      </div>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                      <div className="grid size-14 place-items-center rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                        {selectedRoom.isPrivate ? (
                          <Lock className="size-6" />
                        ) : (
                          <Hash className="size-6" />
                        )}
                      </div>
                      <h3 className="mt-4 text-[16px] font-semibold text-foreground">
                        Welcome to #{selectedRoom.name}
                      </h3>
                      <p className="mt-1 max-w-xs text-[13px] text-muted-foreground">
                        {selectedRoom.description ||
                          'This is the start of this room. Send a message to kick off the conversation.'}
                      </p>
                    </div>
                  ) : (
                    <div className="mx-auto flex w-full max-w-4xl flex-col">
                      {messages.map((message, index) => {
                        const senderId = getId(message.senderId);
                        const isMine = senderId === currentUserId;
                        const senderName =
                          (typeof message.senderId === 'object' && message.senderId?.fullName) ||
                          (isMine ? user?.fullName : 'Member');
                        const senderPic =
                          typeof message.senderId === 'object' ? message.senderId?.profilePic : '';

                        const prevMessage = messages[index - 1];
                        const nextMessage = messages[index + 1];
                        const dayKey = getDayKey(message.createdAt);
                        const showDayDivider =
                          !prevMessage || getDayKey(prevMessage.createdAt) !== dayKey;
                        const isFirstInGroup =
                          showDayDivider || getId(prevMessage?.senderId) !== senderId;
                        const isLastInGroup =
                          !nextMessage ||
                          getDayKey(nextMessage.createdAt) !== dayKey ||
                          getId(nextMessage.senderId) !== senderId;

                        return (
                          <div key={message._id} className="animate-msg-in">
                            {showDayDivider && (
                              <div className="my-5 flex items-center gap-3">
                                <span className="h-px flex-1 bg-border" />
                                <span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground">
                                  {formatDayLabel(message.createdAt)}
                                </span>
                                <span className="h-px flex-1 bg-border" />
                              </div>
                            )}

                            <div
                              className={`flex items-end gap-2 ${
                                isMine ? 'justify-end' : 'justify-start'
                              } ${isFirstInGroup ? 'mt-3.5' : 'mt-1'}`}
                            >
                              {!isMine && (
                                <div className="w-7 shrink-0">
                                  {isLastInGroup && (
                                    <Avatar src={senderPic} alt={senderName} size="xs" />
                                  )}
                                </div>
                              )}

                              <div
                                className={`max-w-[82%] min-w-0 sm:max-w-[68%] ${
                                  message.isDeleted
                                    ? 'rounded-[15px] border border-dashed border-border bg-card/60 px-3.5 py-2 text-[13px] italic text-text-subtle'
                                    : isMine
                                      ? `bg-[var(--bubble-outgoing)] px-3.5 py-2.5 text-[var(--bubble-outgoing-fg)] ${
                                          isLastInGroup
                                            ? 'rounded-[15px] rounded-br-[4px]'
                                            : 'rounded-[15px]'
                                        }`
                                      : `border border-[var(--bubble-incoming-border)] bg-[var(--bubble-incoming)] px-3.5 py-2.5 text-[var(--bubble-incoming-fg)] ${
                                          isLastInGroup
                                            ? 'rounded-[15px] rounded-bl-[4px]'
                                            : 'rounded-[15px]'
                                        }`
                                }`}
                              >
                                {!isMine && isFirstInGroup && !message.isDeleted && (
                                  <p className="mb-1 text-[11px] font-semibold text-primary">
                                    {senderName}
                                  </p>
                                )}
                                <p className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.5]">
                                  {message.isDeleted ? 'Message deleted' : message.text}
                                </p>
                                {message.image && !message.isDeleted && (
                                  <img
                                    src={message.image}
                                    alt="attachment"
                                    className="mt-2 max-h-72 max-w-full rounded-[12px] object-cover"
                                  />
                                )}
                                {!message.isDeleted && (
                                  <p
                                    className={`mt-1 text-[11px] tabular-nums ${
                                      isMine
                                        ? 'text-right text-[#141414]/70'
                                        : 'text-text-subtle'
                                    }`}
                                  >
                                    {formatShortTime(message.createdAt)}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                {/* Room Composer */}
                <div className="relative z-10 shrink-0 border-t border-border bg-sidebar px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
                  <form
                    onSubmit={handleSendMessage}
                    className="mx-auto flex w-full max-w-4xl items-end gap-2 rounded-[18px] border border-border bg-surface-elevated px-3 py-2 transition-colors duration-150 focus-within:border-[var(--gold-border)] focus-within:ring-1 focus-within:ring-primary/25"
                  >
                    <textarea
                      ref={composerRef}
                      rows={1}
                      value={newMessage}
                      onChange={(event) => setNewMessage(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder={`Message #${selectedRoom.name}`}
                      aria-label={`Message ${selectedRoom.name}`}
                      className="max-h-[136px] min-h-[36px] flex-1 resize-none bg-transparent px-1 py-2 text-[14.5px] leading-snug text-foreground outline-none placeholder:text-text-subtle"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      title="Send message"
                      disabled={!newMessage.trim() || sending}
                      className="btn-gold-gradient mb-0.5 grid size-9 shrink-0 place-items-center rounded-full"
                    >
                      {sending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" strokeWidth={2.2} />
                      )}
                    </button>
                  </form>
                </div>
              </div>

              {/* Optional Members Panel */}
              {showMembersPanel && (
                <aside className="relative z-10 hidden w-64 shrink-0 flex-col border-l border-border bg-sidebar lg:flex">
                  <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
                    <span className="text-[11px] font-semibold tracking-wider text-text-subtle uppercase">
                      Members ({selectedRoom.members?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMembersPanel(false)}
                      aria-label="Close members list"
                      className="rounded-md p-1 text-text-subtle hover:bg-accent hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 space-y-1 overflow-y-auto p-3">
                    {memberList.length === 0 ? (
                      <p className="px-2 py-4 text-xs text-text-subtle">
                        Member details will appear after refresh.
                      </p>
                    ) : (
                      memberList.map((member) => {
                        const online = onlineUsers.includes(String(member._id)) || member.isOnline;
                        const isCreator = member._id === roomCreatorId;
                        return (
                          <div
                            key={member._id}
                            className="flex items-center gap-2.5 rounded-[10px] px-2 py-2"
                          >
                            <Avatar
                              src={member.profilePic}
                              alt={member.fullName}
                              size="sm"
                              online={online}
                              ringClassName="ring-sidebar"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-medium text-foreground">
                                {member.fullName}
                              </p>
                              <p className="text-[11px] text-text-subtle">
                                {isCreator ? 'Owner' : online ? 'Online' : 'Member'}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </aside>
              )}
            </div>
          </>
        ) : (
          <div className="relative flex flex-1 items-center justify-center p-6">
            <ChatWaveBackground />
            <div className="animate-soft-rise relative z-10 max-w-md text-center">
              <div className="mx-auto mb-5 grid size-16 place-items-center rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                <Hash className="size-7" />
              </div>
              <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
                A space for every group
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                Choose a room to catch up with your team or create a dedicated space for your next project.
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="btn-gold-gradient inline-flex h-10 items-center gap-2 rounded-[10px] px-5 text-[13.5px] font-semibold"
                >
                  <Plus className="size-4" strokeWidth={2.3} />
                  Create a room
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Create Room Dialog */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create a room</DialogTitle>
            <DialogDescription>
              Start a new space for a group, project, or the people you care about.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRoom} className="space-y-5 pt-2">
            <div className="space-y-2">
              <Label htmlFor="room-name">Room name</Label>
              <Input
                id="room-name"
                value={newRoomData.name}
                onChange={(event) => setNewRoomData({ ...newRoomData, name: event.target.value })}
                placeholder="The weekend crew"
                required
                className="rounded-[10px] bg-surface-elevated"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="room-description">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="room-description"
                value={newRoomData.description}
                onChange={(event) =>
                  setNewRoomData({ ...newRoomData, description: event.target.value })
                }
                placeholder="What will you talk about?"
                className="rounded-[10px] bg-surface-elevated"
              />
            </div>
            <div className="flex items-start gap-3 rounded-[12px] border border-border bg-surface-elevated p-3.5">
              <Checkbox
                id="isPrivate"
                checked={newRoomData.isPrivate}
                onCheckedChange={(checked) =>
                  setNewRoomData({ ...newRoomData, isPrivate: checked === true })
                }
              />
              <div className="grid gap-1">
                <Label htmlFor="isPrivate" className="cursor-pointer font-medium">
                  Private room
                </Label>
                <p className="text-xs leading-5 text-muted-foreground">
                  Only invited members can join this room.
                </p>
              </div>
            </div>
            <button
              type="submit"
              disabled={creatingRoom}
              className="btn-gold-gradient h-10 w-full rounded-[10px] text-[13.5px] font-semibold"
            >
              {creatingRoom ? 'Creating room…' : 'Create Room'}
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Room Alert Dialog */}
      <AlertDialog
        open={Boolean(roomToDelete)}
        onOpenChange={(open) => {
          if (!open && !deletingRoom) setRoomToDelete(null);
        }}
      >
        <AlertDialogContent className="border-border bg-card text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this room?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove “{roomToDelete?.name}” and its messages. This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingRoom}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletingRoom}
              onClick={(event) => {
                event.preventDefault();
                handleDeleteRoom();
              }}
            >
              {deletingRoom ? 'Deleting…' : 'Delete room permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Rooms;
