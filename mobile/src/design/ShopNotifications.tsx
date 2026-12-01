import { useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarDays, CheckCircle2, X } from 'lucide-react-native';
import { Screen, SearchBox, Txt, usePalette } from './ui';
import { QueryState } from './UserScreens';
import { useOwnedShop } from './data';
import type { Notification } from './useNotificationToasts';
import { NotificationMenu } from './NotificationMenu';
import { matchesNotification, type ReadFilter, type TimeFilter } from './notification-presentation';

type NotificationInboxProps = {
  items: Notification[]; allItems: Notification[]; archived: boolean; setArchived: (value: boolean) => void;
  loading: boolean; error: unknown; actionError: string; retry: () => void;
  removeRead: () => void; markAll: () => Promise<void>; busy: boolean;
  renderItem: (item: Notification, shopName?: string) => ReactNode; wrapList: (children: ReactNode) => ReactNode;
  renderHeader?: (menu: ReactNode) => ReactNode;
  shopName?: string;
};

export function ShopNotifications(props: NotificationInboxProps) {
  const owned = useOwnedShop();
  return <NotificationInbox {...props} shopName={owned.data?.shopName} />;
}

export function NotificationInbox({ items, allItems, archived, setArchived, loading, error, actionError, retry, removeRead, markAll, busy, renderItem, wrapList, renderHeader, shopName }: NotificationInboxProps) {
  const palette = usePalette();
  const [search, setSearch] = useState('');
  const [read, setRead] = useState<ReadFilter>('Unread');
  const [time, setTime] = useState<TimeFilter>('Any time');
  const [marking, setMarking] = useState(false);
  const markingRef = useRef(false);
  const unreadCount = allItems.filter(item => !item.readAt).length;
  const readCount = allItems.length - unreadCount;
  const counts = { All: items.length, Unread: items.filter(item => !item.readAt).length, Read: items.filter(item => !!item.readAt).length };
  const filtered = items.filter(item => matchesNotification(item, search, read, time));
  const activeFilters = !!search.trim() || read !== 'All' || time !== 'Any time';
  const caughtUp = read === 'Unread' && !counts.Unread && !search.trim() && time === 'Any time';
  const clear = () => { setSearch(''); setRead('All'); setTime('Any time'); };
  const disabled = busy || marking || !unreadCount || !!error || loading;
  async function handleMarkAll() {
    if (disabled || markingRef.current) return;
    markingRef.current = true;
    setMarking(true);
    try { await markAll(); }
    finally { markingRef.current = false; setMarking(false); }
  }
  const menu = <NotificationMenu label="Notification options" more options={[
    { label: marking ? 'Marking as read…' : 'Mark all as read', disabled, onPress: () => { void handleMarkAll(); } },
    { label: archived ? 'Show inbox' : 'Show archived', onPress: () => { setArchived(!archived); clear(); } },
    { label: `Delete read (${readCount})`, destructive: true, disabled: busy || marking || !readCount, onPress: removeRead },
  ]} />;
  return <Screen title="Notifications" scroll={false} header={renderHeader?.(menu)} right={menu}>
    {wrapList(<View style={{ gap: 24 }}>
      {archived && <Txt accessibilityRole="header" style={{ fontSize: 18, fontWeight: '600' }}>Archived notifications</Txt>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}><SearchBox value={search} onChangeText={setSearch} placeholder="Search notifications or order number" /></View>
        <NotificationMenu label="Filter by time" active={time !== 'Any time'} icon={<CalendarDays size={22} color={time !== 'Any time' ? 'white' : palette.primary} />}
          options={(['Any time', 'Today', 'Last 7 days'] as const).map(value => ({ label: value, selected: time === value, onPress: () => setTime(value) }))} />
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="Notification status" style={{ flexDirection: 'row', borderRadius: 18, padding: 5, backgroundColor: palette.soft }}>
        {(['All', 'Unread', 'Read'] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={`${value} ${counts[value]}`} accessibilityState={{ selected: read === value }} aria-selected={read === value} onPress={() => setRead(value)}
          style={{ flex: 1, minHeight: 48, paddingHorizontal: 4, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 14, backgroundColor: read === value ? palette.primary : 'transparent' }}>
          <Txt style={{ fontSize: 14, fontWeight: '600', color: read === value ? 'white' : palette.primary }}>{value} {counts[value]}</Txt>
        </Pressable>)}
      </View>
      {time !== 'Any time' && <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${time} filter`} accessibilityHint="Show notifications from any time" onPress={() => setTime('Any time')}
        style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, borderWidth: 1, borderColor: palette.primary, backgroundColor: pressed ? 'white' : palette.soft, flexDirection: 'row', alignItems: 'center', gap: 8 })}>
        <Txt style={{ color: palette.primary, fontSize: 14, fontWeight: '600' }}>{time}</Txt><X size={16} color={palette.primary} />
      </Pressable>}
      <QueryState loading={loading} error={error} retry={retry} />
      {!!actionError && <Txt accessibilityRole="alert" style={{ color: palette.danger }}>{actionError}</Txt>}
      {['Today', 'Earlier'].map(group => {
        const groupItems = filtered.filter(item => (new Date(item.createdAt).toDateString() === new Date().toDateString()) === (group === 'Today'));
        return groupItems.length ? <View key={group} style={{ gap: 14 }}><Txt accessibilityRole="header" style={{ fontSize: 12, fontWeight: '600', letterSpacing: 1, color: palette.muted }}>{group.toUpperCase()}</Txt>{groupItems.map(item => renderItem(item, shopName))}</View> : null;
      })}
      {!loading && !error && !filtered.length && <View style={{ paddingVertical: 32, alignItems: 'center', gap: 12 }}>
        <CheckCircle2 size={36} color={palette.primary} />
        <Txt style={{ fontSize: 20, fontWeight: '600', textAlign: 'center' }}>{caughtUp ? "You're all caught up" : activeFilters ? 'No notifications match your filters' : archived ? 'No archived notifications' : 'No notifications yet'}</Txt>
        {activeFilters && <Pressable accessibilityRole="button" accessibilityLabel="Clear filters" onPress={clear} style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}><Txt style={{ color: palette.primary, fontWeight: '600', textDecorationLine: 'underline' }}>Clear filters</Txt></Pressable>}
      </View>}
    </View>)}
  </Screen>;
}
