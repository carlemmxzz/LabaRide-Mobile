import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { router, useSegments, type Href } from 'expo-router';
import { ArrowUpRight, LayoutGrid, Shield, Store, UserRound } from 'lucide-react-native';
import { Button, Card, Screen, SettingsFieldContext, Txt, usePalette } from './ui';

export function useDesktopShopSettings() {
  const { width } = useWindowDimensions();
  const segments = useSegments() as string[];
  return Platform.OS === 'web' && width >= 1100 && segments[0] === 'shop';
}

const destinations = [
  { id: 'overview', title: 'Overview', path: '/shop/profile', Icon: LayoutGrid },
  { id: 'account', title: 'Account Information', path: '/shop/profile/account-information', Icon: UserRound },
  { id: 'shop', title: 'Shop Details', path: '/shop/profile/shop-details', Icon: Store },
  { id: 'security', title: 'Security', path: '/shop/profile/security', Icon: Shield },
];

type ShopSaveActions = { dirty: boolean; busy: boolean; onSave: () => void; onDiscard: () => void; title?: string; error?: ReactNode };

export function hasSettingsChanges(saved: Record<string, string> | null, values: Record<string, string>) {
  return saved !== null && Object.keys({ ...saved, ...values }).some(key => (saved[key] ?? '') !== (values[key] ?? ''));
}

export function DesktopShopSettings({ title, description, active, children, saveActions }: {
  title: string; description: string; active: 'overview' | 'account' | 'shop' | 'security'; children: ReactNode; saveActions?: ShopSaveActions;
}) {
  const palette = usePalette();
  return <View style={{ flex: 1, overflow: 'hidden' }}>
    <Screen title="Shop settings" dark={false} back={false} maxWidth={1500} background={palette.surface}>
      <View testID="desktop-shop-settings" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 18, paddingBottom: saveActions ? 110 : 0 }}>
        <View testID="shop-settings-tabs" accessibilityRole="tablist" aria-orientation="vertical" accessibilityLabel="Shop settings navigation"
          style={{ width: 184, padding: 7, gap: 4, backgroundColor: 'white', borderWidth: 1, borderColor: palette.line, borderRadius: 16 }}>
          {destinations.map(({ id, title: label, path, Icon }) => {
            const selected = active === id;
            return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={`Settings: ${label}`} aria-selected={selected}
              onPress={() => { if (!selected) router.push(path as Href); }}
              style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 8,
                borderRadius: 10, backgroundColor: selected || pressed ? palette.soft : 'transparent' })}>
              <Icon size={17} color={selected ? palette.primary : palette.muted} />
              <Txt style={{ fontSize: 12, fontWeight: selected ? '700' : '500', color: selected ? palette.primary : palette.muted }}>{label}</Txt>
            </Pressable>;
          })}
        </View>
        <View testID="shop-settings-content" style={{ flex: 1, minWidth: 0, gap: 14 }}>
          <View style={{ gap: 4, marginBottom: 4 }}>
            <Txt accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -.6 }}>{title}</Txt>
            <Txt style={{ color: palette.muted, fontSize: 13 }}>{description}</Txt>
          </View>
          <SettingsFieldContext.Provider value>{children}</SettingsFieldContext.Provider>
        </View>
      </View>
    </Screen>
    {saveActions && (saveActions.dirty || saveActions.busy) && <SettingsChangeBar {...saveActions} />}
  </View>;
}

export function SettingsChangeBar({ onSave, onDiscard, busy, title = 'Save Changes', error, testID = 'shop-settings-save-bar' }: Omit<ShopSaveActions, 'dirty'> & { testID?: string }) {
  const palette = usePalette();
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    const animation = Animated.timing(slide, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    const show = (reduced: boolean) => {
      if (!active) return;
      if (reduced) slide.setValue(1);
      else animation.start();
    };
    if (Platform.OS === 'web') show(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    else void AccessibilityInfo.isReduceMotionEnabled().then(show, () => show(true));
    return () => { active = false; animation.stop(); };
  }, [slide]);
  const { width } = useWindowDimensions();
  const narrow = width < 480;
  return <Animated.View testID={testID} style={{
    position: 'absolute', bottom: 20, alignSelf: 'center', width: '90%', maxWidth: 680,
    padding: 12, borderRadius: 16, backgroundColor: '#202033', gap: 5, zIndex: 1,
    boxShadow: '0 12px 28px rgba(32, 32, 51, .25)', opacity: slide,
    transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
  }}>
    {error}
    <View style={{ flexDirection: narrow ? 'column' : 'row', gap: 10, alignItems: narrow ? 'stretch' : 'center' }}>
      <View style={{ flex: narrow ? undefined : 1, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: palette.soft, marginLeft: 4 }} />
        <Txt accessibilityLiveRegion="polite" style={{ color: 'white', fontWeight: '700' }}>You have unsaved changes</Txt>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
        <Button title="Discard" disabled={busy} compact color="#3C384D" onPress={onDiscard} />
        <Button title={title} busy={busy} compact color={palette.accent} onPress={onSave} />
      </View>
    </View>
  </Animated.View>;
}

export function SettingsSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const palette = usePalette();
  return <Card style={{ padding: 20, borderRadius: 16, gap: 14 }}>
    <View style={{ gap: 3 }}><Txt accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700' }}>{title}</Txt>{!!description && <Txt style={{ fontSize: 12, lineHeight: 18, color: palette.muted }}>{description}</Txt>}</View>
    {children}
  </Card>;
}

export function SettingsLink({ title, description, onPress }: { title: string; description: string; onPress: () => void }) {
  const palette = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ flex: 1, minWidth: 0, padding: 20, borderRadius: 14, borderWidth: 1, borderColor: pressed ? palette.primary : palette.line, backgroundColor: pressed ? palette.soft : 'white', gap: 10 })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt style={{ flex: 1, fontSize: 15, fontWeight: '600' }}>{title}</Txt><ArrowUpRight size={17} color={palette.primary} /></View><Txt style={{ fontSize: 13, lineHeight: 21, color: palette.muted }}>{description}</Txt>
  </Pressable>;
}
