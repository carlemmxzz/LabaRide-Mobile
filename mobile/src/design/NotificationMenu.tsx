import { useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { Check, ChevronDown, MoreVertical } from 'lucide-react-native';
import { Txt, usePalette } from './ui';

type Option = { label: string; onPress: () => void; selected?: boolean; disabled?: boolean; destructive?: boolean };
export function NotificationMenu({ label, options, more = false, icon, active = false }: { label: string; options: Option[]; more?: boolean; icon?: ReactNode; active?: boolean }) {
  const palette = usePalette();
  const { width, height } = useWindowDimensions();
  const trigger = useRef<View>(null);
  const optionRefs = useRef<Array<View | null>>([]);
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const close = () => setAnchor(null);
  const focus = (view: View | null) => { if (Platform.OS === 'web') (view as unknown as { focus?: () => void })?.focus?.(); };
  const menuWidth = Math.min(280, width - 32);
  return <>
    <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: !!anchor }} aria-expanded={!!anchor}
      onPress={() => trigger.current?.measureInWindow((x, y, w, h) => setAnchor({ x, y, width: w, height: h }))}
      accessibilityHint={icon ? `Current filter: ${options.find(option => option.selected)?.label || 'Any time'}` : undefined}
      style={{ minHeight: 48, minWidth: icon ? 48 : 44, width: icon ? 48 : undefined, height: icon ? 48 : undefined, flexShrink: 0, paddingHorizontal: more || icon ? 0 : 14, borderRadius: 12, backgroundColor: more ? 'transparent' : active ? palette.primary : 'white', borderWidth: more ? 0 : 1, borderColor: active ? palette.primary : palette.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      {more ? <MoreVertical size={24} color={palette.primary} /> : icon ? <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{icon}</View> : <><Txt style={{ fontSize: 14 }}>{label}</Txt><ChevronDown size={16} color={palette.muted} /></>}
    </Pressable>
    <Modal visible={!!anchor} transparent animationType="none" onRequestClose={close} onShow={() => focus(optionRefs.current[options.findIndex(option => !option.disabled)])}
      onDismiss={() => requestAnimationFrame(() => focus(trigger.current))}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={close} style={{ position: 'absolute', inset: 0, backgroundColor: '#20203322' }} />
      <View accessibilityRole={more ? 'menu' : 'radiogroup'} accessibilityLabel={label}
        {...(Platform.OS === 'web' ? { onKeyDown: (event: { key: string; preventDefault: () => void; target: unknown; shiftKey: boolean }) => {
          if (event.key === 'Escape') { event.preventDefault(); close(); }
          if (['ArrowDown', 'ArrowUp', 'Tab'].includes(event.key)) {
            event.preventDefault();
            const enabled = optionRefs.current.filter((_, index) => !options[index].disabled);
            const index = enabled.findIndex(node => node === event.target);
            const step = event.key === 'ArrowUp' || event.key === 'Tab' && event.shiftKey ? -1 : 1;
            focus(enabled[(index + step + enabled.length) % enabled.length]);
          }
        } } : {})}
        style={{ position: 'absolute', left: Math.max(16, Math.min(anchor?.x || 16, width - menuWidth - 16)), top: Math.max(16, Math.min((anchor?.y || 0) + (anchor?.height || 0) + 8, height - options.length * 52 - 32)), width: menuWidth, padding: 6, borderRadius: 14, borderWidth: 1, borderColor: palette.line, backgroundColor: 'white' }}>
        {options.map((option, index) => <Pressable key={option.label} ref={node => { optionRefs.current[index] = node; }}
          accessibilityRole={more ? 'menuitem' : 'radio'} accessibilityLabel={option.label} accessibilityState={{ disabled: !!option.disabled, checked: option.selected }} aria-disabled={!!option.disabled} aria-checked={option.selected}
          disabled={option.disabled} onPress={() => { close(); option.onPress(); }}
          style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 8, backgroundColor: pressed || option.selected ? palette.soft : 'white', opacity: option.disabled ? 0.5 : 1 })}>
          <Txt style={{ flex: 1, fontSize: 14, color: option.destructive ? palette.danger : palette.ink }}>{option.label}</Txt>{option.selected && <Check size={16} color={palette.primary} />}
        </Pressable>)}
      </View>
    </Modal>
  </>;
}
