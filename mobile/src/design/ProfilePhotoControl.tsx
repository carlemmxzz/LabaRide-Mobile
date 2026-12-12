import { toast } from "./toast-service";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Camera, MoreVertical, Trash2, UserRound } from "lucide-react-native";
import { useQueryClient } from "@tanstack/react-query";
import { API_URL } from "../api/client";
import { api, confirmAction, message, type Profile } from "./data";
import { Txt, usePalette } from "./ui";
import { ProfilePhotoCrop } from "./ProfilePhotoCrop";

function photoUri(userId: number, photoUrl?: string | null) {
  return photoUrl && new RegExp(`^/api/users/${userId}/photo\\?v=\\d+$`).test(photoUrl)
    ? `${API_URL.replace(/\/$/, "")}${photoUrl}` : undefined;
}

export function ProfilePhotoControl({ userId, photoUrl, size = 136, disabled = false, onChange, onBusyChange }: {
  userId: number; photoUrl?: string | null; size?: number; disabled?: boolean;
  onChange?: (photoUrl: string | null) => void; onBusyChange?: (busy: boolean) => void;
}) {
  const palette = usePalette();
  const cache = useQueryClient();
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string>();
  const [cropSource, setCropSource] = useState<ImagePicker.ImagePickerAsset>();
  useEffect(() => {
    if (cropSource) return () => URL.revokeObjectURL(cropSource.uri);
  }, [cropSource]);
  const uri = photoUri(userId, photoUrl);
  const showPhoto = !!uri && failedUrl !== uri;
  const photoSize = size - 4;
  const menuSize = size < 100 ? 30 : 38;
  const blocked = busy || disabled;

  function setWorking(value: boolean) {
    setBusy(value);
    onBusyChange?.(value);
  }

  async function refresh(nextPhotoUrl: string | null) {
    cache.setQueryData<Profile>(["user", userId], current => current ? { ...current, photoUrl: nextPhotoUrl } : current);
    onChange?.(nextPhotoUrl);
    await cache.invalidateQueries({ queryKey: ["user", userId] });
  }

  async function savePhoto(imageBase64: string) {
    if (imageBase64.length > 8 * 1024 * 1024) throw new Error("Choose a photo smaller than 6 MB.");
    const saved = await api.put<{ photoUrl: string }>(`/users/${userId}/photo`, { imageBase64 });
    await refresh(saved.photoUrl);
    setFailedUrl(undefined);
    toast.success({ title: "Photo updated", message: "Your new photo is live." });
  }

  function finishPhotoChange() {
    active.current = false;
    setWorking(false);
  }

  async function confirmCrop(imageBase64: string) {
    setCropSource(undefined);
    try {
      await savePhoto(imageBase64);
    } catch (failure) { setError(message(failure)); }
    finally { finishPhotoChange(); }
  }

  async function upload() {
    if (active.current || disabled) return;
    active.current = true; setWorking(true); setError(null);
    const web = Platform.OS === "web";
    let awaitingCrop = false;
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: false,
        allowsEditing: !web, aspect: [1, 1], quality: 0.8, base64: !web, exif: false });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      if (web && asset?.width > 0 && asset.height > 0) {
        awaitingCrop = true;
        setCropSource(asset);
        return;
      }
      if (web && asset) URL.revokeObjectURL(asset.uri);
      if (!asset?.base64) throw new Error("Unable to read that photo. Please choose a JPG, PNG or WebP image.");
      await savePhoto(asset.base64);
    } catch (failure) { setError(message(failure)); }
    finally { if (!awaitingCrop) finishPhotoChange(); }
  }

  async function remove() {
    if (active.current || disabled) return;
    active.current = true;
    try {
      if (!await confirmAction("Remove profile photo", "Your profile will show the default avatar again.", { confirmLabel: "Remove Photo", destructive: true })) return;
      setWorking(true); setError(null);
      await api.delete(`/users/${userId}/photo`);
      await refresh(null);
      setFailedUrl(undefined);
      toast.info({ title: "Photo removed", message: "You can add a new one anytime." });
    } catch (failure) { setError(message(failure)); }
    finally { active.current = false; setWorking(false); }
  }

  return <View style={{ alignItems: "center", gap: 6 }}>
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Profile photo options"
        accessibilityState={{ disabled: blocked, busy }} disabled={blocked} onPress={() => setMenuOpen(true)}
        style={({ pressed }) => ({ width: photoSize, height: photoSize, borderRadius: photoSize / 2, backgroundColor: palette.soft, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.82 : 1 })}>
        {showPhoto ? <Image key={uri} source={{ uri }} accessibilityLabel="Profile photo" onError={() => setFailedUrl(uri)}
          style={{ width: photoSize, height: photoSize, borderRadius: photoSize / 2 }} /> : <UserRound size={Math.round(photoSize * 0.45)} color={palette.primary} strokeWidth={1.7} />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Profile photo options" accessibilityState={{ disabled: blocked }} disabled={blocked} onPress={() => setMenuOpen(true)}
        style={({ pressed }) => ({ position: "absolute", right: -1, bottom: -1, width: menuSize, height: menuSize, borderRadius: menuSize / 2, backgroundColor: "white", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: palette.line, opacity: pressed ? 0.78 : 1 })}>
        {busy ? <ActivityIndicator size="small" color={palette.primary} /> : <MoreVertical size={size < 100 ? 18 : 21} color={palette.primary} />}
      </Pressable>
    </View>
    {!!error && <Txt accessibilityLiveRegion="polite" style={{ maxWidth: 300, textAlign: "center", color: palette.danger, fontSize: 12 }}>{error}</Txt>}
    {cropSource && <ProfilePhotoCrop source={cropSource} onConfirm={confirmCrop} onCancel={() => {
      setCropSource(undefined);
      finishPhotoChange();
    }} />}
    <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(20, 28, 45, 0.28)" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close photo menu" onPress={() => setMenuOpen(false)} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
        <View onStartShouldSetResponder={() => true} style={{ width: "100%", maxWidth: 320, paddingVertical: 8, borderRadius: 18, backgroundColor: "white", borderWidth: 1, borderColor: palette.line, shadowColor: "#202033", shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change photo" disabled={blocked} onPress={() => { setMenuOpen(false); void upload(); }}
            style={({ pressed }) => ({ minHeight: 56, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: pressed ? palette.soft : "white" })}>
            <Camera size={19} color={palette.primary} /><Txt style={{ color: palette.ink, fontWeight: "500" }}>Change photo</Txt>
          </Pressable>
          <View style={{ height: 1, backgroundColor: palette.line, marginHorizontal: 16 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" disabled={!photoUrl || blocked} onPress={() => { setMenuOpen(false); void remove(); }}
            style={({ pressed }) => ({ minHeight: 56, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: pressed ? "#FEF2F2" : "white", opacity: !photoUrl || blocked ? 0.5 : 1 })}>
            <Trash2 size={19} color={palette.danger} /><Txt style={{ color: palette.danger, fontWeight: "500" }}>Remove photo</Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}
