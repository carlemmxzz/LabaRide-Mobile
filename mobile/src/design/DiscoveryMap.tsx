import { useEffect, useMemo, useRef } from "react";
import { WebView } from "react-native-webview";
import type { MapProps } from "./LaundryMap";
import { discoveryMapData } from "./discovery-map";
import { discoveryMapHtml } from "./discoveryMapHtml";

export default function DiscoveryMap(props: MapProps) {
  const frame = useRef<WebView>(null);
  const source = useMemo(() => ({ html: discoveryMapHtml(process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN || "") }), []);
  const payload = JSON.stringify(discoveryMapData(props));
  function update() { frame.current?.injectJavaScript(`window.updateDiscovery&&window.updateDiscovery(${payload.replace(/</g, "\\u003c")});true;`); }
  useEffect(update, [payload]);
  return <WebView ref={frame} source={source} originWhitelist={["*"]} javaScriptEnabled onLoadEnd={update}
    onShouldStartLoadWithRequest={request => request.url === "about:blank"}
    onMessage={event => {
      let data;
      try { data = JSON.parse(event.nativeEvent.data); } catch { return; }
      if (data.type === "discovery-ready") update();
      if (data.type === "discovery-shop") {
        const shop = props.shops?.find(shop => shop.id === data.id); if (shop) props.onSelect?.(shop);
      }
      if (data.type === "discovery-cluster" && Array.isArray(data.ids)) props.onClusterSelect?.(props.shops?.filter(shop => data.ids.includes(shop.id)) || []);
    }} style={{ flex: 1, backgroundColor: "#EDF4FF" }} />;
}
