import { useRef, useState } from "react";
import { Modal, View } from "react-native";
import { Button, Txt, usePalette } from "./ui";

type CropSource = { uri: string; width: number; height: number };
type Position = { x: number; y: number };

export function ProfilePhotoCrop({ source, onCancel, onConfirm }: {
  source: CropSource; onCancel: () => void; onConfirm: (imageBase64: string) => void;
}) {
  const palette = usePalette();
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ pointerId: number; start: Position; origin: Position; size: number } | null>(null);
  const [center, setCenter] = useState({ x: source.width / 2, y: source.height / 2 });
  const [zoom, setZoom] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const cropSize = Math.min(source.width, source.height) / zoom;

  function clamp(position: Position, size: number): Position {
    const half = size / 2;
    return {
      x: Math.max(half, Math.min(source.width - half, position.x)),
      y: Math.max(half, Math.min(source.height - half, position.y)),
    };
  }

  function confirm() {
    if (!image.current || !loaded) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = Math.max(1, Math.min(1440, Math.round(cropSize)));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image.current, center.x - cropSize / 2, center.y - cropSize / 2,
        cropSize, cropSize, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
      if (!result) throw new Error("Photo encoding failed");
      onConfirm(result);
    } catch {
      setError("Couldn’t crop this photo. Try another image.");
    }
  }

  return <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16, backgroundColor: "rgba(20, 28, 45, 0.55)" }}>
      <div role="dialog" aria-modal="true" aria-label="Crop profile photo"
        onKeyDown={event => { if (event.key === "Escape") onCancel(); }}
        style={{ width: "min(100%, 420px)", maxHeight: "100%", overflowY: "auto", boxSizing: "border-box",
          padding: 16, borderRadius: 16, background: palette.white }}>
        <View style={{ gap: 12 }}>
          <Txt accessibilityRole="header" style={{ fontSize: 18, fontWeight: "700" }}>Crop profile photo</Txt>
          <Txt style={{ color: palette.muted }}>Drag or use the arrow keys to position the photo.</Txt>
          <div tabIndex={0} role="group" aria-label="Photo crop preview"
            style={{ width: "min(100%, 50vh)", alignSelf: "center", position: "relative", aspectRatio: "1",
              overflow: "hidden", background: palette.soft, borderRadius: 8, cursor: "grab", touchAction: "none" }}
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY },
                origin: center, size: event.currentTarget.clientWidth };
            }}
            onPointerMove={event => {
              const gesture = drag.current;
              if (!gesture || gesture.pointerId !== event.pointerId || !gesture.size) return;
              const ratio = cropSize / gesture.size;
              setCenter(clamp({
                x: gesture.origin.x - (event.clientX - gesture.start.x) * ratio,
                y: gesture.origin.y - (event.clientY - gesture.start.y) * ratio,
              }, cropSize));
            }}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={event => {
              const horizontal = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
              const vertical = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
              if (!horizontal && !vertical) return;
              event.preventDefault();
              setCenter(position => clamp({ x: position.x + horizontal * cropSize / 20,
                y: position.y + vertical * cropSize / 20 }, cropSize));
            }}>
            <img ref={image} src={source.uri} alt="" draggable={false} onLoad={() => setLoaded(true)}
              onError={() => setError("Couldn’t open this photo. Try another image.")}
              style={{ position: "absolute", pointerEvents: "none", maxWidth: "none",
                width: `${source.width / cropSize * 100}%`, height: `${source.height / cropSize * 100}%`,
                left: `${(0.5 - center.x / cropSize) * 100}%`, top: `${(0.5 - center.y / cropSize) * 100}%` }} />
          </div>
          <label style={{ display: "grid", gap: 4, color: palette.ink, font: "14px Inter, sans-serif" }}>
            Zoom
            <input type="range" min={1} max={4} step={0.05} value={zoom} onChange={event => {
              const nextZoom = event.currentTarget.valueAsNumber;
              setZoom(nextZoom);
              setCenter(position => clamp(position, Math.min(source.width, source.height) / nextZoom));
            }} />
          </label>
          {!!error && <Txt accessibilityRole="alert" style={{ color: palette.danger }}>{error}</Txt>}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
            <Button title="Cancel crop" outline compact onPress={onCancel} />
            <Button title="Use photo" compact disabled={!loaded} onPress={confirm} />
          </View>
        </View>
      </div>
    </View>
  </Modal>;
}
