import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { api, confirmAction, message } from './data';
import { API_URL } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { Button, Card, Field, Txt, styles, usePalette } from './ui';
import { QueryState } from './UserScreens';

type Photo = { id: number; assignmentId: number; kind: string; note: string; workflowStatus: string; createdAt: string };
const names: Record<string, string> = { CustomerPickup: 'Received from customer', ShopDropoff: 'Handed over to shop', ShopCollection: 'Received from shop', CustomerDelivery: 'Handed over to customer' };
function SavedPhoto({ orderId, photo, step }: { orderId: number; photo: Photo; step: number }) {
  const token = useAuthStore(state => state.token); const palette = usePalette();
  const [open, setOpen] = useState(false), [uri, setUri] = useState(''), [error, setError] = useState('');
  useEffect(() => {
    if (!open || !token) return;
    let active = true; const controller = new AbortController(); setError('');
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/api/delivery/orders/${orderId}/handover-photos/${photo.id}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Unable to load this handover photo. Close and reopen it to retry.');
        const reader = new FileReader(); reader.onloadend = () => { if (active) setUri(String(reader.result)); };
        reader.onerror = () => { if (active) setError('Unable to read the photo.'); }; reader.readAsDataURL(await response.blob());
      } catch (failure) { if (active) setError(message(failure)); }
    })();
    return () => { active = false; controller.abort(); };
  }, [open, orderId, photo.id, token]);
  return <View style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: '#e3eaf0', borderRadius: 12, backgroundColor: 'white' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <View style={{ flex: 1, minWidth: 160, gap: 4 }}>
        <Txt style={{ fontWeight: '600' }}>Step {step}: {names[photo.kind] || photo.kind}</Txt>
        <Txt style={styles.muted}>{new Date(photo.createdAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</Txt>
      </View>
      <Button title={open ? 'Hide photo' : 'View photo'} icon={<Camera size={17} color={palette.primary} />} compact outline onPress={() => setOpen(value => !value)} />
    </View>
    {!!photo.note && <Txt style={styles.muted}>{photo.note}</Txt>}
    {open && (error ? <Txt accessibilityRole="alert">{error}</Txt> : uri ? <Image accessibilityLabel={names[photo.kind]} source={{ uri }} resizeMode="contain" style={{ height: 240, width: '100%', borderRadius: 12 }} /> : <ActivityIndicator accessibilityLabel="Loading handover photo" />)}
  </View>;
}

export function HandoverPhotos({ orderId, assignmentId, stage, canUpload = false }: { orderId: number; assignmentId?: number; stage?: string; canUpload?: boolean }) {
  const palette = usePalette(); const cache = useQueryClient(); const { width } = useWindowDimensions();
  const wide = width >= 900;
  const query = useQuery({ queryKey: ['delivery', 'handover-photos', orderId], queryFn: () => api.get<Photo[]>(`/delivery/orders/${orderId}/handover-photos`), refetchInterval: 30000 });
  const choices = stage === 'Pickup' ? ['CustomerPickup', 'ShopDropoff'] : ['ShopCollection', 'CustomerDelivery'];
  const stepNames = choices.map((value, index) => `Step ${index + 1}: ${names[value]}`);
  const [kind, setKind] = useState(choices[0]), [note, setNote] = useState('');
  const firstStepSaved = !!assignmentId && !!query.data?.some(item => item.assignmentId === assignmentId && item.kind === choices[0]);
  const currentStepSaved = !!assignmentId && !!query.data?.some(item => item.assignmentId === assignmentId && item.kind === kind);
  const photoGroups = [
    { title: 'Dirty laundry pickup', kinds: ['CustomerPickup', 'ShopDropoff'] },
    { title: 'Clean laundry return', kinds: ['ShopCollection', 'CustomerDelivery'] },
  ].map(group => {
    const photos = (query.data || []).filter(item => group.kinds.includes(item.kind))
      .sort((a, b) => group.kinds.indexOf(a.kind) - group.kinds.indexOf(b.kind) || Date.parse(a.createdAt) - Date.parse(b.createdAt));
    return { ...group, photos, complete: group.kinds.every(kind => photos.some(item => item.kind === kind)) };
  }).filter(group => group.photos.length > 0);
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''); const lock = useRef(false);
  const [choosing, setChoosing] = useState(false);
  async function choose(camera = false) {
    if (lock.current || choosing) return;
    setChoosing(true); setError('');
    try {
      if (camera && (await ImagePicker.requestCameraPermissionsAsync()).status !== 'granted') throw new Error('Allow camera access or choose an existing laundry photo.');
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.85, exif: false };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.base64) throw new Error('Choose a JPG, PNG or WebP photo.');
      if (asset.base64.length > 8 * 1024 * 1024) throw new Error('Choose a photo smaller than 6 MB.');
      setPhoto({ uri: asset.uri, base64: asset.base64 });
    } catch (failure) { setError(message(failure)); } finally { setChoosing(false); }
  }
  async function upload() {
    if (lock.current || !photo || !assignmentId) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (!await confirmAction('Submit final handover photo?', 'This photo can only be submitted once for this step. You cannot replace or change it after saving. Make sure this is the final proof photo.', { confirmLabel: 'Submit photo', cancelDestructive: true })) return;
      await api.put(`/delivery/assignments/${assignmentId}/photos`, { kind, note: note.trim(), imageBase64: photo.base64 });
      setPhoto(null); setNote(''); await cache.invalidateQueries({ queryKey: ['delivery', 'handover-photos', orderId] });
      if (kind === choices[0]) setKind(choices[1]);
    } catch (failure) { setError(message(failure)); } finally { lock.current = false; setBusy(false); }
  }
  return <Card style={{ gap: 14 }}>
    <Txt style={styles.heading}>Laundry handover photos</Txt>
    <Txt style={styles.muted}>{canUpload ? `Follow the steps in order: ${stepNames.join(' → ')}. Save a photo for each handover. The final step is required to complete this trip. Selecting a photo is not enough; tap Save handover photo after uploading.` : 'Saved proof of the physical laundry handover. Recipient receipt is confirmed separately.'}</Txt>
    <QueryState loading={query.isLoading} error={query.error} retry={() => query.refetch()} />
    {!query.isLoading && !query.error && !query.data?.length && <Txt style={styles.muted}>No handover photos yet.</Txt>}
    {!!photoGroups.length && <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'stretch', gap: 14 }}>
      {photoGroups.map(group => <View key={group.title} style={{ flex: 1, minWidth: 0, gap: 12, padding: 14, borderWidth: 1, borderColor: palette.line, borderRadius: 14, backgroundColor: palette.soft }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Txt style={[styles.heading, { flexShrink: 1 }]}>{group.title}</Txt>
          <Txt style={{ color: group.complete ? palette.success : palette.muted, fontWeight: '600', fontSize: 12 }}>{group.complete ? 'Complete: 2 of 2 proofs' : `${group.photos.length} of 2 proofs`}</Txt>
        </View>
        {group.photos.map(item => <SavedPhoto key={item.id} orderId={orderId} photo={item} step={group.kinds.indexOf(item.kind) + 1} />)}
      </View>)}
    </View>}    {canUpload && !!assignmentId && <View style={{ gap: 12 }}>
      <Txt style={{ fontWeight: '600' }}>Attach a handover photo</Txt>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {stepNames.map((title, index) => {
          const saved = !!assignmentId && !!query.data?.some(item => item.assignmentId === assignmentId && item.kind === choices[index]);
          const disabled = saved || index === 1 && !firstStepSaved;
          const selected = kind === choices[index];
          return <Pressable key={title} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected, disabled }} disabled={disabled || busy}
            onPress={() => { if (!lock.current) setKind(choices[index]); }}
            style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1,
              backgroundColor: selected ? palette.soft : 'white', borderColor: selected ? palette.primary : palette.line,
              opacity: disabled ? 0.45 : 1 }}>
            <Txt style={{ fontWeight: '600', color: selected ? palette.primary : palette.muted }}>{title}</Txt>
          </Pressable>;
        })}
      </View>
      {!firstStepSaved && <Txt style={styles.muted}>Save the Step 1 photo proof to unlock Step 2.</Txt>}
      {currentStepSaved && <Txt style={styles.muted}>Photo proof already submitted for this step. It cannot be changed.</Txt>}
      {!currentStepSaved && <>
        <Field label="Photo note (optional)" value={note} onChangeText={setNote} maxLength={500} editable={!busy} multiline placeholder="For example: laundry bags received at the shop counter." />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button title="Choose laundry photo" outline compact busy={choosing} disabled={busy} onPress={() => { void choose(); }} />
          {Platform.OS !== 'web' && <Button title="Take laundry photo" outline compact disabled={busy || choosing} onPress={() => { void choose(true); }} />}
        </View>
      </>}
      {photo && <><Image accessibilityLabel="Selected laundry photo" source={{ uri: photo.uri }} resizeMode="contain" style={{ width: '100%', height: 220, borderRadius: 12 }} />
        <Button title="Remove selected photo" compact outline disabled={busy} onPress={() => setPhoto(null)} /></>}
      {!!error && <Txt accessibilityRole="alert" style={{ color: palette.danger }}>{error}</Txt>}
      {!currentStepSaved && <Button title="Save handover photo" busy={busy} disabled={!photo || choosing} onPress={() => { void upload(); }} />}
      <Txt style={{ fontSize: 11, color: palette.muted }}>JPG, PNG or WebP · up to 6 MB · one final photo per handover step</Txt>
    </View>}
  </Card>;
}
