import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/use-auth';
import { useSocket } from '@/hooks/use-socket';
import { userService } from '@/services/user.service';
import { messageService } from '@/services/message.service';
import { roomService } from '@/services/room.service';
import Avatar from '@/components/ui/Avatar';
import Badge from '@/components/ui/Badge';
import AppFooter from '@/components/AppFooter';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.tsx';
import {
  Users,
  MessageSquare,
  Hash,
  Activity,
  BarChart3,
  PieChart as PieChartIcon,
  ArrowUpRight,
  Lock,
  Globe,
  UserPlus,
  Loader2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const STATUS_COLORS = ['#10B981', '#3F3F46'];

const StatCard = ({ icon: Icon, label, value, sublabel, accentClass }) => (
  <Card className="rounded-[12px] border-border bg-card transition-colors duration-150 hover:border-[var(--gold-border)]">
    <CardContent className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
          {sublabel && <p className="mt-1 text-xs text-muted-foreground">{sublabel}</p>}
        </div>
        <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${accentClass}`}>
          <Icon className="size-5" />
        </div>
      </div>
    </CardContent>
  </Card>
);

const Dashboard = () => {
  const [friends, setFriends] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { onlineUsers = [] } = useSocket();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([
      userService.getFriends(),
      messageService.getUsers(),
      roomService.getUserRooms(),
    ])
      .then(([friendsData, contactsData, roomsData]) => {
        if (!active) return;
        setFriends(Array.isArray(friendsData) ? friendsData : []);
        setContacts(Array.isArray(contactsData) ? contactsData : []);
        setRooms(Array.isArray(roomsData) ? roomsData : []);
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || 'Could not load activity data');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isOnline = useCallback(
    (person) => onlineUsers.includes(person._id) || Boolean(person.isOnline),
    [onlineUsers],
  );

  const onlineFriends = useMemo(
    () => friends.filter((f) => isOnline(f)),
    [friends, isOnline],
  );

  const roomChartData = useMemo(() => {
    return rooms.slice(0, 6).map((room) => ({
      name: room.name?.length > 12 ? `${room.name.slice(0, 12)}…` : room.name || 'Room',
      members: room.members?.length ?? 0,
    }));
  }, [rooms]);

  const availabilityData = useMemo(() => {
    const online = onlineFriends.length;
    const offline = Math.max(friends.length - online, 0);
    return [
      { name: 'Online', value: online },
      { name: 'Offline', value: offline },
    ];
  }, [friends.length, onlineFriends.length]);

  const privateRoomsCount = useMemo(
    () => rooms.filter((r) => r.isPrivate).length,
    [rooms],
  );

  const firstName = user?.fullName?.split(/\s+/)[0] || 'there';
  const todayFormatted = new Date().toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-background">
        <div className="flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground shadow-sm">
          <Loader2 className="size-4 animate-spin text-primary" />
          Loading activity overview...
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
        {/* Welcome Header */}
        <header className="animate-soft-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">{todayFormatted}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Here is a live snapshot of your contacts, rooms, and workspace presence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => navigate('/friends')}
              className="rounded-xl border-border bg-card"
            >
              <UserPlus className="size-4" />
              Add contacts
            </Button>
            <Button
              onClick={() => navigate('/chat')}
              className="btn-gold-gradient rounded-[10px]"
            >
              <MessageSquare className="size-4" />
              Open messages
            </Button>
          </div>
        </header>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={Users}
            label="Total Friends"
            value={friends.length}
            sublabel={`${onlineFriends.length} online now`}
            accentClass="bg-[var(--gold-selected)] text-primary"
          />
          <StatCard
            icon={Activity}
            label="Online Friends"
            value={onlineFriends.length}
            sublabel={
              friends.length > 0
                ? `${Math.round((onlineFriends.length / friends.length) * 100)}% active`
                : 'No friends yet'
            }
            accentClass="bg-emerald-500/12 text-[#10B981]"
          />
          <StatCard
            icon={MessageSquare}
            label="Directory Users"
            value={contacts.length}
            sublabel="Available for direct chat"
            accentClass="bg-surface-elevated text-gold-light light:text-primary"
          />
          <StatCard
            icon={Hash}
            label="Joined Rooms"
            value={rooms.length}
            sublabel={`${privateRoomsCount} private · ${rooms.length - privateRoomsCount} public`}
            accentClass="bg-[var(--gold-selected)] text-primary"
          />
        </section>

        {/* Charts Grid */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Room Membership Chart */}
          <Card className="border-border bg-card shadow-sm lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Room membership
                </CardTitle>
                <CardDescription>Number of members across your active rooms</CardDescription>
              </div>
              <BarChart3 className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-4">
              {roomChartData.length === 0 ? (
                <div className="flex h-[250px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-center">
                  <Hash className="mb-2 size-7 text-muted-foreground/60" />
                  <p className="text-sm font-medium text-foreground">No rooms yet</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Create a room to see membership distribution here.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/rooms')}
                    className="mt-4 rounded-xl"
                  >
                    Go to Rooms
                  </Button>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={roomChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke="var(--muted-foreground)"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      stroke="var(--muted-foreground)"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--muted)', opacity: 0.45 }}
                      contentStyle={{
                        backgroundColor: 'var(--popover)',
                        border: '1px solid var(--border)',
                        borderRadius: '12px',
                        color: 'var(--popover-foreground)',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="members" fill="var(--primary)" radius={[8, 8, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Friend Availability Donut */}
          <Card className="border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Friend presence
                </CardTitle>
                <CardDescription>Live online vs offline split</CardDescription>
              </div>
              <PieChartIcon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-2">
              {friends.length === 0 ? (
                <div className="flex h-[250px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-center">
                  <Users className="mb-2 size-7 text-muted-foreground/60" />
                  <p className="text-sm font-medium text-foreground">No friends added</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Connect with people to track availability.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="relative h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={availabilityData}
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="none"
                        >
                          {availabilityData.map((entry, index) => (
                            <Cell key={entry.name} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--popover)',
                            border: '1px solid var(--border)',
                            borderRadius: '12px',
                            color: 'var(--popover-foreground)',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-bold text-foreground tabular-nums">
                        {friends.length}
                      </span>
                      <span className="text-[11px] text-muted-foreground">Friends</span>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-5 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className="size-2 rounded-full bg-[#10B981]" />
                      Online ({onlineFriends.length})
                    </span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className="size-2 rounded-full bg-[#3F3F46]" />
                      Offline ({Math.max(friends.length - onlineFriends.length, 0)})
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Bottom Lists */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Active Rooms */}
          <Card className="border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">Your rooms</CardTitle>
                <CardDescription>Jump back into a group conversation</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/rooms')}
                className="gap-1 text-xs text-primary hover:bg-primary/10"
              >
                View all
                <ArrowUpRight className="size-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {rooms.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No rooms joined yet.
                </p>
              ) : (
                rooms.slice(0, 4).map((room) => (
                  <button
                    key={room._id}
                    type="button"
                    onClick={() => navigate('/rooms')}
                    className="flex w-full items-center gap-3 rounded-xl border border-border/60 bg-muted/25 p-3 text-left transition-colors hover:border-border hover:bg-accent/60"
                  >
                    <div className="grid size-9 shrink-0 place-items-center rounded-[9px] border border-[var(--gold-border)] bg-[var(--gold-selected)] text-primary">
                      {room.isPrivate ? <Lock className="size-4" /> : <Hash className="size-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{room.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {room.description || 'No description'}
                      </p>
                    </div>
                    <Badge variant="default" className="shrink-0 gap-1 tabular-nums">
                      {room.isPrivate ? <Lock className="size-2.5" /> : <Globe className="size-2.5" />}
                      {room.members?.length ?? 0}
                    </Badge>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {/* Friends Quick Access */}
          <Card className="border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  People to message
                </CardTitle>
                <CardDescription>Online friends appear first</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/friends')}
                className="gap-1 text-xs text-primary hover:bg-primary/10"
              >
                Manage
                <ArrowUpRight className="size-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {friends.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Add friends from Contacts to see them here.
                </p>
              ) : (
                [...friends]
                  .sort((a, b) => Number(isOnline(b)) - Number(isOnline(a)))
                  .slice(0, 4)
                  .map((friend) => {
                    const online = isOnline(friend);
                    return (
                      <div
                        key={friend._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/25 p-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar
                            src={friend.profilePic}
                            alt={friend.fullName}
                            size="md"
                            online={online}
                            ringClassName="ring-card"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {friend.fullName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {online ? 'Online now' : friend.email}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/chat?user=${friend._id}`)}
                          className="shrink-0 rounded-lg"
                        >
                          <MessageSquare className="size-3.5" />
                          Chat
                        </Button>
                      </div>
                    );
                  })
              )}
            </CardContent>
          </Card>
        </section>

        <AppFooter className="mt-10" />
      </div>
    </div>
  );
};

export default Dashboard;
