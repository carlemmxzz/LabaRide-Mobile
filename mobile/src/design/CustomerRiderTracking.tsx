import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { CarFront, Clock3, MapPin, Navigation } from 'lucide-react-native';
import { message } from './data';
import { API_URL } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { Button, Card, Section, Txt, styles, usePalette } from './ui';
import RiderTrackingMap from './RiderTrackingMap';
import type { TrackingMapData, TrackingPoint } from './riderTrackingMapHtml';

type Tracking = { state: 'waiting' | 'finished' | 'paused' | 'sharing' | 'stale'; rider: { name: string; stage: string } | null; location: (TrackingPoint & { accuracy: number | null; capturedAt: string; receivedAt: string }) | null; customer: TrackingPoint | null; shop: TrackingPoint | null; destination: 'customer' | 'shop'; staleAfterMs: number; serverTime: string };
function distanceKm(a: TrackingPoint | null, b: TrackingPoint | null) {
  if (!a || !b) return null;
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad, dLon = (b.longitude - a.longitude) * rad;
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function CustomerRiderTracking({ orderId, orderStatus, viewer = 'customer' }: { orderId: number; orderStatus: string; viewer?: 'customer' | 'shop' | 'rider' }) {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.token);
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const query = useQuery<Tracking>({ queryKey: ['delivery', 'tracking', orderId, user?.id], enabled: !!token,
    queryFn: async ({ signal }) => {
      // A job can finish or be reassigned while this map is mounted. A denied
      // tracking resource must not log the rider out of their whole account.
      const response = await fetch(API_URL + '/api/delivery/orders/' + orderId + '/tracking', {
        headers: { Authorization: 'Bearer ' + token }, signal, cache: 'no-store',
      });
      const result = await response.json();
      if (!response.ok) throw new Error(response.status === 403 ? 'Live location is no longer available for this assignment.' : result.error?.message || 'Could not refresh the rider location.');
      return result.data;
    }, refetchInterval: 5000, retry: false });
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const tracking = query.data;
  const age = tracking?.location ? Math.max(0, Date.parse(tracking.serverTime) - Date.parse(tracking.location.capturedAt) + Math.max(0, now - query.dataUpdatedAt)) : 0;
  const stale = !!query.error || tracking?.state === 'stale' || !!tracking?.location && age > tracking.staleAfterMs;
  const mapData = useMemo(() => ({ rider: tracking?.location || null, customer: tracking?.customer || null, shop: tracking?.shop || null, stale }), [tracking, stale]);
  const processing = ['AtPartner', 'LaundryReceived', 'Processing', 'Washing', 'Drying', 'Folding'].includes(orderStatus);
  const title = stale && tracking?.location ? 'Last known rider location' : tracking?.state === 'sharing' ? 'Rider location updating' : tracking?.state === 'finished' ? 'Trip finished' : tracking?.state === 'paused' ? 'Waiting for a location update' : processing ? 'Laundry is at the shop' : 'Waiting for your rider';
  if (viewer === 'customer' && tracking) return <CustomerRideTrackingPanel tracking={tracking} mapData={mapData} now={now} />;
  return <Card><Section title={viewer === 'rider' ? 'Your trip map' : viewer === 'shop' ? 'Assigned rider location' : 'Track your rider'} />
    {viewer === 'rider' && <Txt style={styles.muted}>Start sharing location above to show your GPS marker. Only this order's customer, laundry shop and admins can view the position you share.</Txt>}
    {query.isLoading && <ActivityIndicator accessibilityLabel="Loading rider tracking" />}
    {!!query.error && <View style={{ gap: 10 }}><Txt accessibilityRole="alert" style={{ color: palette.danger }}>Could not refresh rider location. {message(query.error)}</Txt><Button title="Retry rider location" compact outline onPress={() => { void query.refetch(); }} /></View>}
    {tracking && <>
      <Txt accessibilityLiveRegion="polite" style={{ fontWeight: '700', color: stale ? palette.warning : palette.primary }}>{title}</Txt>
      {!!tracking.rider && <Txt>{tracking.rider.name} · {tracking.rider.stage}</Txt>}
      {tracking.location ? <View style={{ gap: 5 }}>
        <Txt style={styles.muted}>Last GPS update {Math.floor(age / 1000) < 60 ? `${Math.floor(age / 1000)} seconds ago` : `${Math.floor(age / 60000)} minutes ago`} · {new Date(tracking.location.capturedAt).toLocaleTimeString([], { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</Txt>
        {tracking.location.accuracy != null && <Txt style={styles.muted}>GPS accuracy: approximately {Math.round(tracking.location.accuracy)} metres</Txt>}
        {stale && <Txt style={{ color: palette.warning }}>This is a saved position, not the rider’s confirmed current location. Updates may pause if the rider switches apps or loses GPS or internet.</Txt>}
        <Txt style={{ fontSize: 12, color: palette.muted }}>Rider coordinates: {tracking.location.latitude.toFixed(5)}, {tracking.location.longitude.toFixed(5)}</Txt>
      </View> : <Txt style={styles.muted}>{tracking.state === 'finished' ? 'Location sharing has ended for this order.' : tracking.state === 'paused' ? viewer === 'rider' ? 'Enable Start sharing location above and keep LabaRide open to share your current position.' : 'The rider needs to enable location sharing and keep LabaRide open. No live position is available yet.' : processing ? 'Tracking resumes when a rider claims the return delivery and shares their location.' : 'A rider’s position appears after they accept or claim your job and enable location sharing.'}</Txt>}
      {(mapData.rider || mapData.customer || mapData.shop) && <><View testID="customer-rider-map" style={{ height: width < 480 ? 300 : 360, borderRadius: 12, overflow: 'hidden', backgroundColor: palette.surface }}><RiderTrackingMap data={mapData} /></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{[['Rider', stale ? '#A05A00' : '#2457AD'], ['Customer address', '#12805C'], ['Laundry shop', '#6236A5']].map(([label, color]) => <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} /><Txt style={{ fontSize: 11, color: palette.muted }}>{label}</Txt></View>)}</View></>}
      <Txt style={{ fontSize: 12, lineHeight: 19, color: palette.muted }}>Locations refresh about every 5 seconds. Pins show reported positions, not a road route or arrival-time estimate.</Txt>
      <Button title="Refresh rider location" compact outline busy={query.isFetching} onPress={() => { void query.refetch(); }} />
    </>}
  </Card>;
}

function CustomerRideTrackingPanel({ tracking, mapData, now }: { tracking: Tracking; mapData: TrackingMapData; now: number }) {
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const { stale, rider, customer, shop } = mapData;
  const end = tracking.destination === 'shop' ? shop : customer;
  const [etaDeadline, setEtaDeadline] = useState<number | null>(null);
  const directDistance = distanceKm(rider, end);
  useEffect(() => {
    if (directDistance == null) { setEtaDeadline(null); return; }
    setEtaDeadline(Date.now() + Math.max(60, directDistance * 1.3 / 22 * 3600) * 1000);
  }, [rider?.latitude, rider?.longitude, tracking.location?.capturedAt, directDistance]);
  const seconds = etaDeadline == null || stale ? null : Math.max(0, Math.ceil((etaDeadline - now) / 1000));
  const eta = seconds == null ? '—' : seconds < 60 ? 'Arriving soon' : `${Math.ceil(seconds / 60)} min`;
  const stage = tracking.rider?.stage === 'Pickup' ? 'Picking up your laundry' : 'Delivering your laundry';
  const status = stale && rider ? 'Last known rider location' : tracking.state === 'sharing' ? 'Rider on the way' : tracking.state === 'finished' ? 'Trip finished' : 'Waiting for rider';
  return <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: '#EAF0F3' }}>
    <View style={{ paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'white', borderRadius: 22, paddingHorizontal: 13, paddingVertical: 9, elevation: 2 }}>
        <Navigation size={16} color={stale ? palette.warning : palette.primary} />
        <Txt style={{ fontSize: 12, fontWeight: '600' }}>{status}</Txt>
      </View>
      <View style={{ backgroundColor: 'white', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8, elevation: 2 }}>
        <Txt style={{ color: palette.muted, fontSize: 11 }}>{tracking.destination === 'shop' ? 'To laundry shop' : 'To your address'}</Txt>
      </View>
    </View>
    {rider || customer || shop ? (
      <View testID="customer-rider-map" style={{ height: width < 600 ? 350 : 420, overflow: 'hidden', backgroundColor: palette.surface }}>
        <RiderTrackingMap data={mapData} />
      </View>
    ) : <Txt style={{ color: palette.muted, padding: 16 }}>Map locations are unavailable.</Txt>}
    <View style={{ margin: 12, borderRadius: 20, padding: 16, backgroundColor: 'white',
      borderWidth: 1, borderColor: palette.line, shadowColor: '#14233B', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: palette.soft, alignItems: 'center', justifyContent: 'center' }}><CarFront size={25} color={palette.primary} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt numberOfLines={1} style={{ fontSize: 16, fontWeight: '700' }}>{tracking.rider?.name || 'Your rider'}</Txt>
          <Txt style={{ color: palette.muted, fontSize: 12 }}>{tracking.location ? stage : 'Waiting for live location'}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Clock3 size={15} color={palette.primary} /><Txt style={{ color: palette.primary, fontSize: 18, fontWeight: '700' }}>{eta}</Txt></View>
          <Txt style={{ color: palette.muted, fontSize: 10 }}>{seconds == null ? 'ETA unavailable' : 'estimated arrival'}</Txt>
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: palette.line }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <MapPin size={14} color={palette.muted} />
        <Txt style={{ color: palette.muted, fontSize: 11, flex: 1 }}>{stale ? 'GPS may be delayed. ETA will update when the rider shares a fresh position.' : 'The map and estimated arrival update with GPS readings from your rider.'}</Txt>
      </View>
    </View>
  </View>;
}
