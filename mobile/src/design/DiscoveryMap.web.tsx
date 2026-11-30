import { useEffect, useMemo, useRef } from "react";
import type { MapProps } from "./LaundryMap";
import { discoveryMapData } from "./discovery-map";
import { discoveryMapHtml } from "./discoveryMapHtml";

export default function DiscoveryMap(props: MapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(props); latest.current = props;
  const html = useMemo(() => discoveryMapHtml(process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN || ""), []);
  const payload = JSON.stringify(discoveryMapData(props));
  function update() { frame.current?.contentWindow?.postMessage({ type: "labaride-discovery", payload: discoveryMapData(latest.current) }, window.location.origin); }
  useEffect(update, [payload]);
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== window.location.origin) return;
      const data = event.data;
      if (data?.type === "discovery-ready") update();
      if (data?.type === "discovery-shop") {
        const shop = latest.current.shops?.find(shop => shop.id === data.id);
        if (shop) latest.current.onSelect?.(shop);
      }
      if (data?.type === "discovery-cluster" && Array.isArray(data.ids)) latest.current.onClusterSelect?.(latest.current.shops?.filter(shop => data.ids.includes(shop.id)) || []);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  return <iframe ref={frame} title="Find laundry shops on the map" srcDoc={html} onLoad={update} style={{ width: "100%", height: "100%", border: 0, display: "block" }} />;
}
