import type { ReactNode } from 'react';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { Screen, Txt, usePalette } from './ui';

export function useDesktopCustomerProfile() {
  const { width } = useWindowDimensions();
  const palette = usePalette();
  return Platform.OS === 'web' && width >= 1100 && palette.role === 'customer';
}

export function CustomerProfileFrame({ title, description, children, saveBar, onBack, backDisabled }: {
  title: string; description: string; children: ReactNode; saveBar?: ReactNode; onBack?: () => void; backDisabled?: boolean;
}) {
  const palette = usePalette();
  return <View style={{ flex: 1 }}>
    <Screen title="Settings" back={false} maxWidth={1440} background={palette.surface}>
      <View testID="customer-profile-desktop" style={{ gap: 18, paddingBottom: saveBar ? 112 : 0 }}>
        <View style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {onBack && <Pressable accessibilityRole="button" accessibilityLabel="Back to profile" accessibilityState={{ disabled: backDisabled }} disabled={backDisabled} onPress={onBack}
              style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: pressed ? palette.soft : palette.white, borderWidth: 1, borderColor: palette.line, opacity: backDisabled ? 0.5 : 1 })}>
              <ArrowLeft size={20} color={palette.primary} />
            </Pressable>}
            <Txt accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.5, fontWeight: '700' }}>{title}</Txt>
          </View>
          <Txt style={{ fontSize: 14, color: palette.muted }}>{description}</Txt>
        </View>
        {children}
      </View>
    </Screen>
    {saveBar}
  </View>;
}

export function ProfileFact({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  const palette = usePalette();
  return <View style={{ flexBasis: wide ? '100%' : '46%', flexGrow: 1, minWidth: 0, gap: 4 }}><Txt style={{ fontSize: 11, lineHeight: 17, color: palette.muted, fontWeight: '600' }}>{label}</Txt><Txt selectable style={{ fontSize: 14, lineHeight: 22 }}>{value}</Txt></View>;
}
