import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { useSocket } from '@/hooks/use-socket';
import { useCall } from '@/hooks/use-call';
import { messageService } from '@/services/message.service';
import { uploadService } from '@/services/upload.service';
import ChatWaveBackground from '@/components/ChatWaveBackground';
import MediaRecorderDialog from '@/components/MediaRecorderDialog';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import { Button } from '@/components/ui/button.tsx';
import { Input } from '@/components/ui/input.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.tsx';
import {
  Send,
  Search,
  MessageSquare,
  Image as ImageIcon,
  Paperclip,
  MapPin,
  Video,
  FileText,
  Mic,
  X,
  Eye,
  EyeOff,
  ArrowLeft,
  Hash,
  Info,
  Phone,
  Copy,
  Pencil,
  Trash2,
  Check,
  CheckCheck,
  ExternalLink,
  Loader2,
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

const getPreviewText = (message) => {
  if (!message) return '';
  if (message.isDeleted) return 'Message deleted';
  if (message.text) return message.text;
  if (message.location) return `Location · ${message.location.placeName || 'Shared'}`;
  if (Array.isArray(message.attachments) && message.attachments.length > 0) {
    const type = message.attachments[0].type;
    if (type === 'image') return 'Photo';
    if (type === 'video') return 'Video';
    if (type === 'audio') return 'Audio message';
    return message.attachments[0].name || 'Document';
  }
  return '';
};

const Chat = () => {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [unreadCounts, setUnreadCounts] = useState({});
  const [lastMessages, setLastMessages] = useState({});
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [location, setLocation] = useState(null);
  const [isViewOnce, setIsViewOnce] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [lightboxImage, setLightboxImage] = useState(null);
  const [recorderMode, setRecorderMode] = useState(null);

  const messagesEndRef = useRef(null);
  const messageInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const docInputRef = useRef(null);

  const { user } = useAuth();
  const { onlineUsers = [], socket } = useSocket();
  const { startDirectCall, isInCall } = useCall();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUserId = getId(user);

  const isOnline = useCallback(
    (userId) => onlineUsers.includes(String(userId)),
    [onlineUsers],
  );

  // Ctrl/Cmd + K focuses conversation search
  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShowSidebar(true);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto-resize composer textarea without layout jumps
  useEffect(() => {
    const el = messageInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [newMessage]);

  const requestedUserId = searchParams.get('user');

  useEffect(() => {
    let active = true;
    messageService
      .getUsers()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setUsers(list);
        if (requestedUserId) {
          const match = list.find((u) => u._id === requestedUserId);
          if (match) {
            setSelectedUser(match);
            setMessagesLoading(true);
            if (window.matchMedia('(max-width: 767px)').matches) {
              setShowSidebar(false);
            }
            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete('user');
            setSearchParams(nextParams, { replace: true });
          }
        }
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load conversations');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Only run when mounting or when the ?user deep-link changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedUserId]);

  const selectedUserId = selectedUser?._id;
  useEffect(() => {
    if (!selectedUserId) return undefined;
    let active = true;
    messageService
      .getMessages(selectedUserId)
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setMessages(list);
        if (list.length > 0) {
          setLastMessages((prev) => ({
            ...prev,
            [selectedUserId]: list[list.length - 1],
          }));
        }
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load messages');
      })
      .finally(() => {
        if (active) setMessagesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Global direct message listener keeps active thread, previews, and unread badges live
  useEffect(() => {
    if (!socket) return undefined;

    const handleReceiveMessage = (message) => {
      const senderId = String(getId(message.senderId) || '');
      const receiverId = String(getId(message.reciverId) || '');
      const me = String(currentUserId || '');
      if (message.roomId) return;

      const peerId = senderId === me ? receiverId : senderId;
      if (peerId) {
        setLastMessages((prev) => ({ ...prev, [peerId]: message }));
      }

      const activePeerId = selectedUserId ? String(selectedUserId) : '';
      const isCurrentConversation =
        activePeerId &&
        [senderId, receiverId].includes(activePeerId) &&
        [senderId, receiverId].includes(me);

      if (isCurrentConversation) {
        setMessages((current) =>
          current.some((m) => m._id === message._id) ? current : [...current, message],
        );
      } else if (senderId && senderId !== me && receiverId === me) {
        setUnreadCounts((prev) => ({
          ...prev,
          [senderId]: (prev[senderId] || 0) + 1,
        }));
      }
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
    const handleMessageRead = ({ messageId }) => {
      setMessages((current) =>
        current.map((m) => (m._id === messageId ? { ...m, isRead: true } : m)),
      );
    };

    socket.on('receiveMessage', handleReceiveMessage);
    socket.on('messageDeleted', handleMessageDeleted);
    socket.on('messageEdited', handleMessageEdited);
    socket.on('messageRead', handleMessageRead);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
      socket.off('messageDeleted', handleMessageDeleted);
      socket.off('messageEdited', handleMessageEdited);
      socket.off('messageRead', handleMessageRead);
    };
  }, [socket, selectedUserId, currentUserId]);

  const handleSendMessage = async (event) => {
    event?.preventDefault();
    if (
      (!newMessage.trim() && !selectedImage && attachments.length === 0 && !location) ||
      !selectedUser ||
      sending
    ) {
      return;
    }

    setSending(true);
    try {
      const messageData = {};
      if (newMessage.trim()) messageData.text = newMessage.trim();
      const combinedAttachments = [...attachments];
      if (selectedImage) {
        combinedAttachments.push({
          url: selectedImage,
          type: 'image',
          name: 'image',
        });
      }
      if (combinedAttachments.length > 0) messageData.attachments = combinedAttachments;
      if (location) messageData.location = location;
      if (isViewOnce) messageData.isViewOnce = true;

      const message = await messageService.sendMessage(selectedUser._id, messageData);
      setMessages((current) =>
        current.some((m) => m._id === message._id) ? current : [...current, message],
      );
      setLastMessages((prev) => ({ ...prev, [selectedUser._id]: message }));
      setNewMessage('');
      setSelectedImage(null);
      setAttachments([]);
      setLocation(null);
      setIsViewOnce(false);
      messageInputRef.current?.focus();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  const handleFileUpload = async (file, type) => {
    try {
      setUploading(true);
      const uploadedFile = await uploadService.uploadFile(file);
      setAttachments((current) => [
        ...current,
        {
          url: uploadedFile.url,
          type,
          name: uploadedFile.originalName,
          size: uploadedFile.size,
          mimeType: uploadedFile.mimeType,
          publicId: uploadedFile.publicId,
        },
      ]);
      toast.success('File attached');
    } catch {
      toast.error('Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleLocationShare = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
          );
          const data = await response.json();
          setLocation({
            latitude,
            longitude,
            address: data.display_name || 'Shared location',
            placeName: data.address?.city || data.address?.town || 'Shared location',
          });
          toast.success('Location attached');
        } catch {
          setLocation({
            latitude,
            longitude,
            address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
            placeName: 'Shared location',
          });
          toast.success('Location attached');
        }
      },
      () => toast.error('Could not access your location'),
    );
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await messageService.deleteMessage(messageId);
      setMessages((current) =>
        current.map((m) => (m._id === messageId ? { ...m, isDeleted: true } : m)),
      );
      toast.success('Message deleted');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not delete message');
    }
  };

  const handleSaveEdit = async (messageId) => {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    try {
      const updated = await messageService.editMessage(messageId, trimmed);
      setMessages((current) =>
        current.map((m) =>
          m._id === messageId ? { ...m, ...updated, text: trimmed, isEdited: true } : m,
        ),
      );
      setEditingMessageId(null);
      setEditingText('');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not edit message');
    }
  };

  const handleCopyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Could not copy message');
    }
  };

  const removeAttachment = (index) => {
    setAttachments((current) => current.filter((_, i) => i !== index));
  };

  const clearAttachments = () => {
    setAttachments([]);
    setLocation(null);
    setSelectedImage(null);
    setIsViewOnce(false);
  };

  const selectUser = (conversationUser) => {
    setEditingMessageId(null);
    setEditingText('');
    setUnreadCounts((prev) => {
      if (!prev[conversationUser._id]) return prev;
      const next = { ...prev };
      delete next[conversationUser._id];
      return next;
    });

    if (selectedUser?._id === conversationUser._id) {
      setMessagesLoading(true);
      messageService
        .getMessages(conversationUser._id)
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setMessages(list);
          if (list.length > 0) {
            setLastMessages((prev) => ({
              ...prev,
              [conversationUser._id]: list[list.length - 1],
            }));
          }
        })
        .catch((error) => toast.error(error.response?.data?.message || 'Could not load messages'))
        .finally(() => setMessagesLoading(false));
    } else {
      setMessages([]);
      setMessagesLoading(true);
    }
    setSelectedUser(conversationUser);
    if (window.matchMedia('(max-width: 767px)').matches) {
      setShowSidebar(false);
    }
  };

  const onlineCount = useMemo(
    () => users.filter((u) => isOnline(u._id)).length,
    [users, isOnline],
  );

  const totalUnread = useMemo(
    () => Object.values(unreadCounts).reduce((sum, count) => sum + count, 0),
    [unreadCounts],
  );

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filterMode === 'online' && !isOnline(u._id)) return false;
      if (filterMode === 'unread' && !(unreadCounts[u._id] > 0)) return false;
      if (!query) return true;
      return `${u.fullName || ''} ${u.email || ''}`.toLowerCase().includes(query);
    });
  }, [users, searchQuery, filterMode, isOnline, unreadCounts]);

  const sharedMedia = useMemo(() => {
    const items = [];
    messages.forEach((m) => {
      if (m.isDeleted || !Array.isArray(m.attachments)) return;
      m.attachments.forEach((att, idx) => {
        if (att.type === 'image' && att.url) {
          items.push({ id: `${m._id}-${idx}`, ...att });
        }
      });
    });
    return items.slice(-9).reverse();
  }, [messages]);

  const hasContentToSend =
    Boolean(newMessage.trim()) ||
    Boolean(selectedImage) ||
    attachments.length > 0 ||
    Boolean(location);

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-background">
      {/* Middle Conversation Sidebar */}
      <section
        aria-label="Conversations"
        className={`${
          showSidebar ? 'flex' : 'hidden md:flex'
        } h-full w-full shrink-0 flex-col border-r border-border bg-sidebar md:w-[324px] lg:w-[348px]`}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate text-[20px] font-semibold tracking-tight text-foreground">
              Messages
            </h1>
            <span className="rounded-full border border-border bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {users.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/rooms')}
            aria-label="Open rooms"
            title="Open rooms"
            className="btn-gold-gradient grid size-8 shrink-0 place-items-center rounded-[9px]"
          >
            <Hash className="size-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Search & Filter Tabs */}
        <div className="shrink-0 space-y-3 border-b border-border p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-subtle" />
            <Input
              ref={searchInputRef}
              type="search"
              placeholder="Search conversations..."
              aria-label="Search users"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-9 rounded-[10px] border-border bg-surface-secondary pr-16 pl-9 text-[13px] shadow-none placeholder:text-text-subtle focus-visible:border-[var(--gold-border)] focus-visible:ring-1 focus-visible:ring-primary/25"
            />
            <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-[5px] border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-text-subtle sm:inline-block">
              Ctrl K
            </kbd>
          </div>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Conversation filters">
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium transition-colors duration-150 ${
                filterMode === 'all'
                  ? 'border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
                  : 'border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              All ({users.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'online'}
              onClick={() => setFilterMode('online')}
              className={`flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium transition-colors duration-150 ${
                filterMode === 'online'
                  ? 'border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
                  : 'border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              <span className="size-1.5 rounded-full bg-[#10B981]" />
              Online ({onlineCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'unread'}
              onClick={() => setFilterMode('unread')}
              className={`rounded-[8px] px-2.5 py-1.5 text-[12px] font-medium transition-colors duration-150 ${
                filterMode === 'unread'
                  ? 'border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary'
                  : 'border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              Unread{totalUnread > 0 ? ` (${totalUnread})` : ''}
            </button>
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {loading ? (
            <div className="space-y-1 p-1">
              {[0, 1, 2, 3, 4, 5].map((skeleton) => (
                <div key={skeleton} className="flex items-center gap-3 rounded-[12px] p-2.5">
                  <div className="size-10 shrink-0 animate-pulse rounded-full bg-surface-elevated" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-surface-elevated" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-surface-elevated/65" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
              <div className="mb-3 grid size-11 place-items-center rounded-[12px] border border-border bg-surface-secondary text-text-subtle">
                <MessageSquare className="size-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {users.length === 0
                  ? 'No conversations yet'
                  : filterMode === 'online'
                    ? 'No one is online right now'
                    : filterMode === 'unread'
                      ? 'You are all caught up'
                      : 'No users match your search.'}
              </p>
              <p className="mt-1 text-xs text-text-subtle">
                {users.length === 0
                  ? 'Add friends from Contacts to start chatting.'
                  : filterMode === 'unread'
                    ? 'New unread messages will appear here.'
                    : 'Try adjusting your search or filter.'}
              </p>
            </div>
          ) : (
            filteredUsers.map((conversationUser) => {
              const online = isOnline(conversationUser._id);
              const isSelected = selectedUser?._id === conversationUser._id;
              const unread = unreadCounts[conversationUser._id] || 0;
              const lastMsg = lastMessages[conversationUser._id];
              const preview = getPreviewText(lastMsg) || conversationUser.bio || conversationUser.email;

              return (
                <button
                  key={conversationUser._id}
                  type="button"
                  onClick={() => selectUser(conversationUser)}
                  className={`group relative flex w-full items-center gap-3 rounded-[12px] border p-2.5 text-left transition-colors duration-150 ${
                    isSelected
                      ? 'border-[var(--gold-border)] bg-[var(--gold-selected)] text-foreground'
                      : 'border-transparent hover:bg-accent'
                  }`}
                >
                  <Avatar
                    src={conversationUser.profilePic}
                    alt={conversationUser.fullName}
                    online={online}
                    size="lg"
                    ringClassName="ring-sidebar"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-[14px] font-semibold text-foreground">
                        {conversationUser.fullName}
                      </h3>
                      {lastMsg?.createdAt ? (
                        <span className="shrink-0 text-[11px] text-text-subtle tabular-nums">
                          {formatShortTime(lastMsg.createdAt)}
                        </span>
                      ) : online ? (
                        <span className="shrink-0 text-[11px] font-medium text-[#10B981]">
                          Online
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-[12.5px] ${
                          unread > 0 ? 'font-medium text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {preview}
                      </p>
                      {unread > 0 && (
                        <span
                          className="grid min-w-[18px] shrink-0 place-items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#141414] tabular-nums"
                          style={{ background: 'var(--gold-gradient)' }}
                        >
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Main Conversation Panel */}
      <section
        className={`${
          !showSidebar ? 'flex' : 'hidden md:flex'
        } relative min-h-0 min-w-0 flex-1 flex-col bg-background`}
      >
        {selectedUser ? (
          <>
            {/* Conversation Header */}
            <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-sidebar px-4 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setShowSidebar(true)}
                  aria-label="Show conversations"
                  title="Show conversations"
                  className="shrink-0 text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
                >
                  <ArrowLeft className="size-[18px]" />
                </Button>
                <Avatar
                  src={selectedUser.profilePic}
                  alt={selectedUser.fullName}
                  online={isOnline(selectedUser._id)}
                  size="md"
                  ringClassName="ring-sidebar"
                />
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-semibold text-foreground">
                    {selectedUser.fullName}
                  </h2>
                  <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                    <span
                      className={`size-1.5 rounded-full ${
                        isOnline(selectedUser._id) ? 'bg-[#10B981]' : 'bg-text-subtle'
                      }`}
                    />
                    {isOnline(selectedUser._id) ? 'Active now' : 'Offline'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => startDirectCall(selectedUser, 'audio')}
                  disabled={isInCall}
                  aria-label="Voice call"
                  title="Voice call"
                  className="rounded-[9px] text-muted-foreground hover:bg-accent hover:text-primary"
                >
                  <Phone className="size-[17px]" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => startDirectCall(selectedUser, 'video')}
                  disabled={isInCall}
                  aria-label="Video call"
                  title="Video call"
                  className="rounded-[9px] text-muted-foreground hover:bg-accent hover:text-primary"
                >
                  <Video className="size-[18px]" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setShowInfoPanel((prev) => !prev)}
                  aria-label="Toggle contact info"
                  title="Contact info"
                  className={`rounded-[9px] transition-colors ${
                    showInfoPanel
                      ? 'bg-[var(--gold-selected)] text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <Info className="size-[17px]" />
                </Button>
              </div>
            </header>

            {/* Body + Optional Info Drawer */}
            <div className="relative flex min-h-0 flex-1 overflow-hidden">
              <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                {/* Subtle static champagne-gold wave background */}
                {!user?.chatBackground && <ChatWaveBackground />}

                {/* Messages Stream */}
                <div
                  className="relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
                  style={
                    user?.chatBackground
                      ? {
                          backgroundImage: `linear-gradient(rgba(20,20,20,0.68), rgba(20,20,20,0.68)), url(${user.chatBackground})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }
                      : undefined
                  }
                >
                  {messagesLoading ? (
                    <div className="flex h-full items-center justify-center">
                      <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                        Loading messages...
                      </div>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                      <Avatar
                        src={selectedUser.profilePic}
                        alt={selectedUser.fullName}
                        size="xl"
                        online={isOnline(selectedUser._id)}
                        ringClassName="ring-background"
                      />
                      <h3 className="mt-4 text-[16px] font-semibold text-foreground">
                        {selectedUser.fullName}
                      </h3>
                      <p className="mt-1 max-w-xs text-[13px] text-muted-foreground">
                        This is the start of your conversation. Send a message below to begin.
                      </p>
                    </div>
                  ) : (
                    <div className="mx-auto flex w-full max-w-4xl flex-col">
                      {messages.map((message, index) => {
                        const senderId = getId(message.senderId);
                        const isMine = senderId === currentUserId;
                        const prevMessage = messages[index - 1];
                        const nextMessage = messages[index + 1];
                        const dayKey = getDayKey(message.createdAt);
                        const prevDayKey = prevMessage ? getDayKey(prevMessage.createdAt) : '';
                        const showDayDivider = dayKey !== prevDayKey;
                        const isFirstInGroup =
                          showDayDivider ||
                          !prevMessage ||
                          getId(prevMessage.senderId) !== senderId;
                        const isLastInGroup =
                          !nextMessage ||
                          getDayKey(nextMessage.createdAt) !== dayKey ||
                          getId(nextMessage.senderId) !== senderId;

                        const isEditing = editingMessageId === message._id;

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
                              className={`group flex items-end gap-2 ${
                                isMine ? 'justify-end' : 'justify-start'
                              } ${isFirstInGroup ? 'mt-3.5' : 'mt-1'}`}
                            >
                              {!isMine && (
                                <div className="w-7 shrink-0">
                                  {isLastInGroup && (
                                    <Avatar
                                      src={selectedUser.profilePic}
                                      alt={selectedUser.fullName}
                                      size="xs"
                                    />
                                  )}
                                </div>
                              )}

                              {/* Hover Actions (Outgoing) */}
                              {isMine && !message.isDeleted && !isEditing && (
                                <div className="flex shrink-0 items-center gap-0.5 rounded-[10px] border border-border bg-popover p-0.5 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                                  {message.text && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleCopyText(message.text)}
                                        aria-label="Copy message"
                                        title="Copy"
                                        className="rounded-[7px] p-1.5 text-muted-foreground transition-colors hover:bg-[var(--gold-selected)] hover:text-foreground"
                                      >
                                        <Copy className="size-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMessageId(message._id);
                                          setEditingText(message.text);
                                        }}
                                        aria-label="Edit message"
                                        title="Edit"
                                        className="rounded-[7px] p-1.5 text-muted-foreground transition-colors hover:bg-[var(--gold-selected)] hover:text-foreground"
                                      >
                                        <Pencil className="size-3.5" />
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMessage(message._id)}
                                    aria-label="Delete message"
                                    title="Delete"
                                    className="rounded-[7px] p-1.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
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
                                {message.isDeleted ? (
                                  <p>Message deleted</p>
                                ) : isEditing ? (
                                  <div className="min-w-[180px] space-y-2">
                                    <Input
                                      value={editingText}
                                      onChange={(e) => setEditingText(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveEdit(message._id);
                                        if (e.key === 'Escape') {
                                          setEditingMessageId(null);
                                          setEditingText('');
                                        }
                                      }}
                                      autoFocus
                                      className="h-8 border-[#141414]/25 bg-black/10 text-sm text-[#141414] placeholder:text-[#141414]/55"
                                    />
                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMessageId(null);
                                          setEditingText('');
                                        }}
                                        className="rounded-md px-2 py-1 text-[11px] font-medium text-[#141414]/75 hover:bg-black/10"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSaveEdit(message._id)}
                                        className="inline-flex items-center gap-1 rounded-md bg-[#141414] px-2.5 py-1 text-[11px] font-medium text-[#E8C98A] hover:opacity-90"
                                      >
                                        <Check className="size-3" /> Save
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    {message.text && (
                                      <p className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.5]">
                                        {message.text}
                                      </p>
                                    )}

                                    {Array.isArray(message.attachments) &&
                                      message.attachments.length > 0 && (
                                        <div className={`${message.text ? 'mt-2' : ''} space-y-2`}>
                                          {message.attachments.map((attachment, idx) => (
                                            <div key={idx}>
                                              {attachment.type === 'image' && (
                                                <button
                                                  type="button"
                                                  onClick={() => setLightboxImage(attachment.url)}
                                                  className="block overflow-hidden rounded-[12px] ring-1 ring-black/15 transition-opacity hover:opacity-95"
                                                >
                                                  <img
                                                    src={attachment.url}
                                                    alt={attachment.name || 'Attachment'}
                                                    className="max-h-72 w-auto rounded-[12px] object-cover"
                                                  />
                                                </button>
                                              )}
                                              {attachment.type === 'video' && (
                                                <video
                                                  src={attachment.url}
                                                  controls
                                                  className="max-h-72 max-w-full rounded-[12px]"
                                                />
                                              )}
                                              {attachment.type === 'audio' && (
                                                <audio
                                                  src={attachment.url}
                                                  controls
                                                  className="w-full min-w-[220px]"
                                                />
                                              )}
                                              {attachment.type === 'document' && (
                                                <a
                                                  href={attachment.url}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] transition-colors ${
                                                    isMine
                                                      ? 'bg-[#141414]/12 text-[#141414] hover:bg-[#141414]/20'
                                                      : 'border border-border bg-surface-secondary text-foreground hover:bg-accent'
                                                  }`}
                                                >
                                                  <FileText className="size-4 shrink-0" />
                                                  <span className="truncate font-medium">
                                                    {attachment.name || 'Document'}
                                                  </span>
                                                  <ExternalLink className="ml-auto size-3.5 shrink-0 opacity-70" />
                                                </a>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                    {message.location && (
                                      <a
                                        href={`https://www.google.com/maps?q=${message.location.latitude},${message.location.longitude}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`mt-2 flex items-center gap-2.5 rounded-[10px] px-3 py-2 transition-colors ${
                                          isMine
                                            ? 'bg-[#141414]/12 text-[#141414] hover:bg-[#141414]/20'
                                            : 'border border-border bg-surface-secondary text-foreground hover:bg-accent'
                                        }`}
                                      >
                                        <MapPin className="size-4 shrink-0 text-destructive" />
                                        <div className="min-w-0">
                                          <p className="truncate text-[12px] font-semibold">
                                            {message.location.placeName || 'Shared location'}
                                          </p>
                                          <p className="truncate text-[11px] opacity-75">
                                            {message.location.address}
                                          </p>
                                        </div>
                                      </a>
                                    )}

                                    <div
                                      className={`mt-1 flex items-center gap-1 text-[11px] ${
                                        isMine
                                          ? 'justify-end text-[#141414]/70'
                                          : 'text-text-subtle'
                                      }`}
                                    >
                                      {message.isViewOnce && (
                                        <span className="inline-flex items-center gap-0.5">
                                          <Eye className="size-3" />
                                          View once ·
                                        </span>
                                      )}
                                      {message.isEdited && <span>edited ·</span>}
                                      <span className="tabular-nums">
                                        {formatShortTime(message.createdAt)}
                                      </span>
                                      {isMine &&
                                        (message.isRead ? (
                                          <CheckCheck className="ml-0.5 size-3.5" aria-label="Read" />
                                        ) : (
                                          <Check className="ml-0.5 size-3.5" aria-label="Sent" />
                                        ))}
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* Hover Actions (Incoming Copy) */}
                              {!isMine && !message.isDeleted && message.text && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(message.text)}
                                  aria-label="Copy message"
                                  title="Copy"
                                  className="shrink-0 rounded-[8px] border border-border bg-popover p-1.5 text-muted-foreground opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 hover:bg-[var(--gold-selected)] hover:text-foreground focus-visible:opacity-100"
                                >
                                  <Copy className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                {/* Message Composer */}
                <div className="relative z-10 shrink-0 border-t border-border bg-sidebar px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
                  <div className="mx-auto w-full max-w-4xl">
                    {/* Attachments Preview Tray */}
                    {(selectedImage || attachments.length > 0 || location || isViewOnce) && (
                      <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-[12px] border border-border bg-surface-elevated p-2">
                        {isViewOnce && (
                          <Badge variant="gold" className="gap-1">
                            <Eye className="size-3" />
                            View once
                            <button
                              type="button"
                              onClick={() => setIsViewOnce(false)}
                              className="ml-0.5 hover:opacity-80"
                              aria-label="Disable view once"
                            >
                              <X className="size-3" />
                            </button>
                          </Badge>
                        )}
                        {selectedImage && (
                          <div className="relative">
                            <img
                              src={selectedImage}
                              alt="Selected preview"
                              className="size-14 rounded-[10px] object-cover ring-1 ring-border"
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedImage(null)}
                              aria-label="Remove image"
                              className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-destructive text-white shadow"
                            >
                              <X className="size-3" />
                            </button>
                          </div>
                        )}
                        {attachments.map((att, idx) => (
                          <div
                            key={idx}
                            className="flex max-w-[200px] items-center gap-2 rounded-[8px] border border-border bg-surface-secondary px-2.5 py-1.5 text-xs text-foreground"
                          >
                            {att.type === 'image' && (
                              <ImageIcon className="size-3.5 shrink-0 text-primary" />
                            )}
                            {att.type === 'video' && (
                              <Video className="size-3.5 shrink-0 text-primary" />
                            )}
                            {att.type === 'audio' && (
                              <Mic className="size-3.5 shrink-0 text-[#10B981]" />
                            )}
                            {att.type === 'document' && (
                              <FileText className="size-3.5 shrink-0 text-gold-light" />
                            )}
                            <span className="truncate">{att.name}</span>
                            <button
                              type="button"
                              onClick={() => removeAttachment(idx)}
                              aria-label={`Remove ${att.name}`}
                              className="shrink-0 text-text-subtle hover:text-destructive"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ))}
                        {location && (
                          <div className="flex max-w-[220px] items-center gap-2 rounded-[8px] border border-border bg-surface-secondary px-2.5 py-1.5 text-xs text-foreground">
                            <MapPin className="size-3.5 shrink-0 text-destructive" />
                            <span className="truncate">{location.placeName}</span>
                            <button
                              type="button"
                              onClick={() => setLocation(null)}
                              aria-label="Remove location"
                              className="shrink-0 text-text-subtle hover:text-destructive"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={clearAttachments}
                          className="ml-auto px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                          Clear all
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendMessage}
                      className="flex items-end gap-2 rounded-[18px] border border-border bg-surface-elevated px-2 py-2 transition-colors duration-150 focus-within:border-[var(--gold-border)] focus-within:ring-1 focus-within:ring-primary/25"
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={uploading}
                              aria-label="Attach file"
                              title="Attach"
                              className="mb-0.5 shrink-0 rounded-full text-muted-foreground hover:bg-[var(--gold-selected)] hover:text-primary"
                            />
                          }
                        >
                          {uploading ? (
                            <Loader2 className="size-[18px] animate-spin text-primary" />
                          ) : (
                            <Paperclip className="size-[18px]" />
                          )}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="top" align="start" className="w-56">
                          <DropdownMenuItem onClick={() => imageInputRef.current?.click()}>
                            <ImageIcon className="text-primary" />
                            <span>Image</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => videoInputRef.current?.click()}>
                            <Video className="text-primary" />
                            <span>Video file</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => audioInputRef.current?.click()}>
                            <Mic className="text-[#10B981]" />
                            <span>Audio file</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => docInputRef.current?.click()}>
                            <FileText className="text-gold-light light:text-primary" />
                            <span>Document</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setRecorderMode('audio')}>
                            <Mic className="text-[#10B981]" />
                            <span>Voice message</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setRecorderMode('video')}>
                            <Video className="text-primary" />
                            <span>Video message</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleLocationShare}>
                            <MapPin className="text-destructive" />
                            <span>Share location</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setIsViewOnce((v) => !v)}>
                            {isViewOnce ? (
                              <EyeOff className="text-primary" />
                            ) : (
                              <Eye className="text-primary" />
                            )}
                            <span>{isViewOnce ? 'Disable view once' : 'Send as view once'}</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>

                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, 'image');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, 'video');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <input
                        ref={audioInputRef}
                        type="file"
                        accept="audio/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, 'audio');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <input
                        ref={docInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, 'document');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />

                      <textarea
                        ref={messageInputRef}
                        rows={1}
                        value={newMessage}
                        onChange={(event) => setNewMessage(event.target.value)}
                        onKeyDown={handleComposerKeyDown}
                        placeholder={`Message ${selectedUser.fullName}...`}
                        aria-label="Type a message"
                        className="max-h-[136px] min-h-[36px] flex-1 resize-none bg-transparent px-1.5 py-2 text-[14.5px] leading-snug text-foreground outline-none placeholder:text-text-subtle"
                      />

                      <button
                        type="submit"
                        aria-label="Send message"
                        title="Send message"
                        disabled={!hasContentToSend || sending || uploading}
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
              </div>

              {/* Optional Contact Info Panel */}
              {showInfoPanel && (
                <aside className="relative z-10 hidden w-72 shrink-0 flex-col border-l border-border bg-sidebar lg:flex">
                  <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
                    <span className="text-[11px] font-semibold tracking-wider text-text-subtle uppercase">
                      Contact info
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowInfoPanel(false)}
                      aria-label="Close contact info"
                      className="rounded-md p-1 text-text-subtle transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 space-y-6 overflow-y-auto p-5">
                    <div className="flex flex-col items-center text-center">
                      <Avatar
                        src={selectedUser.profilePic}
                        alt={selectedUser.fullName}
                        online={isOnline(selectedUser._id)}
                        size="xl"
                        ringClassName="ring-sidebar"
                      />
                      <h3 className="mt-3 text-[16px] font-semibold text-foreground">
                        {selectedUser.fullName}
                      </h3>
                      <p className="text-[12.5px] text-muted-foreground">{selectedUser.email}</p>
                      <Badge
                        variant={isOnline(selectedUser._id) ? 'success' : 'default'}
                        className="mt-2.5"
                      >
                        {isOnline(selectedUser._id) ? 'Online' : 'Offline'}
                      </Badge>
                    </div>

                    {selectedUser.bio && (
                      <div className="space-y-1.5 border-t border-border pt-4">
                        <p className="text-[11px] font-semibold tracking-wider text-text-subtle uppercase">
                          About
                        </p>
                        <p className="text-[13px] leading-relaxed text-foreground/90">
                          {selectedUser.bio}
                        </p>
                      </div>
                    )}

                    <div className="space-y-2.5 border-t border-border pt-4">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold tracking-wider text-text-subtle uppercase">
                          Shared photos
                        </p>
                        <span className="text-[11px] text-text-subtle tabular-nums">
                          {sharedMedia.length}
                        </span>
                      </div>
                      {sharedMedia.length === 0 ? (
                        <p className="text-xs text-text-subtle">No photos shared yet.</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5">
                          {sharedMedia.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setLightboxImage(item.url)}
                              className="aspect-square overflow-hidden rounded-[8px] ring-1 ring-border transition-opacity hover:opacity-85"
                            >
                              <img
                                src={item.url}
                                alt={item.name || 'Shared photo'}
                                className="size-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </aside>
              )}
            </div>
          </>
        ) : (
          /* Empty State */
          <div className="relative flex flex-1 items-center justify-center p-6">
            <ChatWaveBackground />
            <div className="animate-soft-rise relative z-10 max-w-md text-center">
              <div className="mx-auto mb-5 grid size-16 place-items-center rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                <MessageSquare className="size-7" />
              </div>
              <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
                Your conversations, refined
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                Select a conversation to pick up where you left off, or press{' '}
                <kbd className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                  Ctrl K
                </kbd>{' '}
                to jump straight to someone.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <div className="rounded-full border border-border bg-card px-3.5 py-1.5 text-[12px] text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{users.length}</span>{' '}
                  contacts
                </div>
                <div className="rounded-full border border-border bg-card px-3.5 py-1.5 text-[12px] text-muted-foreground">
                  <span className="mr-1.5 inline-block size-1.5 rounded-full bg-[#10B981]" />
                  <span className="font-semibold text-foreground tabular-nums">{onlineCount}</span>{' '}
                  online now
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Media Recorder */}
      {recorderMode && (
        <MediaRecorderDialog
          mode={recorderMode}
          onClose={() => setRecorderMode(null)}
          onRecorded={(file, type) => handleFileUpload(file, type)}
        />
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close preview"
            className="absolute top-4 right-4 rounded-full border border-border bg-surface-elevated p-2 text-foreground transition-colors hover:border-[var(--gold-border)]"
          >
            <X className="size-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Full preview"
            className="max-h-[88vh] max-w-[92vw] rounded-[14px] object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

export default Chat;
