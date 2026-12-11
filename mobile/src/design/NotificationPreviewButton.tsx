import { useRef, useState } from 'react';
import { View } from 'react-native';
import { IconButton, usePalette } from './ui';
import { NotificationBell } from './NotificationBell';
import { RecentNotificationsModal } from './RecentNotificationsModal';

export function NotificationPreviewButton({ shopMode = false, audience, shopName, label = 'Notifications', size = 44, color }: {
  shopMode?: boolean; audience?: 'rider'; shopName?: string; label?: string; size?: number; color?: string;
}) {
  const palette = usePalette();
  const trigger = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  return <>
    <View ref={trigger} collapsable={false}>
      <IconButton label={label} size={size} onPress={() => trigger.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }))}>
        <NotificationBell shopMode={shopMode} audience={audience} size={22} color={color || palette.primary} />
      </IconButton>
    </View>
    {anchor && <RecentNotificationsModal shopMode={shopMode} audience={audience} shopName={shopName} anchor={anchor} onClose={() => setAnchor(null)} />}
  </>;
}
