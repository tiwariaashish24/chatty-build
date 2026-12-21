import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useSocket } from '@/hooks/use-socket';
import { useCall } from '@/hooks/use-call';
import { userService } from '@/services/user.service';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import AppFooter from '@/components/AppFooter';
import { Button } from '@/components/ui/button.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Card, CardContent } from '@/components/ui/card.tsx';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs.tsx';
import {
  Search,
  UserPlus,
  UserCheck,
  UserX,
  MessageSquare,
  Users,
  Link2,
  Copy,
  Check,
  Loader2,
  Phone,
  Video,
} from 'lucide-react';

const Friends = () => {
  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [activeTab, setActiveTab] = useState('friends');
  const [loading, setLoading] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [copied, setCopied] = useState(false);
  const { onlineUsers = [], socket } = useSocket();
  const { startDirectCall, isInCall } = useCall();
  const navigate = useNavigate();

  const isOnline = useCallback(
    (person) => {
      const id = typeof person === 'string' ? person : person?._id;
      return onlineUsers.includes(id) || (typeof person === 'object' && Boolean(person?.isOnline));
    },
    [onlineUsers],
  );

  const loadFriends = useCallback(async () => {
    try {
      const data = await userService.getFriends();
      setFriends(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load friends');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFriendRequests = useCallback(async () => {
    try {
      const data = await userService.getFriendRequests();
      setFriendRequests(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load friend requests');
    }
  }, []);

  useEffect(() => {
    let active = true;
    userService
      .getFriends()
      .then((data) => {
        if (active) setFriends(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load friends');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    userService
      .getFriendRequests()
      .then((data) => {
        if (active) setFriendRequests(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load friend requests');
      });

    userService
      .generateInviteCode()
      .then((data) => {
        if (active && data?.inviteCode) setInviteCode(data.inviteCode);
      })
      .catch(() => {
        // Optional enhancement; silently skip if unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!socket) return undefined;

    const handleFriendRequestReceived = () => {
      loadFriendRequests();
      toast.success('New friend request received!');
    };
    const handleFriendRequestAccepted = () => {
      loadFriends();
      toast.success('Friend request accepted!');
    };

    socket.on('friendRequestReceived', handleFriendRequestReceived);
    socket.on('friendRequestAccepted', handleFriendRequestAccepted);

    return () => {
      socket.off('friendRequestReceived', handleFriendRequestReceived);
      socket.off('friendRequestAccepted', handleFriendRequestAccepted);
    };
  }, [socket, loadFriendRequests, loadFriends]);

  const handleSearch = async (event) => {
    const query = event.target.value;
    setSearchQuery(query);

    if (query.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const results = await userService.searchUsers(query);
      setSearchResults(Array.isArray(results) ? results : []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleSendFriendRequest = async (recipientId) => {
    try {
      await userService.sendFriendRequest(recipientId);
      toast.success('Friend request sent!');
      setSearchResults((prev) => prev.filter((u) => u._id !== recipientId));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send friend request');
    }
  };

  const handleAcceptRequest = async (senderId) => {
    try {
      await userService.acceptFriendRequest(senderId);
      toast.success('Friend added!');
      setFriendRequests((prev) => prev.filter((req) => req._id !== senderId));
      loadFriends();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not accept request');
    }
  };

  const handleRejectRequest = async (senderId) => {
    try {
      await userService.rejectFriendRequest(senderId);
      toast.success('Request declined');
      setFriendRequests((prev) => prev.filter((req) => req._id !== senderId));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not reject request');
    }
  };

  const handleRemoveFriend = async (friendId) => {
    try {
      await userService.removeFriend(friendId);
      toast.success('Friend removed');
      setFriends((prev) => prev.filter((f) => f._id !== friendId));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not remove friend');
    }
  };

  const handleCopyInviteLink = async () => {
    if (!inviteCode) {
      navigate('/settings');
      return;
    }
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

  const onlineFriendsCount = useMemo(
    () => friends.filter((f) => isOnline(f)).length,
    [friends, isOnline],
  );

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
        {/* Page Header */}
        <header className="animate-soft-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Contacts
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your friends, review incoming requests, and invite new people.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success" className="gap-1.5 px-3 py-1">
              <span className="size-1.5 rounded-full bg-[#10B981]" />
              {onlineFriendsCount} online
            </Badge>
            <Button
              variant="outline"
              onClick={handleCopyInviteLink}
              className="rounded-xl border-border bg-card"
            >
              {copied ? <Check className="size-4 text-emerald-500" /> : <Link2 className="size-4" />}
              {copied ? 'Link copied' : 'Copy invite link'}
            </Button>
          </div>
        </header>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="h-11 rounded-xl border border-border bg-card p-1">
            <TabsTrigger
              value="friends"
              className="rounded-lg px-4 text-xs font-semibold tracking-normal normal-case text-muted-foreground data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm after:hidden"
            >
              <Users className="size-3.5" />
              Friends ({friends.length})
            </TabsTrigger>
            <TabsTrigger
              value="requests"
              className="rounded-lg px-4 text-xs font-semibold tracking-normal normal-case text-muted-foreground data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm after:hidden"
            >
              <UserPlus className="size-3.5" />
              Requests
              {friendRequests.length > 0 && (
                <span className="ml-1 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {friendRequests.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="add"
              className="rounded-lg px-4 text-xs font-semibold tracking-normal normal-case text-muted-foreground data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm after:hidden"
            >
              <Search className="size-3.5" />
              Add People
            </TabsTrigger>
          </TabsList>

          {/* Friends Tab */}
          <TabsContent value="friends" className="mt-0">
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((idx) => (
                  <Card key={idx} className="border-border bg-card">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="size-11 animate-pulse rounded-full bg-muted" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
                        <div className="h-3 w-4/5 animate-pulse rounded bg-muted/70" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : friends.length === 0 ? (
              <Card className="border-dashed border-border bg-card/60 shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="mb-4 grid size-14 place-items-center rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                    <Users className="size-6" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">No friends yet</h3>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Search for teammates or share your invite link to build your contacts list.
                  </p>
                  <Button
                    onClick={() => setActiveTab('add')}
                    className="mt-5 rounded-xl"
                  >
                    <UserPlus className="size-4" />
                    Add Friends
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {friends.map((friend) => {
                  const online = isOnline(friend);
                  return (
                    <Card
                      key={friend._id}
                      className="group rounded-[12px] border-border bg-card transition-colors duration-150 hover:border-[var(--gold-border)]"
                    >
                      <CardContent className="flex h-full flex-col gap-4 p-4">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={friend.profilePic}
                            alt={friend.fullName}
                            online={online}
                            size="lg"
                            ringClassName="ring-card"
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-sm font-semibold text-foreground">
                              {friend.fullName}
                            </h3>
                            <p className="truncate text-xs text-muted-foreground">{friend.email}</p>
                            <div className="mt-1">
                              <Badge variant={online ? 'success' : 'default'}>
                                {online ? 'Online' : 'Offline'}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        <div className="mt-auto flex items-center gap-2 border-t border-border/60 pt-3">
                          <Button
                            size="sm"
                            onClick={() => navigate(`/chat?user=${friend._id}`)}
                            className="flex-1 rounded-lg"
                          >
                            <MessageSquare className="size-3.5" />
                            Message
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => startDirectCall(friend, 'audio')}
                            disabled={isInCall}
                            aria-label={`Voice call ${friend.fullName}`}
                            title="Voice call"
                            className="rounded-lg text-muted-foreground hover:bg-emerald-500/12 hover:text-emerald-500"
                          >
                            <Phone className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => startDirectCall(friend, 'video')}
                            disabled={isInCall}
                            aria-label={`Video call ${friend.fullName}`}
                            title="Video call"
                            className="rounded-lg text-muted-foreground hover:bg-primary/12 hover:text-primary"
                          >
                            <Video className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleRemoveFriend(friend._id)}
                            aria-label={`Remove ${friend.fullName}`}
                            title="Remove friend"
                            className="rounded-lg text-muted-foreground hover:bg-destructive/12 hover:text-destructive"
                          >
                            <UserX className="size-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Requests Tab */}
          <TabsContent value="requests" className="mt-0 space-y-3">
            {friendRequests.length === 0 ? (
              <Card className="border-dashed border-border bg-card/60 shadow-none">
                <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
                    <UserPlus className="size-6" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">No pending requests</h3>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    When someone sends you a friend request, it will appear right here.
                  </p>
                </CardContent>
              </Card>
            ) : (
              friendRequests.map((request) => (
                <Card key={request._id} className="border-border bg-card shadow-sm">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        src={request.profilePic}
                        alt={request.fullName}
                        online={isOnline(request)}
                        size="lg"
                        ringClassName="ring-card"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {request.fullName}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">{request.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleAcceptRequest(request._id)}
                        className="rounded-lg"
                      >
                        <UserCheck className="size-4" />
                        Accept
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRejectRequest(request._id)}
                        className="rounded-lg text-muted-foreground hover:bg-destructive/12 hover:text-destructive"
                      >
                        <UserX className="size-4" />
                        Decline
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          {/* Add Friends Tab */}
          <TabsContent value="add" className="mt-0 space-y-5">
            {/* Inline Invite Link Card */}
            <Card className="border-[var(--gold-border)] bg-card">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Link2 className="size-4 text-primary" />
                    Invite via personal link
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Share your invite URL so friends can connect with you in one click.
                  </p>
                </div>
                {inviteCode ? (
                  <div className="flex w-full items-center gap-2 sm:w-auto sm:min-w-[300px]">
                    <Input
                      readOnly
                      value={`${window.location.origin}/invite/${inviteCode}`}
                      aria-label="Invite link"
                      className="h-9 flex-1 rounded-lg bg-input text-xs"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleCopyInviteLink}
                      className="shrink-0 rounded-lg"
                    >
                      {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/settings')}
                    className="rounded-lg"
                  >
                    Manage in Settings
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Search Directory */}
            <div className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search people by name or email..."
                  aria-label="Search people"
                  value={searchQuery}
                  onChange={handleSearch}
                  className="h-11 rounded-xl border-border bg-card pl-10"
                />
                {searching && (
                  <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-primary" />
                )}
              </div>

              {searchQuery.trim().length < 2 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/40 py-12 text-center text-sm text-muted-foreground">
                  Type at least 2 characters to search the directory.
                </div>
              ) : !searching && searchResults.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/40 py-12 text-center text-sm text-muted-foreground">
                  No users found matching “{searchQuery}”.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {searchResults.map((result) => (
                    <Card key={result._id} className="border-border bg-card shadow-sm">
                      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar
                            src={result.profilePic}
                            alt={result.fullName}
                            online={isOnline(result)}
                            size="lg"
                            ringClassName="ring-card"
                          />
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-foreground">
                              {result.fullName}
                            </h3>
                            <p className="truncate text-xs text-muted-foreground">{result.email}</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleSendFriendRequest(result._id)}
                          className="shrink-0 rounded-lg"
                        >
                          <UserPlus className="size-4" />
                          Add Friend
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <AppFooter className="mt-10" />
      </div>
    </div>
  );
};

export default Friends;
