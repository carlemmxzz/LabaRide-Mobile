import { LOGO_SPLASH_B64 } from "./mapLogo";

export function discoveryMapHtml(token: string) {
  const safe = (value: string) => JSON.stringify(value).replace(/</g, "\\u003c");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#map{height:100%;width:100%;margin:0;background:#EDF4FF;font-family:Arial,sans-serif}#status{position:absolute;z-index:800;bottom:8px;left:8px;max-width:220px;background:white;color:#202033;padding:8px 10px;border-radius:8px;font-size:12px;line-height:18px;box-shadow:0 1px 4px #0002}#retry{color:#2457AD;background:white;border:1px solid #2457AD;border-radius:5px;min-height:32px;margin-left:6px;cursor:pointer}.shop-pin{box-sizing:border-box;width:44px;height:44px;padding:2px;overflow:hidden;background:white;border:2px solid #2457AD;border-radius:50%;display:grid;place-items:center;box-shadow:0 2px 5px #0003}.leaflet-container .leaflet-marker-pane .shop-pin img{display:block;width:36px;height:36px;border-radius:50%;object-fit:cover}.leaflet-container .leaflet-marker-pane .shop-pin img.placeholder{object-fit:contain}.cluster{background:#2457AD;color:white;font-weight:bold;font-size:15px}.user-pin{width:18px;height:18px;border:4px solid white;border-radius:50%;background:#2457AD;box-shadow:0 0 0 7px #2457AD33}.leaflet-control-zoom a{width:36px!important;height:36px!important;line-height:36px!important}.leaflet-marker-icon:focus-visible{outline:3px solid #202033;outline-offset:3px}</style>
</head><body><div id="map" aria-label="Laundry shop map"></div><div id="status" role="status"><span id="message">Loading map…</span><button id="retry" hidden>Retry map</button></div>
<script>
var token=${safe(token)},logo=${safe(LOGO_SPLASH_B64)},map=null,markers=[],userMarker=null,data={shops:[],origin:null},cameraKey='',tileLayer=null,tileTimer;
function clusterPins(pins){var buckets={};pins.forEach(function(pin){var point=map.project([pin.latitude,pin.longitude],map.getZoom());var key=Math.floor(point.x/56)+':'+Math.floor(point.y/56);(buckets[key]||(buckets[key]=[])).push(pin);});return Object.keys(buckets).map(function(key){var points=buckets[key];return {points:points,latitude:points.reduce(function(sum,p){return sum+p.latitude;},0)/points.length,longitude:points.reduce(function(sum,p){return sum+p.longitude;},0)/points.length};});}
function status(text,retry){document.getElementById('message').textContent=text;document.getElementById('status').style.display=text?'block':'none';document.getElementById('retry').hidden=!retry;}
var hostOrigin=location.origin;try{if(parent!==window)hostOrigin=parent.location.origin;}catch(e){}
function emit(message){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(message));else parent.postMessage(message,hostOrigin);}
function valid(point){return point&&typeof point.latitude==='number'&&typeof point.longitude==='number'&&isFinite(point.latitude)&&Math.abs(point.latitude)<=90&&isFinite(point.longitude)&&Math.abs(point.longitude)<=180;}
function shopPin(group){
  var pin=document.createElement('div');
  pin.className='shop-pin';
  if(group.points.length>1){
    pin.classList.add('cluster');
    pin.textContent=group.points.length;
  }else{
    var image=document.createElement('img'), photo=group.points[0].photoUri;
    image.alt='';
    function usePlaceholder(){image.onerror=null;image.className='placeholder';image.src=logo;}
    if(photo){image.onerror=usePlaceholder;image.src=photo;}else usePlaceholder();
    pin.appendChild(image);
  }
  return pin;
}
function draw(){if(!map)return;markers.forEach(function(marker){marker.remove();});markers=[];
clusterPins(data.shops,map.getZoom()).forEach(function(group){var multiple=group.points.length>1;var title=multiple?group.points.length+' laundry shops. Choose a shop.':group.points[0].name;
var icon=L.divIcon({className:'',html:shopPin(group),iconSize:[44,44],iconAnchor:[22,22]});
var marker=L.marker([group.latitude,group.longitude],{icon:icon,title:title,alt:title,keyboard:true}).addTo(map);
marker.on('click',function(){if(multiple){emit({type:'discovery-cluster',ids:group.points.map(function(pin){return pin.id;})});map.setView([group.latitude,group.longitude],Math.min(19,map.getZoom()+2),{animate:false});}else emit({type:'discovery-shop',id:group.points[0].id});});markers.push(marker);});
if(userMarker){userMarker.remove();userMarker=null;}if(data.origin){userMarker=L.marker([data.origin.latitude,data.origin.longitude],{icon:L.divIcon({className:'',html:'<div class="user-pin"></div>',iconSize:[26,26],iconAnchor:[13,13]}),title:'Your location',alt:'Your location',keyboard:false,interactive:false,zIndexOffset:1000}).addTo(map);}}
function frame(){if(!map)return;var key=JSON.stringify(data.origin||data.shops.map(function(pin){return [pin.id,pin.latitude,pin.longitude];}));if(cameraKey===key)return;cameraKey=key;
if(data.origin)map.setView([data.origin.latitude,data.origin.longitude],14,{animate:false});
else if(data.shops.length>1)map.fitBounds(data.shops.map(function(pin){return [pin.latitude,pin.longitude];}),{padding:[35,35],maxZoom:15,animate:false});
else if(data.shops.length)map.setView([data.shops[0].latitude,data.shops[0].longitude],14,{animate:false});}
window.updateDiscovery=function(next){data={origin:valid(next.origin)?next.origin:null,shops:Array.isArray(next.shops)?next.shops.filter(function(pin){return valid(pin)&&Number.isSafeInteger(pin.id);}):[]};if(map){frame();draw();}};
window.addEventListener('message',function(event){if(event.source!==parent||event.origin!==hostOrigin||event.data?.type!=='labaride-discovery')return;window.updateDiscovery(event.data.payload||{});});
function tiles(){if(!token){status('Map imagery is unavailable. Shop pins and the list remain usable.',false);return;}if(tileLayer)tileLayer.remove();clearTimeout(tileTimer);
tileLayer=L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}@2x?access_token='+encodeURIComponent(token),{maxZoom:19,attribution:'© <a href="https://www.mapbox.com/about/maps/" target="_blank" rel="noopener">Mapbox</a>'}).addTo(map);
tileTimer=setTimeout(function(){status('Map imagery is taking longer to load. You can still browse shop pins.',true);},12000);
tileLayer.on('load',function(){clearTimeout(tileTimer);status('',false);});tileLayer.on('tileerror',function(){clearTimeout(tileTimer);status('Map imagery could not load. Shop pins and the list remain usable.',true);});}
function start(){if(map||!window.L)return;map=L.map('map',{zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,scrollWheelZoom:true}).setView([13.6217,123.1948],11);map.attributionControl.setPrefix(false);map.on('zoomend',draw);tiles();frame();draw();emit({type:'discovery-ready'});}
function load(){if(window.L){start();return;}status('Loading map…',false);var script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';var timer=setTimeout(function(){status('Map could not load. Choose a location manually or browse the shops below.',true);},12000);script.onload=function(){clearTimeout(timer);start();};script.onerror=function(){clearTimeout(timer);status('Map could not load. Choose a location manually or browse the shops below.',true);};document.head.appendChild(script);}
document.getElementById('retry').onclick=function(){if(map)tiles();else load();};load();
window.addEventListener('resize',function(){if(map)map.invalidateSize();});
</script></body></html>`;
}
