import { useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import type { AddressData } from "./address";
import { coordinates } from "./discovery";

export function useDiscoveryLocation(saved?: AddressData | null) {
  const [current, setCurrent] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const savedKey = JSON.stringify([saved?.latitude, saved?.longitude, saved?.address_line_1, saved?.city]);
  useEffect(() => {
    ++request.current;
    setCurrent(null); setLocating(false); setError(null);
    return () => { ++request.current; };
  }, [savedKey]);
  function cancel() { ++request.current; setLocating(false); setCurrent(null); setError(null); }
  async function locate() {
    if (locating) return;
    const id = ++request.current;
    setLocating(true); setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (id !== request.current) return;
      if (permission.status !== "granted") throw Error("Location access is off. Choose your location manually instead.");
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (id !== request.current) return;
      const point = coordinates(result.coords);
      if (!point) throw Error("Your location is unavailable. Choose your location manually instead.");
      setCurrent(point);
    } catch (failure) {
      if (id === request.current) setError(failure instanceof Error ? failure.message : "Could not find your location. Choose your location manually instead.");
    } finally { if (id === request.current) setLocating(false); }
  }
  return { origin: current || saved, usingCurrent: !!current, locating, error, locate, cancel };
}
