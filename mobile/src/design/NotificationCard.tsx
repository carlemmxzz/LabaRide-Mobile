import { Pressable, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Bike, Check, CheckCircle2, ClipboardCheck, Clock, PackageCheck, Pin, WashingMachine } from 'lucide-react-native';
import type { Notification } from './useNotificationToasts';
import { Txt, usePalette } from './ui';
import { notificationPresentation } from './notification-presentation';

const icons = { clipboard: ClipboardCheck, clock: Clock, bike: Bike, package: PackageCheck, washing: WashingMachine, check: CheckCircle2 };
export function NotificationCard({ item, shopName, pinned, onPress, testID = `notification-${item.id}`, style }: {
  item: Notification; shopName?: string; pinned?: boolean; onPress: () => void; testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { width } = useWindowDimensions();
  const palette = usePalette();
  const presentation = notificationPresentation(item);
  const Icon = icons[presentation.icon];
  const read = !!item.readAt;
  const date = new Date(item.createdAt);
  const time = date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${read ? 'Read' : 'Unread'}${pinned ? ', pinned' : ''}: ${item.title}. ${item.message}. ${date.toLocaleString()}`}
    accessibilityHint="Open the related order" onPress={onPress}
    style={({ pressed }) => [style, { flexDirection: 'row', gap: 12, padding: width >= 768 ? 14 : 16, minHeight: width >= 768 ? 96 : 112, borderRadius: 16, borderWidth: 1, borderColor: palette.line, backgroundColor: pressed ? palette.soft : read ? palette.surface : 'white' }]}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: presentation.background, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={23} color={presentation.foreground} />
      {read && <View style={{ position: 'absolute', bottom: -2, right: -2, backgroundColor: 'white', borderRadius: 8 }}><Check size={14} color={palette.muted} /></View>}
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Txt style={{ flex: 1, fontSize: 16, lineHeight: 22, fontWeight: read ? '500' : '600' }}>{item.title}</Txt>
        <Txt style={{ fontSize: 12, lineHeight: 22, color: palette.muted }}>{time}</Txt>
        {!read && <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: palette.primary }} />}
      </View>
      <Txt numberOfLines={2} style={{ fontSize: 14, lineHeight: 21, color: palette.muted }}>{item.message.replace(/^Order\s*#\d+:\s*/i, '')}</Txt>
      <Txt style={{ fontSize: 12, lineHeight: 18, color: read ? palette.muted : palette.primary }}>Order #{item.transactionId}{shopName ? ` · ${shopName}` : ''}</Txt>
      {(!read || pinned) && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>{pinned && <Pin size={12} color={palette.primary} />}<Txt style={{ fontSize: 11, color: palette.muted }}>{read ? 'Pinned' : pinned ? 'Unread · Pinned' : 'Unread'}</Txt></View>}
    </View>
  </Pressable>;
}
