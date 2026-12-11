export type TrackingPoint = { latitude: number; longitude: number };
export type TrackingMapData = { rider: TrackingPoint | null; customer: TrackingPoint | null; shop: TrackingPoint | null; stale: boolean };

export function riderTrackingMapHtml(token: string) {
  const safeToken = JSON.stringify(token).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><link rel="stylesheet" href="https://api.mapbox.com/mapbox-gl-js/v3.0.0/mapbox-gl.css"><style>html,body,#map{height:100%;width:100%;margin:0;font-family:Arial,sans-serif}#status{position:absolute;z-index:1000;top:54px;left:48px;right:12px;background:white;padding:10px;border-radius:8px;font-size:12px}#mapbox-logo[hidden]{display:none}#mapbox-logo{position:absolute;bottom:4px;left:8px;z-index:1000}#recenter{position:absolute;top:10px;right:10px;z-index:1000;background:white;border:1px solid #ccc;border-radius:8px;padding:10px;color:#2457AD;cursor:pointer}.pin{width:30px;height:30px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px #0006;display:flex;align-items:center;justify-content:center;color:white;font-size:14px;font-weight:bold}</style></head><body><div id="map" role="img" aria-label="Rider, customer address and laundry shop map"></div><a id="mapbox-logo" class="mapboxgl-ctrl-logo" href="https://www.mapbox.com/" target="_blank" rel="noopener" aria-label="Mapbox" hidden></a><div id="status" role="status">Loading map&hellip;</div><button id="recenter" type="button">Recenter map</button><script>
var map=null, latest=null, markers={}, lastKeys='', token=${safeToken};
function valid(p){return p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180;}
function fit(){var points=Object.values(markers).map(function(m){return m.getLatLng();});if(points.length)map.fitBounds(points,{padding:[40,40],maxZoom:15,animate:false});}
function draw(){if(!map||!latest)return;var L=window.L, keys=[];['rider','customer','shop'].forEach(function(key){var point=latest[key];if(!valid(point)){if(markers[key]){map.removeLayer(markers[key]);delete markers[key];}return;}keys.push(key);var color=key==='rider'?(latest.stale?'#A05A00':'#2457AD'):key==='customer'?'#12805C':'#6236A5';var label=key==='rider'?(latest.stale?'Rider — last known position':'Rider'):key==='customer'?'Customer address':'Laundry shop';var icon=L.divIcon({className:'',html:'<div class="pin" style="background:'+color+'">'+(key==='rider'?'R':key==='customer'?'C':'S')+'</div>',iconSize:[36,36],iconAnchor:[18,18]});if(!markers[key])markers[key]=L.marker([point.latitude,point.longitude],{icon:icon}).addTo(map);else markers[key].setLatLng([point.latitude,point.longitude]).setIcon(icon);var text=document.createElement('span');text.textContent=label;markers[key].bindTooltip(text);});var nextKeys=keys.join(',');if(nextKeys!==lastKeys){fit();lastKeys=nextKeys;}}
window.updateTracking=function(payload){latest=payload;draw();};
window.addEventListener('message',function(event){if(event.source!==parent||event.origin!==parent.location.origin)return;if(event.data&&event.data.type==='labaride-tracking')window.updateTracking(event.data.payload);});
document.getElementById('recenter').onclick=function(){if(map)fit();};
function start(){
  var status=document.getElementById('status');
  if(!window.L){status.textContent='Map could not load. Check your connection and refresh the page.';return;}
  map=L.map('map',{zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,scrollWheelZoom:false}).setView([13.62,123.19],12);
  map.attributionControl.setPrefix(false);
  draw();
  if(token){
    var tiles=L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}@2x?access_token='+encodeURIComponent(token),{
      maxZoom:19,
      attribution:'&copy; <a target="_blank" rel="noopener" href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> <a target="_blank" rel="noopener" href="https://apps.mapbox.com/feedback/">Improve this map</a>'
    });
    tiles.on('tileload',function(){status.hidden=true;document.getElementById('mapbox-logo').hidden=false;});
    tiles.on('tileerror',function(){if(!status.hidden)status.textContent='Map tiles unavailable. Rider updates are still available.';});
    tiles.addTo(map);
  }else status.textContent='Map service is not configured. Location updates remain available.';
  setTimeout(function(){map.invalidateSize();fit();},100);
}
var script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.onload=start;script.onerror=start;document.head.appendChild(script);
</script></body></html>`;
}
