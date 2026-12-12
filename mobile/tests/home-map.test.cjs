const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ts = require('typescript'), React = require('react');
function load(file, imports = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/design', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, ...globals, require(name) {
    if (name === 'react/jsx-runtime') return require(name);
    assert.ok(name in imports, name); return imports[name];
  } });
  return exports;
}
function compileFunctions(file, names) {
  const text = fs.readFileSync(path.join(__dirname, '../src/design', file), 'utf8');
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  return ts.transpileModule(ast.statements.filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name?.text))
    .map(node => node.getText(ast)).join('\n'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } }).outputText;
}
function elements(node, type) {
  if (Array.isArray(node)) return node.flatMap(child => elements(child, type));
  if (!React.isValidElement(node)) return [];
  return [...(node.type === type ? [node] : []), ...elements(node.props.children, type)];
}
const discovery = load('discovery.ts'), address = load('address.ts');
const photo = load('ShopPhoto.tsx', { react: React, 'react-native': {}, 'lucide-react-native': {}, '../api/client': { API_URL: 'https://labaride.test' }, './ui': {} });
const mapData = load('discovery-map.ts', { './discovery': discovery, './ShopPhoto': photo });
const { discoveryMapHtml } = load('discoveryMapHtml.ts', { './discovery-map': mapData, './mapLogo': { LOGO_SPLASH_B64: 'data:image/png;base64,test' } });
const origin = { latitude: 13.62, longitude: 123.19, address_line_1: '12 Main Street', city: 'Naga' };
const shops = [
  { id: 2, shopName: 'Far Laundry', latitude: 13.65, longitude: 123.21, services: [] },
  { id: 1, shopName: 'Near Laundry', latitude: 13.621, longitude: 123.191, services: [{ serviceName: 'Wash', price: 25 }] },
  { id: 3, shopName: 'No pin', latitude: null, longitude: null, services: [] },
];

function homepage(saved = origin, width = 1440) {
  let location = saved, activeFilter = 'all';
  const context = { exports: {}, React, styles: {}, ...discovery, address: address.formatAddress,
    usePalette: () => ({}), useWindowDimensions: () => ({ width }), useMemo: fn => fn(), useRef: () => ({ current: null }),
    useState: initial => [typeof initial === 'string' ? activeFilter : initial, value => { activeFilter = value; }],
    useShops: () => ({ data: shops }), useProfile: () => ({ data: { name: 'Maria Santos' } }),
    useAuthStore: select => select({ user: { id: 7 } }), emptyFavoriteIds: [],
    useShopFavoritesStore: select => select({ byOwner: { 'user:7': [2] } }),
    useLaundryDraft: select => select({ address: location }),
    useDiscoveryLocation: saved => ({ origin: saved, usingCurrent: false, locating: false, error: null, cancel() {}, locate() {} }),
    router: { push: target => calls.push(target) }, go: (...args) => calls.push(args),
  };
  const calls = [];
  for (const type of ['Screen', 'View', 'Txt', 'Pressable', 'BrandMark', 'MapPin', 'IconButton', 'NotificationBell', 'UserRound', 'RecentNotificationsModal', 'SearchBox', 'ScrollView', 'HomeMapSection', 'Section', 'Button', 'ShopCard', 'Empty', 'QueryState']) context[type] = type;
  vm.runInNewContext(compileFunctions('UserScreens.tsx', ['UserHomeDesign']), context);
  return { calls, render: () => context.exports.UserHomeDesign(), changeLocation: value => { location = value; } };
}

test('homepage puts the map above search and shop lists at phone, tablet and desktop sizes', () => {
  for (const width of [320, 390, 768, 1440]) {
    const app = homepage(origin, width), root = app.render();
    const order = [];
    function walk(node) {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!React.isValidElement(node)) return;
      if (node.type === 'SearchBox' || node.type === 'HomeMapSection' || node.props.testID === 'home-nearby-shops' || node.props.testID === 'customer-shop-discovery') order.push(node.type === 'View' ? node.props.testID : node.type);
      walk(node.props.children);
    }
    walk(root);
    assert.deepEqual(order, ['HomeMapSection', 'SearchBox', 'home-nearby-shops', 'customer-shop-discovery']);
    assert.equal(elements(root, 'HomeMapSection').length, 1);
  }
});

test('nearby cards are ordered by distance and react to changed saved coordinates without reloading', () => {
  const app = homepage();
  const nearby = () => elements(app.render(), 'View').find(node => node.props.testID === 'home-nearby-shops');
  assert.deepEqual(elements(nearby(), 'ShopCard').map(card => card.props.shop.id), [1, 2]);
  assert.ok(elements(nearby(), 'ShopCard')[0].props.distance < elements(nearby(), 'ShopCard')[1].props.distance);
  app.changeLocation({ latitude: 13.65, longitude: 123.21 });
  assert.deepEqual(elements(nearby(), 'ShopCard').map(card => card.props.shop.id), [2, 1]);
  assert.equal(elements(app.render(), 'HomeMapSection')[0].props.origin.latitude, 13.65);
});

test('an unset address keeps every discoverable shop on the map and a compact location prompt below it', () => {
  const app = homepage(null), root = app.render();
  assert.equal(elements(root, 'HomeMapSection')[0].props.shops.length, 3);
  const nearby = elements(root, 'View').find(node => node.props.testID === 'home-nearby-shops');
  assert.equal(elements(nearby, 'Empty').length, 0);
  assert.equal(elements(nearby, 'Button')[0].props.title, 'Choose Location');
  elements(nearby, 'Button')[0].props.onPress();
  assert.equal(app.calls[0][0], 'add-location');
});

function engine(token = 'public-token') {
  let zoom = 11, creates = 0, viewChanges = 0, boundsChanges = 0;
  const active = new Set(), messages = [], listeners = {};
  const nodes = Object.fromEntries(['message', 'status', 'retry'].map(id => [id, { style: {}, hidden: false, textContent: '' }]));
  const map = { attributionControl: { setPrefix() {} }, setView(_point, value) { zoom = value; viewChanges++; return this; }, fitBounds() { boundsChanges++; return this; }, getZoom: () => zoom, on() {}, invalidateSize() {}, project(point) { return { x: point[1] * 256 * 2 ** zoom / 360, y: point[0] * 256 * 2 ** zoom / 360 }; } };
  const context = { console, location: { origin: 'https://labaride.test' }, parent: { postMessage: message => messages.push(message) },
    document: { getElementById: id => nodes[id], createElement: () => ({
      children: [], appendChild(child) { this.children.push(child); }, classList: { add() {} },
    }), head: { appendChild() {} } },
    setTimeout() {}, clearTimeout() {}, addEventListener: (name, fn) => { listeners[name] = fn; },
    L: { map() { creates++; return map; }, tileLayer: () => ({ addTo() { return this; }, on() {}, remove() {} }), divIcon: value => value,
      marker(point, options) { const marker = { point, options, handlers: {}, addTo() { active.add(this); return this; }, on(name, fn) { this.handlers[name] = fn; return this; }, remove() { active.delete(this); } }; return marker; },
    },
  };
  context.window = context;
  const html = discoveryMapHtml(token);
  vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1], context);
  return { context, active, messages, nodes, update: value => context.updateDiscovery(value),
    get creates() { return creates; }, get viewChanges() { return viewChanges; }, get boundsChanges() { return boundsChanges; },
    send(event) { listeners.message(event); },
  };
}

test('map fits valid shop pins without inventing a user and keeps the same map across data refreshes', () => {
  const app = engine(), payload = mapData.discoveryMapData({ shops });
  app.update(payload);
  assert.equal(payload.origin, null); assert.equal(payload.shops.length, 2);
  assert.equal(app.boundsChanges, 1);
  assert.equal([...app.active].some(marker => marker.options.title === 'Your location'), false);
  const changes = app.viewChanges;
  app.update(JSON.parse(JSON.stringify(payload)));
  assert.equal(app.creates, 1); assert.equal(app.boundsChanges, 1); assert.equal(app.viewChanges, changes);
});

test('saved locations including zero coordinates get a distinct marker and neighborhood centering', () => {
  const app = engine();
  app.update(mapData.discoveryMapData({ shops, latitude: 0, longitude: 0 }));
  const user = [...app.active].find(marker => marker.options.title === 'Your location');
  assert.ok(user); assert.equal(user.point[0], 0); assert.equal(user.point[1], 0);
  assert.equal(app.boundsChanges, 0);
  const before = app.viewChanges;
  app.update(mapData.discoveryMapData({ shops, latitude: 13.62, longitude: 123.19 }));
  assert.equal(app.viewChanges, before + 1);
});

test('shop and cluster markers send preview choices instead of navigating and can reach co-located shops', () => {
  const app = engine();
  app.update(mapData.discoveryMapData({ shops: [shops[0]] }));
  [...app.active][0].handlers.click();
  assert.equal(app.messages.at(-1).type, 'discovery-shop'); assert.equal(app.messages.at(-1).id, 2);
  app.update(mapData.discoveryMapData({ shops: [shops[0], { ...shops[0], id: 4 }] }));
  const cluster = [...app.active].find(marker => marker.options.title.startsWith('2 laundry'));
  assert.ok(cluster); cluster.handlers.click();
  assert.deepEqual(Array.from(app.messages.find(message => message.type === 'discovery-cluster').ids), [2, 4]);
});

test('individual shop markers use their uploaded photo and fall back if it cannot load', () => {
  const app = engine(), photoUrl = '/api/shops/2/photo?v=123';
  const [shop] = shops;
  app.update(mapData.discoveryMapData({ shops: [{ ...shop, photoUrl }] }));
  const [image] = [...app.active][0].options.icon.html.children;
  assert.equal(image.src, 'https://labaride.test' + photoUrl);
  image.onerror();
  assert.equal(image.src, 'data:image/png;base64,test');
  assert.equal(image.className, 'placeholder');
  assert.equal(image.onerror, null);
  app.update(mapData.discoveryMapData({ shops: [shop] }));
  assert.equal([...app.active][0].options.icon.html.children[0].src, image.src);
});

test('map rejects invalid coordinates, ignores untrusted messages, and handles missing imagery configuration', () => {
  const app = engine('');
  assert.match(app.nodes.message.textContent, /imagery is unavailable/);
  const payload = mapData.discoveryMapData({ shops: [...shops, { id: 8, latitude: '13oops', longitude: 123 }, { id: 9, latitude: 95, longitude: 180 }] });
  assert.equal(payload.shops.length, 2);
  app.send({ source: {}, origin: 'https://untrusted.test', data: { type: 'labaride-discovery', payload } });
  assert.equal(app.active.size, 0);
  const malicious = '</script><script>alert(1)</script>';
  const safe = engine(malicious);
  assert.equal(safe.context.token, malicious);
  assert.equal(discoveryMapHtml(malicious).includes(malicious), false);
});

test('cluster grouping remains usable at different zoom levels without dropping any shop', () => {
  const pins = mapData.discoveryMapData({ shops }).shops;
  for (const zoom of [3, 10, 14, 19]) {
    const groups = mapData.clusterDiscoveryPins(pins, zoom);
    assert.equal(groups.reduce((count, group) => count + group.points.length, 0), 2);
  }
});

function locationHook({ permission = 'granted', gps = async () => ({ coords: origin }) } = {}) {
  const hooks = [], effects = []; let cursor = 0, calls = 0;
  const { useDiscoveryLocation } = load('useDiscoveryLocation.ts', {
    react: {
      useState(value) { const i = cursor++; if (!(i in hooks)) hooks[i] = value; return [hooks[i], update => { hooks[i] = update; }]; },
      useRef(value) { const i = cursor++; if (!(i in hooks)) hooks[i] = { current: value }; return hooks[i]; },
      useEffect(fn, deps) { const i = cursor++; if (hooks[i]?.key !== deps[0]) { hooks[i]?.cleanup?.(); hooks[i] = { key: deps[0] }; effects.push(() => { hooks[i].cleanup = fn(); }); } },
    },
    'expo-location': { Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: async () => { calls++; return { status: permission }; }, getCurrentPositionAsync: gps },
    './discovery': discovery,
  });
  let saved = origin;
  function render() { cursor = 0; const result = useDiscoveryLocation(saved); while (effects.length) effects.shift()(); return result; }
  render();
  return { render, change: value => { saved = value; render(); }, get calls() { return calls; } };
}

test('current location requests permission only after an explicit action and retains the manual alternative on denial', async () => {
  const app = locationHook({ permission: 'denied' });
  assert.equal(app.calls, 0);
  await app.render().locate();
  assert.equal(app.calls, 1); assert.equal(app.render().usingCurrent, false);
  assert.match(app.render().error, /manually/);
  assert.equal(app.render().origin, origin);
});

test('GPS updates discovery without replacing the saved address and late GPS cannot overwrite a new selection', async () => {
  let finish;
  const app = locationHook({ gps: () => new Promise(resolve => { finish = resolve; }) });
  const request = app.render().locate(); await new Promise(resolve => setImmediate(resolve));
  const chosen = { latitude: 12, longitude: 120 };
  app.change(chosen); finish({ coords: { latitude: 10, longitude: 110 } }); await request;
  assert.equal(app.render().origin, chosen);
  const working = locationHook({ gps: async () => ({ coords: { latitude: 10, longitude: 110 } }) });
  await working.render().locate(); assert.equal(working.render().origin.latitude, 10);
  assert.equal(working.render().usingCurrent, true);
  working.render().cancel(); assert.equal(working.render().origin, origin);
});

function nativeMap(props) {
  const calls = [], effects = [];
  const camera = { setCamera: value => calls.push(['camera', value]), fitBounds: (...args) => calls.push(['bounds', ...args]) };
  const context = { exports: {}, React, styles: {}, MAPBOX_TOKEN: 'test-token', ...mapData,
    useRef: () => ({ current: camera }), useMemo: fn => fn(), useEffect: fn => effects.push(fn), useState: value => [value, () => {}],
    Mapbox: { MapView: 'NativeMap', MarkerView: 'NativeMarker', Camera: 'NativeCamera', StyleURL: { Street: 'streets' } },
    View: 'View', Pressable: 'Pressable', Txt: 'Txt', Image: 'Image', MapPin: 'MapPin', Plus: 'Plus', Minus: 'Minus', LOGO_SOURCE: 'logo',
    MapPinPhoto: 'MapPinPhoto',
  };
  vm.runInNewContext(compileFunctions('MapboxMap.tsx', ['MapContent']) + '\nexports.MapContent=MapContent;', context);
  const root = context.exports.MapContent({ discovery: true, centerLat: 13.62, centerLng: 123.19, ...props });
  effects.forEach(fn => fn());
  return { root, calls };
}
const nativePins = shops.slice(0, 2).map(shop => ({ ...shop, parsedLat: shop.latitude, parsedLng: shop.longitude }));

test('native discovery fits real shop bounds with no assumed user pin and exposes zoom controls', () => {
  const app = nativeMap({ validShops: nativePins, hasOrigin: false });
  assert.equal(app.calls[0][0], 'bounds');
  assert.equal(elements(app.root, 'NativeMarker').some(marker => marker.props.id === 'pinned-location'), false);
  assert.ok(elements(app.root, 'Pressable').some(button => button.props.accessibilityLabel === 'Zoom in'));
});

test('native discovery centers the saved origin including zero and renders a distinct user marker', () => {
  const app = nativeMap({ validShops: nativePins, hasOrigin: true, centerLat: 0, centerLng: 0 });
  assert.equal(app.calls[0][1].centerCoordinate[0], 0); assert.equal(app.calls[0][1].zoomLevel, 14);
  assert.ok(elements(app.root, 'NativeMarker').some(marker => marker.props.id === 'pinned-location'));
});

test('native co-located markers let users choose every shop in the cluster', () => {
  let selected;
  const app = nativeMap({ validShops: [nativePins[0], { ...nativePins[0], id: 8 }], onClusterSelect: pins => { selected = pins; } });
  elements(app.root, 'Pressable').find(button => button.props.accessibilityLabel.startsWith('2 laundry shops')).props.onPress();
  assert.deepEqual(Array.from(selected, shop => shop.id), [2, 8]);
});
