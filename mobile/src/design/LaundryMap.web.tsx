import { useEffect, useRef } from "react";
import { View } from "react-native";
import type { MapProps } from "./LaundryMap";
import { LOGO_SPLASH_B64 } from "./mapLogo";
import { shopPhotoUri } from "./ShopPhoto";
import { address } from "./data";
import { shopAvailability } from "./shop-hours";
import { usePalette } from "./theme";
import "./laundry-map.css";
import DiscoveryMap from "./DiscoveryMap";

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN || "";
const emptyShops: NonNullable<MapProps["shops"]> = [];

export default function LaundryMap(props: MapProps) {
  return props.discovery ? <DiscoveryMap {...props} /> : <LegacyLaundryMap {...props} />;
}

function LegacyLaundryMap({
  shops = emptyShops,
  latitude = 13.6217,
  longitude = 123.1948,
  onSelect,
  onPin,
  pinEditing,
  showPin,
  hoveredShopId,
  onHoverShop,
  selectedShopId,
  focusShop,
  syncSelection = false,
}: MapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editor = useRef({ pinEditing, onPin });
  const syncPin = useRef<() => void>(undefined);
  const editingMap = pinEditing !== undefined;
  const primary = usePalette().primary;
  const clickPin = editingMap ? undefined : onPin;
  const markerElements = useRef(new Map<number, {
    element: HTMLElement; openTooltip: () => void; closeTooltip: () => void;
  }>());
  const selection = useRef({ hoveredShopId, selectedShopId });
  const zoomTo = useRef<(id: number) => void>(undefined);
  const currentFocus = useRef(focusShop);

  useEffect(() => {
    editor.current = { pinEditing, onPin };
    syncPin.current?.();
  }, [onPin, pinEditing]);

  useEffect(() => {
    currentFocus.current = focusShop;
    if (focusShop) zoomTo.current?.(focusShop.id);
  }, [focusShop]);

  useEffect(() => {
    selection.current = { hoveredShopId, selectedShopId };
    for (const [id, marker] of markerElements.current) {
      marker.element.classList.toggle("laundry-map-pin-hovered", id === hoveredShopId);
      marker.element.classList.toggle("laundry-map-pin-selected", id === selectedShopId);
      if (id === hoveredShopId) marker.openTooltip();
      else marker.closeTooltip();
    }
  }, [hoveredShopId, selectedShopId]);

  useEffect(() => {
    // If running in browser environment
    if (typeof window === "undefined" || !containerRef.current) return;
    const container = containerRef.current;
    let disposed = false;
    let activeMap: any = null;

    // Load leaflet CSS if not present
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    function initMap() {
      const L = (window as any).L;
      if (!L || disposed) return;

      // Clean up previous map if exists
      if ((container as any)._leaflet_map) {
        (container as any)._leaflet_map.stop();
        (container as any)._leaflet_map.remove();
      }

      const position = editor.current.pinEditing?.point ?? { latitude, longitude };
      const map = L.map(container, {
        zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false,
      }).setView([position.latitude, position.longitude], editingMap ? 16 : 14);
      map.attributionControl.setPrefix(false);
      activeMap = map;
      (container as any)._leaflet_map = map;

      L.tileLayer(
        `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`,
        {
          maxZoom: 19,
          tileSize: 256,
          attribution: '© <a href="https://www.mapbox.com/about/maps/">Mapbox</a>',
        }
      ).addTo(map);

      const markers: any[] = [];
      const points = new Map<number, [number, number]>();
      const shopIcon = L.divIcon({
        className: "",
        html: '<div class="laundry-map-pin-body" style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.35));cursor:pointer;">' +
                '<div style="background-color:#FFFFFF;border:2.5px solid #1E54AB;border-radius:50%;width:44px;height:44px;display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.25);">' +
                  '<img src="' + LOGO_SPLASH_B64 + '" width="36" height="36" style="width:36px;height:36px;object-fit:contain;border-radius:18px;display:block;" alt="LabaRide" />' +
                '</div>' +
                '<div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #1E54AB;margin-top:-1px;"></div>' +
              '</div>',
        iconSize: [44, 52],
        iconAnchor: [22, 52],
        popupAnchor: [0, -52]
      });

      const pinSize = editingMap || showPin ? 32 : 38;
      const pinColor = editingMap || showPin ? primary : "#EF4444";
      const pinIcon = L.divIcon({
        className: "",
        html: '<div style="display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.5));cursor:pointer;">' +
                `<svg xmlns="http://www.w3.org/2000/svg" width="${pinSize}" height="${pinSize}" viewBox="0 0 24 24" fill="${pinColor}" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
                  '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0z"/>' +
                  '<circle cx="12" cy="10" r="3" fill="#FFFFFF"/>' +
                '</svg>' +
              '</div>',
        iconSize: [pinSize, pinSize],
        iconAnchor: [pinSize / 2, editingMap || showPin ? 28 : 38],
      });

      const validShops = shops
        .map((s) => {
          const lat =
            typeof s.latitude === "number"
              ? s.latitude
              : parseFloat(String(s.latitude));
          const lng =
            typeof s.longitude === "number"
              ? s.longitude
              : parseFloat(String(s.longitude));
          return {
            ...s,
            parsedLat: lat,
            parsedLng: lng,
          };
        })
        .filter(
          (s) =>
            Number.isFinite(s.parsedLat) &&
            Number.isFinite(s.parsedLng),
        );

      validShops.forEach((s) => {
        points.set(s.id, [s.parsedLat, s.parsedLng]);
        const marker = L.marker([s.parsedLat, s.parsedLng], {
          icon: shopIcon,
          title: s.shopName,
          alt: s.shopName,
        }).addTo(map);
        const image = marker.getElement()?.querySelector("img") as HTMLImageElement | null;
        const photo = shopPhotoUri(s.photoUrl);
        if (image && photo) {
          image.onerror = () => {
            image.onerror = null;
            image.src = LOGO_SPLASH_B64;
            image.style.objectFit = "contain";
          };
          image.style.objectFit = "cover";
          image.src = photo;
        }
        if (syncSelection) {
          const element = marker.getElement();
          if (element) {
            const tooltip = document.createElement("div");
            const title = document.createElement("strong");
            title.textContent = s.shopName;
            const status = document.createElement("span");
            const availability = shopAvailability(s);
            status.textContent = availability.label;
            if (availability.isOpen) status.className = "laundry-map-shop-open";
            const location = document.createElement("span");
            location.textContent = address(s);
            tooltip.append(title, status);
            if (location.textContent) tooltip.append(location);
            marker.bindTooltip(tooltip, { direction: "top", offset: [0, -61], className: "laundry-map-shop-tooltip", opacity: 1 });
            markerElements.current.set(s.id, { element, openTooltip: () => marker.openTooltip(), closeTooltip: () => marker.closeTooltip() });
            marker.on("mouseover", () => onHoverShop?.(s.id));
            marker.on("mouseout", () => onHoverShop?.());
            element.dataset.shopPin = String(s.id);
            element.setAttribute("aria-label", s.shopName);
            element.classList.toggle("laundry-map-pin-hovered", s.id === selection.current.hoveredShopId);
            element.classList.toggle("laundry-map-pin-selected", s.id === selection.current.selectedShopId);
            if (s.id === selection.current.hoveredShopId) marker.openTooltip();
          }
        } else {
          const popup = document.createElement("div");
          const title = document.createElement("b");
          title.textContent = s.shopName;
          popup.append(title, document.createElement("br"), s.address || s.barangay || "");
          marker.bindPopup(popup);
        }
        marker.on("click", () => onSelect?.(s));
        markers.push(marker);
      });

      if (editingMap) {
        let marker: any;
        let recenterKey = editor.current.pinEditing?.recenterKey;
        syncPin.current = () => {
          const pin = editor.current.pinEditing;
          if (!pin?.point) return;
          const coordinate = [pin.point.latitude, pin.point.longitude];
          if (marker) marker.setLatLng(coordinate);
          else marker = L.marker(coordinate, { icon: pinIcon, interactive: false }).addTo(map);
          if (pin.recenterKey !== recenterKey) {
            recenterKey = pin.recenterKey;
            map.setView(coordinate, map.getZoom(), { animate: false });
          }
        };
        syncPin.current();
        map.on("click", (event: { latlng: { lat: number; lng: number } }) => {
          if (!editor.current.pinEditing?.enabled) return;
          const { lat, lng } = event.latlng;
          editor.current.onPin?.({ latitude: Number(lat.toFixed(7)), longitude: Number(lng.toFixed(7)) });
        });
      } else if (clickPin) {
        const pinMarker = L.marker([latitude, longitude], {
          icon: pinIcon,
        }).addTo(map);
        map.on("click", (e: any) => {
          pinMarker.setLatLng(e.latlng);
          clickPin({ latitude: e.latlng.lat, longitude: e.latlng.lng });
        });
      } else if (showPin) {
        L.marker([latitude, longitude], { icon: pinIcon, interactive: false }).addTo(map);
      } else if (markers.length > 1) {
        const group = new L.featureGroup(markers);
        map.fitBounds(group.getBounds().pad(0.3), { maxZoom: 13, minZoom: 10, animate: false });
      } else if (markers.length === 1) {
        map.setView([validShops[0].parsedLat, validShops[0].parsedLng], 13, { animate: false });
      } else {
        map.setView([13.6217, 123.1948], 11, { animate: false });
      }

      zoomTo.current = id => {
        const target = points.get(id);
        if (!target) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        map.stop();
        if (reduced) map.setView(target, 15, { animate: false });
        else map.flyTo(target, 15, { duration: .65 });
      };
      if (currentFocus.current) zoomTo.current(currentFocus.current.id);
    }

    if (!(window as any).L) {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = initMap;
      document.head.appendChild(script);
    } else {
      initMap();
    }

    return () => {
      disposed = true;
      syncPin.current = undefined;
      zoomTo.current = undefined;
      markerElements.current.clear();
      if (activeMap) {
        activeMap.stop();
        activeMap.remove();
        if ((container as any)._leaflet_map === activeMap) (container as any)._leaflet_map = null;
      }
    };
  }, [shops, latitude, longitude, onSelect, clickPin, onHoverShop, syncSelection, editingMap, primary, showPin]);

  return (
    <View style={{ flex: 1, borderRadius: 12, overflow: "hidden" }}>
      <div ref={containerRef} data-placing-pin={pinEditing?.enabled || undefined}
        style={{ width: "100%", height: "100%" }} />
    </View>
  );
}
