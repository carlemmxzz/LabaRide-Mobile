import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Clock3, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react-native';
import type { KiloPrice, Service } from './data';
import { Button, Card, Empty, Txt, money, usePalette } from './ui';
import { serviceCardColors } from './service-colors';
import { orderPricing } from './order-pricing';

export function ServiceCatalog({ services, ranges, ready, busy, edit, remove, add, addRange }: {
  services: Service[]; ranges: KiloPrice[]; ready: boolean; busy: boolean;
  edit: (service: Service) => void; remove: (service: Service) => void; add: () => void; addRange: () => void;
}) {
  const palette = usePalette();
  const [width, setWidth] = useState(0);
  const [menu, setMenu] = useState<number>();
  const columns = width >= 900 ? 3 : width >= 570 ? 2 : 1;
  const columnWidth = Math.max(0, (width - 14 * (columns - 1)) / columns);
  const kiloService = services.find(service => service.packageKilos == null);
  let example: string | undefined;
  if (kiloService) {
    for (const range of ranges) {
      const whole = Math.max(1, Math.ceil(Number(range.minKilo)));
      const weight = whole <= Number(range.maxKilo) ? whole : Math.max(0.01, Math.ceil(Number(range.minKilo) * 100) / 100);
      if (weight > Number(range.maxKilo)) continue;
      const { rate, subtotal } = orderPricing(String(weight), kiloService, { services, kiloPrices: ranges }, 'Pickup');
      if (rate !== null && subtotal !== null) {
        example = `${kiloService.serviceName} · ${weight} kg × ${money(rate)}/kg = ${money(subtotal)}`;
        break;
      }
    }
  }
  return <View testID="desktop-service-catalog" style={{ gap: 24 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <Txt accessibilityRole="header" style={{ fontSize: 27, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 }}>Services & pricing</Txt>
      <Button title="Add Service" compact disabled={busy} icon={<Plus size={16} color="white" />} onPress={add} />
    </View>
    <View style={{ gap: 12 }}>
      <View testID="service-catalog-grid" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {services.map(service => {
          const accent = serviceCardColors(service.color, palette.primary).background;
          const isPackage = service.packageKilos != null;
          const timers = [Number(service.washingMinutes) > 0 && `Wash timer ${Number(service.washingMinutes)} min`,
            Number(service.dryingMinutes) > 0 && `Dry timer ${Number(service.dryingMinutes)} min`].filter(Boolean).join(' · ');
          const open = menu === service.id;
          return <View key={service.id} testID={`service-card-${service.id}`} style={{ width: width ? columnWidth : '100%', minWidth: 0, borderRadius: 16, borderWidth: 1, borderColor: palette.line, backgroundColor: 'white', overflow: 'hidden' }}>
            <View testID={`service-accent-${service.id}`} style={{ height: 4, backgroundColor: accent }} />
            <View style={{ padding: 18, gap: 14, flex: 1 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Txt accessibilityRole="header" style={{ flexShrink: 1, fontSize: 18, fontWeight: '700', lineHeight: 24 }}>{service.serviceName}</Txt>
                <Txt style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: palette.soft, fontSize: 11, color: palette.primary, fontWeight: '600' }}>{isPackage ? 'Per load' : 'Per kg'}</Txt>
              </View>
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, flexWrap: 'wrap' }}><Txt style={{ fontSize: 28, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] }}>{money(service.price)}</Txt><Txt style={{ fontSize: 12, color: palette.muted }}>/ {isPackage ? 'load' : 'kg'}</Txt></View>
                <Txt style={{ fontSize: 12, color: palette.muted }}>{isPackage ? `Up to ${Number(service.packageKilos)} kg per load` : ranges.length ? 'Base rate when no weight range applies' : 'Charged by laundry weight'}</Txt>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, flex: 1 }}><Clock3 size={14} color={palette.muted} style={{ marginTop: 2 }} /><Txt style={{ flex: 1, fontSize: 12, lineHeight: 18, color: palette.muted }}>{timers || 'No timers configured'}</Txt></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: palette.line }}>
                <Button title="Edit" accessibilityLabel="Edit" compact outline disabled={busy} icon={<Pencil size={14} color={palette.primary} />} onPress={() => { setMenu(undefined); edit(service); }} style={{ borderColor: palette.line }} />
                <Pressable accessibilityRole="button" accessibilityLabel={`More actions for ${service.serviceName}`} accessibilityState={{ expanded: open }} disabled={busy}
                  onPress={() => setMenu(open ? undefined : service.id)} style={{ marginLeft: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: open ? palette.soft : 'white' }}><MoreHorizontal size={19} color={palette.primary} /></Pressable>
                {open && <View style={{ position: 'absolute', right: 0, bottom: 50, zIndex: 2, backgroundColor: 'white', padding: 4, borderWidth: 1, borderColor: palette.line, borderRadius: 10 }}>
                  <Button title="Delete service" accessibilityLabel="Delete" compact outline disabled={busy} color={palette.danger} icon={<Trash2 size={14} color={palette.danger} />} onPress={() => remove(service)} />
                </View>}
              </View>
            </View>
          </View>;
        })}
      </View>
      {ready && !services.length && <Card><Empty title="No services added yet" message="Create your first service with a price per load or per kilogram." /></Card>}
    </View>
    <Card testID="service-weight-pricing" style={{ padding: 20, gap: 16, borderRadius: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, justifyContent: 'space-between' }}>
        <View style={{ gap: 4, flexGrow: 1, flexBasis: 240 }}><Txt accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700' }}>Weight-based pricing</Txt><Txt style={{ fontSize: 12, lineHeight: 19, color: palette.muted }}>For per-kg services, checkout uses the matching range rate. Outside all ranges, it uses the service’s base rate. Per-load services use their package price.</Txt></View>
        <Button title="Add Price Range" compact outline disabled={busy} icon={<Plus size={15} color={palette.primary} />} onPress={addRange} />
      </View>
      {ranges.length ? <View style={{ borderWidth: 1, borderColor: palette.line, borderRadius: 10, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', backgroundColor: palette.surface, paddingHorizontal: 16, paddingVertical: 10 }}><Txt style={{ flex: 1, fontSize: 11, fontWeight: '600', color: palette.muted }}>WEIGHT RANGE</Txt><Txt style={{ flex: 1, textAlign: 'right', fontSize: 11, fontWeight: '600', color: palette.muted }}>RATE PER KILOGRAM</Txt></View>
        {ranges.map(range => <View key={range.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: 1, borderTopColor: palette.line }}><Txt style={{ flex: 1, fontSize: 13, fontWeight: '500' }}>{range.minKilo} kg – {range.maxKilo} kg</Txt><Txt style={{ flex: 1, textAlign: 'right', fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{money(range.pricePerKilo)}<Txt style={{ fontSize: 12, color: palette.muted }}> / kg</Txt></Txt></View>)}
      </View> : <View style={{ padding: 18, borderRadius: 10, backgroundColor: palette.surface, gap: 4 }}><Txt style={{ fontSize: 13, fontWeight: '500' }}>No price ranges set</Txt><Txt style={{ fontSize: 12, color: palette.muted }}>Add a weight range and its kilogram rate to set up weight-based pricing.</Txt></View>}
      {!!example && <View style={{ padding: 12, borderRadius: 10, backgroundColor: palette.soft, gap: 4 }}><Txt style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }}>Checkout example</Txt><Txt style={{ fontSize: 13, fontWeight: '600' }}>{example}</Txt><Txt style={{ fontSize: 11, color: palette.muted }}>Laundry subtotal before delivery fees.</Txt></View>}
      {!!ranges.length && <Txt style={{ fontSize: 11, color: palette.muted }}>Existing ranges are view-only.</Txt>}
    </Card>
  </View>;
}
