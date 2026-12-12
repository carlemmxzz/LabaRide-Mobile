// Production-bundle UI smoke test. Fixtures are intercepted in this isolated
// browser only; no production API or database is read or written.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const artifacts = path.join(root, 'artifacts/ui-redesign');
const photoTest = process.argv.includes('--photos');
const approvalTest = process.argv.includes('--approvals');
const invoiceTest = process.argv.includes('--invoices');
const weightTest = process.argv.includes('--weight-evidence');
const responseTest = process.argv.includes('--assignment-response');
const pullTest = process.argv.includes('--pull-jobs');
const riderAlertsTest = process.argv.includes('--rider-job-alerts');
const riderDashboardTest = process.argv.includes('--rider-dashboard');
const riderHeaderTest = process.argv.includes('--rider-headers') || riderDashboardTest || process.argv.includes('--rider-notification-preview');
const bookingTest = process.argv.includes('--booking-confirmation');
const trackingTest = process.argv.includes('--rider-tracking');
const callTest = process.argv.includes('--call-contact');
const shopRequirementsTest = process.argv.includes('--shop-requirements');
const notificationLayoutTest = process.argv.includes('--notification-layout');
const shopNotificationPreviewTest = process.argv.includes('--shop-notification-preview');
const riderNotificationPreviewTest = process.argv.includes('--rider-notification-preview');
const notificationsTest = process.argv.includes('--notification-delete') || notificationLayoutTest || shopNotificationPreviewTest || riderNotificationPreviewTest;
const riderPanelTest = process.argv.includes('--rider-panel');
const deliveryTest = process.argv.includes('--delivery') || weightTest || responseTest || pullTest || riderAlertsTest || bookingTest || trackingTest || callTest || riderHeaderTest || riderNotificationPreviewTest || riderPanelTest;
const riderApplicationTest = process.argv.includes('--rider-application');
const dispatchTest = process.argv.includes('--dispatch');
const applicationTest = process.argv.includes('--application');
const dialogTest = process.argv.includes('--dialogs');
const logoutTest = process.argv.includes('--logout');
const brandTest = process.argv.includes('--branding');
const welcomeHeroTest = process.argv.includes('--welcome-hero');
const shopBrowseTest = process.argv.includes('--shop-browsing');
const mapFinderTest = process.argv.includes('--map-finder');
const homeMapTest = process.argv.includes('--home-map');
const customerProfileTest = process.argv.includes('--customer-profile');
const desktopSettingsTest = process.argv.includes('--desktop-settings');
const settingsWrites = [];
const scheduleTest = process.argv.includes('--schedule');
const shopOrdersTest = process.argv.includes('--shop-orders');
const liveOperationsTest = process.argv.includes('--live-operations');
const processingTimerTest = process.argv.includes('--processing-timers');
const orderStepsTest = process.argv.includes('--order-steps');
const originalOrderStepsTest = process.argv.includes('--original-order-steps');
const manualTimersTest = process.argv.includes('--manual-timers');
const manualTimerWrites = [];
const analyticsTest = process.argv.includes('--analytics');
const servicesTest = process.argv.includes('--services');
const serviceWrites = [];
const priceRangeWrites = [];
const analyticsRequests = [];
const { analyticsRange, analyticsSeries } = require('../../server/dist/utils/shop-analytics');
const nativeDialogs = [], dialogWrites = [], workflowWrites = [];
let failServiceDelete = false;
let photoBytes, hasPhoto = false, brokenPhoto = false;
fs.mkdirSync(artifacts, { recursive: true });
const user = { id: 7, name: 'Test Customer With A Long Name', email: 'ui-test@example.test', isShopOwner: !deliveryTest && !dispatchTest, isAdmin: approvalTest || dispatchTest, isRider: deliveryTest,
  phone: '09123456789', birthdate: '1995-05-10T00:00:00.000Z', gender: 'Female',
  address_line_1: '123 Long Street Name, Building Two', city: 'Naga', state_province: 'Camarines Sur', postal_code: '4400', country: 'Philippines', address_type: 'Home', latitude: 13.6217, longitude: 123.1948 };
const shops = [{ ...user, id: 101, userId: 7, approvalStatus: approvalTest || applicationTest ? 'Pending' : 'Approved', applicationVersion: 1, createdAt: new Date().toISOString(), pickupEnabled: true, shopName: 'Test Laundry & Fabric Care With A Long Shop Name', openingTime: '08:00', closingTime: '18:00', contactNumber: '09123456789', services: [{ id: 1, serviceName: 'Full Service', price: 215, packageKilos: 8 }, { id: 2, serviceName: 'Wash Only', price: 25 }], kiloPrices: [], clothingTypes: [], householdItems: [] },
  { ...user, id: 102, userId: 8, approvalStatus: 'Approved', applicationVersion: 1, createdAt: new Date().toISOString(), shopName: 'Test Neighborhood Laundry', latitude: 13.63, services: [] }];
const reviews = [];
if (servicesTest) {
  shops[0].services[0].color = '#321078';
  shops[0].services[1].color = '#D0C1E8';
}
let notificationRecords = [], failNotificationDelete = false;
const notificationDeletes = [];
const shopDocumentFixture = [];
if (desktopSettingsTest) {
  shops[0].requirementsVersion = 1;
  shopDocumentFixture.push(...['DTIRegistration','TinProof','MayorsPermit'].map(type=>({type,status:'Verified',updatedAt:'2026-11-04T00:00:00Z'})));
}
const requirementDocuments = ['ApplicantPhoto', 'ProfessionalLicense', 'Clearance', 'TinProof', 'OfficialReceipt', 'RegistrationCertificate'];
const requirementFixture = { userId: 7, applicationStatus: 'Draft', registeredOwner: true, licenseNumber: 'TEST-PRO-123', licenseExpiry: '2030-12-31T00:00:00Z', motorcycleMake: 'Test brand', motorcycleModel: 'Test model', motorcycleYear: 2020, plateNumber: 'TEST123', missing: [], documents: requirementDocuments.map((type, index) => ({ id: index + 1, type, status: 'Pending', updatedAt: new Date().toISOString() })), user: { name: user.name, email: user.email, phone: '09123456789', birthdate: '1995-05-10T00:00:00Z', address_line_1: '123 Test Street', city: 'Naga', state_province: 'Camarines Sur', postal_code: '4400' } };
const deliveryJobs = [
  { id: 1, transactionId: 42, riderId: 7, stage: 'Pickup', status: 'Offered', expiresAt: new Date(Date.now() + 300000).toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), order: { id: 42, version: 1, status: 'PickupAssigned', serviceName: 'Full Service', kiloAmount: 8, scheduledDate: '2026-10-23', scheduledTime: '1970-01-01T09:00:00.000Z', customer: { address: 'Naga, Camarines Sur' }, shop: { name: shops[0].shopName, address: '123 Long Street, Naga, Camarines Sur' } } },
  { id: 2, transactionId: 43, riderId: 7, stage: 'Delivery', status: 'Accepted', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), order: { id: 43, version: 6, status: 'OutForDelivery', serviceName: 'Full Service', kiloAmount: 8, totalAmount: 245, paymentMethod: 'Cash on Delivery', scheduledDate: '2026-10-23', scheduledTime: '1970-01-01T09:00:00.000Z', customer: { name: 'Assigned Customer', phone: '09123456789', address: '456 Long Customer Street Name, Naga, Camarines Sur, Philippines', instructions: 'Ring the doorbell on arrival' }, shop: { name: shops[0].shopName, address: '123 Long Street, Naga', phone: '09123456789' } } },
];
const orders = ['Pending', 'Processing', 'Completed', 'Cancelled'].map((status,i) => ({ id: 42+i, userId: 7, shopId: 101, userName: user.name,
  serviceName: 'Full Service', kiloAmount: 8, subtotal: 215, deliveryFee: 30, voucherDiscount: 0, totalAmount: 245,
  deliveryType: 'Deliver', scheduledDate: '2026-10-15', scheduledTime: '10:00 AM', paymentMethod: 'Cash on Delivery', status,
  createdAt: new Date().toISOString(), shop: shops[0], ...Object.fromEntries(Object.entries(user).filter(([key]) => ['address_line_1','city','state_province','country','postal_code','address_type'].includes(key))) }));
if (shopOrdersTest || liveOperationsTest) {
  for (const [index, stage] of ['PickupEnRoute', 'AtPartner', 'LaundryReceived', 'Washing', 'ReadyForDelivery', 'OutForDelivery'].entries())
    orders.push({ ...orders[0], id: 50 + index, workflowStatus: stage, createdAt: `2026-10-${20 + index}T01:00:00Z`, collectionMethod: 'ShopPickup' });
}
if (liveOperationsTest) {
  shops[0].services[0].color = '#321078';
  shops[0].services[1].color = '#D0C1E8';
  orders[1].serviceName = 'Wash Only';
  orders[1].estimatedReadyAt = new Date(Date.now() - 3600000).toISOString();
  orders.find(order => order.id === 52).workflowVersion = 1;
}
if (processingTimerTest) {
  const started = new Date(Date.now() - 5 * 60000).toISOString();
  Object.assign(orders[1], { washingMinutes: 30, dryingMinutes: 45, processingStartedAt: started, workflowStatus: 'Washing', processingTimingSource: 'snapshot' });
  Object.assign(orders[0], { status: 'Processing', washingMinutes: 30, dryingMinutes: 45, processingStartedAt: new Date(Date.now() - 50 * 60000).toISOString(), dryingStartedAt: started, workflowStatus: 'Drying', processingTimingSource: 'snapshot' });
}
const dispatchOrders = orders.slice(0, 2).map((order,index) => ({ ...order, workflowStatus: index ? 'ReadyForDelivery' : 'PickupQueued', workflowVersion: 3, assignments: [], events: [] }));
if (orderStepsTest) Object.assign(orders[0], {
  status: 'Queued', workflowStatus: 'LaundryReceived', workflowVersion: 0, collectionMethod: 'Dropoff',
  receivedAt: new Date(Date.now()-60000).toISOString(), washingMinutes: 30, dryingMinutes: 45, processingTimingSource: 'snapshot',
  assignments: [], events: [{ id: 1, action: 'receive', toStatus: 'LaundryReceived', createdAt: new Date().toISOString(), actor: { name: 'Laundry partner' } }],
});
if (manualTimersTest) Object.assign(orders[0], {
  status:'Processing', workflowStatus:null, processingStartedAt:'2020-01-01T00:00:00Z', washingStartedAt:null, dryingStartedAt:null,
  washingMinutes:30, dryingMinutes:45, processingTimingSource:'snapshot',
});
const dispatchWrites = [];
let handoffFixture;
const weightRecords = [], weightWrites = [];
let weightPhotoFailure = false;
const assignmentResponses = [];
let expireAssignmentResponse = false;
const bookingWrites = [];
let bookingState = 'BookingPending', bookingVersion = 0, bookingConflict = false;
const gpsWrites = [];
let gpsLocation = null, gpsSession = null, trackingReadFailure = false, trackingPhase = 'PickupEnRoute';
let boardOnline = true, boardHasPosition = true, boardWorkload = 0, claimConflict = false;
const publicClaimWrites = [], pullAssignedJobs = [];
let missingRoutePin=false, roadRouteFailure=false;
const roadRouteRequests=[];
const publicBoardJobs = [
  { id: 42, stage: 'Pickup', workflowVersion: 3, serviceName: 'Full Service', kilos: '8', scheduledDate: '2026-10-24', scheduledTime: '1970-01-01T09:00:00.000Z', createdAt: '2026-10-24T01:00:00Z', shopName: 'Test Laundry Partner With A Long Name', pickupArea: 'Naga, Camarines Sur', dropoffArea: 'Basud, Camarines Norte', distanceKm: 1.2 },
  { id: 43, stage: 'Delivery', workflowVersion: 6, serviceName: 'Wash Only', kilos: '5', scheduledDate: null, scheduledTime: null, createdAt: '2026-10-24T02:00:00Z', shopName: 'Test Laundry Partner', pickupArea: 'Basud, Camarines Norte', dropoffArea: 'Naga, Camarines Sur', distanceKm: null },
];
let missingDispatchOrigin = false;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;
let socket;
let mode = 'populated';
let closing = false;
let errors = [];
const consoleMessages = new Set();
let nextId = 0;
let sessionScriptId;
const pending = new Map();
const server = http.createServer((req,res) => {
  const requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const relative = requestPath === '/' ? 'index.html' : requestPath.slice(1);
  let filename = path.resolve(root, 'dist', relative);
  if (!filename.startsWith(path.join(root,'dist') + path.sep)) filename = path.join(root,'dist/index.html');
  if (!fs.existsSync(filename) || fs.statSync(filename).isDirectory()) filename = path.join(root,'dist/index.html');
  const mime = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.ttf':'font/ttf', '.png':'image/png', '.jpg':'image/jpeg', '.json':'application/json' };
  res.writeHead(200, { 'Content-Type': mime[path.extname(filename)] || 'application/octet-stream' });
  fs.createReadStream(filename).pipe(res);
});
function command(method, params = {}) {
  if (closing) return Promise.resolve({});
  const id = ++nextId;
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 15000);
    pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function waitFor(expression, timeout = 10000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) { try { if (await evaluate(expression)) return; } catch (error) { if (!/null|context|undefined/.test(error.message)) throw error; } await pause(100); }
  throw new Error('UI did not become ready: ' + expression + '\n' + await evaluate('document.body.innerText'));
}
async function visit(route, width, expected, screenshot) {
  errors = [];
  if (sessionScriptId) await command('Page.removeScriptToEvaluateOnNewDocument',{identifier:sessionScriptId});
  const fixedClock = scheduleTest || shopBrowseTest || mapFinderTest ? `const OriginalDate=Date;globalThis.Date=class extends OriginalDate{constructor(...args){super(...(args.length?args:[Date.parse('2026-10-22T02:30:00Z')]));}static now(){return OriginalDate.parse('2026-10-22T02:30:00Z');}};` : notificationLayoutTest ? `localStorage.removeItem('labaride-notification-inbox');` : '';
  const savedAddressFixture = scheduleTest ? `localStorage.setItem('labaride-addresses:7',${JSON.stringify(JSON.stringify([{ ...user, address_line_1: '88 Saved Address Street', address_type: 'Work', access_code: 'Gate 2', dropoff_instructions: 'Ring the bell' }]))});` : '';
  const authFixture = welcomeHeroTest ? '' : `sessionStorage.setItem('auth_token','isolated-ui-test');sessionStorage.setItem('auth_user',${JSON.stringify(JSON.stringify(user))});`;
  const script = await command('Page.addScriptToEvaluateOnNewDocument',{source:`${fixedClock}${savedAddressFixture}${authFixture}`});
  sessionScriptId = script.identifier;
  await command('Emulation.setDeviceMetricsOverride', { width, height: width < 768 ? 844 : 1000, deviceScaleFactor: 1, mobile: false });
  await command('Page.navigate', { url: `http://127.0.0.1:4178${route}` });
  await waitFor(`document.body?.innerText?.includes(${JSON.stringify(expected)})`, riderNotificationPreviewTest ? 30000 : 10000);
  await pause(250);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, route + ' must fit viewport');
  const actualPath = await evaluate('location.pathname');
  const wrong = actualPath.startsWith('/shop/') ? ['rgb(36, 87, 173)', 'rgb(56, 103, 255)'] : ['rgb(50, 16, 120)', 'rgb(104, 66, 217)'];
  const leaks = await evaluate(`Array.from(document.querySelectorAll('[role="button"],[role="tab"],svg')).filter(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height||e.closest('[data-testid^="notification-"]'))return false;const s=getComputedStyle(e);return ${JSON.stringify(wrong)}.includes(s.color)||${JSON.stringify(wrong)}.includes(s.backgroundColor)||${JSON.stringify(wrong)}.includes(s.stroke)}).length`);
  assert.equal(leaks, 0, route + ' must not contain the other interface color');
  assert.deepEqual(errors, [], route + ' runtime exceptions');
  if (screenshot) {
    const shot = await command('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifacts,screenshot + '.png'), Buffer.from(shot.data,'base64'));
  }
  console.log('PASS', width, route, mode);
}
async function clickText(text) {
  const clicked = await evaluate(`(()=>{const candidates=Array.from(document.querySelectorAll('button,[role="button"],[role="tab"],[role="radio"],[role="menuitem"],a')).filter(e=>e.innerText.trim()===${JSON.stringify(text)}||e.getAttribute("aria-label")===${JSON.stringify(text)});const e=candidates.find(e=>e.closest('[aria-modal="true"],[role="dialog"]'))||candidates[0];if(e){e.click();return true}return false})()`);
  assert.ok(clicked,'Missing interactive control: '+text);
  await pause(150);
}
async function uploadProfilePhoto() {
  await evaluate(`Array.from(document.querySelectorAll('[aria-label="Profile photo options"]')).find(e=>e.checkVisibility()).click()`);
  await clickText('Change photo');
  await waitFor('!!document.querySelector("input[type=file]")');
  const {root}=await command('DOM.getDocument');
  const {nodeId}=await command('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
  await command('DOM.setFileInputFiles',{nodeId,files:[path.join(artifacts,'upload-test.jpg')]});
  const writesBeforeCrop = settingsWrites.length;
  await waitFor(`!!document.querySelector('[aria-label="Crop profile photo"] [aria-label="Use photo"]:not([aria-disabled="true"])')`);
  assert.equal(settingsWrites.length, writesBeforeCrop, 'Photo selection waits for crop confirmation');
  await evaluate(`(() => {
    const zoom = document.querySelector('[aria-label="Crop profile photo"] input[type="range"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(zoom, '2');
    zoom.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await clickText('Use photo');
  await waitFor(`Array.from(document.querySelectorAll('[aria-label="Profile photo"]')).some(e=>e.checkVisibility()) && Array.from(document.querySelectorAll('[aria-label="Save Changes"]')).some(e=>e.checkVisibility() && e.getAttribute('aria-disabled') !== 'true')`);
}
(async () => {
  if (photoTest || riderApplicationTest || weightTest || shopRequirementsTest || desktopSettingsTest || customerProfileTest || riderPanelTest || analyticsTest) {
    const sharp = require('../../server/node_modules/sharp');
    photoBytes = await sharp({ create: { width: 240, height: 160, channels: 3, background: '#2457AD' } }).jpeg().toBuffer();
    if (!analyticsTest) fs.writeFileSync(path.join(artifacts,'upload-test.jpg'),photoBytes);
  }
  await new Promise(resolve => server.listen(4178,'127.0.0.1',resolve));
  const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const profile = path.join(root, '.ui-browser-profile');
  browser = spawn(chrome, ['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--no-first-run','--no-default-browser-check', '--remote-debugging-port=9227', '--user-data-dir='+profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let target;
  for (let i=0;i<60;i++) { try { target=(await (await fetch('http://127.0.0.1:9227/json')).json()).find(t=>t.type==='page'); if(target)break; } catch {} await pause(100); }
  assert.ok(target,'Chrome debugging endpoint unavailable');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open',resolve,{once:true}));
  socket.addEventListener('message', async event => {
    const message = JSON.parse(event.data);
    if (message.id) { const item=pending.get(message.id); if(!item)return; clearTimeout(item.timer);pending.delete(message.id);message.error?item.reject(new Error(message.error.message)):item.resolve(message.result);return; }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if (message.method === 'Page.javascriptDialogOpening') {
      nativeDialogs.push(message.params.message);
      await command('Page.handleJavaScriptDialog',{ accept: false });
    }
    if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) consoleMessages.add(message.params.args.map(arg => arg.value || arg.description || '').join(' '));
    if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params;
      try {
        if (homeMapTest && request.url.includes('unpkg.com/leaflet')) {
          const extension = request.url.endsWith('.css') ? 'css' : 'js';
          const cached = path.join(root, '.expo/home-map-tests', 'leaflet.' + extension);
          if (!fs.existsSync(cached)) { await command('Fetch.continueRequest', { requestId }); return; }
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: extension === 'js' ? 'application/javascript' : 'text/css' }],
            body: fs.readFileSync(cached).toString('base64') });
          return;
        }
        if (homeMapTest && request.url.startsWith('https://api.mapbox.com/styles/')) {
          // Offline imagery fixture; Leaflet, pins, viewport and controls are real.
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'image/png' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
            body: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=' });
          return;
        }
        if((shopBrowseTest || mapFinderTest || desktopSettingsTest) && request.url.includes('unpkg.com/leaflet')) {
          // Isolated map fixture: validate coordinates and marker placement without tile requests.
          const js = `window.L={map:function(node,options){const handlers={};let center=[0,0], zoom=14;node.dataset.wheelZoom=String(options?.scrollWheelZoom!==false);node.style.background='repeating-linear-gradient(0deg,#EDF3F7,#EDF3F7 39px,#DEE7EF 40px)';return{node:node,attributionControl:{setPrefix:function(){}},setView:function(coords,level){center=coords;zoom=level;node.dataset.center=JSON.stringify(coords);handlers.moveend?.();return this},getCenter:function(){return {lat:center[0],lng:center[1]}},getZoom:function(){return zoom},panTo:function(point){return this.setView([point.lat,point.lng],zoom)},flyTo:function(coords,zoom){node.dataset.focus=JSON.stringify([coords,zoom]);return this},fitBounds:function(){return this},stop:function(){},remove:function(){node.innerHTML=''},on:function(name,handler){handlers[name]=handler;return this},fire:function(name,event){handlers[name]?.(event);return this}}},tileLayer:function(){return{addTo:function(){return this}}},divIcon:function(o){return o},marker:function(coords,opts){return{addTo:function(map){var pin=document.createElement('div');pin.className='shop-test-marker';pin.dataset.latitude=coords[0];pin.dataset.longitude=coords[1];pin.innerHTML=opts.icon.html;pin.style.cssText='position:absolute;left:50%;top:50%;color:#626B7D;font-weight:bold';map.node.appendChild(pin);this.pin=pin;return this},getElement:function(){return this.pin},setLatLng:function(coords){this.pin.dataset.latitude=coords[0];this.pin.dataset.longitude=coords[1];return this},bindPopup:function(){return this},bindTooltip:function(content){this.tooltip=document.createElement('div');this.tooltip.className='leaflet-tooltip laundry-map-shop-tooltip';this.tooltip.appendChild(content);return this},openTooltip:function(){this.pin.appendChild(this.tooltip);return this},closeTooltip:function(){this.tooltip.remove();return this},on:function(name,handler){this.pin.addEventListener(name,handler);return this}}},featureGroup:function(){return{getBounds:function(){return{pad:function(){return this}}}}}};`;
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:request.url.includes('.js')?'application/javascript':'text/css'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(request.url.includes('.js')?js:'').toString('base64')});
          return;
        }
        if(pullTest && request.url.includes('unpkg.com/leaflet')) {
          const js = `window.L={map:function(id){var node=document.getElementById(id);node.style.background='repeating-linear-gradient(0deg,#EDF3F7,#EDF3F7 39px,#DEE7EF 40px)';return{node:node,layers:[],fitBounds:function(points){this.points=points;var self=this;var ys=points.map(p=>p[0]),xs=points.map(p=>p[1]);function project(p){return[25+(p[1]-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs)||1)*(node.clientWidth-50),25+(Math.max(...ys)-p[0])/(Math.max(...ys)-Math.min(...ys)||1)*(node.clientHeight-50)]}this.layers.forEach(layer=>{if(layer.point){var p=project(layer.point);layer.node.style.cssText='position:absolute;left:'+p[0]+'px;top:'+p[1]+'px;transform:translate(-50%,-50%);z-index:2'}else if(layer.coords){layer.poly.setAttribute('points',layer.coords.map(p=>project(p).join(',')).join(' '))}})},invalidateSize:function(){},removeLayer:function(layer){layer.node.remove();this.layers=this.layers.filter(x=>x!==layer)}}},tileLayer:function(){return{addTo:function(){return this},on:function(){return this}}},divIcon:function(o){return o},marker:function(point,opts){return{point:point,node:document.createElement('div'),addTo:function(map){this.node.innerHTML=opts.icon.html;map.node.appendChild(this.node);map.layers.push(this);return this},setLatLng:function(point){this.point=point;return this},setIcon:function(icon){this.node.innerHTML=icon.html;return this},bindTooltip:function(label){this.node.setAttribute('aria-label',label.textContent);return this}}},polyline:function(coords,opts){var svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),poly=document.createElementNS('http://www.w3.org/2000/svg','polyline');svg.style.cssText='position:absolute;width:100%;height:100%;inset:0';poly.setAttribute('fill','none');poly.setAttribute('stroke',opts.color);poly.setAttribute('stroke-width',opts.weight);svg.appendChild(poly);return{coords:coords,node:svg,poly:poly,addTo:function(map){map.node.appendChild(svg);map.layers.push(this);return this}}}};`;
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:request.url.includes('.js')?'application/javascript':'text/css'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(request.url.includes('.js')?js:'').toString('base64')});
          return;
        }
        if(pullTest && request.url.startsWith('https://api.mapbox.com/directions/')) {
          const points=new URL(request.url).pathname.split('/').pop().split(';').map(point=>point.split(',').map(Number));
          roadRouteRequests.push(points);
          const geometry=[points[0],[points[0][0],(points[0][1]+points[1][1])/2],points[1]];
          await command('Fetch.fulfillRequest',{requestId,responseCode:roadRouteFailure?503:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify(roadRouteFailure?{code:'Error'}:{code:'Ok',routes:[{distance:1500,duration:360,geometry:{type:'LineString',coordinates:geometry}}]})).toString('base64')});
          return;
        }
        if (trackingTest && request.url.includes('unpkg.com/leaflet')) {
          const js = `window.L={map:function(id){return{node:document.getElementById(id),attributionControl:{setPrefix:function(){}},setView:function(){return this},fitBounds:function(){},invalidateSize:function(){},removeLayer:function(m){m.node.remove()}}},tileLayer:function(url){const events={};return{addTo:function(map){map.node.dataset.tiles=new URL(url).pathname;events.tileload?.();return this},on:function(event,callback){events[event]=callback;return this}}},divIcon:function(o){return o},marker:function(coords,options){return{coords:coords,node:document.createElement('div'),addTo:function(map){this.node.style.cssText='position:absolute;left:45%;top:45%';this.node.innerHTML=options.icon.html;map.node.appendChild(this.node);return this},setLatLng:function(p){this.coords=p;return this},setIcon:function(icon){this.node.innerHTML=icon.html;return this},bindTooltip:function(text){this.node.setAttribute('aria-label',text.textContent);return this},getLatLng:function(){return{lat:this.coords[0],lng:this.coords[1]}}}}};`;
          const isJS = request.url.includes('.js');
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: isJS ? 'application/javascript' : 'text/css' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(isJS ? js : '').toString('base64') });
          return;
        }
        if (!request.url.includes('/api/')) { await command('Fetch.continueRequest',{ requestId }); return; }
        const endpoint = new URL(request.url).pathname;
        if (analyticsTest && endpoint === '/api/users/7/photo' && request.method === 'GET') {
          const broken = new URL(request.url).searchParams.get('v') === '2';
          await command('Fetch.fulfillRequest', {requestId,responseCode:broken?404:200,responseHeaders:[{name:'Content-Type',value:'image/jpeg'}],body:broken?'':photoBytes.toString('base64')});
          return;
        }
        if((customerProfileTest || riderPanelTest) && endpoint==='/api/users/7/photo') {
          if(request.method==='PUT') {
            const body = JSON.parse(request.postData);
            const { width, height } = await require('../../server/node_modules/sharp')(Buffer.from(body.imageBase64, 'base64')).metadata();
            assert.equal(width, height, 'The uploaded profile photo is square');
            assert.equal(width, 80, 'The crop uses the selected zoom on the 240 × 160 source');
            settingsWrites.push({endpoint});
            user.photoUrl = `/api/users/7/photo?v=${settingsWrites.length}`;
          }
          if(request.method==='DELETE') { settingsWrites.push({endpoint, method:'DELETE'});user.photoUrl=null; }
          const binary=request.method==='GET';
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:binary?'image/jpeg':'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'Content-Type, Authorization'},{name:'Access-Control-Allow-Methods',value:'GET, PUT, DELETE, OPTIONS'}],body:binary?photoBytes.toString('base64'):Buffer.from(JSON.stringify({success:true,data:{photoUrl:user.photoUrl}})).toString('base64')});return;
        }
        if (invoiceTest && /^\/api\/transactions\/\d+\/invoice$/.test(endpoint)) {
          const orderId = Number(endpoint.split('/')[3]);
          const data = { number: `LR-${String(orderId).padStart(6,'0')}`, orderId, createdAt: '2026-11-04T00:00:00Z', updatedAt: '2026-11-04T01:00:00Z', status: 'LaundryReceived', currency: 'PHP', customer: { name: 'Test Invoice Customer' }, shop: { name: 'Test Laundry & Fabric Care', address: '123 Main Street, Naga', phone: '09123456789' }, serviceName: 'Full Service', kilos: '8.25', items: [{ itemName: 'Shirt', quantity: 3 }], subtotal: '215.10', deliveryFee: '30.00', discount: '10.00', total: '235.10', paymentMethod: 'Cash on Delivery' };
          await command('Fetch.fulfillRequest', { requestId, responseCode: mode==='error' && request.method!=='OPTIONS'?503:200, responseHeaders: [{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'Content-Type, Authorization'},{name:'Access-Control-Allow-Methods',value:'GET, OPTIONS'}], body: Buffer.from(JSON.stringify(mode==='error'?{success:false,error:{message:'Invoice temporarily unavailable'}}:{success:true,data})).toString('base64') });
          return;
        }
        const photoEndpoint = endpoint === '/api/shops/101/photo';
        if (request.method === 'POST' && endpoint === '/api/auth/verify-token') {
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
            body: Buffer.from(JSON.stringify({ success: true, data: { user, token: 'isolated-ui-test' } })).toString('base64') });
          return;
        }
        if((pullTest || riderAlertsTest) && request.method==='GET' && /^\/api\/delivery\/orders\/(42|43)\/route-preview$/.test(endpoint)) {
          const pickup=endpoint.includes('/42/');
          const customer=missingRoutePin?null:{latitude:pickup?13.62:13.64,longitude:pickup?123.19:123.21},shop={latitude:13.63,longitude:123.2};
          const data={orderId:pickup?42:43,workflowVersion:3,stage:pickup?'Pickup':'Delivery',origin:pickup?customer:shop,destination:pickup?shop:customer,missingPins:missingRoutePin?['customer']:[]};
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify({success:true,data})).toString('base64')});
          return;
        }
        if (originalOrderStepsTest) assert.ok(!endpoint.startsWith('/api/delivery/orders/'),'Original orders retain their existing API');
        assert.ok((scheduleTest || originalOrderStepsTest) && request.method === 'PUT' && endpoint === '/api/transactions/42/status' || ['GET','OPTIONS'].includes(request.method) || photoTest && photoEndpoint && ['PUT','DELETE'].includes(request.method)
          || dispatchTest && request.method === 'PUT' && /^\/api\/delivery\/orders\/\d+\/assign$/.test(endpoint)
          || deliveryTest && handoffFixture && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/action'
          || weightTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/weight'
          || responseTest && request.method === 'PUT' && endpoint === '/api/delivery/assignments/1/respond'
          || pullTest && request.method === 'PUT' && (/^\/api\/delivery\/orders\/\d+\/claim$/.test(endpoint) || endpoint === '/api/delivery/availability')
          || bookingTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/action'
          || orderStepsTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/action'
          || liveOperationsTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/52/action'
          || manualTimersTest && request.method === 'PUT' && endpoint === '/api/transactions/42/timer'
          || trackingTest && request.method === 'PUT' && endpoint === '/api/delivery/location'
          || shopRequirementsTest && request.method === 'PUT' && (/^\/api\/shops\/101\/documents\/[^/]+(?:\/review)?$/.test(endpoint) || endpoint === '/api/admin/shops/101/review')
          || notificationsTest && ['DELETE', 'PUT'].includes(request.method) && endpoint.startsWith('/api/notifications/')
          || riderApplicationTest && request.method === 'PUT' && endpoint === '/api/delivery/application'
          || riderApplicationTest && request.method === 'PUT' && /^\/api\/delivery\/applications\/\d+\/documents\/[^/]+\/review$/.test(endpoint)
          || riderApplicationTest && request.method === 'POST' && endpoint === '/api/delivery/application/submit'
          || dialogTest && request.method === 'DELETE' && endpoint === '/api/shops/101/services/1'
          || servicesTest && ['POST','PUT'].includes(request.method) && /^\/api\/shops\/101\/services(?:\/\d+)?$/.test(endpoint)
          || servicesTest && request.method === 'POST' && endpoint === '/api/shops/101/kilo-prices'
          || approvalTest && request.method === 'PUT' && ['/api/admin/shops/101/review','/api/shops/101/application'].includes(endpoint)
          || (desktopSettingsTest || customerProfileTest) && request.method === 'PUT' && ['/api/users/7','/api/users/7/password','/api/shops/101'].includes(endpoint)
          || riderPanelTest && request.method === 'PUT' && endpoint === '/api/users/7'
          || applicationTest && request.method === 'POST' && endpoint === '/api/auth/verify-token'
          || approvalTest && request.method === 'POST' && endpoint === '/api/auth/login', 'UI smoke tests must not mutate real records');
        if (mode === 'loading') await pause(2500);
        if (closing) return;
        if ((desktopSettingsTest || customerProfileTest || riderPanelTest) && request.method === 'PUT') {
          const body = JSON.parse(request.postData);
          settingsWrites.push({ endpoint, body });
          if (endpoint === '/api/users/7') Object.assign(user, body);
          if (endpoint === '/api/shops/101') Object.assign(shops[0], body);
        }
        if (manualTimersTest && request.method === 'PUT' && endpoint === '/api/transactions/42/timer') {
          const body=JSON.parse(request.postData);
          assert.deepEqual(Object.keys(body),['phase']);
          assert.ok(user.isShopOwner,'Only the owner can start a timer');
          assert.ok(['washing','drying'].includes(body.phase));
          if(body.phase==='drying') assert.ok(orders[0].washingStartedAt);
          manualTimerWrites.push(body);
          const field=body.phase==='washing'?'washingStartedAt':'dryingStartedAt';
          orders[0][field] ||= new Date().toISOString();
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify({success:true,data:orders[0]})).toString('base64')});
          return;
        }
        if (liveOperationsTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/52/action') {
          const body = JSON.parse(request.postData);
          assert.deepEqual(body, { action: 'startProcessing', expectedVersion: 1 });
          workflowWrites.push(body);
          Object.assign(orders.find(order => order.id === 52), { workflowStatus: 'Processing', status: 'Processing', workflowVersion: 2 });
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify({success:true,data:{id:52}})).toString('base64')});
          return;
        }
        if (orderStepsTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/action') {
          const body = JSON.parse(request.postData);
          assert.equal(body.expectedVersion,orders[0].workflowVersion);
          const next = { receiveAndStart: 'Processing', startProcessing: 'Processing', ready: 'ReadyForDelivery', confirmReceipt: 'Completed' }[body.action];
          assert.ok(next,'Only expected step actions are submitted');
          workflowWrites.push(body); orders[0].workflowStatus=next; orders[0].workflowVersion++;
          if (next==='Processing') orders[0].processingStartedAt=new Date().toISOString();
          if (body.action==='receiveAndStart') orders[0].receivedAt=orders[0].processingStartedAt;
          if (next==='Completed') orders[0].completedAt=new Date().toISOString();
          orders[0].events.push({ id: orders[0].events.length+1, action: body.action, toStatus: next, createdAt: new Date().toISOString(), actor: { name: user.name } });
          await command('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify({success:true,data:{id:42}})).toString('base64')});
          return;
        }
        if ((scheduleTest || originalOrderStepsTest) && request.method === 'PUT' && endpoint === '/api/transactions/42/status') {
          const body = JSON.parse(request.postData);
          workflowWrites.push(body);
          const changedAt = scheduleTest ? '2026-10-22T02:30:00Z' : new Date().toISOString();
          Object.assign(orders[0], body, { updatedAt: changedAt });
          if (body.status === 'Queued' || body.receiveAndStart) orders[0].receivedAt = changedAt;
          if (body.status === 'Processing') orders[0].processingStartedAt = changedAt;
          if (body.status === 'Ready') orders[0].readyAt = changedAt;
          if (body.status === 'Completed') orders[0].completedAt = changedAt;
        }
        if ((notificationsTest || processingTimerTest) && endpoint.startsWith('/api/notifications')) {
          const params = new URL(request.url).searchParams;
          const scope = item => item.userId === 7 && (['rider','admin'].includes(params.get('audience')) ? item.audience === params.get('audience') : !['rider','admin'].includes(item.audience) && item.shopMode === (params.get('shopMode') === 'true'));
          let data = notificationRecords.filter(scope), status = 200;
          if (request.method === 'PUT') {
            const item = notificationRecords.find(item => item.userId === 7 && item.id === Number(endpoint.split('/').at(-2)));
            assert.ok(item, 'Only fixture notifications can be marked read');
            item.readAt = new Date().toISOString(); data = item;
          }
          if (request.method === 'DELETE') {
            notificationDeletes.push(request.url);
            if (failNotificationDelete) status = 500;
            else {
              const id = Number(endpoint.split('/').at(-1));
              const before = notificationRecords.length;
              notificationRecords = notificationRecords.filter(item => !(item.readAt && (endpoint.endsWith('/read') ? scope(item) : item.userId === 7 && item.id === id)));
              data = { deleted: before - notificationRecords.length };
            }
          }
          await command('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' }, { name: 'Access-Control-Allow-Methods', value: 'GET, PUT, DELETE, OPTIONS' }], body: Buffer.from(JSON.stringify(status === 500 ? { success: false, error: { message: 'Could not delete this test notification.' } } : { success: true, data })).toString('base64') });
          return;
        }
        if (/^\/api\/shops\/101\/documents$/.test(endpoint)) {
          const has = (type, verified = false) => shopDocumentFixture.some(doc => doc.type === type && (!verified || doc.status === 'Verified'));
          const missing = verified => [...(!has('DTIRegistration', verified) && !has('SECRegistration', verified) ? ['DTI or SEC registration'] : []), ...(!has('TinProof', verified) ? ['TIN proof'] : []), ...(!has('MayorsPermit', verified) ? ['Mayor’s Permit'] : [])];
          const data = { approvalStatus: shops[0].approvalStatus, requirementsVersion: shops[0].requirementsVersion || 0, applicationVersion: shops[0].applicationVersion, documents: shopDocumentFixture, missing: missing(false), unverified: missing(true), canApprove: missing(true).length === 0 };
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' }, { name: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' }], body: Buffer.from(JSON.stringify({ success: true, data })).toString('base64') });
          return;
        }
        if ((shopRequirementsTest || desktopSettingsTest) && /^\/api\/shops\/101\/documents\/[^/]+$/.test(endpoint)) {
          const type = endpoint.split('/').at(-1);
          if (request.method === 'PUT') {
            assert.ok(JSON.parse(request.postData).imageBase64); assert.equal(user.isAdmin, false);
            let doc = shopDocumentFixture.find(doc => doc.type === type);
            if (!doc) { doc = { type }; shopDocumentFixture.push(doc); }
            Object.assign(doc, { status: 'Pending', updatedAt: new Date().toISOString(), reviewReason: null }); shops[0].applicationVersion++; shops[0].approvalStatus = 'Pending';
          } else {
            await command('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/jpeg' }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' }, { name: 'Access-Control-Allow-Methods', value: 'GET, PUT, OPTIONS' }], body: photoBytes.toString('base64') }); return;
          }
        }
        if (shopRequirementsTest && request.method === 'PUT' && endpoint.includes('/documents/') && endpoint.endsWith('/review')) {
          const body = JSON.parse(request.postData), type = endpoint.split('/').at(-2), doc = shopDocumentFixture.find(doc => doc.type === type);
          assert.equal(user.isAdmin, true); assert.equal(body.expectedUpdatedAt, doc.updatedAt);
          Object.assign(doc, { status: body.status, reviewReason: body.reason, updatedAt: new Date().toISOString() }); shops[0].applicationVersion++;
          if (body.status === 'Rejected') { shops[0].approvalStatus = 'Rejected'; shops[0].reviewReason = body.reason; }
        }
        if (trackingTest && request.method === 'PUT' && endpoint === '/api/delivery/location') {
          const body = JSON.parse(request.postData); gpsWrites.push(body);
          if (body.sharing) { gpsSession = body.sessionId; gpsLocation = { latitude: body.latitude, longitude: body.longitude, accuracy: body.accuracy, capturedAt: new Date(body.capturedAt).toISOString(), receivedAt: new Date().toISOString() }; }
          else if (gpsSession === body.sessionId) { gpsLocation = null; gpsSession = null; }
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(JSON.stringify({ success: true, data: { sharedJobs: body.sharing ? 1 : 0, receivedAt: new Date().toISOString() } })).toString('base64') });
          return;
        }
        if (endpoint === '/api/delivery/orders/42/tracking') {
          const data = { state: trackingPhase === 'Completed' ? 'finished' : !trackingTest ? 'waiting' : !gpsLocation ? 'paused' : Date.now() - Date.parse(gpsLocation.capturedAt) > 45000 ? 'stale' : 'sharing', rider: trackingTest && trackingPhase !== 'Completed' ? { name: 'Test Tracking Rider', stage: trackingPhase === 'OutForDelivery' ? 'Delivery' : 'Pickup' } : null, location: trackingTest && trackingPhase !== 'Completed' ? gpsLocation : null, customer: { latitude: 13.62, longitude: 123.19 }, shop: { latitude: 13.63, longitude: 123.20 }, destination: 'customer', staleAfterMs: 45000, serverTime: new Date().toISOString() };
          await command('Fetch.fulfillRequest', { requestId, responseCode: trackingReadFailure ? 503 : 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' }, { name: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' }], body: Buffer.from(JSON.stringify(trackingReadFailure ? { success: false, error: { message: 'Test tracking connection lost' } } : { success: true, data })).toString('base64') });
          return;
        }
        if (bookingTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/action') {
          const body = JSON.parse(request.postData); assert.ok(['confirmBooking', 'cancel'].includes(body.action));
          if (body.action === 'confirmBooking') assert.equal(body.note, undefined);
          else assert.equal(body.note, 'Too busy');
          assert.equal(body.expectedVersion, bookingVersion); bookingWrites.push(body);
          if (bookingConflict) {
            bookingConflict = false; bookingVersion++;
            await command('Fetch.fulfillRequest', { requestId, responseCode: 409, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(JSON.stringify({ success: false, error: { message: 'Order changed. Refresh and try again.' } })).toString('base64') });
            return;
          }
          bookingState = body.action === 'cancel' ? 'Cancelled' : 'PickupQueued'; bookingVersion++;
        }
        if (pullTest && request.method === 'PUT' && endpoint === '/api/delivery/availability') boardOnline = JSON.parse(request.postData).online;
        if (pullTest && request.method === 'PUT' && endpoint.endsWith('/claim')) {
          const body = JSON.parse(request.postData), job = publicBoardJobs.find(job => job.id === Number(endpoint.split('/').at(-2)));
          publicClaimWrites.push(body); assert.equal(body.stage, job.stage); assert.equal(body.expectedVersion, job.workflowVersion);
          job.claimed = true;
          if (claimConflict) {
            await command('Fetch.fulfillRequest', { requestId, responseCode: 409, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(JSON.stringify({ success: false, error: { message: 'This job was claimed or changed. Refresh Available Jobs and choose another job.' } })).toString('base64') });
            return;
          }
          boardWorkload++;
          pullAssignedJobs.push({ ...deliveryJobs[0], id: 100 + job.id, transactionId: job.id, status: 'Accepted', stage: job.stage, order: { ...deliveryJobs[0].order, id: job.id, version: job.workflowVersion + 1, status: `${job.stage}Accepted`, customer: { name: 'Private Claimed Customer', address: '123 Private Customer Street, Naga', phone: '09123456789' } } });
        }
        if (responseTest && request.method === 'PUT' && endpoint === '/api/delivery/assignments/1/respond') {
          assignmentResponses.push(JSON.parse(request.postData));
          await pause(300);
          deliveryJobs[0].status = expireAssignmentResponse ? 'Expired' : 'Accepted';
          deliveryJobs[0].order.status = expireAssignmentResponse ? 'PickupQueued' : 'PickupAccepted';
          if (expireAssignmentResponse) {
            await command('Fetch.fulfillRequest', { requestId, responseCode: 409, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(JSON.stringify({ success: false, error: { code: 'WORKFLOW_CONFLICT', message: 'This offer expired. Ask the administrator to send a new assignment.' } })).toString('base64') });
            return;
          }
        }
        if (weightTest && endpoint.startsWith('/api/delivery/orders/42/weight-evidence/')) {
          if (request.method === 'GET') assert.ok(request.headers.Authorization || request.headers.authorization, 'Scale photos require authentication');
          const status = weightPhotoFailure ? 503 : 200;
          await command('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: [{ name: 'Content-Type', value: 'image/jpeg' }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: 'Authorization' }, { name: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' }, { name: 'Cache-Control', value: 'private, no-store' }], body: status === 200 ? photoBytes.toString('base64') : '' });
          return;
        }
        if (weightTest && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/weight') {
          const body = JSON.parse(request.postData);
          assert.ok(body.imageBase64.length > 10); assert.ok(body.note.length >= 5);
          assert.equal(body.expectedVersion, 8 + weightWrites.length);
          weightWrites.push(body);
          orders[0].kiloAmount = body.kilos;
          weightRecords.unshift({ id: weightWrites.length, kilos: body.kilos, totalAmount: 245, note: body.note, createdAt: new Date().toISOString(), actor: { name: 'Test Laundry Partner' } });
        }
        if (deliveryTest && handoffFixture && request.method === 'PUT' && endpoint === '/api/delivery/orders/42/action') {
          const body = JSON.parse(request.postData);
          assert.equal(body.expectedVersion, deliveryJobs[0].order.version);
          if (body.action === 'arriveHandoff') handoffFixture.arrived = true;
          else if (body.action === 'releaseHandoff') { assert.ok(handoffFixture.arrived); handoffFixture.released = true; }
          else if (body.action === 'receiveHandoff') { assert.ok(handoffFixture.released); deliveryJobs[0].order.status = 'LaundryPickedUp'; delete deliveryJobs[0].order.handoff; }
          else assert.fail('Unexpected handover action');
          deliveryJobs[0].order.version++;
        }
        if (dispatchTest && request.method === 'PUT' && endpoint.endsWith('/assign')) {
          const body = JSON.parse(request.postData), order = dispatchOrders.find(item => item.id === Number(endpoint.split('/').at(-2)));
          assert.equal(body.expectedVersion, 3); dispatchWrites.push(body);
          order.workflowStatus = `${body.stage}Assigned`; order.assignments = [{ id: 1, riderId: body.riderId, stage: body.stage, status: 'Offered', updatedAt: new Date().toISOString(), rider: { name: 'Rider near customer' } }];
        }
        if (riderApplicationTest && /\/api\/delivery\/applications\/\d+\/documents\/[^/]+$/.test(endpoint)) {
          await command('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/jpeg' }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: 'Authorization' }, { name: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' }, { name: 'Cache-Control', value: 'private, no-store' }], body: photoBytes.toString('base64') });
          return;
        }
        if (riderApplicationTest && endpoint === '/api/delivery/application/submit') { user.riderApplicationStatus = 'Pending'; requirementFixture.applicationStatus = 'Pending'; }
        if (riderApplicationTest && request.method === 'PUT' && endpoint.endsWith('/review') && endpoint.includes('/documents/')) {
          const type = endpoint.split('/').at(-2), input = JSON.parse(request.postData);
          const document = requirementFixture.documents.find(doc => doc.type === type);
          assert.ok(document); document.status = input.status; document.updatedAt = new Date().toISOString();
        }
        if (servicesTest && request.method === 'POST' && endpoint === '/api/shops/101/kilo-prices') {
          const body = JSON.parse(request.postData); priceRangeWrites.push(body); shops[0].kiloPrices.push({ id: 1, ...body });
        }
        if (servicesTest && ['POST','PUT'].includes(request.method) && /^\/api\/shops\/101\/services(?:\/\d+)?$/.test(endpoint) && mode !== 'error') {
          const body = JSON.parse(request.postData);
          serviceWrites.push({ method: request.method, body });
          if (request.method === 'POST') shops[0].services.push({ id: 3, ...body });
          else Object.assign(shops[0].services.find(service => service.id === Number(endpoint.split('/').at(-1))), body);
        }
        if (dialogTest && request.method === 'DELETE') {
          dialogWrites.push(endpoint);
          if (!failServiceDelete) shops[0].services = shops[0].services.filter(service=>service.id!==1);
          await command('Fetch.fulfillRequest',{requestId,responseCode:failServiceDelete?503:200,
            responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'Content-Type, Authorization'},{name:'Access-Control-Allow-Methods',value:'GET, PUT, DELETE, OPTIONS'}],
            body:Buffer.from(JSON.stringify(failServiceDelete?{success:false,error:{message:'Unable to delete this service. Try again.'}}:{success:true,data:{id:1}})).toString('base64')});
          return;
        }
        if ((mapFinderTest || homeMapTest) && photoEndpoint && request.method === 'GET') {
          await command('Fetch.fulfillRequest',{ requestId, responseCode: 200,
            responseHeaders: [{name:'Content-Type', value:'image/jpeg'}],
            body: fs.readFileSync(path.join(root, 'assets/brand/hero-laundry-shop.jpg')).toString('base64') });
          return;
        }
        if (photoTest && photoEndpoint && request.method !== 'OPTIONS') {
          if (request.method === 'PUT' && mode !== 'error') {
            const input = JSON.parse(request.postData);
            assert.ok(input.imageBase64 && Buffer.from(input.imageBase64,'base64').length > 0);
            hasPhoto = true;
            shops[0].photoUrl = `/api/shops/101/photo?v=${Date.now()}`;
          }
          if (request.method === 'DELETE') { hasPhoto = false; shops[0].photoUrl = null; }
          const binary = request.method === 'GET';
          const status = mode === 'error' ? 503 : binary && (!hasPhoto || brokenPhoto) ? 404 : 200;
          await command('Fetch.fulfillRequest',{ requestId, responseCode: status,
            responseHeaders: [{name:'Content-Type',value:binary?'image/jpeg':'application/json'}, {name:'Access-Control-Allow-Origin',value:'*'}, {name:'Access-Control-Allow-Headers',value:'Content-Type, Authorization'}, {name:'Access-Control-Allow-Methods',value:'GET, PUT, DELETE, OPTIONS'}],
            body: binary ? status === 200 ? photoBytes.toString('base64') : '' : Buffer.from(JSON.stringify(status===503?{success:false,error:{message:'Test photo upload failed'}}:{success:true,data:{photoUrl:shops[0].photoUrl}})).toString('base64') });
          return;
        }
        if ((approvalTest || shopRequirementsTest) && request.method === 'PUT' && ['/api/admin/shops/101/review', '/api/shops/101/application'].includes(endpoint)) {
          const body = JSON.parse(request.postData);
          if (endpoint.includes('/review')) {
            assert.equal(body.expectedStatus, shops[0].approvalStatus); assert.equal(body.expectedVersion, shops[0].applicationVersion);
            shops[0].approvalStatus = body.status; shops[0].reviewReason = body.reason; shops[0].reviewedAt = new Date().toISOString();
            reviews.push(body);
          } else { Object.assign(shops[0], body, { approvalStatus: 'Pending', reviewReason: null, applicationVersion: shops[0].applicationVersion + 1 }); }
        }
        const dispatchDelivery = endpoint.includes('/orders/43/');
        const dispatchOptions = { stage: dispatchDelivery ? 'Delivery' : 'Pickup', workflowVersion: 3, origin: { source: dispatchDelivery ? 'shop' : 'customer', name: dispatchDelivery ? 'Laundry Partner' : 'Test Customer', address: 'Naga, Camarines Sur', coordinatesAvailable: !missingDispatchOrigin }, riders: dispatchDelivery ? [{ userId: 22, name: 'Rider near shop', workload: 0, distance: missingDispatchOrigin ? null : 0.2 }, { userId: 21, name: 'Rider near customer', workload: 2, distance: missingDispatchOrigin ? null : 4 }] : [{ userId: 21, name: 'Rider near customer', workload: 2, distance: 0.5 }, { userId: 22, name: 'Rider near shop', workload: 0, distance: 4 }, { userId: 23, name: 'Rider without position', workload: 0, distance: null }] };
        const data = endpoint === '/api/delivery/available-jobs' ? { rider: { online: boardOnline, workload: boardWorkload, capacity: 3, hasPosition: boardHasPosition }, limit: 100, jobs: boardOnline ? publicBoardJobs.filter(job => !job.claimed).map(job=>boardHasPosition?job:{...job,distanceKm:null}) : [] }
          : pullTest && endpoint === '/api/delivery/rider' ? { rider: { online: boardOnline }, jobs: pullAssignedJobs }
          : dispatchTest && endpoint.endsWith('/rider-options') ? dispatchOptions
          : processingTimerTest && /^\/api\/delivery\/orders\/(42|43)$/.test(endpoint) ? { ...orders.find(order => String(order.id) === endpoint.split('/').pop()), assignments: orders.find(order => String(order.id) === endpoint.split('/').pop()).assignments || [], events: [] }
          : orderStepsTest && endpoint === '/api/delivery/orders/42' ? { ...orders[0], collectionCode: user.isShopOwner ? '234567' : undefined, pickupCode: user.isShopOwner ? undefined : '123456', deliveryCode: user.isShopOwner ? undefined : '345678' }
          : dispatchTest && endpoint === '/api/delivery/operations' ? { orders: dispatchOrders, riders: [] }
          : (riderApplicationTest || riderHeaderTest || riderPanelTest) && (endpoint === '/api/delivery/application' || endpoint === '/api/delivery/applications/12') ? requirementFixture
          : riderHeaderTest && endpoint === '/api/delivery/rider/performance' ? { pickupEarnings: 0, returnEarnings: 0, completed: 11, failed: 5, completionRate: 68.8, active: 2, pickups: 4, deliveries: 7, averagePickup: { minutes: null, samples: 0 }, averageDelivery: { minutes: null, samples: 0 }, averageJobsPerDay: 0.4, averageKilosPerJob: 6.7,
            week: riderDashboardTest ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((label,i)=>({date:`2026-11-${23+i}`,label,completed:i===6?1:0})) : [],
            recent: riderDashboardTest ? Array.from({length:6},(_,i)=>({id:i+1,orderId:94-i,stage:i%2?'Delivery':'Pickup',status:i%3?'Completed':'Failed',shopName:'Test Laundry',updatedAt:new Date().toISOString(),minutes:i%3?1.4:null})) : [] }
          : deliveryTest && endpoint === '/api/delivery/orders/42' ? { ...orders[0], weightEvidence: weightRecords, handoff: handoffFixture, workflowStatus: trackingTest ? trackingPhase : bookingTest ? bookingState : handoffFixture ? deliveryJobs[0].order.status : 'Folding', workflowVersion: bookingTest ? bookingVersion : handoffFixture ? deliveryJobs[0].order.version : 8 + weightWrites.length, pickupCode: user.isShopOwner ? undefined : '123456', deliveryCode: user.isShopOwner ? undefined : '345678', collectionCode: user.isShopOwner ? '234567' : undefined, assignments: [{ ...deliveryJobs[0], rider: { name: 'Assigned Rider' } }], events: [{ id: 1, action: 'fold', toStatus: 'Folding', createdAt: new Date().toISOString(), actor: { name: 'Laundry Partner' }, detail: 'Laundry is being folded.' }] }
          : (deliveryTest || riderApplicationTest || notificationsTest || invoiceTest || brandTest) && endpoint === '/api/delivery/rider' ? { rider: { online: true }, jobs: deliveryJobs }
          : riderApplicationTest && endpoint === '/api/delivery/operations' ? { orders: [], riders: [
            { userId: 12, applicationStatus: 'Pending', active: false, online: false, workload: 0, user: { name: 'Applicant Rider', email: 'rider@example.test', phone: '09123456789' } },
            { userId: 13, applicationStatus: 'Draft', active: false, online: false, canEnable: false, workload: 0, user: { name: 'Draft Rider', email: 'draft@example.test' } },
            { userId: 14, applicationStatus: 'Disabled', active: false, online: false, canEnable: false, workload: 0, user: { name: 'Incomplete Rider', email: 'incomplete@example.test' } },
          ] }
          : deliveryTest && endpoint === '/api/delivery/operations' ? { orders: [], riders: [{ userId: 7, active: true, online: true, workload: 2, user }] }
          : ['/api/auth/login','/api/auth/verify-token'].includes(endpoint) ? { user, token: 'isolated-ui-test' } : endpoint.startsWith('/api/users/') ? user : endpoint === '/api/admin/shops' ? shops.map(shop => ({ ...shop, user, reviewedBy: user }))
          : endpoint === '/api/shops' ? mode==='empty'?[]:shops.filter(shop => shop.approvalStatus === 'Approved') : endpoint.endsWith('/analytics') ? (() => {
            const params = new URL(request.url).searchParams;
            analyticsRequests.push({ start: params.get('start'), end: params.get('end') });
            const range = analyticsRange(params.get('start'), params.get('end'));
            const series = analyticsSeries(range, mode === 'empty' ? [] : [{ local: range.start + 'T09', count: 4 }, { local: range.end + 'T14', count: 8 }],
              mode === 'empty' ? [] : [{ local: range.start + 'T10', count: 1, value: 215, kilos: 8 }, { local: range.end + 'T15', count: 2, value: 430, kilos: 16 }]);
            const summary = series.reduce((sum, p) => ({ orders: sum.orders + p.orders, completedOrders: sum.completedOrders + p.completedOrders, completedValue: sum.completedValue + p.completedValue, kilos: sum.kilos + p.kilos }), { orders: 0, completedOrders: 0, completedValue: 0, kilos: 0 });
            return { range: { start: range.start, end: range.end, granularity: range.granularity, timeZone: 'Asia/Manila' }, summary, series,
              popularServices: mode === 'empty' ? [] : [{ name: 'Full Service', orders: 2, kilos: 16, value: 430 }, { name: 'Wash Only', orders: 1, kilos: 8, value: 215 }],
              workload: mode === 'empty' ? { pending: 0, queued: 0, ready: 0 } : { pending: 3, queued: 2, ready: 1 }, undatedCompletedOrders: mode === 'empty' ? 0 : 2 };
          })() : endpoint.startsWith('/api/shops/') ? shops[0] : endpoint.startsWith('/api/transactions/') ? mode==='empty'?[]:processingTimerTest && endpoint.includes('/transactions/user/') ? orders.map(({handoff,...order})=>order) : orders : [];
        await command('Fetch.fulfillRequest',{ requestId, responseCode: mode==='error'?503:200,
          responseHeaders: [{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'Content-Type, Authorization'}, {name:'Access-Control-Allow-Methods',value:'GET, PUT, DELETE, OPTIONS'}],
          body: Buffer.from(JSON.stringify(mode==='error'?{success:false,error:{message:'Test service unavailable'}}:{success:true,data})).toString('base64') });
      } catch(error) { if(!closing && !/Invalid InterceptionId|Target closed|Fetch domain is not enabled/.test(error.message)) console.error(error.message); }
    }
  });
  await command('Page.enable'); await command('Runtime.enable');
  await command('Fetch.enable',{ patterns:[{urlPattern:'*/api/*'}, ...(trackingTest || pullTest || shopBrowseTest || mapFinderTest || desktopSettingsTest || homeMapTest ? [{urlPattern:'*unpkg.com/leaflet*'}] : []), ...(homeMapTest ? [{urlPattern:'https://api.mapbox.com/styles/*'}] : []), ...(pullTest?[{urlPattern:'https://api.mapbox.com/directions/*'}]:[])] });
  if (homeMapTest) {
    user.isShopOwner = false;
    shops[0].photoUrl = '/api/shops/101/photo?v=1';
    const frame = 'document.querySelector("[data-testid=home-discovery-map] iframe")';
    const shopMarker = frame + '.contentWindow.markers.find(marker => marker.options.title === ' + JSON.stringify(shops[0].shopName) + ')';
    for (const width of [320, 390, 768, 1440]) {
      await visit('/home', width, 'Find Laundry Near You');
      assert.equal(await evaluate('!!document.querySelector("[data-testid=customer-mobile-brand]")'), width < 1024, 'Small-screen header shows the brand');
      await waitFor(frame + '?.contentWindow?.map && ' + frame + '.contentWindow.data.shops.length===2');
      assert.equal(await evaluate(`document.querySelector('[aria-label="View Full Map"]').innerText.trim()`), '', 'Full map uses an icon-only button');
      assert.equal(await evaluate(`document.querySelector('[aria-label="Use current location"]').getBoundingClientRect().height`), 36);
      assert.equal(await evaluate(frame + '.contentDocument.querySelector(".leaflet-control-zoom-in").getBoundingClientRect().width'), 36);
      assert.ok(await evaluate(`document.querySelector('[data-testid=home-map-address]').getBoundingClientRect().top >= document.querySelector('[data-testid=home-discovery-map]').getBoundingClientRect().bottom`));
      if (width === 1440) {
        const mapWindow = frame + '.contentWindow';
        const zoom = await evaluate(mapWindow + '.map.getZoom()');
        const wheel = deltaY => evaluate(`(() => {
          const content = ${mapWindow};
          const map = content.document.getElementById('map');
          const bounds = map.getBoundingClientRect();
          map.dispatchEvent(new content.WheelEvent('wheel', { deltaY: ${deltaY}, clientX: bounds.left + bounds.width / 2, clientY: bounds.top + bounds.height / 2, bubbles: true, cancelable: true }));
        })()`);
        await wheel(-100);
        await waitFor(`${mapWindow}.map.getZoom() > ${zoom}`);
        await wheel(100);
        await waitFor(`${mapWindow}.map.getZoom() === ${zoom}`);
      }
      const metrics = await evaluate("(()=>{const map=document.querySelector('[data-testid=home-discovery-map]').getBoundingClientRect();return {top:map.top,height:map.height,nearby:document.querySelector('[data-testid=home-nearby-shops]').getBoundingClientRect().top,all:document.querySelector('[data-testid=customer-shop-discovery]').getBoundingClientRect().top};})()");
      assert.ok(metrics.top < (width < 768 ? 550 : 500), 'Map is visible near the top');
      assert.equal(metrics.height, width >= 1024 ? 380 : width >= 700 ? 330 : 280);
      assert.ok(metrics.nearby > metrics.top && metrics.all > metrics.nearby);
      assert.equal(await evaluate(frame + '.contentWindow.userMarker.options.title'), 'Your location');
      await waitFor(shopMarker + '?.getElement().querySelector("img").naturalWidth > 0');
      const markerPhoto = await evaluate(`(() => {
        const pin = ${shopMarker}.getElement().querySelector('.shop-pin');
        const image = pin.querySelector('img');
        const border = pin.getBoundingClientRect(), photo = image.getBoundingClientRect();
        const view = image.ownerDocument.defaultView;
        const pinStyle = view.getComputedStyle(pin), imageStyle = view.getComputedStyle(image);
        return {
          path: new URL(image.src).pathname,
          clip: pinStyle.overflow,
          radius: imageStyle.borderRadius,
          fit: imageStyle.objectFit,
          width: photo.width,
          height: photo.height,
          inset: [photo.left - border.left, photo.top - border.top, border.right - photo.right, border.bottom - photo.bottom],
        };
      })()`);
      assert.deepEqual(markerPhoto, {
        path: '/api/shops/101/photo', clip: 'hidden', radius: '50%', fit: 'cover',
        width: 36, height: 36, inset: [4, 4, 4, 4],
      }, 'Photo fills a round crop inside the marker border');
      await evaluate('void ' + frame + '.contentWindow.markers.find(marker=>marker.options.title===' + JSON.stringify(shops[0].shopName) + ").fire('click')");
      await waitFor('!!document.querySelector("[data-testid=map-shop-preview]")');
      assert.ok((await evaluate('document.querySelector("[data-testid=map-shop-preview]").innerText')).includes('View Shop'));
      assert.equal(await evaluate("(()=>{const p=document.querySelector('[data-testid=map-shop-preview]').getBoundingClientRect();const m=document.querySelector('[data-testid=home-discovery-map]').getBoundingClientRect();return p.left>=m.left&&p.right<=m.right&&p.top>=m.top&&p.bottom<=m.bottom;})()"), true, 'Popup stays within the map');
      if (width === 390 || width === 1440) {
        const shot = await command('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(artifacts, 'home-map-preview-' + width + '.png'), Buffer.from(shot.data, 'base64'));
      }
      await clickText('View Shop'); await waitFor('location.pathname==="/shops/101"');
    }
    for (const field of ['latitude','longitude','address_line_1','address_line_2','city','state_province','postal_code','country']) delete user[field];
    await visit('/home', 390, 'Your location', 'home-map-no-location');
    await waitFor(frame + '?.contentWindow?.map && ' + frame + '.contentWindow.data.shops.length===2');
    assert.equal(await evaluate(frame + '.contentWindow.data.origin'), null);
    assert.equal(await evaluate(frame + '.contentWindow.userMarker'), null);
    assert.equal(await evaluate('document.body.innerText.includes("Explore the neighborhood")'), false);
    await evaluate('void ' + frame + ".contentWindow.markers[0].fire('click')");
    await waitFor('!!document.querySelector("[data-testid=map-shop-preview]")');
    assert.equal(await evaluate('document.querySelector("[data-testid=map-shop-preview]").innerText.includes("km away")'), false);
    await clickText('Close shop preview');
    await command('Browser.grantPermissions', { origin: 'http://127.0.0.1:4178', permissions: ['geolocation'] });
    await command('Emulation.setGeolocationOverride', { latitude: 13.63, longitude: 123.1948, accuracy: 10 });
    await clickText('Use current location');
    await waitFor(frame + '.contentWindow.data.origin?.latitude===13.63');
    assert.equal(user.latitude, undefined, 'Browsing GPS does not change the saved delivery address');
    await clickText('View Full Map'); await waitFor('document.body.innerText.includes("Explore the map")');
    await visit('/home', 390, 'Your location');
    await clickText('Choose Location'); await waitFor('document.body.innerText.includes("Set delivery address")');
    assert.deepEqual(errors, []);
    console.log('PASS map-first hierarchy, responsive heights, real Leaflet markers, bounded previews, detail navigation, no-location discovery, explicit GPS, manual location and expanded map');
    return;
  }
  if(customerProfileTest) {
    user.phone='09123456789';user.birthdate='1995-05-10T00:00:00.000Z';user.gender='Male';user.isAdmin=false;user.isRider=false;
    for(const width of [390,768,1100,1440,1920]) {
      await visit('/profile',width,'Personal details',`customer-profile-${width}`);
      assert.equal(await evaluate(`Array.from(document.querySelectorAll('[data-testid="customer-profile-desktop"]')).some(e=>e.checkVisibility())`),width>=1100);
      await clickText('Edit profile');
      await waitFor('!!document.querySelector("[data-testid=profile-settings-form]")');
      assert.equal(await evaluate('location.pathname'), '/profile', 'Profile editing stays in the customer navigator');
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Customer profile settings"]')`), false);
      if (width >= 1100) assert.ok(await evaluate('Array.from(document.querySelectorAll("[role=tab]")).some(tab=>tab.textContent.trim()==="Orders" && tab.checkVisibility())'));
      await pause(300);
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Edit profile fits viewport');
      const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,`customer-profile-edit-${width}.png`),Buffer.from(shot.data,'base64'));
    }
    async function input(label,value) { await evaluate(`(()=>{const e=Array.from(document.querySelectorAll('input')).find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)}&&e.checkVisibility());Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`); }
    const nameField = 'document.querySelector(\'input[aria-label="Name"]\')';
    const saveBar = 'document.querySelector("[data-testid=customer-profile-save-bar]")';
    assert.equal(await evaluate(`!!${saveBar}`), false);
    assert.equal(await evaluate(`getComputedStyle(${nameField}.parentElement).backgroundColor`), 'rgb(246, 248, 252)');
    await command('Emulation.setFocusEmulationEnabled', { enabled: true });
    await evaluate(`void ${nameField}.focus()`);
    await waitFor(`getComputedStyle(${nameField}.parentElement).borderTopColor === "rgb(36, 87, 173)"`);
    await input('Name', 'Discarded change');
    await waitFor(`!!${saveBar}`);
    assert.ok(await evaluate('document.body.innerText.includes("Primary address") && document.body.innerText.includes("Account access")'));
    await waitFor('!!document.querySelector("[data-testid=primary-address-map] .leaflet-marker-icon")');
    assert.ok(await evaluate(`!!${saveBar}`), 'The save bar is available with all settings sections on the page');
    await clickText('Discard');
    await waitFor(`!${saveBar}`);
    await waitFor(`${nameField}?.value === ${JSON.stringify(user.name)}`);
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('input[aria-label="Email Address"]')).find(e=>e.checkVisibility()).readOnly`),true);
    await input('Name','Updated Customer');await input('Contact Number','099a98887777x123');
    await waitFor('document.querySelector(\'[aria-label="Contact Number"]\').value === "09998887777"');
    await clickText('Sex assigned at birth');
    assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('[aria-label="Sex assigned at birth options"] [role="radio"]')).map(radio => radio.textContent.trim())`), ['Male', 'Female']);
    await clickText('Female');await input('Birthdate','1996-06-15');
    await uploadProfilePhoto();
    await waitFor('document.body.innerText.includes("Photo updated")');
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('input[aria-label="Name"]')).find(e=>e.checkVisibility()).value`),'Updated Customer','Changing the photo preserves unsaved form fields');
    await clickText('Save Changes');
    await waitFor('!document.querySelector("[data-testid=profile-settings-form]") && document.body.innerText.includes("Updated Customer")');
    const profileWrite=settingsWrites.find(write=>write.endpoint==='/api/users/7');
    assert.deepEqual(profileWrite.body,{name:'Updated Customer',phone:'09998887777',birthdate:'1996-06-15',gender:'Female'});
    await clickText('Addresses');await waitFor('document.body.innerText.includes("Your Addresses")');
    await visit('/profile',1440,'Personal details');await clickText('Transactions');await waitFor('location.pathname==="/history"');
    await visit('/edit-profile',1440,'Profile details');await clickText('Edit address');await waitFor('document.body.innerText.includes("Edit Address & Map Pin")');
    const addressField = 'document.querySelector(\'[data-testid=address-settings-form] input[aria-label="Address line 1 *"]\')';
    assert.equal(await evaluate(`getComputedStyle(${addressField}.parentElement).backgroundColor`), 'rgb(246, 248, 252)');
    await evaluate(`void ${addressField}.focus()`);
    await waitFor(`getComputedStyle(${addressField}.parentElement).borderTopColor === "rgb(36, 87, 173)"`);
    await visit('/edit-profile',1440,'Profile details');await clickText('Change Password');await waitFor('document.body.innerText.includes("Current Password")');
    await visit('/edit-profile',1440,'Profile details');await clickText('Delete Account');await waitFor('document.body.innerText.includes("Continue")');await clickText('Cancel');
    await visit('/profile',1440,'Personal details');await clickText('Logout');await waitFor('!!document.querySelector("[data-testid=app-dialog]")');await clickText('Cancel');await waitFor('!document.querySelector("[data-testid=app-dialog]")');
    await clickText('Switch to Shop Mode');await waitFor('location.pathname==="/shop/profile"');
    assert.equal(settingsWrites.length,2,'Only the photo upload and explicit profile save write data');
    await visit('/edit-profile',1440,'Profile details');
    await waitFor('!document.querySelector("[data-testid=customer-profile-save-bar]")');
    await uploadProfilePhoto();
    await clickText('Save Changes');
    await waitFor('!document.querySelector("[data-testid=profile-settings-form]") && document.body.innerText.includes("Updated Customer")');
    assert.equal(settingsWrites.length,4,'A photo-only edit enables Save Changes and closes the customer editor');
    assert.deepEqual(errors,[]);console.log('PASS responsive customer profile/edit, photo upload preserving drafts, profile save, read-only email, address/history/security navigation, cancelled deletion/logout and shop switch');return;
  }
  if(mapFinderTest) {
    user.isShopOwner=false; user.isRider=false; user.isAdmin=false;
    shops[0].photoUrl = '/api/shops/101/photo?v=1';
    for (let index = 0; index < 9; index++) {
      shops.push({ ...shops[0], id: 201 + index, shopName: `Finder Laundry ${index + 1}`, photoUrl: null, latitude: 13.7 + index / 100 });
    }
    await visit('/map', 1440, 'Explore the map');
    assert.ok(await evaluate('document.querySelector("[data-testid=shop-finder-sidebar]").getBoundingClientRect().right <= document.querySelector("[data-testid=shop-finder-map]").getBoundingClientRect().left'));
    await waitFor(`!!document.querySelector('[data-shop-pin="101"]')`);
    await waitFor(`document.querySelector('[data-shop-pin="101"] img').src.includes('/api/shops/101/photo') && document.querySelector('[data-shop-pin="101"] img').naturalWidth > 0`);
    assert.ok(await evaluate(`document.querySelector('[data-shop-pin="102"] img').src.startsWith('data:image/')`));
    const hoverPoint = await evaluate('(() => { const row = document.querySelector("[data-testid=shop-finder-row-101]").getBoundingClientRect(); return { x: row.left + 25, y: row.top + 15 }; })()');
    await command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...hoverPoint });
    await waitFor('document.querySelector(".laundry-map-pin-hovered").dataset.shopPin === "101"');
    await waitFor('!!document.querySelector("[data-testid=shop-finder-row-101] [data-testid=shop-finder-badge-filled]") && document.querySelector(".laundry-map-shop-tooltip").textContent.includes("Open now")');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".laundry-map-shop-tooltip")).width'), '240px');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".laundry-map-shop-open")).color'), 'rgb(8, 115, 78)');
    await command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
    await waitFor('!document.querySelector(".laundry-map-shop-tooltip")');
    await evaluate(`document.querySelector('[data-shop-pin="102"]').dispatchEvent(new MouseEvent("mouseover"))`);
    await waitFor('document.querySelector(".laundry-map-shop-tooltip").textContent.includes("Test Neighborhood Laundry")');
    await evaluate(`document.querySelector('[data-shop-pin="102"]').dispatchEvent(new MouseEvent("mouseout"))`);
    await evaluate('document.querySelector("[data-testid=shop-finder-row-101]").click()');
    const focus = 'document.querySelector("[data-testid=shop-finder-map] [data-focus]")?.dataset.focus';
    await waitFor(`${focus} === ${JSON.stringify(JSON.stringify([[shops[0].latitude, shops[0].longitude], 15]))}`);
    await visit('/map', 390, 'Explore the map');
    await waitFor(`!!document.querySelector('[data-shop-pin="209"]')`);
    await evaluate(`document.querySelector('[data-shop-pin="209"]').click()`);
    const lastShop = shops.at(-1);
    await waitFor(`${focus} === ${JSON.stringify(JSON.stringify([[lastShop.latitude, lastShop.longitude], 15]))}`);
    await waitFor('document.querySelector("[data-testid=shop-finder-row-209]").getAttribute("aria-expanded") === "true"');
    await waitFor('document.querySelector("[data-testid=shop-finder-list]").scrollTop > 0');
    assert.equal(await evaluate('document.querySelector(".laundry-map-pin-selected").dataset.shopPin'), '209');
    await clickText('View shop');
    await waitFor('location.pathname === "/shops/209"');
    assert.deepEqual(errors, []);
    console.log('PASS finder layout, hover, pin selection, list scrolling, and shop details');
    return;
  }
  if(shopBrowseTest) {
    user.isShopOwner=false; user.isRider=false; user.isAdmin=false;
    for(const width of [320,390,768,1440]) {
      await visit('/shops/101',width,'Shop location');
      await waitFor(`!!document.querySelector('[data-testid="shop-location-map"] .shop-test-marker')`);
      const marker=await evaluate(`(()=>{const pin=document.querySelector('[data-testid="shop-location-map"] .shop-test-marker');return [Number(pin.dataset.latitude),Number(pin.dataset.longitude)]})()`);
      assert.deepEqual(marker,[shops[0].latitude,shops[0].longitude],'Shop pin uses saved coordinates');
      const viewport=await evaluate(`(()=>{const r=document.querySelector('[data-testid="shop-location-map"]').getBoundingClientRect();return {width:r.width,height:r.height}})()`);
      assert.ok(viewport.width>200 && viewport.height>=240,'Map has usable dimensions');
      const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,`shop-location-${width}.png`),Buffer.from(shot.data,'base64'));
      await clickText('Browse services'); await waitFor(`!!document.querySelector('[data-testid="shop-service-options"]')`);
      assert.equal(await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).some(e=>['Deliver','Pickup'].includes(e.innerText.trim()))`),false,'Unused transport toggle is removed');
      await evaluate(`document.querySelectorAll('[data-testid="shop-service-options"] [role="radio"]')[0].click()`);
      await evaluate(`document.querySelectorAll('[data-testid="shop-service-options"] [role="radio"]')[1].click()`);
      assert.equal(await evaluate(`document.querySelectorAll('[data-testid="shop-service-options"] [aria-checked="true"]').length`),1,'Only one service can be selected');
      await evaluate(`document.querySelectorAll('[data-testid="shop-service-options"] [role="radio"]')[1].click()`);
      assert.equal(await evaluate(`document.querySelectorAll('[data-testid="shop-service-options"] [aria-checked="true"]').length`),1,'Selecting the same service retains the radio selection');
      await clickText('Review Order'); await waitFor('document.body.innerText.includes("Place Order")');
      const draft=await evaluate(`JSON.parse(sessionStorage.getItem('labaride-draft:user:7')).state`);
      assert.deepEqual(draft.serviceIds,[2]); assert.equal(draft.service.serviceName,'Wash Only'); assert.equal(Number(draft.service.price),25);
    }
    shops[0].latitude=null; shops[0].longitude=null;
    await visit('/shops/101',390,'This shop has not saved a map location yet.');
    assert.equal(await evaluate(`!!document.querySelector('[data-testid="shop-location-map"]')`),false,'Missing coordinates never show a guessed map pin');
    assert.deepEqual(errors,[]);
    console.log('PASS shop location coordinates, responsive map, missing pins, removed transport toggle, single-service selection and review payload');
    return;
  }
  if (welcomeHeroTest) {
    for (const width of [320, 390, 768, 1440]) {
      await visit('/welcome', width, 'Laundry, picked up and delivered.');
      const preview = 'document.querySelector("[data-testid=welcome-app-preview]")';
      for (const label of ['Neighborhood Laundry', '0.8 km away', 'Open now', 'Full Service', '₱255 per load', 'Up to 8 kg', 'Pickup and delivery available']) {
        assert.ok(await evaluate(`${preview}.textContent.includes(${JSON.stringify(label)})`), label);
      }
      await waitFor('document.querySelector("[data-testid=welcome-shop-photo] img")?.naturalWidth > 0');
    }
    const transform = 'getComputedStyle(document.querySelector("[data-testid=welcome-floating-card]")).transform';
    assert.ok(await evaluate('!document.querySelector("[data-testid=welcome-hero]").textContent.includes("Register a laundry shop")'));
    assert.ok(await evaluate('document.querySelectorAll(".welcome-headline-char").length > 20'));
    await waitFor('getComputedStyle(document.querySelector(".welcome-headline-char:last-child")).opacity === "1"');
    const before = await evaluate(transform);
    await waitFor(`${transform} !== ${JSON.stringify(before)}`);
    const browse = 'document.querySelector("[data-testid=welcome-browse]")';
    const walkthrough = 'document.querySelector("[data-testid=welcome-walkthrough]")';
    const movePointer = (x, y) => command('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    const hover = async element => {
      const [x, y] = await evaluate(`(() => { const r = ${element}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      await movePointer(x, y);
    };
    const shine = `getComputedStyle(${browse}, "::after")`;
    const bloom = `getComputedStyle(${walkthrough}, "::before")`;
    const signInPulse = 'getComputedStyle(document.querySelector("[data-testid=welcome-sign-in]"), "::after")';
    const signInButton = 'document.querySelector("[data-testid=welcome-sign-in] [role=button]")';
    assert.ok(await evaluate(`getComputedStyle(${signInButton}).backgroundImage.startsWith("linear-gradient")`));
    assert.equal(await evaluate(`getComputedStyle(${signInButton}.lastElementChild).color`), 'rgb(255, 255, 255)');
    assert.equal(await evaluate(`${signInPulse}.animationDuration`), '2.8s');
    assert.equal(await evaluate(`${signInPulse}.animationDelay`), '0.45s');
    const restingShine = await evaluate(`${shine}.transform`);
    await hover(browse);
    await waitFor(`${shine}.transitionDuration === "0.9s" && ${shine}.transform !== ${JSON.stringify(restingShine)}`);
    await hover(walkthrough);
    assert.equal(await evaluate(`${shine}.transform`), restingShine);
    assert.equal(await evaluate(`${bloom}.transitionDuration`), '0.62s');
    await waitFor(`${bloom}.clipPath.startsWith("circle(75%") && getComputedStyle(${walkthrough}.lastElementChild).color === "rgb(255, 255, 255)"`);
    await movePointer(0, 0);
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.equal(await evaluate(`${signInPulse}.animationName`), 'none');
    await hover(browse);
    assert.equal(await evaluate(`${shine}.transform`), restingShine);
    await movePointer(0, 0);
    await pause(150);
    assert.equal(await evaluate('document.querySelectorAll(".welcome-headline-char").length'), 0);
    const still = await evaluate(transform);
    await pause(350);
    assert.equal(await evaluate(transform), still);
    await clickText('How it works');
    const how = 'document.querySelector("[data-testid=how-it-works]")';
    await waitFor(`!!${how}`);
    const themes = [
      ['overview', 'rgb(255, 255, 255)', 'rgb(16, 35, 71)'],
      ['book-a-service', 'rgb(36, 87, 173)', 'rgb(255, 255, 255)'],
      ['laundry-care', 'rgb(104, 66, 217)', 'rgb(255, 255, 255)'],
      ['fresh-delivery', 'rgb(22, 103, 120)', 'rgb(255, 255, 255)'],
    ];
    const assertHowTheme = async ([id, background, ink], scroll = true) => {
      if (scroll) await evaluate(`document.getElementById(${JSON.stringify(id)}).scrollIntoView()`);
      await waitFor(`getComputedStyle(${how}).backgroundColor === "${background}" && getComputedStyle(${how}).color === "${ink}"`);
      assert.equal(await evaluate(`getComputedStyle(${how}.querySelector("header")).backgroundColor`), background);
      assert.equal(await evaluate(`getComputedStyle(document.getElementById(${JSON.stringify('how-' + id)})).color`), ink);
    };
    assert.equal(await evaluate(`${how}.querySelectorAll("section").length`), 4);
    await assertHowTheme(themes[0], false);
    await clickText('See the steps');
    await assertHowTheme(themes[1], false);
    const previews = [
      { tab: 'Customer', device: 'phone', href: '/home', screens: ['Services & prices', 'Order details', 'Track order'] },
      { tab: 'Laundry shop', device: 'laptop', href: '/login?intent=shop', screens: ['Services & pricing', 'Processing started', 'Return delivery available'] },
      { tab: 'Rider', device: 'phone', href: '/rider-signup', screens: ['Available jobs', 'Pickup route', 'Handover proof'] },
    ];
    const sendArrow = (preview, key) => evaluate(`${preview}.dispatchEvent(new KeyboardEvent("keydown", {key: "${key}", bubbles: true}))`);
    for (const [index, { tab, device, href, screens }] of previews.entries()) {
      await clickText(tab);
      await assertHowTheme(themes[index + 1], false);
      const section = `document.getElementById(${JSON.stringify(themes[index + 1][0])})`;
      const mockup = `${section}.querySelector('[data-testid="how-${device}"]')`;
      assert.ok(await evaluate(`${mockup}.getAttribute("aria-hidden") === "true"`));
      assert.equal(await evaluate(`${section}.querySelector('.how-it-works-actions a + [data-testid="how-preview-progress"]').children.length`), 3);
      assert.equal(await evaluate(`${section}.querySelector(".how-it-works-actions a").getAttribute("href")`), href);
      assert.deepEqual(await evaluate(`Array.from(${section}.querySelector(".how-it-works-copy").children, element => element.tagName)`), ['H2', 'P']);
      assert.equal(await evaluate(`getComputedStyle(${section}.querySelector("h2")).color`), 'rgb(255, 255, 255)');
      assert.equal(await evaluate(`${how}.querySelector("nav [aria-current]").textContent`), tab);
      for (const [step, marker] of screens.entries()) {
        if (step) await sendArrow(`${section}.querySelector(".how-it-works-preview")`, 'ArrowRight');
        await waitFor(`${mockup}.textContent.includes(${JSON.stringify(marker)})`);
        assert.equal(await evaluate(`${section}.querySelector(".how-it-works-role-label").textContent`), tab);
      }
    }
    const shopOrder = 'document.querySelector("[data-testid=how-preview-order]")';
    await assertHowTheme(themes[2]);
    const orderLeft = `${shopOrder}.style.left`;
    await waitFor(`${orderLeft} === "50%"`);
    assert.ok(await evaluate(`!${how}.textContent.includes("Replay preview")`));
    const shopPreview = 'document.querySelector("#laundry-care .how-it-works-preview")';
    await sendArrow(shopPreview, 'ArrowLeft');
    await waitFor(`${orderLeft} === "66.666%"`);
    await sendArrow(shopPreview, 'ArrowRight');
    assert.equal(await evaluate(orderLeft), '50%', 'reduced motion shows the settled order');
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await evaluate(`(() => {
      const preview = ${shopPreview};
      const drag = { pointerId: 1, isPrimary: true, button: 0, clientY: 100, bubbles: true };
      preview.dispatchEvent(new PointerEvent("pointerdown", { ...drag, clientX: 100 }));
      preview.dispatchEvent(new PointerEvent("pointerup", { ...drag, clientX: 160 }));
    })()`);
    await waitFor(`${orderLeft} !== "66.666%"`);
    await waitFor(`${orderLeft} === "66.666%"`);
    await assertHowTheme(themes[3]);
    await sendArrow('document.querySelector("#fresh-delivery .how-it-works-preview")', 'ArrowLeft');
    const routeStroke = 'document.querySelector("#fresh-delivery path[stroke-dasharray]").getAttribute("stroke-dashoffset")';
    await waitFor(`Number(${routeStroke}) > 0`);
    await waitFor(`${routeStroke} === "0"`);
    for (const theme of [...themes.slice(2), themes[2], themes[1], themes[0]]) await assertHowTheme(theme);
    await visit('/how-it-works', 1440, 'Laundry shop');
    await assertHowTheme(themes[1]);
    const customerProgress = 'document.querySelector("#book-a-service [data-testid=how-preview-progress]")';
    const firstFill = `${customerProgress}.children[0].firstElementChild.firstElementChild.style.width`;
    await waitFor(`parseFloat(${firstFill}) > 0 && parseFloat(${firstFill}) < 100`);
    const browseScene = 'document.querySelector("#book-a-service [data-testid=how-phone]")';
    assert.ok(await evaluate(`${browseScene}.textContent.includes("Find your laundry care") && ${browseScene}.textContent.includes("Neighborhood Laundry")`));
    assert.ok(await evaluate(`${browseScene}.textContent.includes("Shop information") && ${browseScene}.textContent.includes("₱255.00 / load (up to 8 kg)")`));
    await waitFor('document.querySelector("#book-a-service .how-it-works-step-title").textContent === "Book your laundry"');
    assert.equal(await evaluate(firstFill), '100%');
    await evaluate(`${customerProgress}.children[2].click()`);
    await waitFor('document.querySelector("#book-a-service .how-it-works-step-title").textContent === "Track and receive"');
    const customerRoute = 'document.querySelector("#book-a-service path[stroke-dasharray]").getAttribute("stroke-dashoffset")';
    await waitFor(`Number(${customerRoute}) > 0`);
    await waitFor(`${customerRoute} === "0"`);
    await waitFor('document.querySelector("#book-a-service .how-it-works-step-title").textContent === "Choose a shop and service"');

    for (const width of [320, 390]) {
      await visit('/how-it-works', width, 'Laundry shop');
      await assertHowTheme(themes[0], false);
      await clickText('Laundry shop');
      await assertHowTheme(themes[2], false);
      assert.ok(await evaluate(`${how}.scrollWidth <= ${how}.clientWidth`), 'walkthrough fits narrow screens');
      await assertHowTheme(themes[0]);
    }
    assert.deepEqual(errors, []);
    await visit('/welcome', 390, 'Browse shops');
    await clickText('Browse shops');
    const stackPush = 'document.getAnimations().some(animation => animation.effect?.pseudoElement === "::view-transition-new(root)" && animation.effect.getKeyframes()[0].transform === "translateX(100%)")';
    await waitFor(`location.pathname === "/home" && ${stackPush}`);
    await waitFor('!document.documentElement.dataset.walkthroughSlide');
    await waitFor('!!document.querySelector("[data-testid=guest-mode-snackbar]")');
    await clickText('Exit guest mode');
    await waitFor('location.pathname === "/welcome"');
    const guestCard = '[data-testid=customer-login-required]';
    const guestCardHeight = () => evaluate(`document.querySelector(${JSON.stringify(guestCard)}).getBoundingClientRect().height`);
    await visit('/activities', 390, 'Please login to view your orders');
    const ordersGuestHeight = await guestCardHeight();
    assert.ok(ordersGuestHeight > 450, 'The guest card fills the available page');
    await visit('/profile', 390, 'Please login to view your profile');
    assert.ok(await evaluate('Array.from(document.querySelectorAll("[role=heading],h1,h2")).some(node=>node.textContent==="Profile")'));
    assert.equal(await guestCardHeight(), ordersGuestHeight, 'Profile and Orders share the guest layout');
    await clickText('Login');
    await waitFor('location.pathname === "/login"');
    await visit('/home', 320, 'Guest mode');
    await clickText('Sign in');
    await waitFor('location.pathname === "/login"');
    await visit('/welcome', 1440, 'How it works');
    const verticalOffset = testId => `new DOMMatrix(getComputedStyle(Array.from(document.querySelectorAll('[data-testid="${testId}"]')).find(node => node.getBoundingClientRect().height > 0)).transform).m42`;
    const slidePlaying = offset => `document.getAnimations().some(animation => animation.effect?.pseudoElement === "::view-transition-new(root)" && animation.effect.getKeyframes()[0].transform === "translateY(${offset}%)" && animation.currentTime > 0) && document.getAnimations().some(animation => animation.animationName?.includes("walkthrough-header"))`;
    await clickText('How it works');
    await waitFor(slidePlaying(100));
    await waitFor('location.pathname === "/how-it-works"');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".how-it-works-brand")).viewTransitionName'), 'walkthrough-brand');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".how-it-works-sign-in")).viewTransitionName'), 'walkthrough-sign-in');
    await waitFor('!document.documentElement.dataset.walkthroughSlide');
    await clickText('LabaRide');
    await waitFor(slidePlaying(-100));
    await waitFor('location.pathname === "/welcome"');
    await waitFor('!document.documentElement.dataset.walkthroughSlide');
    await evaluate('Array.from(document.querySelectorAll("[data-testid=welcome-hero] [role=button]")).find(button => button.innerText === "How it works" && button.getBoundingClientRect().width > 0).click()');
    await waitFor('location.pathname === "/how-it-works"');
    await waitFor('!document.documentElement.dataset.walkthroughSlide');
    await evaluate('history.back()');
    await waitFor(`location.pathname === "/welcome" && ${verticalOffset('welcome-transition')} < 0`);
    await waitFor(`${verticalOffset('welcome-transition')} === 0`);
    await clickText('Sign in');
    await waitFor(`location.pathname === "/login" && ${stackPush}`);
    await waitFor('document.body.innerText.includes("Welcome back.") && !document.documentElement.dataset.walkthroughSlide');
    for (const [tab, label, location, expected] of [
      ['Customer', 'Browse shops', '/home', 'Guest mode'],
      ['Laundry shop', 'Register a laundry shop', '/login?intent=shop', 'Create a shop owner account.'],
      ['Rider', 'Apply as a rider', '/rider-signup', 'Create your rider account'],
    ]) {
      await visit('/how-it-works', 390, 'How it works');
      await clickText(tab);
      await clickText(label);
      await waitFor(`location.pathname + location.search === ${JSON.stringify(location)}`);
      await waitFor(`document.body.innerText.includes(${JSON.stringify(expected)})`);
      assert.deepEqual(errors, []);
    }
    console.log('PASS welcome hero and How it works layout, role navigation, nine previews, reduced motion, and guest links');
    return;
  }
  if (brandTest) {
    const sidebarMetrics = [];
    for (const [role,route,color,expected] of [
      ['shop','/shop/profile','rgb(50, 16, 120)','Shop profile'],
      ['customer','/home','rgb(36, 87, 173)','Find your laundry care'],
      ['rider','/rider','rgb(23, 107, 123)','You are online'],
    ]) {
      user.isAdmin=false; user.isRider=role==='rider'; user.isShopOwner=role!=='rider';
      await visit(route,1440,expected,`branding-${role}-desktop`);
      await waitFor(`!!document.querySelector('[data-testid="brand-mark-${role}"] img')?.complete && document.querySelector('[data-testid="brand-mark-${role}"] img').naturalWidth>0`);
      assert.ok(await evaluate(`Array.from(document.querySelectorAll('[data-testid="brand-wordmark"]')).filter(e=>e.checkVisibility()).every(e=>getComputedStyle(e).color===${JSON.stringify(color)})`),'Visible wordmarks match the active role');
      assert.ok(await evaluate(`document.querySelector('[data-testid="brand-mark-${role}"] img').src.includes(${JSON.stringify(role)})`),'Correct supplied logo is loaded');
      sidebarMetrics.push(await evaluate(`(()=>{const word=document.querySelector('[data-testid="brand-wordmark"]');let bar=word.parentElement;while(bar&&!bar.querySelector('[role="tablist"]'))bar=bar.parentElement;const bounds=bar.getBoundingClientRect(),tabs=Array.from(bar.querySelectorAll('[role="tab"]')).filter(e=>e.checkVisibility()),rect=tabs[0].getBoundingClientRect(),icon=tabs[0].querySelector('svg').getBoundingClientRect(),logo=word.getBoundingClientRect();return {width:bounds.width,itemLeft:rect.left-bounds.left,itemTop:rect.top-bounds.top,itemWidth:rect.width,itemHeight:rect.height,rowGap:tabs[1].getBoundingClientRect().top-rect.top,iconLeft:icon.left-bounds.left,iconWidth:icon.width,logoLeft:logo.left-bounds.left,logoTop:logo.top-bounds.top}})()`));
      if(role==='rider') {
        await visit(route,390,'You are online','branding-rider-phone');
        assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-testid="brand-wordmark"]')).color`),color);
      }
    }
    assert.deepEqual(sidebarMetrics[0],sidebarMetrics[2],'Shop sidebar matches rider sizing, spacing and alignment');
    assert.deepEqual(sidebarMetrics[1],sidebarMetrics[2],'Customer sidebar matches rider sizing, spacing and alignment');
    assert.deepEqual(errors,[]);
    console.log('PASS role branding: supplied logos, loaded images, customer/shop mode colors and teal rider headers on desktop/mobile');
    return;
  }
  if (desktopSettingsTest) {
    for (const width of [390,1100,1440,1920]) {
      for (const [route, expected, name] of [
        ['/shop/profile','Account Information','overview'],
        ['/shop/profile/account-information','Account Credibility','account'],
        ['/shop/profile/shop-details','Contact Number *','shop'],
        ['/shop/profile/security','Current Password','security'],
        ['/shop/profile/change-password','Confirm New Password','password'],
        ['/shop/profile/delete-account','Continue','delete'],
      ]) {
        await visit(route,width,expected,`shop-settings-${name}-${width}`);
        assert.equal(await evaluate('!!document.querySelector("[data-testid=desktop-shop-settings]")'),width>=1100,'Desktop settings layout is restricted to desktop web');
        if(width>=1100) {
          const tabs=await evaluate(`Array.from(document.querySelectorAll('[data-testid="shop-settings-tabs"] [role="tab"]')).filter(e=>e.checkVisibility()).map(e=>({top:e.getBoundingClientRect().top,selected:e.getAttribute('aria-selected')}))`);
          assert.equal(tabs.length,4);
          assert.ok(tabs.every((tab, index) => index === 0 || tab.top > tabs[index - 1].top), 'Settings tabs stack vertically');
          assert.ok(await evaluate(`(() => {
            const frame = Array.from(document.querySelectorAll('[data-testid="desktop-shop-settings"]')).find(node => node.checkVisibility());
            return frame.querySelector('[data-testid="shop-settings-tabs"]').getBoundingClientRect().right
              < frame.querySelector('[data-testid="shop-settings-content"]').getBoundingClientRect().left;
          })()`));
          assert.equal(tabs.filter(tab=>tab.selected==='true').length,1,'Exactly one settings tab is selected');
          if (name === 'shop') assert.ok(await evaluate(`(() => {
            const business = document.querySelector('[data-testid="shop-settings-business-column"]').getBoundingClientRect();
            const photo = document.querySelector('[data-testid="shop-settings-photo-column"]').getBoundingClientRect();
            return photo.left >= business.right && Math.abs(photo.top - business.top) < 2 && photo.width <= 340;
          })()`));
          if(name==='account') {
            await waitFor(`document.querySelectorAll('[data-testid="compact-shop-documents"] [data-testid^="shop-document-"]').length===3`);
            assert.ok(await evaluate(`(()=>{const cards=Array.from(document.querySelectorAll('[data-testid="compact-shop-documents"] [data-testid^="shop-document-"]'));return cards.every(card=>Math.abs(card.getBoundingClientRect().top-cards[0].getBoundingClientRect().top)<2)})()`),'Verification documents share one compact row');
          }
        }
      }
    }
    async function input(label, value) {
      await evaluate(`(()=>{const e=document.querySelector('input[aria-label='+${JSON.stringify(JSON.stringify(label))}+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    }
    await visit('/shop/profile',1440,'Account Information');
    await clickText('Settings: Account Information'); await waitFor('document.body.innerText.includes("Personal information")');
    const saveBar = 'document.querySelector("[data-testid=shop-settings-save-bar]")';
    assert.equal(await evaluate(`!!${saveBar}`), false, 'Clean form has no save bar');
    const nameField = `Array.from(document.querySelectorAll('input[aria-label="Name"]')).find(input => input.checkVisibility())`;
    const originalName = await evaluate(`${nameField}.value`);
    const namePoint = await evaluate(`(() => { const r = ${nameField}.getBoundingClientRect(); return { x: r.x + 12, y: r.y + r.height / 2 }; })()`);
    await command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...namePoint });
    await command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...namePoint });
    await waitFor(`getComputedStyle(${nameField}.parentElement).boxShadow !== "none"`);
    await input('Name','Discard this name');
    await waitFor(`!!${saveBar}`);
    await clickText('Discard');
    await waitFor(`!${saveBar} && ${nameField}.value === ${JSON.stringify(originalName)}`);
    assert.equal(settingsWrites.length, 0);
    assert.equal(await evaluate(`document.querySelector('input[aria-label="Email Address"]').readOnly`),true,'Email stays read-only');
    await evaluate(`document.querySelector('[data-testid="shop-document-DTIRegistration"] [role="button"]').click()`);
    await waitFor(`!!document.querySelector('[data-testid="shop-document-DTIRegistration"] img')`);
    await clickText('Enlarge document'); await waitFor(`!!document.querySelector('[aria-label="Enlarged private shop document"]')`);
    await clickText('Close document'); await clickText('Hide private document');
    await input('Name','Updated Shop Owner'); await input('Contact Number','09998887777');
    await clickText('Save Changes'); await waitFor('document.body.innerText.includes("Profile updated")');
    await waitFor(`!${saveBar}`);
    assert.equal(settingsWrites[0].endpoint,'/api/users/7');
    assert.equal(settingsWrites[0].body.name,'Updated Shop Owner');
    assert.equal(settingsWrites[0].body.phone,'09998887777');
    assert.equal(settingsWrites[0].body.email,undefined,'Read-only email is never submitted');
    await visit('/shop/profile/shop-details',1440,'Business information');
    await evaluate(`document.querySelector('[data-testid="compact-shop-address"]').scrollIntoView({block:'center'})`);
    const pinMap = `document.querySelector('[data-testid="shop-address-pin-map"] [data-center]')`;
    const pinStatus = `document.querySelector('[data-testid="shop-address-pin-status"]').textContent`;
    const marker = `${pinMap}.querySelector('.shop-test-marker')`;
    await waitFor(`!!${pinMap} && !!${marker}`);
    assert.equal(await evaluate(`${pinMap}.dataset.wheelZoom`), 'true', 'Shop location map allows wheel zoom');
    const originalCenter = await evaluate(`${pinMap}.dataset.center`);
    const originalLatitude = await evaluate(`${marker}.dataset.latitude`);
    const originalAddress = await evaluate(`document.querySelector('input[aria-label="Address line 1 *"]').value`);
    await evaluate(`void ${pinMap}._leaflet_map.setView([13.625,123.198],17)`);
    await evaluate(`void ${pinMap}._leaflet_map.fire("click",{latlng:{lat:13.628,lng:123.199}})`);
    assert.equal(await evaluate(`${marker}.dataset.latitude`), originalLatitude);
    assert.equal(await evaluate(`!!${saveBar}`), false, 'Browsing does not edit the pin');
    await input('Address line 1 *', 'Updated entrance address');
    await waitFor(`${pinStatus}.includes("Address changed")`);
    await clickText('Edit pin');
    await evaluate(`void ${pinMap}._leaflet_map.setView([13.626,123.197],17)`);
    assert.equal(await evaluate(`${marker}.dataset.latitude`), originalLatitude, 'Dragging in edit mode leaves the pin in place');
    await evaluate(`void ${pinMap}._leaflet_map.fire("click",{latlng:{lat:13.628,lng:123.199}})`);
    await waitFor(`${marker}.dataset.latitude === "13.628" && !${pinMap}.hasAttribute("data-placing-pin")`);
    await waitFor(`${pinStatus}.includes("Pin placed") && ${pinStatus}.includes("Updated entrance address")`);
    await clickText('Discard');
    await waitFor(`${pinMap}.dataset.center === ${JSON.stringify(originalCenter)} && ${pinStatus}.includes(${JSON.stringify(originalAddress)}) && !${saveBar}`);
    const addressShot=await command('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(artifacts,'shop-settings-address-1440.png'),Buffer.from(addressShot.data,'base64'));
    await input('Contact Number *','09111222333');
    await clickText('Save Changes'); await waitFor('document.body.innerText.includes("Shop details saved")');
    await waitFor(`!${saveBar}`);
    assert.equal(settingsWrites[1].endpoint,'/api/shops/101');
    assert.equal(settingsWrites[1].body.contactNumber,'09111222333');
    await clickText('Settings: Security'); await waitFor('document.body.innerText.includes("Current Password")');
    assert.ok(await evaluate(`(()=>{const e=document.querySelector('[aria-label="Two-factor authentication is not available"]');return e.matches(':disabled')||!!e.querySelector(':disabled')||e.getAttribute('aria-disabled')==='true'})()`),'Unavailable 2FA remains disabled');
    await input('Current Password','isolated-old-password'); await input('New Password','isolated-new-password');
    await clickText('Save'); await waitFor('document.body.innerText.includes("Password updated")');
    assert.equal(settingsWrites[2].endpoint,'/api/users/7/password');
    assert.deepEqual(settingsWrites[2].body,{currentPassword:'isolated-old-password',newPassword:'isolated-new-password'});
    assert.equal(await evaluate(`document.querySelector('input[aria-label="New Password"]').value`),'','Password inputs clear after saving');
    await clickText('Settings: Account Information'); await waitFor('document.body.innerText.includes("Personal information")');
    await clickText('Delete Account'); await waitFor('document.body.innerText.includes("Permanently delete your account")');
    await clickText('Cancel'); await waitFor('document.body.innerText.includes("Personal information")');
    await evaluate(`Array.from(document.querySelectorAll('[aria-label="Settings: Overview"]')).find(tab => tab.checkVisibility()).click()`);
    await waitFor('document.body.innerText.includes("Workspace & session")');
    await clickText('Logout'); await waitFor('!!document.querySelector("[role=dialog]")'); await clickText('Cancel');
    await clickText('Switch to User Mode'); await waitFor('location.pathname==="/profile"');
    assert.equal(settingsWrites.length,3,'Navigation and cancelled actions do not write data');
    assert.deepEqual(errors,[]);
    console.log('PASS desktop shop settings: responsive pages, navigation, account/shop/password saves, read-only email, disabled 2FA, cancelled deletion/logout, and customer mode');
    return;
  }
  if (invoiceTest) {
    await command('Page.addScriptToEvaluateOnNewDocument', { source: `window.invoiceExports=[];window.open=()=>({opener:null,document:{write:html=>window.invoiceExports.push(html),close:()=>{}}});` });
    async function checkInvoice(route, width, number, screenshot) {
      await visit(route,width,'View invoice'); await clickText('View invoice');
      await waitFor(`document.body.innerText.includes(${JSON.stringify(number)})`);
      assert.ok(await evaluate('document.body.innerText.includes("PHP 235.10")'));
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Invoice fits viewport');
      await clickText('Print / Save PDF');
      assert.ok(await evaluate('window.invoiceExports[0].includes("PHP 235.10")'));
      if(screenshot) { const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,screenshot+'.png'),Buffer.from(shot.data,'base64')); }
      await clickText('Close invoice');
      await waitFor('!document.querySelector("[data-testid=order-invoice]")');
    }
    user.isShopOwner=false;
    for(const width of [320,390,768,1440]) await checkInvoice('/transaction-details?id=42',width,'LR-000042',`invoice-customer-${width}`);
    user.isShopOwner=true; await checkInvoice('/shop/transactions/shop-transaction?id=42',1440,'LR-000042','invoice-shop-desktop');
    user.isShopOwner=false;user.isRider=true;
    await checkInvoice('/rider/jobs',390,'LR-000043','invoice-rider-phone');
    await visit('/rider/jobs',390,'View invoice'); mode='error'; await clickText('View invoice'); await waitFor('document.body.innerText.includes("Invoice temporarily unavailable")');
    mode='populated'; await clickText('Retry'); await waitFor('document.body.innerText.includes("LR-000043")');
    assert.deepEqual(errors,[]);console.log('PASS invoices for customer, shop and rider; four sizes, print output, close and retry');return;
  }
  if (callTest) await command('Page.addScriptToEvaluateOnNewDocument', { source: `window.copiedPhoneNumbers=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async number=>{window.copiedPhoneNumbers.push(number)}}});` });
  if (scheduleTest) {
    for (const width of [320,390,768,1440]) {
      await visit('/order/101', width, 'Review Order');
      await evaluate(`document.querySelector('[data-testid="shop-service-options"] [role="radio"]').click()`);
      await clickText('Review Order');
      await waitFor('document.body.innerText.includes("Place Order")');
      assert.ok(await evaluate('document.body.innerText.includes("Turnaround & Updates")'));
      await evaluate(`document.querySelector('[aria-label="Laundry transport"]').click()`);
      await evaluate(`document.querySelector('[aria-label="Pickup & delivery"]').click()`);
      const openAddresses = async () => {
        await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText.trim().startsWith('Customer address')).click()`);
        await waitFor(`!!document.querySelector('[role="radiogroup"][aria-label="Saved addresses"]')`);
      };
      await openAddresses();
      assert.equal(await evaluate(`document.querySelector('[role="radiogroup"][aria-label="Saved addresses"]').parentElement.querySelectorAll('input,textarea').length`), 0, 'Checkout address selector has no address inputs');
      await waitFor(`!!document.querySelector('[aria-label="Saved address 1"]')`);
      if (width === 390) {
        const shot = await command('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(artifacts, 'checkout-address-selector-390.png'), Buffer.from(shot.data, 'base64'));
      }
      await evaluate(`document.querySelector('[aria-label="Saved address 1"]').click()`);
      await waitFor(`!document.querySelector('[role="radiogroup"][aria-label="Saved addresses"]')`);
      assert.equal(await evaluate(`JSON.parse(sessionStorage.getItem('labaride-draft:user:7')).state.address.address_line_1`), '88 Saved Address Street');
      await openAddresses();
      await evaluate(`document.querySelector('[aria-label="Primary address"]').click()`);
      await waitFor(`!document.querySelector('[role="radiogroup"][aria-label="Saved addresses"]')`);
      assert.equal(await evaluate(`JSON.parse(sessionStorage.getItem('labaride-draft:user:7')).state.address`), null);
      const openSchedule = async () => {
        await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText.trim().startsWith('Requested laundry pickup')).click()`);
        await waitFor('!!document.querySelector("[data-testid=delivery-schedule-footer]")');
      };
      await openSchedule();
      await waitFor('document.activeElement?.getAttribute("aria-label")==="Close pickup request"');
      const bounds = await evaluate(`(()=>{const footer=document.querySelector('[data-testid=delivery-schedule-footer]');const panel=footer.parentElement.getBoundingClientRect();return {left:panel.left,right:panel.right,top:panel.top,bottom:panel.bottom,footerTop:footer.getBoundingClientRect().top};})()`);
      assert.ok(bounds.left>=0&&bounds.right<=width&&bounds.top>=0&&bounds.bottom<=(width<768?844:1000),'Schedule fits viewport');
      const horizontalOverflow = await evaluate(`(()=>{const e=document.querySelector('[data-testid=delivery-schedule-body]');return e.scrollWidth>e.clientWidth;})()`);
      assert.equal(horizontalOverflow,false,'Schedule body does not overflow horizontally');
      await evaluate(`document.querySelector('[data-testid=delivery-schedule-body]').scrollTop=99999`);
      await pause(100);
      assert.ok(Math.abs(await evaluate(`document.querySelector('[data-testid=delivery-schedule-footer]').getBoundingClientRect().top`)-bounds.footerTop)<1,'Footer stays fixed while content scrolls');
      await evaluate(`document.querySelector('[data-testid=delivery-schedule-body]').scrollTop=0`);
      await evaluate(`document.querySelector('[aria-label="Tomorrow"]').click()`);
      await evaluate(`document.querySelector('[aria-label="9:00 AM"]').click()`);
      assert.ok((await evaluate(`document.querySelector('[data-testid=delivery-schedule-footer]').innerText`)).includes('Tomorrow at 9:00 AM'));
      await clickText('Choose another date');
      await evaluate(`document.querySelector('[aria-label="2026-10-25"]').click()`);
      assert.equal(await evaluate(`!!document.querySelector('[data-testid=delivery-calendar]')`),false);
      if (width===320||width===390||width===1440) {
        const shot=await command('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(artifacts,`delivery-schedule-${width}.png`),Buffer.from(shot.data,'base64'));
      }
      await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await waitFor('!document.querySelector("[data-testid=delivery-schedule-footer]")');
      await openSchedule();
      await evaluate(`document.querySelector('[aria-label="Tomorrow"]').click()`);
      await evaluate(`document.querySelector('[aria-label="9:00 AM"]').click()`);
      await clickText('Save pickup request');
      await waitFor('!document.querySelector("[data-testid=delivery-schedule-footer]")');
      assert.equal(await evaluate(`JSON.parse(sessionStorage.getItem('labaride-draft:user:7')).state.requestedPickupAt`),'2026-10-23T01:00:00.000Z');
      assert.deepEqual(errors,[],'Schedule has no runtime exceptions');
      console.log('PASS laundry pickup request',width);
    }
    orders[0].status = 'Queued';
    orders[0].receivedAt = '2026-10-22T02:00:00Z';
    await visit('/shop/customers/orders/42', 390, 'Ready time estimate');
    await clickText('Ready time estimate');
    async function fill(label, value) {
      await evaluate(`(()=>{const e=document.querySelector('[aria-label="'+${JSON.stringify(label)}+'"]');const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    }
    await fill('Ready date','2026-10-23');
    await fill('Ready time','14:00');
    await clickText('Send ready estimate');
    await waitFor('document.body.innerText.includes("Update ready estimate")');
    assert.equal(workflowWrites[0].estimatedReadyAt,'2026-10-23T06:00:00.000Z');
    await clickText('Start processing');
    await waitFor('document.body.innerText.includes("Mark laundry ready")');
    assert.equal(workflowWrites[1].status,'Processing');
    assert.ok(await evaluate('document.body.innerText.includes("Processing started")'));
    await clickText('Mark laundry ready');
    await waitFor('document.body.innerText.includes("Confirm delivered to customer")');
    assert.equal(workflowWrites[2].status,'Ready');
    await visit('/transaction-details?id=42',390,'Step 4 of 5');
    assert.ok(await evaluate('document.body.innerText.includes("arranging return delivery")'));
    await clickText('Order step 3: Processing');
    assert.ok(await evaluate('document.body.innerText.includes("Estimated ready:")'));
    console.log('PASS shop estimate, processing, ready actions and customer updates');
    fs.writeFileSync(path.join(artifacts,'delivery-schedule-verification.txt'),'Requested laundry pickup verified in Chrome at widths 320, 390, 768 and 1440.\nDate selection, time selection, inline calendar, initial focus, Escape dismissal, fixed footer, viewport bounds, no horizontal overflow and saved checkout state passed. Shop estimate entry, explicit processing start, ready action and customer turnaround details also passed.\nRequests intercepted with isolated fixtures; no live orders created.\n');
    return;
  }
  if (dispatchTest) {
    for (const width of [320,390,1440]) {
      await visit('/admin/operations',width,'Delivery Operations',`delivery-monitoring-${width}`);
      assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=tab]")).find(tab => tab.innerText.trim() === "All").getAttribute("aria-selected")'), 'true', 'Operations opens the full monitoring queue');
      assert.ok((await evaluate('document.body.innerText')).includes('Order monitoring'));
      assert.ok(!(await evaluate('document.body.innerText')).includes('Dispatch & rider management'));
      assert.equal(await evaluate('(()=>{const buttons=Array.from(document.querySelectorAll("[role=button]"));return buttons.findIndex(e=>e.innerText.trim()==="View audit & details")<buttons.findIndex(e=>e.innerText.trim()==="Assign / reassign rider")})()'),true,'Order review precedes manual intervention');
      await clickText('Unassigned');await clickText('Assign / reassign rider');
      await waitFor('document.body.innerText.includes("Customer pickup location")');
      await waitFor('!!document.querySelector("[data-testid=dispatch-rider-option-21]")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Nearest-rider picker fits viewport');
      assert.equal(await evaluate('document.querySelector("[role=radiogroup]").firstElementChild.getAttribute("data-testid")'),'dispatch-rider-option-21');
      assert.ok((await evaluate('document.querySelector("[data-testid=dispatch-rider-option-21]").innerText')).includes('0.5 km away'));
      assert.ok((await evaluate('document.querySelector("[data-testid=dispatch-rider-option-23]").innerText')).includes('Position not provided'));
      assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=button]")).find(button=>button.innerText.trim()==="Send assignment").getAttribute("aria-disabled")'),'true','Assignment requires an explicit rider selection');
      const shot = await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,`dispatch-nearest-${width}.png`),Buffer.from(shot.data,'base64'));
      await clickText('Cancel');
    }
    await clickText('Assign / reassign rider');await waitFor('!!document.querySelector("[data-testid=dispatch-rider-option-21]")');
    await evaluate('document.querySelector("[data-testid=dispatch-rider-option-21]").click()');await pause(150);await clickText('Send assignment');
    await waitFor('!document.body.innerText.includes("Customer pickup location")');
    assert.equal(dispatchWrites[0].riderId,21);assert.equal(dispatchWrites[0].stage,'Pickup');
    await clickText('Assign / reassign rider');await waitFor('document.body.innerText.includes("Laundry shop collection location")');
    assert.equal(await evaluate('document.querySelector("[role=radiogroup]").firstElementChild.getAttribute("data-testid")'),'dispatch-rider-option-22');
    missingDispatchOrigin=true;await clickText('Refresh eligible riders');await waitFor('document.body.innerText.includes("No saved map pin for this location")');
    await clickText('Cancel');
    console.log('PASS nearest-rider selection, pickup/delivery origins, missing positions/pins, explicit manual assignment and responsive layouts');
    return;
  }
  if (riderApplicationTest) {
    user.isAdmin=false;user.isRider=false;user.isShopOwner=false;
    for (const width of [320,390,1440]) await visit('/login',width,'Apply as a Rider',`rider-login-${width}`);
    await clickText('Apply as a Rider');await waitFor('document.body.innerText.includes("Ride with LabaRide")');
    for (const width of [320,390,1440]) await visit('/rider-signup',width,'Create rider account',`rider-signup-${width}`);
    await clickText('Create rider account');await waitFor('document.body.innerText.includes("matching passwords")');
    user.riderApplicationStatus='Draft';
    for (const width of [320,390,1440]) {
      await visit('/rider-application',width,'Your personal details',`rider-personal-${width}`);
      await clickText('Save & continue');await waitFor('document.body.innerText.includes("Professional license number")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Motorcycle form fits viewport');
      const motorcycleShot = await command('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifacts,`rider-motorcycle-${width}.png`),Buffer.from(motorcycleShot.data,'base64'));
      await clickText('Save & continue');await waitFor('document.body.innerText.includes("Upload your requirements")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Document checklist fits viewport');
      const documentShot = await command('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifacts,`rider-documents-${width}.png`),Buffer.from(documentShot.data,'base64'));
      if (width===390) { await clickText('View private document');await waitFor('Array.from(document.images).some(image => image.src.startsWith("data:image"))'); }
      await clickText('Review application');await waitFor('document.body.innerText.includes("Review before submitting")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Final review fits viewport');
      const finalReview = await evaluate('document.body.innerText');
      assert.ok(finalReview.includes('License valid until') && finalReview.includes('Required documents') && finalReview.includes('Your documents stay private'),'Final review groups labeled details and document status');
      const reviewShot = await command('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifacts,`rider-final-review-${width}.png`),Buffer.from(reviewShot.data,'base64'));
    }
    user.riderApplicationStatus='Pending';
    for (const width of [320,390,1440]) await visit('/rider-application',width,'Application submitted',`rider-pending-${width}`);
    await clickText('Check application status');
    await waitFor('document.body.innerText.includes("Status checked: still waiting for admin review.")');
    assert.ok((await evaluate('document.body.innerText')).includes('Last checked at'),'Manual status refresh confirms completion with a timestamp');
    user.isRider=true;user.riderApplicationStatus='Approved';
    await clickText('Check application status');await waitFor('location.pathname === "/rider"');
    user.isAdmin=true;user.isRider=false;delete user.riderApplicationStatus;
    for (const width of [390,1440]) await visit('/admin/operations',width,'Applicant Rider',`rider-review-${width}`);
    assert.equal(await evaluate('document.querySelector("[data-testid=rider-application-13]").innerText.includes("Draft")'),true,'Draft rider belongs to applications');
    assert.equal(await evaluate('Array.from(document.querySelector("[data-testid=rider-roster-14]").querySelectorAll("[role=button]")).some(button => button.innerText.trim() === "Enable")'),false,'Unverified disabled rider cannot be enabled');
    await clickText('Review application');await waitFor('document.body.innerText.includes("Approve rider")');
    await waitFor('document.body.innerText.includes("License valid until")');
    await waitFor('!!document.querySelector("[data-testid=rider-applicant-photo] img")');
    for (const width of [390,1440]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: width < 768 ? 844 : 1000, deviceScaleFactor: 1, mobile: false });
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Applicant review dialog fits viewport');
      const photoBounds = await evaluate('(()=>{const r=document.querySelector("[data-testid=rider-applicant-photo]").getBoundingClientRect();return {width:r.width,height:r.height};})()');
      assert.equal(photoBounds.width, photoBounds.height, 'Header applicant photo stays square');
      assert.ok(photoBounds.width <= 84 && photoBounds.width >= 64, 'Header photo uses a compact responsive size');
      const applicantShot = await command('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifacts,`rider-admin-dialog-${width}.png`),Buffer.from(applicantShot.data,'base64'));
    }
    assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=button]")).find(button => button.innerText.trim() === "Approve rider").getAttribute("aria-disabled")'), 'true', 'Approval stays disabled until required documents are verified');
    requirementFixture.applicationStatus='Pending';
    await clickText('Refresh application status');
    await waitFor('document.body.innerText.includes("Submitted · ready for document review")');
    assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=button]")).find(button => button.innerText.trim() === "Reject application").getAttribute("aria-disabled")'), null, 'Submission unlocks rejection without reopening the dialog');
    assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=button]")).find(button => button.innerText.trim() === "Verify document").getAttribute("aria-disabled")'), null, 'Submission unlocks document verification');
    await clickText('Verify document');
    await waitFor('document.body.innerText.includes("1 of 6 documents verified")');
    assert.equal(await evaluate('Array.from(document.querySelector("[data-testid=rider-document-review-ApplicantPhoto]").querySelectorAll("[role=button]")).some(button => button.innerText.trim() === "Verify document")'), false, 'Verified documents no longer offer verification again');
    assert.ok((await evaluate('document.querySelector("[data-testid=rider-document-review-ApplicantPhoto]").innerText')).includes('Verification saved. No further action needed'));
    requirementFixture.documents.forEach(doc => { doc.status='Verified'; });
    await clickText('Refresh application status');
    await waitFor('document.body.innerText.includes("All required documents are verified. You can approve rider access.")');
    assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=button]")).find(button => button.innerText.trim() === "Approve rider").getAttribute("aria-disabled")'), null, 'Verified requirements unlock final approval');
    await clickText('Cancel');
    console.log('PASS rider application entry, mobile/web registration, validation, pending status, automatic approval redirect and admin review dialog');
    return;
  }
  if (riderPanelTest) {
    async function input(label, value) {
      await evaluate(`(()=>{const e=document.querySelector('input[aria-label="${label}"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    }
    for (const width of [320,390,1440]) {
      await visit('/rider/jobs',width,'How location sharing works');
      assert.ok(await evaluate(`!!document.querySelector('[aria-label="Go offline"]')`));
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Update dispatch position"]')`),false);
      await clickText('How location sharing works');
      await waitFor(`!!document.querySelector('[aria-label="Update dispatch position"]')`);
      assert.ok(await evaluate(`document.body.innerText.includes('Switching to another app or locking the phone pauses updates.')`));
      await clickText('How location sharing works');
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Update dispatch position"]')`),false);
      await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}).then(result=>fs.writeFileSync(path.join(artifacts,`rider-panel-${width}.png`),Buffer.from(result.data,'base64')));
      await visit('/rider/profile', width, 'Your rider profile');
      await waitFor(`!!document.querySelector('[data-testid="rider-profile-document-ApplicantPhoto"]')`);
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Rider profile sections"]')`), false);
      await clickText('Edit profile');
      await waitFor(`location.pathname === '/rider/edit-profile' && !!document.querySelector('[data-testid="rider-edit-profile-page"] input[aria-label="Name"]')`);
      await waitFor(`document.querySelector('input[aria-label="Name"]').value === ${JSON.stringify(user.name)}`);
      assert.equal(await evaluate(`document.querySelector('input[aria-label="Email Address"]').readOnly`), true);
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Back to profile"]')`), false);
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-testid="rider-profile-actions"]')).flexDirection`), 'row');
      const writesBefore = settingsWrites.length;
      await input('Name', `Updated Rider ${width}`);
      await input('Contact Number', '09998887777');
      await clickText('Sex assigned at birth');
      assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('[aria-label="Sex assigned at birth options"] [role="radio"]')).map(radio => radio.textContent.trim())`), ['Male', 'Female']);
      const sex = user.gender === 'Female' ? 'Male' : 'Female';
      await clickText(sex);
      assert.equal(settingsWrites.length, writesBefore, 'Editing fields does not save before confirmation');
      await uploadProfilePhoto();
      await waitFor('document.body.innerText.includes("Photo updated")');
      assert.equal(await evaluate(`document.querySelector('input[aria-label="Name"]').value`), `Updated Rider ${width}`, 'Photo upload preserves unsaved rider details');
      await waitFor(`Array.from(document.querySelectorAll('[aria-label="Profile photo"]')).some(e=>e.checkVisibility())`);
      await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}).then(result=>fs.writeFileSync(path.join(artifacts,`rider-edit-profile-photo-${width}.png`),Buffer.from(result.data,'base64')));
      await clickText('Save Changes');
      await waitFor('document.body.innerText.includes("Profile updated")');
      assert.equal(settingsWrites.length, writesBefore + 2);
      assert.equal(settingsWrites.at(-1).body.name, `Updated Rider ${width}`);
      assert.equal(settingsWrites.at(-1).body.gender, sex);
      assert.equal(settingsWrites.at(-1).body.email, undefined, 'Read-only email is never submitted');
      await waitFor(`location.pathname === '/rider/profile' && document.body.innerText.includes('Updated Rider ${width}')`);
      await waitFor(`Array.from(document.querySelectorAll('[aria-label="Profile photo"]')).some(e=>e.checkVisibility())`);
      await visit('/rider/edit-profile', width, 'Profile details');
      await waitFor(`document.querySelector('input[aria-label="Name"]').value === 'Updated Rider ${width}'`);
      await visit('/edit-profile', width, 'Profile details');
      await waitFor(`location.pathname === '/rider/edit-profile'`);
      await input('Name', 'Discard this rider change');
      await clickText('Cancel');
      await waitFor(`location.pathname === '/rider/profile'`);
      assert.equal(settingsWrites.length, writesBefore + 2, 'Cancel does not save changes');
      await clickText('Edit profile');
      await waitFor(`document.querySelector('input[aria-label="Name"]')?.value === 'Updated Rider ${width}'`);
      await evaluate(`Array.from(document.querySelectorAll('[aria-label="Profile photo options"]')).find(e=>e.checkVisibility()).click()`);
      await clickText('Remove photo');
      await clickText('Remove Photo');
      await waitFor('document.body.innerText.includes("Photo removed")');
      await waitFor(`!Array.from(document.querySelectorAll('[aria-label="Profile photo"]')).some(e=>e.checkVisibility())`);
      assert.equal(settingsWrites.at(-1).method, 'DELETE');
      await waitFor(`document.querySelector('[data-testid="rider-profile-actions"] [aria-label="Save Changes"]').getAttribute('aria-disabled') !== 'true'`);
      await clickText('Save Changes');
      await waitFor(`location.pathname === '/rider/profile'`);
      await clickText('Edit profile');
      await waitFor(`document.querySelector('[data-testid="rider-profile-actions"] [aria-label="Save Changes"]').getAttribute('aria-disabled') === 'true'`);
      await uploadProfilePhoto();
      await clickText('Save Changes');
      await waitFor(`location.pathname === '/rider/profile'`);
      assert.deepEqual(errors,[]);
    }
    console.log('PASS rider panel at 320/390/1440: photo upload/remove, preserved drafts, edit, save, cancel, refresh and legacy links');
    return;
  }
  if (riderNotificationPreviewTest) {
    user.isShopOwner = false; user.isAdmin = false; user.isRider = true;
    for (const width of [320,390,1440]) {
      const base = width * 10;
      notificationRecords = Array.from({length:6},(_,i)=>({id:base+i,transactionId:42,userId:7,audience:'rider',shopMode:false,title:`Trip update ${i+1}`,message:'Check your assigned trip.',createdAt:new Date(Date.now()-i*60000).toISOString(),readAt:null}));
      notificationRecords.push({id:base+9,transactionId:42,userId:7,audience:'partner',shopMode:true,title:'Shop-only update',message:'Private shop notification',createdAt:new Date().toISOString(),readAt:null});
      await visit('/rider',width,'Your rider performance');
      assert.equal(await evaluate(`document.querySelector('[data-testid="rider-dashboard-tab"]').innerText.includes('Home')`),true);
      await clickText('Rider notifications');
      await waitFor(`document.querySelectorAll('[data-testid="recent-notifications-preview"] [data-testid^="notification-"]').length===5`);
      assert.equal(await evaluate(`document.querySelector('[data-testid="recent-notifications-preview"]').innerText.includes('Shop-only update')`),false);
      assert.equal(notificationRecords.filter(n=>n.audience==='rider'&&!n.readAt).length,6);
      await waitFor(`!document.querySelector('[data-testid="notification-count-badge"]')`);
      await clickText('Check all notifications');
      await waitFor(`location.pathname==='/rider/notifications' && !!document.querySelector('[aria-label="Filter by time"]')`);
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Rider notifications"]')`),false,'Inbox replaces its bell with the options menu');
      assert.ok(await evaluate(`(()=>{const h=document.querySelector('[data-testid="rider-header"]');const p=h.querySelector('[aria-label="Your rider profile"]');const m=h.querySelector('[aria-label="Notification options"]');return p&&m&&p.getBoundingClientRect().left<m.getBoundingClientRect().left;})()`),'Profile precedes the menu in the header');
      await clickText('Notification options'); await clickText('Mark all as read');
      await waitFor(`!!document.querySelector('[aria-label="Read 6"]')`);
      assert.equal(notificationRecords.find(n=>n.id===base+9).readAt,null,'Rider actions leave shop notifications untouched');
      await clickText('Read 6');
      await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}).then(result=>fs.writeFileSync(path.join(artifacts,`rider-notification-inbox-${width}.png`),Buffer.from(result.data,'base64')));
      await visit('/rider',width,'Your rider performance');
      await clickText('Rider notifications');
      await waitFor(`!!document.querySelector('[data-testid="recent-notifications-preview"] [data-testid="notification-${base}"]')`);
      await evaluate(`document.querySelector('[data-testid="recent-notifications-preview"] [data-testid="notification-${base}"]').click()`);
      await waitFor(`location.pathname==='/rider/jobs' && new URLSearchParams(location.search).get('orderId')==='42'`);
      assert.deepEqual(errors,[]);
    }
    console.log('PASS rider preview and inbox: Home label, latest five, badge clearing, scoped read actions and trip navigation');
    return;
  }
  if (shopNotificationPreviewTest) {
    user.isShopOwner = true; user.isAdmin = false; user.isRider = false;
    for (const width of [320,390,1440]) {
      const base = width * 10;
      notificationRecords = Array.from({length:6},(_,i)=>({id:base+i,transactionId:42,userId:7,audience:'partner',shopMode:true,title:`Shop update ${i+1}`,message:'Order #42: Check the order for details.',createdAt:new Date(Date.now()-i*60000).toISOString(),readAt:i===1?new Date().toISOString():null}));
      notificationRecords.push({id:base+9,transactionId:42,userId:7,audience:'customer',shopMode:false,title:'Customer-only update',message:'Private customer notification',createdAt:new Date().toISOString(),readAt:null});
      await visit('/shop/home',width,'Recent orders');
      await clickText('Notifications');
      await waitFor(`document.querySelectorAll('[data-testid="recent-notifications-preview"] [data-testid^="notification-"]').length===5`);
      assert.equal(await evaluate(`location.pathname`),'/shop/home','Bell opens a preview without navigating');
      assert.equal(await evaluate(`document.querySelector('[data-testid="recent-notifications-preview"]').innerText.includes('Customer-only update')`),false);
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="notification-${base+5}"]')`),false,'Only five latest notifications are shown');
      assert.equal(notificationRecords.filter(n=>n.shopMode&&!n.readAt).length,5,'Opening the bell does not mark cards read');
      await waitFor(`!document.querySelector('[data-testid="notification-count-badge"]')`);
      const bounds = await evaluate(`(()=>{const r=document.querySelector('[data-testid="recent-notifications-preview"]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()`);
      assert.ok(bounds,'Preview stays inside the viewport');
      await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}).then(result=>fs.writeFileSync(path.join(artifacts,`shop-notification-preview-${width}.png`),Buffer.from(result.data,'base64')));
      await clickText('Close notifications');
      await waitFor(`!document.querySelector('[data-testid="recent-notifications-preview"]')`);
      await clickText('Notifications'); await clickText('Check all notifications');
      await waitFor(`location.pathname==='/shop/transactions/shop-notifications'`);
      await waitFor(`!!document.querySelector('[aria-label="Filter by time"]')`);
      await visit('/shop/transactions',width,'Your laundry orders');
      await clickText('Notifications');
      await waitFor(`!!document.querySelector('[data-testid="notification-${base}"]')`);
      await evaluate(`document.querySelector('[data-testid="notification-${base}"]').click()`);
      await waitFor(`location.pathname==='/shop/transactions/shop-transaction' && new URLSearchParams(location.search).get('id')==='42'`);
      assert.ok(notificationRecords.find(n=>n.id===base).readAt,'Opening a preview card marks that notification read');
      assert.deepEqual(errors,[]);
    }
    console.log('PASS shop notification preview: both bells, shared cards, scoped latest five, badge clearing, close, full inbox and order navigation');
    return;
  }
  if (notificationLayoutTest) {
    user.isShopOwner = true; user.isAdmin = false; user.isRider = false;
    async function search(value) {
      await evaluate(`(()=>{const e=document.querySelector('input[aria-label="Search notifications or order number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await pause(150);
    }
    for (const width of [320,390,1440]) {
      const old = new Date(); old.setDate(old.getDate()-8);
      notificationRecords = ['Rider is on the way to the shop','Pickup awaiting rider','Confirm laundry receipt','Washing started','Order completed','Shop handover confirmed'].map((title,index)=>({id:101+index,transactionId:42,userId:7,audience:'partner',shopMode:true,title,message:'Order #42: '+(index===0?'The rider will collect your clean laundry.':'Check the order for details.'),createdAt:index===3?old.toISOString():new Date().toISOString(),readAt:index>=4?new Date().toISOString():null}));
      notificationRecords.push({id:999,userId:8,audience:'partner',shopMode:true,readAt:null});
      await visit('/shop/home/shop-notifications',width,'Unread 4',`notifications-restored-${width}`);
      assert.equal(await evaluate(`document.querySelector('[role=tab][aria-selected=true]').innerText`),'Unread 4');
      assert.equal(await evaluate(`!!document.querySelector('[aria-label="Delete read (2)"]')`),false);
      const filterGeometry = await evaluate(`(()=>{const button=document.querySelector('[aria-label="Filter by time"]'),search=document.querySelector('[data-testid="search-field"]');const b=button.getBoundingClientRect(),s=search.getBoundingClientRect();return {width:b.width,height:b.height,alongside:b.left>=s.right && Math.abs((b.top+b.height/2)-(s.top+s.height/2))<1};})()`);
      assert.deepEqual(filterGeometry,{width:48,height:48,alongside:true});
      assert.equal(await evaluate(`!!document.querySelector('[aria-label^="Remove "][aria-label$=" filter"]')`),false,'Any time has no chip');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="notification-104"]')`),'Any time includes older notifications by default');
      await clickText('Filter by time');
      assert.equal(await evaluate(`document.querySelector('[role=radio][aria-checked=true]').innerText`),'Any time');
      await clickText('Today');
      assert.ok(await evaluate(`!!document.querySelector('[aria-label="Remove Today filter"]')`));
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('[aria-label="Filter by time"]')).backgroundColor`),'rgb(50, 16, 120)');
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="notification-104"]')`),false);
      await clickText('Remove Today filter');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="notification-104"]')`));
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('[aria-label="Filter by time"]')).backgroundColor`),'rgb(255, 255, 255)');
      await clickText('Filter by time'); await clickText('Last 7 days');
      assert.ok(await evaluate(`!!document.querySelector('[aria-label="Remove Last 7 days filter"]')`));
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="notification-104"]')`),false);
      await clickText('Remove Last 7 days filter');
      await clickText('Read 2');
      assert.equal(await evaluate(`document.querySelector('[data-testid="notification-105"]').innerText.split('\\n').some(line=>line.trim()==='Read')`),false,'Read cards omit the visible Read label');
      await clickText('Unread 4');
      await search('no match'); await waitFor(`document.body.innerText.includes('No notifications match your filters')`);
      await clickText('Clear filters'); await waitFor(`document.querySelector('[role=tab][aria-selected=true]').innerText==='All 6'`);
      await search('collect');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="notification-101"]')`));
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="notification-102"]')`),false);
      await clickText('Notification options'); await clickText('Delete read (2)');
      await waitFor(`document.body.innerText.includes('including ones hidden by filters or archived')`);
      await clickText('Cancel'); assert.equal(notificationRecords.length,7);
      await search('#42'); await clickText('Unread 4');
      if (width < 768) {
        await evaluate(`document.querySelector('[data-testid="notification-101"] [aria-label="Pin"]').click()`);
        await waitFor(`document.querySelector('[data-testid="notification-101"]').innerText.includes('Pinned')`);
        await evaluate(`document.querySelector('[data-testid="notification-101"] [aria-label="Archive"]').click()`);
        await waitFor(`!document.querySelector('[data-testid="notification-101"]')`);
        await clickText('Notification options'); await clickText('Show archived');
        await waitFor(`!!document.querySelector('[data-testid="notification-101"]')`);
        await evaluate(`document.querySelector('[data-testid="notification-101"] [aria-label="Restore"]').click()`);
        await clickText('Notification options'); await clickText('Show inbox');
      }
      await search('collect'); await clickText('Notification options'); await clickText('Mark all as read');
      await waitFor(`document.body.innerText.includes('Unread 0')`);
      assert.equal(notificationRecords.filter(item=>item.userId===7 && !item.readAt).length,0,'Bulk read includes hidden items');
      assert.equal(notificationRecords.find(item=>item.id===999).readAt,null);
      await search(''); await clickText('Unread 0'); await waitFor(`document.body.innerText.includes("You're all caught up")`);
      await clickText('Notification options'); await clickText('Delete read (6)'); await clickText('Delete');
      await waitFor(`document.body.innerText.includes('All 0')`);
      assert.deepEqual(notificationRecords.map(item=>item.id),[999]);
      assert.deepEqual(errors,[]);
    }
    console.log('PASS restored notifications: responsive layout, filters, pin/archive, mark-all and scoped deletion');
    return;
  }
  if (notificationsTest) {
    const cases = [
      { route: '/notifications', audience: 'customer', shopMode: false, widths: [320,390,1440] },
      { route: '/shop/home/shop-notifications', audience: 'partner', shopMode: true, widths: [390] },
      { route: '/rider/notifications', audience: 'rider', shopMode: false, widths: [390] },
      { route: '/admin/notifications', audience: 'admin', shopMode: false, widths: [390,1440] },
    ];
    for (const entry of cases) for (const width of entry.widths) {
      notificationRecords = ['customer','partner','rider','admin'].flatMap((audience,index) => [1,2,3].map(n => ({ id: index*100+n, transactionId:42, userId:7, audience, shopMode: audience==='partner', title:n===1?'Completed':n===2?'Rider arrived — confirm the handover in order details':'Handover confirmed — rider can confirm receipt', message:'Order #42: Completed. Assignment #56 · delivery handover', createdAt:new Date().toISOString(), readAt:n===2?null:new Date().toISOString() })));
      notificationRecords.push({id:999, userId:8, audience:'customer', shopMode:false, readAt:new Date().toISOString()});
      const base=['customer','partner','rider','admin'].indexOf(entry.audience)*100;
      user.isAdmin=entry.audience==='admin'; user.isRider=entry.audience==='rider'; user.isShopOwner=entry.audience==='partner';
      await visit(entry.route,width,'Delete read (2)',`notification-delete-${entry.audience}-${width}`);
      assert.ok(!(await evaluate('document.body.innerText')).includes('Assignment #'),'Old API assignment markers are removed before display');
      const completionTitle={customer:'Order complete',partner:'Order completed',rider:'Delivery complete',admin:'Order fulfilled'}[entry.audience];
      assert.ok(await evaluate(`document.querySelector('[data-testid="notification-${base+1}"]').innerText.includes(${JSON.stringify(completionTitle)})`));
      assert.equal(await evaluate(`document.querySelector('[data-testid="notification-${base+2}"]').querySelectorAll('[aria-label="Delete"]').length`),0,'Unread items have no Delete button');
      const currentPath=await evaluate('location.pathname'), before=notificationDeletes.length;
      async function deleteRow(id) { await evaluate(`document.querySelector('[data-testid="notification-${id}"] [aria-label="Delete"]').click()`); await pause(150); }
      await deleteRow(base+1); await clickText('Cancel'); assert.equal(notificationDeletes.length,before);
      await deleteRow(base+1); await clickText('Delete');
      await waitFor(`!document.querySelector('[data-testid="notification-${base+1}"]')`);
      assert.equal(await evaluate('location.pathname'),currentPath,'Deleting does not navigate to an order');
      failNotificationDelete=true; await deleteRow(base+3); await clickText('Delete');
      await waitFor('document.body.innerText.includes("Could not delete this test notification")');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="notification-${base+3}"]')`));
      failNotificationDelete=false; await clickText('Delete read (1)'); await clickText('Delete');
      await waitFor(`!document.querySelector('[data-testid="notification-${base+3}"]')`);
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="notification-${base+2}"]')`));
      assert.equal(notificationRecords.filter(item=>item.audience!==entry.audience && item.userId===7).length,9,'Other role lists are untouched');
      assert.ok(notificationRecords.some(item=>item.userId===8),'Other users are untouched');
    }
    console.log('PASS read-only notification deletion, cancel, failure recovery, role-scoped bulk deletion, unread protection and mobile/desktop layouts');
    return;
  }
  if (shopRequirementsTest) {
    shops[0].requirementsVersion = 1; shops[0].approvalStatus = 'Pending'; user.isShopOwner = false;
    async function rowClick(type, label) {
      await waitFor(`(()=>{const row=document.querySelector('[data-testid="shop-document-${type}"]');return !!row&&Array.from(row.querySelectorAll('[role=button]')).some(button=>button.innerText.trim()===${JSON.stringify(label)})})()`);
      await evaluate(`(()=>{const row=document.querySelector('[data-testid="shop-document-${type}"]');Array.from(row.querySelectorAll('[role=button]')).find(button=>button.innerText.trim()===${JSON.stringify(label)}).click();})()`); await pause(150);
    }
    async function uploadShopDocument(type) {
      await rowClick(type, shopDocumentFixture.some(doc => doc.type === type) ? 'Replace document' : 'Upload document');
      await waitFor('!!document.querySelector("input[type=file]")');
      const { root: documentRoot } = await command('DOM.getDocument');
      const { nodeId } = await command('DOM.querySelector', { nodeId: documentRoot.nodeId, selector: 'input[type=file]' });
      await command('DOM.setFileInputFiles', { nodeId, files: [path.join(artifacts, 'upload-test.jpg')] });
      await waitFor(`document.querySelector('[data-testid="shop-document-${type}"]').innerText.includes('Pending review')`);
    }
    await visit('/register-shop',390,'Shop verification documents');
    await evaluate(`Array.from(document.querySelectorAll('[role=radio]')).find(e=>e.innerText.trim()==='SEC').click()`);
    for (const type of ['SECRegistration', 'TinProof', 'MayorsPermit']) await uploadShopDocument(type);
    for (const width of [320,390,1440]) await visit('/register-shop',width,'Documents uploaded. Waiting for admin verification.',`shop-documents-owner-${width}`);
    user.isAdmin = true;
    for (const width of [320,390,1440]) {
      await visit('/admin/applications',width,'Approve Shop'); await clickText('Approve Shop');
      await waitFor('document.body.innerText.includes("Shop verification documents")');
      assert.equal(await evaluate('Array.from(document.querySelector("[aria-modal=true]").querySelectorAll("[role=button]")).find(e=>e.innerText.trim()==="Approve Shop").getAttribute("aria-disabled")'),'true');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
      const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,`shop-documents-admin-${width}.png`),Buffer.from(shot.data,'base64'));
      await clickText('Cancel');
      await waitFor('!document.querySelector("[aria-modal=true]")');
    }
    await clickText('Approve Shop');
    await rowClick('TinProof','Needs correction');
    await evaluate(`(()=>{const e=document.querySelector('[aria-label="Document correction reason"]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Please upload a clearer tax document.');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await rowClick('TinProof','Send correction request');
    await waitFor('document.body.innerText.includes("Correction request sent to the shop owner")');
    await clickText('Cancel');
    user.isAdmin = false;
    await visit('/register-shop',390,'Needs correction'); await uploadShopDocument('TinProof');
    user.isAdmin = true;
    await visit('/admin/applications',390,'Approve Shop'); await clickText('Approve Shop');
    for (const type of ['SECRegistration','TinProof','MayorsPermit']) {
      await rowClick(type,'View private document');
      await waitFor(`!!document.querySelector('[data-testid="shop-document-${type}"] img')`);
      await rowClick(type,'Verify document');
      await waitFor(`document.querySelector('[data-testid="shop-document-${type}"]').innerText.includes('Verified')`);
    }
    await waitFor('document.body.innerText.includes("Required documents verified. The admin can approve shop access")');
    await clickText('Approve Shop');
    await waitFor('!document.body.innerText.includes("Shop verification documents")');
    assert.equal(shops[0].approvalStatus,'Approved'); assert.ok(reviews.at(-1).expectedVersion > 1);
    console.log('PASS shop owner uploads, SEC alternative, private previews, required admin verification, correction/replacement, final approval and 320/390/1440 layouts');
    return;
  }
  if (callTest) {
    deliveryJobs[1].order.shop.phone = '09987654321';
    for (const width of [320, 390, 1440]) {
      await visit('/rider/jobs', width, 'Rider dashboard');
      await clickText('Call');
      await waitFor('document.body.innerText.includes("Call contact")');
      assert.equal(await evaluate(`document.querySelector('[aria-label="Contact phone number"]').textContent`), '09987654321');
      assert.ok((await evaluate('document.body.innerText')).includes('Calling requires a phone app configured'));
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
      const shot = await command('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(artifacts, `call-contact-${width}.png`), Buffer.from(shot.data, 'base64'));
      await clickText('Copy number'); await waitFor('document.body.innerText.includes("Number copied")');
      assert.equal(await evaluate('window.copiedPhoneNumbers.at(-1)'), '09987654321');
      await waitFor('!document.body.innerText.includes("Call contact")');
      await evaluate(`Array.from(document.querySelectorAll('[role=button]')).filter(e=>e.innerText.trim()==='Call')[1].click()`);
      await waitFor('document.body.innerText.includes("Call contact")');
      assert.equal(await evaluate(`document.querySelector('[aria-label="Contact phone number"]').textContent`), '09123456789');
      await clickText('Copy number'); assert.equal(await evaluate('window.copiedPhoneNumbers.at(-1)'), '09123456789');
      await waitFor('!document.body.innerText.includes("Call contact")');
      await evaluate(`Array.from(document.querySelectorAll('[role=button]')).filter(e=>e.innerText.trim()==='Call')[1].click()`);
      await waitFor('document.body.innerText.includes("Call contact")');
      await evaluate(`navigator.clipboard.writeText=async()=>{throw new Error('Clipboard blocked')};document.execCommand=()=>false;`);
      await clickText('Copy number'); await waitFor('document.body.innerText.includes("Select the number above and copy it manually")');
      await clickText('Close contact');
    }
    console.log('PASS customer/shop Call dialog, correct numbers, copy/manual fallback and 320/390/1440 layouts; no real calls or system clipboard writes');
    return;
  }
  if (trackingTest) {
    deliveryJobs[0].status = 'Accepted'; deliveryJobs[0].order.status = 'PickupEnRoute'; deliveryJobs[1].status = 'Completed';
    await command('Browser.grantPermissions', { origin: 'http://127.0.0.1:4178', permissions: ['geolocation'] });
    await command('Emulation.setGeolocationOverride', { latitude: 13.62, longitude: 123.19, accuracy: 10 });
    await visit('/rider/jobs', 390, 'Start sharing location');
    await clickText('Start sharing location');
    await waitFor('document.body.innerText.includes("Sharing your position with active-job customers")');
    assert.ok(gpsWrites.some(body => body.sharing && body.latitude === 13.62));
    await evaluate(`Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));`);
    await waitFor('document.body.innerText.includes("Location sharing is paused")');
    await pause(400); assert.ok(gpsWrites.some(body => body.sharing === false));
    await evaluate(`Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));`);
    await waitFor('document.body.innerText.includes("Sharing your position with active-job customers")');
    await clickText('Stop sharing location'); await waitFor('document.body.innerText.includes("Location sharing is off")');
    await pause(400); assert.equal(gpsLocation, null);
    await command('Browser.setPermission', { permission: { name: 'geolocation' }, setting: 'denied', origin: 'http://127.0.0.1:4178' });
    const writesBeforeDenial = gpsWrites.length;
    await clickText('Start sharing location');
    await waitFor('document.body.innerText.includes("Allow location access to share your position")');
    assert.equal(gpsWrites.length, writesBeforeDenial, 'Denied GPS permission does not publish a location');
    user.isRider = false; user.isShopOwner = false;
    trackingPhase = 'OutForDelivery';
    orders[0].workflowStatus = trackingPhase;
    const mapFrame = 'document.querySelector(\'[data-testid="customer-rider-map"] iframe[title="Rider location map"]\')';
    const mapWindow = `${mapFrame}?.contentWindow`;
    const riderPin = `${mapWindow}?.markers?.rider`;
    gpsLocation = null;
    await visit('/order/tracking/42', 390, 'Waiting for live location');
    await waitFor(`!!${mapWindow}?.markers?.customer && !!${mapWindow}?.markers?.shop`);
    assert.equal(await evaluate(`!!${riderPin}`), false, 'Saved pins are visible while the rider location is pending');
    assert.ok(await evaluate(`/styles\\/v1\\/mapbox\\/streets-v12\\/tiles/.test(${mapFrame}.contentDocument.getElementById("map").dataset.tiles)`), 'Customer tracking loads Mapbox Streets tiles');
    for (const width of [320, 390, 1440]) {
      gpsLocation = { latitude: 13.62, longitude: 123.19, accuracy: 10, capturedAt: new Date().toISOString(), receivedAt: new Date().toISOString() };
      await visit('/order/tracking/42', width, 'Rider on the way', `rider-tracking-${width}`);
      await waitFor(`${riderPin}?.getLatLng().lat === 13.62`);
    }
    gpsLocation = { ...gpsLocation, latitude: 13.625, capturedAt: new Date().toISOString() };
    await waitFor(`${riderPin}?.getLatLng().lat === 13.625`);
    trackingReadFailure = true;
    await waitFor('document.body.innerText.includes("Last known rider location")');
    assert.equal(await evaluate(`${riderPin}?.getLatLng().lat`), 13.625, 'The map retains the last position if polling fails');
    trackingReadFailure = false;
    await waitFor('document.body.innerText.includes("Rider on the way")');
    gpsLocation.capturedAt = new Date(Date.now() - 60000).toISOString();
    await waitFor('document.body.innerText.includes("Last known rider location")');
    assert.ok((await evaluate('document.body.innerText')).includes('ETA unavailable'));
    gpsLocation = null;
    await waitFor('document.body.innerText.includes("Waiting for live location")');
    await waitFor(`!!${mapWindow}?.markers?.shop && !${riderPin}`);
    console.log('PASS rider GPS sharing and customer Mapbox tiles, saved pins, live movement, stale GPS and responsive layouts');
    return;
  }
  if (bookingTest) {
    user.isRider = false; user.isShopOwner = true;
    delete orders[0].workflowStatus;
    for (const width of [320,1440]) {
      await visit('/shop/transactions/shop-transaction?id=42',width,'Accept order');
      assert.ok(!(await evaluate('document.body.innerText')).includes('Acceptance explanation'));
      const positions = await evaluate(`['Decline','Accept order'].map(label=>document.querySelector('[aria-label="'+label+'"]').getBoundingClientRect().y)`);
      assert.equal(positions[0],positions[1]);
      await clickText('Decline');
      await waitFor('!!document.querySelector("[data-testid=decline-order-modal]")');
      await clickText('Keep order');
      await waitFor('!document.querySelector("[data-testid=decline-order-modal]")');
    }
    user.isRider = false; user.isShopOwner = true; orders[0].workflowStatus = 'BookingPending';
    for (const width of [320, 1440]) {
      bookingState = 'BookingPending'; bookingVersion = 0;
      await visit('/shop/customers/orders/42', width, 'Accept order');
      const before = bookingWrites.length;
      const orderPath = await evaluate('location.pathname');
      assert.ok(!(await evaluate('document.body.innerText')).includes('Acceptance explanation'));
      const buttons = await evaluate(`['Decline','Accept order'].map(label=>{const r=document.querySelector('[aria-label="'+label+'"]').getBoundingClientRect();return {x:r.x,y:r.y};})`);
      assert.equal(buttons[0].y,buttons[1].y,'Decline and Accept share a row');
      await clickText('Decline');
      await waitFor('!!document.querySelector("[data-testid=decline-order-modal]")');
      assert.ok(await evaluate('document.querySelector("[data-testid=decline-order-modal]").getBoundingClientRect().width<=480'));
      assert.equal(await evaluate('location.pathname'),orderPath,'Declining stays over the order');
      await clickText('Keep order');
      await waitFor('!document.querySelector("[data-testid=decline-order-modal]")');
      assert.equal(bookingWrites.length,before,'Dismissing decline does not change the order');
      await clickText('Accept order'); await clickText('Continue');
      await waitFor('document.body.innerText.includes("Pickup Queued") && !document.body.innerText.includes("Accept order")');
      assert.equal(bookingWrites.length, before + 1);
      await clickText('Add a note');
      assert.equal(await evaluate(`document.querySelector('[aria-label="Notes / issue details"]').value`), '', 'Successful confirmation clears the explanation');
    }
    bookingState = 'BookingPending'; bookingVersion = 0; bookingConflict = true;
    await visit('/shop/customers/orders/42', 390, 'Accept order');
    await clickText('Accept order'); await clickText('Continue');
    await waitFor('document.body.innerText.includes("Order changed. Refresh and try again.")');
    await clickText('Accept order'); await clickText('Continue');
    await waitFor('document.body.innerText.includes("Pickup Queued")');
    bookingState = 'BookingPending'; bookingVersion = 0;
    await visit('/shop/customers/orders/42',1440,'Accept order');
    await clickText('Decline'); await clickText('Too busy'); await clickText('Decline order');
    await waitFor('document.body.innerText.includes("Order cancelled")&&!document.querySelector("[data-testid=decline-order-modal]")');
    assert.equal(bookingWrites.at(-1).note,'Too busy');
    console.log('PASS acceptance without explanation, adjacent actions, responsive decline modal, cancellation and refreshed conflict retry');
    return;
  }
  if (riderAlertsTest) {
    user.isRider=true; user.isAdmin=false; user.isShopOwner=false;
    await visit('/rider',390,'2 jobs');
    await evaluate('localStorage.removeItem("labaride-rider-seen-jobs")');
    for (const width of [390,1440]) {
      publicBoardJobs.splice(2); boardOnline=true;
      await visit('/rider',width,'2 jobs');
      await waitFor('document.querySelector("[data-testid=rider-available-tab]")?.innerText.includes("2")');
      if (width===390) {
        await waitFor('document.body.innerText.includes("2 new jobs available")');
        await clickText('Dismiss notification');
        await waitFor('!document.querySelector("[data-testid=toast-info]")');
      } else assert.equal(await evaluate('!!document.querySelector("[data-testid=toast-info]")'),false,'Announced jobs do not repeat after reload');
      publicBoardJobs.push({...publicBoardJobs[0],id:90});
      await clickText('Refresh jobs');
      if(width===390) await waitFor('document.body.innerText.includes("New job available")');
      await waitFor('document.querySelector("[data-testid=rider-available-tab]")?.innerText.includes("3")');
      if(width===390) { await clickText('Dismiss notification'); await waitFor('!document.querySelector("[data-testid=toast-info]")'); }
      await clickText('Refresh jobs'); await pause(400);
      assert.equal(await evaluate('!!document.querySelector("[data-testid=toast-info]")'),false,'Refresh does not repeat alerts');
      for(let index=0;index<8;index++) publicBoardJobs.push({...publicBoardJobs[0],id:100+index});
      await clickText('Refresh jobs');
      await waitFor('document.querySelector("[data-testid=rider-available-tab]")?.innerText.includes("9+")');
      if(width===390) { await waitFor('document.body.innerText.includes("8 new jobs available")'); await clickText('View jobs'); }
      await waitFor('location.pathname==="/rider"');
      publicBoardJobs.splice(2); await clickText('Refresh jobs');
      await waitFor('document.querySelector("[data-testid=rider-available-tab]")?.innerText.includes("2")');
    }
    assert.deepEqual(errors,[]);
    assert.ok(await evaluate('!!document.querySelector("[data-testid=new-job-badge-42]")'));
    await clickText('View pickup job #42');
    await waitFor('!!document.querySelector("[data-testid=rider-dashboard-panel]")');
    assert.equal(await evaluate('!!document.querySelector("[data-testid=new-job-badge-42]")'),false);
    await waitFor('document.querySelector("[data-testid=rider-available-badge]")?.innerText==="1"');
    await clickText('Close Pickup · Order #42');
    await waitFor('!document.querySelector("[data-testid=rider-dashboard-panel]")');
    await clickText('View delivery job #43');
    await waitFor('!!document.querySelector("[data-testid=rider-dashboard-panel]")');
    await waitFor('!document.querySelector("[data-testid=rider-available-badge]")');
    await clickText('Close Delivery · Order #43');
    await waitFor('!document.querySelector("[data-testid=rider-dashboard-panel]")');
    await pause(300);
    await visit('/rider',390,'2 jobs');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=new-job-badge-]").length'),0,'Viewed cards remain read after reload');
    assert.ok(!(await evaluate('document.querySelector("[data-testid=rider-available-tab]").innerText')).includes('2'),'Available Jobs badge clears after viewing every job');
    console.log('PASS rider new-job toasts, read state, persistent card badges, unseen Dashboard count and 9+ cap');
    return;
  }
  if (riderHeaderTest) {
    user.isRider = true; user.isShopOwner = false; user.isAdmin = false;
    if (riderDashboardTest) {
      for (const width of [320,390,1440]) {
        await visit('/rider',width,'Recent job activity',`rider-dashboard-${width}`);
        const activityCount = () => evaluate(`document.querySelectorAll('[data-testid^="rider-recent-job-"]').length`);
        assert.equal(await activityCount(),3);
        const weekHeight = await evaluate(`document.querySelector('[data-testid="rider-week-card"]').getBoundingClientRect().height`);
        if (width >= 1100) assert.equal(await evaluate(`document.querySelector('[data-testid="rider-recent-activity-card"]').getBoundingClientRect().height`),weekHeight,'Collapsed dashboard cards align on desktop');
        await clickText('Show all recent activity'); assert.equal(await activityCount(),6);
        await waitFor(`(()=>{const list=document.querySelector('[data-testid="rider-recent-activity-list"]'),rows=[...list.querySelectorAll('[data-testid^="rider-recent-job-"]')],box=list.getBoundingClientRect();return rows[4].getBoundingClientRect().bottom<=box.bottom+1 && rows[5].getBoundingClientRect().top>=box.bottom;})()`);
        const expandedWeekHeight = await evaluate(`document.querySelector('[data-testid="rider-week-card"]').getBoundingClientRect().height`);
        assert.equal(expandedWeekHeight,weekHeight,'Weekly chart keeps its natural height in both activity modes');
        assert.ok(await evaluate(`(()=>{const list=document.querySelector('[data-testid="rider-recent-activity-list"]');return list.scrollHeight>list.clientHeight;})()`),'Additional activity stays in a scrollable viewport');
        await evaluate(`(()=>{const list=document.querySelector('[data-testid="rider-recent-activity-list"]');list.scrollTop=list.scrollHeight;})()`);
        await waitFor(`(()=>{const list=document.querySelector('[data-testid="rider-recent-activity-list"]'),last=list.querySelector('[data-testid="rider-recent-job-6"]');return last.getBoundingClientRect().bottom<=list.getBoundingClientRect().bottom+1;})()`);
        await clickText('Show less recent activity'); assert.equal(await activityCount(),3);
        if (width >= 1100) await waitFor(`document.querySelector('[data-testid="rider-week-card"]').getBoundingClientRect().height===document.querySelector('[data-testid="rider-recent-activity-card"]').getBoundingClientRect().height`);
        const layout = await evaluate(`(()=>{const buttons=[...document.querySelectorAll('[data-testid="rider-dashboard-actions"] [role=button]')].map(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,top:r.top};});const stats=[...document.querySelector('[data-testid="rider-week-summary"]').children].map(e=>({text:e.innerText,top:e.getBoundingClientRect().top}));return {buttons,stats};})()`);
        assert.equal(layout.buttons.length,2);
        assert.equal(layout.buttons[0].width,layout.buttons[1].width);
        assert.equal(layout.buttons[0].height,layout.buttons[1].height);
        assert.ok(layout.buttons[0].height>=48);
        if(width<600) assert.equal(layout.buttons[0].left,layout.buttons[1].left);
        else assert.equal(layout.buttons[0].top,layout.buttons[1].top);
        assert.equal(layout.stats.length,3); assert.ok(layout.stats.every(s=>s.top===layout.stats[0].top));
        assert.ok(layout.stats[1].text.includes('0.4')); assert.ok(layout.stats[2].text.includes('6.7'));
        await clickText('Browse order requests'); await waitFor(`location.pathname==='/rider/available'`);
        await visit('/rider',width,'Recent job activity');
        await clickText('Open my deliveries'); await waitFor(`location.pathname==='/rider/jobs'`);
      }
      console.log('PASS rider dashboard: three recent jobs, expand/collapse, summary columns and aligned navigation buttons');
      return;
    }
    const routes = [
      ['/rider/available','Order requests'], ['/rider/history','History'], ['/rider/jobs','My deliveries'], ['/rider/profile','Your rider profile'], ['/rider/notifications','Notifications'],
    ];
    for (const width of [1024,1440,1920]) {
      for (const [route,title] of routes) {
        await visit(route,width,title,`rider-header-${route.split('/').pop()}-${width}`);
        const header = await evaluate(`(()=>{const h=document.querySelector('[data-testid="rider-header"]'),s=getComputedStyle(h),inner=h.firstElementChild;return {height:h.getBoundingClientRect().height,background:s.backgroundColor,border:s.borderBottomWidth,padding:getComputedStyle(inner).paddingLeft,title:h.querySelector('[role=heading]').innerText,font:getComputedStyle(h.querySelector('[role=heading]')).fontSize,greeting:h.innerText.includes('Hello,'),buttons:[...h.querySelectorAll('[role=button]')].map(b=>({w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))};})()`);
        assert.equal(header.height,115); assert.equal(header.background,'rgb(246, 247, 252)'); assert.equal(header.border,'0px'); assert.equal(header.padding,'32px');
        const subtitle = await evaluate(`(()=>{const h=document.querySelector('[data-testid="rider-header"]'),s=h.querySelector('[data-testid="rider-header-subtitle"]');return s?{text:s.innerText,inside:s.getBoundingClientRect().bottom<=h.getBoundingClientRect().bottom}:null;})()`);
        {
          const expected = route.endsWith('available') ? 'Find your next trip.' : route.endsWith('notifications') ? 'Your latest trip updates.' : route.endsWith('profile') ? 'Your details and documents.' : route.endsWith('history') ? 'Your past trips.' : 'Your active trips.';
          assert.equal(subtitle.text,expected); assert.ok(subtitle.inside);
          assert.equal(await evaluate(`document.body.innerText.split(${JSON.stringify(expected)}).length-1`),1);
        }
        assert.equal(header.title,title); assert.equal(header.font,'32px'); assert.equal(header.greeting,false);
        assert.deepEqual(header.buttons,[{w:48,h:48},{w:48,h:48}]);
        assert.equal(await evaluate(`document.body.innerText.includes('RIDER ACCOUNT / SETTINGS')`),false);
        assert.equal(await evaluate(`Array.from(document.querySelectorAll('div,[role=heading]')).filter(e=>e.children.length===0&&e.innerText===${JSON.stringify(title)}&&!e.closest('[role=tab]')&&!e.closest('[role=button]')).length`),1,'Page title appears once');
        if (route.endsWith('available')) {
          assert.ok(await evaluate(`!!document.querySelector('[data-testid="rider-request-summary"] [aria-label="Refresh jobs"]')`));
          assert.ok(await evaluate(`!!document.querySelector('[data-testid="rider-request-summary"] [aria-label="Open rider tools"]')`));
          assert.equal(await evaluate(`document.querySelector('[data-testid="rider-location-chip"]').getAttribute('role')`),null);
          await clickText('Refresh jobs');
          await clickText('Open rider tools'); await waitFor(`!!document.querySelector('[data-testid="rider-dashboard-panel"]')`);
          await clickText('Close Rider tools'); await waitFor(`!document.querySelector('[data-testid="rider-dashboard-panel"]')`);
        }
        await clickText('Your rider profile'); await waitFor(`!!document.querySelector('[data-testid="rider-account-menu"]')`);
        await clickText('View profile'); await waitFor(`location.pathname==='/rider/profile'`);
        await clickText('Rider notifications'); await clickText('Check all notifications'); await waitFor(`location.pathname==='/rider/notifications'`);
      }
      await visit('/rider',width,'Your rider performance');
      assert.ok(await evaluate(`document.querySelector('[data-testid="rider-header"]').innerText.includes('Hello,')`));
      assert.ok(await evaluate(`!!document.querySelector('[aria-label^="Your saved address:"]')`));
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-testid="rider-header"]')).backgroundColor`),'rgb(246, 247, 252)');
    }
    for (const width of [320,390,768]) {
      for (const [route,title] of routes) {
        await visit(route,width,title,`rider-header-${route.split('/').pop()}-${width}`);
        const mobileHeader = await evaluate(`(()=>{const h=document.querySelector('[data-testid="rider-header"]'),t=h.querySelector('[role=heading]'),s=h.querySelector('[data-testid="rider-header-subtitle"]'),buttons=[...h.querySelectorAll('[role=button]')];return {title:t.innerText,greeting:h.innerText.includes('Hello,'),background:getComputedStyle(h).backgroundColor,noOverlap:t.getBoundingClientRect().right<=buttons[0].getBoundingClientRect().left,buttons:buttons.map(b=>({w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height})),subtitle:s?{inside:s.getBoundingClientRect().bottom<=h.getBoundingClientRect().bottom,fullWidth:s.getBoundingClientRect().width===h.firstElementChild.clientWidth-parseFloat(getComputedStyle(h.firstElementChild).paddingLeft)*2}:null};})()`);
        assert.equal(mobileHeader.title,title); assert.equal(mobileHeader.greeting,false);
        assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-testid="rider-header"] [role=heading]')).fontSize`),width>=768?'32px':'25px');
        assert.equal(mobileHeader.background,'rgb(246, 247, 252)'); assert.ok(mobileHeader.noOverlap);
        assert.deepEqual(mobileHeader.buttons,[{w:44,h:44},{w:44,h:44}]);
        assert.ok(await evaluate(`(()=>{const h=document.querySelector('[data-testid="rider-header"]').getBoundingClientRect();return [...document.querySelectorAll('[data-testid="rider-header"] [role=button]')].every(b=>{const r=b.getBoundingClientRect();return r.left>=h.left&&r.right<=h.right&&r.top>=h.top&&r.bottom<=h.bottom;});})()`),'Header actions stay visible within the header');
        assert.ok(mobileHeader.subtitle.inside);
        assert.ok(await evaluate(`(()=>{const h=document.querySelector('[data-testid="rider-header"]'),s=h.querySelector('[data-testid="rider-header-subtitle"]').getBoundingClientRect(),t=h.querySelector('[role=heading]').getBoundingClientRect(),b=h.querySelector('[role=button]').getBoundingClientRect();return s.right<=b.left && Math.abs(s.top-t.bottom-6)<1;})()`),'Subtitle stays below its title with a compact gap and clear of the buttons');
        assert.equal(await evaluate(`document.body.innerText.includes('RIDER ACCOUNT / SETTINGS')`),false);
        if (route.endsWith('available')) {
          assert.ok(await evaluate(`!!document.querySelector('[data-testid="rider-location-chip"]')`));
          assert.ok(await evaluate(`!!document.querySelector('[data-testid="rider-request-summary"] [aria-label="Refresh jobs"]')`));
          await clickText('Open rider tools'); await waitFor(`!!document.querySelector('[data-testid="rider-dashboard-panel"]')`);
          await clickText('Close Rider tools'); await waitFor(`!document.querySelector('[data-testid="rider-dashboard-panel"]')`);
        }
        await clickText('Your rider profile'); await waitFor(`location.pathname==='/rider/profile'`);
        await clickText('Rider notifications'); await clickText('Check all notifications'); await waitFor(`location.pathname==='/rider/notifications'`);
      }
      await visit('/rider',width,'Your rider performance');
      assert.ok(await evaluate(`document.querySelector('[data-testid="rider-header"]').innerText.includes('Hello,')`));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS responsive rider headers: desktop height, mobile wrapping, navigation, request controls and Dashboard greetings');
    return;
  }
  if (pullTest) {
    const panelRest = '(()=>{const p=document.querySelector("[data-testid=rider-dashboard-panel]");if(!p)return false;const m=new DOMMatrix(getComputedStyle(p).transform);return Math.abs(m.m41)<0.1&&Math.abs(m.m42)<0.1})()';
    const panelClosed = '!document.querySelector("[data-testid=rider-dashboard-panel]")';
    await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    boardOnline=false; boardHasPosition=false;
    await command('Browser.setPermission',{permission:{name:'geolocation'},setting:'denied',origin:'http://127.0.0.1:4178'});
    await visit('/rider',390,'Go online to receive jobs','rider-offline-go-online-phone');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=available-job-]").length'),0);
    await clickText('Open rider tools');
    await waitFor(panelRest);
    await clickText('Update dispatch position');
    await waitFor('document.body.innerText.includes("Location access is off")');
    assert.equal(boardOnline,false,'Location permission never changes availability');
    await clickText('Close Rider tools');
    await waitFor(panelClosed);
    await clickText('Go online');
    await waitFor('document.body.innerText.includes("You are online")&&!!document.querySelector("[data-testid=available-job-42]")');
    assert.equal(boardHasPosition,false);
    assert.ok(await evaluate('document.body.innerText.includes("Distance unavailable")'),'Jobs appear without location permission or a position');
    boardHasPosition=true;
    for (const width of [320, 390, 768, 1440]) {
      await visit('/rider', width, '2 jobs', `pull-job-board-${width}`);
      const text = await evaluate('document.body.innerText');
      assert.ok(!text.includes('Private Claimed Customer') && !text.includes('123 Private Customer Street'));
      await clickText('Pickup');
      assert.equal(await evaluate('!!document.querySelector("[data-testid=available-job-43]")'),false);
      await clickText('All'); await clickText('Filter and sort jobs');
      await waitFor('!!document.querySelector("[data-testid=rider-dashboard-panel]")');
      await waitFor(panelRest);
      const bounds=await evaluate('(()=>{const r=document.querySelector("[data-testid=rider-dashboard-panel]").getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}})()');
      assert.ok(bounds.left>=-1&&bounds.right<=width+1&&bounds.top>=-1&&bounds.bottom<=(width<768?845:1001),'Filter panel fits viewport: '+JSON.stringify(bounds));
      await clickText('Nearest first');
      if(width===390) {
        await pause(250);
        const shot=await command('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(artifacts,'rider-filters-sheet-phone.png'),Buffer.from(shot.data,'base64'));
      }
      await clickText('Show 2 jobs');
      assert.equal(await evaluate('document.querySelector("[data-testid^=available-job-]").getAttribute("data-testid")'), 'available-job-42');
      assert.ok(await evaluate('document.querySelector("[data-testid=available-job-42]").getBoundingClientRect().height<260'),'Dashboard job cards are compact');
      if(width===390) {
        const motion=await evaluate(`new Promise((resolve,reject)=>{let first=null;const until=performance.now()+2000;document.querySelector('[aria-label="View pickup job #42"]').click();function sample(){const p=document.querySelector('[data-testid=rider-dashboard-panel]');if(p){const y=new DOMMatrix(getComputedStyle(p).transform).m42;if(y>1&&first===null)first=y;if(first!==null&&Math.abs(y)<0.1){resolve({first,last:y});return;}}if(performance.now()>until){reject(new Error('Sheet did not slide up'));return;}requestAnimationFrame(sample);}requestAnimationFrame(sample);})`);
        assert.ok(motion.first>motion.last,'Mobile sheet translates upward into place');
      } else await clickText('View pickup job #42');
      await waitFor('!!document.querySelector("[data-testid=rider-dashboard-panel]")');
      await waitFor(panelRest);
      await waitFor('!!document.querySelector("[data-testid=job-route-summary]")');
      await waitFor(`document.querySelector('iframe[title="Job route map"]')?.contentWindow.line!==null&&document.querySelector('iframe[title="Job route map"]')?.contentWindow.latest?.coordinates.length===3`);
      assert.ok(await evaluate('document.querySelector("[data-testid=rider-dashboard-panel]").innerText.includes("Customer → laundry shop")'));
      assert.ok(await evaluate('document.querySelector("[data-testid=rider-dashboard-panel]").innerText.includes("Booked")'),'Details retain booking information');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid=rider-panel-footer] [aria-label="Claim pickup job #42 from details"]')`));
      await pause(250);
      const detailShot=await command('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(artifacts,`rider-job-details-${width}.png`),Buffer.from(detailShot.data,'base64'));
      await clickText('Close Pickup · Order #42');
      await waitFor(panelClosed);
      if(width===390) {
        await clickText('Filter and sort jobs');
        await waitFor('document.activeElement?.getAttribute("aria-label")==="Close Filter jobs"');
        await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await waitFor('!document.querySelector("[data-testid=rider-dashboard-panel]")');
      }
    }
    await clickText('Open rider tools');
    await waitFor(panelRest);
    const drawer=await evaluate('(()=>{const r=document.querySelector("[data-testid=rider-dashboard-panel]").getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height}})()');
    assert.ok(Math.abs(drawer.right-1440)<0.5); assert.equal(drawer.width,400); assert.equal(drawer.height,1000);
    await pause(250);
    const drawerShot=await command('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(artifacts,'rider-tools-drawer-desktop.png'),Buffer.from(drawerShot.data,'base64'));
    await clickText('Sign Out'); await waitFor('!!document.querySelector("[data-testid=app-dialog]")'); await clickText('Cancel');
    await waitFor('!document.querySelector("[data-testid=app-dialog]")');
    missingRoutePin=true;
    const beforeMissing=roadRouteRequests.length;
    await clickText('View pickup job #42'); await waitFor('document.body.innerText.includes("Route unavailable:")');
    assert.equal(roadRouteRequests.length,beforeMissing,'Missing pins do not invent a road route');
    await clickText('Close Pickup · Order #42'); await waitFor(panelClosed);
    missingRoutePin=false; roadRouteFailure=true;
    await clickText('View pickup job #42'); await waitFor('document.body.innerText.includes("Only saved pins are shown")');
    await waitFor(`document.querySelector('iframe[title="Job route map"]')?.contentWindow.latest?.coordinates.length===0`);
    roadRouteFailure=false; await clickText('Retry road route'); await waitFor('!!document.querySelector("[data-testid=job-route-summary]")');
    await clickText('Close Pickup · Order #42'); await waitFor(panelClosed);
    assert.deepEqual(roadRouteRequests[0],[[123.19,13.62],[123.2,13.63]],'Pickup road route runs customer to shop');
    await clickText('Claim pickup job #42'); await clickText('Cancel'); assert.equal(publicClaimWrites.length, 0);
    await clickText('View pickup job #42'); await clickText('Claim pickup job #42 from details'); await clickText('Claim job');
    await waitFor('location.pathname === "/rider/jobs" && document.body.innerText.includes("Start pickup trip")');
    assert.equal(publicClaimWrites.length, 1);
    assert.ok((await evaluate('document.body.innerText')).includes('Private Claimed Customer'));
    assert.ok(!(await evaluate('document.body.innerText')).includes('Accept job'), 'Claimed jobs do not require a second acceptance');
    claimConflict = true;
    await visit('/rider', 390, '1 job');
    await clickText('View delivery job #43'); await waitFor('!!document.querySelector("[data-testid=job-route-summary]")');
    assert.ok(await evaluate('document.querySelector("[data-testid=rider-dashboard-panel]").innerText.includes("Laundry shop → customer")'));
    assert.deepEqual(roadRouteRequests.at(-1),[[123.2,13.63],[123.21,13.64]],'Delivery road route runs shop to return address');
    await clickText('Close Delivery · Order #43'); await waitFor(panelClosed);
    await clickText('Claim delivery job #43'); await clickText('Claim job');
    await waitFor('document.body.innerText.includes("This job was claimed or changed") && !document.querySelector("[data-testid=available-job-43]")');
    publicBoardJobs.forEach(job => { job.claimed = false; }); boardWorkload = 3;
    await visit('/rider', 320, 'Your job slots are full');
    assert.equal(await evaluate(`document.querySelector('[aria-label="Claim pickup job #42"]').getAttribute('aria-disabled')`), 'true');
    boardOnline = false;
    await visit('/rider', 390, 'You are offline');
    assert.equal(await evaluate('!!document.querySelector("[data-testid^=available-job-]")'),false);
    await clickText('Go online');
    await waitFor('document.body.innerText.includes("You are online")');
    assert.equal(boardOnline, true);
    await clickText('Go offline');
    await waitFor('document.body.innerText.includes("Go online to receive jobs")&&!document.querySelector("[data-testid^=available-job-]")');
    assert.equal(boardOnline,false);
    await clickText('Go online');
    await waitFor('document.body.innerText.includes("You are online")');
    publicBoardJobs.forEach(job => { job.claimed = true; }); boardWorkload = 0;
    await visit('/rider', 390, 'No available jobs right now');
    console.log('PASS pull board mobile/desktop privacy, filters, sorting, cancel, immediate claim, conflict refresh, capacity, online toggle and empty state');
    return;
  }
  if (responseTest) {
    await visit('/rider/jobs', 390, 'Accept job');
    await clickText('Accept job');
    await evaluate(`(()=>{const e=Array.from(document.querySelectorAll('[role=button]')).find(e=>e.innerText.trim()==='Confirm');e.click();e.click();})()`);
    await waitFor('document.body.innerText.includes("Start pickup trip") && !document.body.innerText.includes("Accept assignment")');
    assert.equal(assignmentResponses.length, 1, 'Repeated Confirm clicks send one response');
    deliveryJobs[0].status = 'Offered'; deliveryJobs[0].order.status = 'PickupAssigned';
    expireAssignmentResponse = true;
    await visit('/rider/jobs', 1440, 'Accept job');
    await clickText('Accept job'); await clickText('Confirm');
    await waitFor('document.body.innerText.includes("This offer expired") && !document.body.innerText.includes("Accept assignment")');
    assert.equal(assignmentResponses.length, 2);
    assert.ok(!(await evaluate('document.body.innerText')).includes('Accept job'), 'Outdated offer is removed after a conflict');
    console.log('PASS assignment double-submit protection, conflict feedback, automatic refresh and closing stale offer dialogs');
    return;
  }
  if (weightTest) {
    user.isRider = false; user.isShopOwner = true;
    orders[0].workflowStatus = 'Folding';
    for (const width of [320, 390, 1440]) {
      await visit('/shop/customers/orders/42', width, 'Update weight & scale photo', `scale-photo-form-${width}`);
      await clickText('Update weight & scale photo');
      await clickText('Save weight, photo & final price');
      await waitFor('document.body.innerText.includes("Add a scale photo before updating")');
      const before = weightWrites.length;
      await clickText('Choose scale photo');
      await waitFor('!!document.querySelector("input[type=file]")');
      const { root: documentRoot } = await command('DOM.getDocument');
      const { nodeId } = await command('DOM.querySelector', { nodeId: documentRoot.nodeId, selector: 'input[type=file]' });
      await command('DOM.setFileInputFiles', { nodeId, files: [path.join(artifacts, 'upload-test.jpg')] });
      await waitFor('document.body.innerText.includes("Remove selected photo")');
      await evaluate(`(()=>{for(const [label,value] of [['Measured weight (kg)','7.5'],['Weight explanation','Weighed without the laundry basket.']]){const e=document.querySelector('[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
      await clickText('Save weight, photo & final price'); await clickText('Cancel');
      assert.equal(weightWrites.length, before, 'Cancelling does not save weight or photo');
      await clickText('Save weight, photo & final price'); await clickText('Continue');
      await waitFor('document.body.innerText.includes("Measured weight & scale photos")');
      await clickText('Measured weight & scale photos');
      await waitFor('document.body.innerText.includes("Test Laundry Partner")');
      assert.equal(weightWrites.length, before + 1);
      assert.equal(weightWrites.at(-1).kilos, 7.5);
      user.isShopOwner = false;
      await visit('/order/tracking/42', width, 'Measured weight & scale photos', `scale-photo-customer-${width}`);
      await clickText('Measured weight & scale photos');
      await waitFor(`!!document.querySelector('[aria-label="Shop scale photo for 7.5 kilograms"]')`);
      assert.ok(!(await evaluate('document.body.innerText')).includes('Save weight, photo & final price'), 'Customer cannot edit measured weight');
      await clickText('Enlarge scale photo'); await waitFor('document.body.innerText.includes("Close scale photo")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
      await clickText('Close scale photo');
      user.isShopOwner = true;
    }
    user.isShopOwner = false; weightPhotoFailure = true;
    await visit('/order/tracking/42', 390, 'Measured weight & scale photos');
    await clickText('Measured weight & scale photos');
    await waitFor('document.body.innerText.includes("Retry scale photo")');
    weightPhotoFailure = false; await clickText('Retry scale photo');
    await waitFor(`!!document.querySelector('[aria-label="Shop scale photo for 7.5 kilograms"]')`);
    console.log('PASS scale photo required, preview, cancel, save, customer privacy, history, enlarge, retry and mobile/desktop layout');
    return;
  }
  if (deliveryTest) {
    for (const width of [320,390,768,1440]) {
      await visit('/rider/jobs',width,'Rider dashboard',`rider-jobs-${width}`);
      assert.ok((await evaluate('document.body.innerText')).includes('Accept job'));
      await clickText('Confirm delivery'); await waitFor('document.body.innerText.includes("Confirm delivery")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
      await clickText('Cancel');
      await visit('/rider/history',width,'History');
    }
    await visit('/rider/notifications',390,'No notifications yet');
    user.isAdmin=true;user.isRider=false;
    for (const width of [390,1440]) await visit('/admin/operations',width,'Delivery Operations',`delivery-operations-${width}`);
    user.isAdmin=false;user.isShopOwner=false;orders[0].workflowStatus='Folding';
    for (const width of [390,1440]) await visit('/order/tracking/42',width,'Step 3 of 5',`delivery-customer-${width}`);
    user.isShopOwner=true;
    for (const width of [390,1440]) await visit('/shop/customers/orders/42',width,'Mark laundry ready',`delivery-partner-${width}`);
    for (const width of [320, 390, 1440]) {
      handoffFixture = { kind: 'pickup', arrived: false, released: false };
      deliveryJobs[0].status = 'Accepted'; deliveryJobs[0].order.status = 'PickupEnRoute'; deliveryJobs[0].order.handoff = handoffFixture;
      user.isShopOwner = false; user.isRider = true;
      await visit('/rider/jobs',width,'Arrived at customer');
      await clickText('Arrived at customer'); await clickText('Confirm');
      await waitFor('document.body.innerText.includes("Waiting for the customer to confirm")');
      assert.equal(await evaluate('Array.from(document.querySelectorAll("[role=button]")).find(button => button.innerText.trim() === "Confirm laundry received").getAttribute("aria-disabled")'), 'true');
      user.isRider = false;
      await visit('/order/tracking/42',width,'I handed over the laundry');
      await clickText('I handed over the laundry'); await clickText('Continue');
      await waitFor('document.body.innerText.includes("Waiting for the rider to finish this step")');
      user.isRider = true;
      await visit('/rider/jobs',width,'Handover confirmed. Finish this step');
      await clickText('Confirm laundry received'); await clickText('Confirm');
      await waitFor('document.body.innerText.includes("Arrived at laundry shop")');
      assert.equal(deliveryJobs[0].order.status, 'LaundryPickedUp');
    }
    console.log('PASS rider mobile/desktop jobs, proof dialog, history, notifications and admin dispatch layouts');
    return;
  }
  if (logoutTest) {
    const visible = '!!document.querySelector("[data-testid=app-dialog]")';
    const closed = '!document.querySelector("[data-testid=app-dialog]")';
    async function openLogout(label='Logout') {
      await evaluate(`(()=>{const e=Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText.trim()===${JSON.stringify(label)});e.focus();e.click();})()`);
      await waitFor(visible);await waitFor('document.activeElement?.getAttribute("aria-label")==="Cancel"');
      await waitFor('Number(getComputedStyle(document.querySelector("[data-testid=app-dialog]").parentElement).opacity)>.99');
      assert.ok((await evaluate('document.querySelector("[data-testid=app-dialog]").innerText')).includes('Are you sure you want to log out?'));
      const blur=await evaluate('getComputedStyle(document.querySelector("[data-testid=dialog-backdrop-blur]")).backdropFilter');
      assert.ok(blur.includes('blur('),'Backdrop actually applies blur');
    }
    for(const width of [320,390,768,1440]) {
      await visit('/profile',width,'Settings');
      const before=await evaluate('({path:location.href,token:sessionStorage.getItem("auth_token"),user:sessionStorage.getItem("auth_user"),history:history.length})');
      await openLogout();
      assert.equal(await evaluate('location.href'),before.path,'Opening logout keeps the same page');
      const bounds=await evaluate('(()=>{const r=document.querySelector("[data-testid=app-dialog]").getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};})()');
      assert.ok(bounds.left>=0&&bounds.right<=width&&bounds.top>=0,'Modal fits viewport');
      if(width===390||width===1440){const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,`logout-modal-${width}.png`),Buffer.from(shot.data,'base64'));}
      await clickText('Cancel');await waitFor(closed);
      assert.deepEqual(await evaluate('({path:location.href,token:sessionStorage.getItem("auth_token"),user:sessionStorage.getItem("auth_user"),history:history.length})'),before,'Cancel preserves page, credentials and history');
    }
    await openLogout();for(let i=0;i<8;i++){await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});}
    assert.ok(await evaluate('document.querySelector("[data-testid=app-dialog]").contains(document.activeElement)'),'Focus remains trapped');
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await waitFor(closed);
    await waitFor('document.activeElement?.getAttribute("aria-label")==="Logout"');
    assert.equal(await evaluate('location.pathname'),'/profile');
    await openLogout();await evaluate(`document.querySelector('[aria-label="Dismiss dialog"]').click()`);await waitFor(closed);
    await evaluate(`window.originalRemoveItem=Storage.prototype.removeItem;Storage.prototype.removeItem=function(key){if(key==='auth_user')throw new Error('Simulated storage failure');return window.originalRemoveItem.call(this,key);};`);
    await openLogout();await clickText('Log Out');await waitFor('document.body.innerText.includes("We couldn\'t log you out")');
    assert.equal(await evaluate('location.pathname'),'/profile');assert.equal(await evaluate('sessionStorage.getItem("auth_token")'),'isolated-ui-test','Failed logout restores partially removed credentials');
    await evaluate('Storage.prototype.removeItem=window.originalRemoveItem');
    await evaluate(`(()=>{const e=document.querySelector('[data-testid=app-dialog] [aria-label="Log Out"]');e.click();e.click();})()`);
    await waitFor('location.pathname==="/login"');await waitFor(closed);
    assert.equal(await evaluate('sessionStorage.getItem("auth_token")'),null);assert.equal(await evaluate('sessionStorage.getItem("auth_user")'),null);
    await visit('/shop/profile',390,'Account Information');await openLogout();assert.equal(await evaluate('location.pathname'),'/shop/profile');await clickText('Cancel');await waitFor(closed);assert.equal(await evaluate('location.pathname'),'/shop/profile');
    user.isAdmin=true;await visit('/admin/applications',1440,'Shop application requests');await clickText('Approved');await openLogout('Sign Out');await clickText('Cancel');await waitFor(closed);
    const selectedTabs=await evaluate('Array.from(document.querySelectorAll("[role=tab]")).map(e=>({text:e.innerText.trim(),selected:e.getAttribute("aria-selected")}))');
    assert.ok(selectedTabs.some(tab=>tab.text==='Approved'&&tab.selected==='true'),'Admin filters remain selected after cancelling: '+JSON.stringify(selectedTabs));
    await openLogout('Sign Out');await clickText('Log Out');await waitFor('location.pathname==="/login"');await waitFor(closed);
    assert.equal(await evaluate('sessionStorage.getItem("auth_token")'),null);assert.deepEqual(nativeDialogs,[]);assert.deepEqual(errors,[]);
    console.log('PASS logout blur at four sizes; customer/shop/admin current-page cancellation, focus, Escape, backdrop, storage failure, retry and success-only redirect');
    return;
  }
  if (servicesTest) {
    const editor = '!!document.querySelector("[data-testid=service-editor]")';
    const closed = '!document.querySelector("[data-testid=service-editor]")';
    async function checkFit(noScroll = true) {
      const geometry = await evaluate(`(()=>{const card=document.querySelector('[data-testid=service-editor]'),body=document.querySelector('[data-testid=service-editor-body]'),footer=document.querySelector('[data-testid=service-editor-actions]');const c=card.getBoundingClientRect(),f=footer.getBoundingClientRect();return {top:c.top,bottom:c.bottom,right:c.right,footerBottom:f.bottom,scroll:body.scrollHeight-body.clientHeight};})()`);
      assert.ok(geometry.top >= 0 && geometry.bottom <= (await evaluate('innerHeight'))+1,'Dialog fits viewport: '+JSON.stringify(geometry));
      assert.ok(geometry.footerBottom <= geometry.bottom,'Footer remains inside dialog');
      assert.ok(geometry.right <= (await evaluate('innerWidth')),'Dialog fits width');
      if (noScroll) assert.ok(geometry.scroll <= 1,'No vertical scrolling with the keyboard closed: '+JSON.stringify(geometry));
    }
    for (const [width,height] of [[320,640],[390,844],[768,1000],[1440,1000]]) {
      await visit('/shop/services',width,'Full Service');
      await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      await clickText('Add Service'); await waitFor(editor); await checkFit(false);
      if (width===390) { const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,'service-editor-compact-phone.png'),Buffer.from(shot.data,'base64')); }
      await clickText('Price per kilogram');
      assert.equal(await evaluate(`!!document.querySelector('input[aria-label="Weight per load"]')`),false);
      await checkFit(false); await clickText('Fixed price per load'); await checkFit(false);
      await clickText('Close service editor'); await waitFor(closed);
    }
    await visit('/shop/services',390,'Full Service','service-color-cards');
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=service-accent-1]")).backgroundColor'),'rgb(50, 16, 120)');
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=service-accent-2]")).backgroundColor'),'rgb(208, 193, 232)');
    await clickText('Add Service'); await waitFor(editor);
    async function input(label,value) {
      await evaluate(`(()=>{const e=document.querySelector('input[aria-label="'+${JSON.stringify(label)}+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    }
    await input('Service Name','Compact Test'); await input('Weight per load','8'); await input('Price per load','255');
    assert.equal(await evaluate(`document.querySelector('input[aria-label="Washing time (optional)"]').getAttribute('aria-valuetext')`),'45 minutes');
    assert.equal(await evaluate(`document.querySelector('input[aria-label="Drying time (optional)"]').getAttribute('aria-valuetext')`),'60 minutes');
    assert.equal(await evaluate(`document.querySelector('[aria-label="Service color #D0C1E8"]').getAttribute('aria-disabled')`),'true');
    assert.equal(await evaluate(`document.querySelector('[aria-label="Service color #321078"]').getAttribute('aria-disabled')`),'true');
    for(const color of ['#7EA8BE','#28536B','#5C374C','#052F5F']) assert.ok(await evaluate(`!!document.querySelector('[aria-label="Service color ${color}"]')`));
    assert.equal(await evaluate(`!!document.querySelector('[aria-label="Service color #AA5042"]')`),false);
    await clickText('Service color #7EA8BE');
    await evaluate(`document.querySelector('[data-testid=service-editor-actions] [aria-label="Add Service"]').click()`);
    await waitFor(closed); await waitFor('!!document.querySelector("[data-testid=service-card-3]")');
    assert.deepEqual(serviceWrites[0].body,{serviceName:'Compact Test',price:255,packageKilos:8,washingMinutes:45,dryingMinutes:60,color:'#7EA8BE'});
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=service-accent-3]")).backgroundColor'),'rgb(126, 168, 190)');
    await evaluate('document.querySelector("[data-testid=service-card-3] [aria-label=Edit]").click()');
    await waitFor(editor); await checkFit(false);
    assert.equal(await evaluate(`document.querySelector('input[aria-label="Service Name"]').value`),'Compact Test');
    assert.notEqual(await evaluate(`document.querySelector('[aria-label="Service color #7EA8BE"]').getAttribute('aria-disabled')`),'true','Own color stays available while editing');
    await clickText('Price per kilogram'); await input('Price per kilogram','35'); await clickText('Service color #5C374C');
    await input('Washing time (optional)','0'); await input('Drying time (optional)','0');
    await clickText('Save Changes'); await waitFor(closed);
    assert.equal(serviceWrites.at(-1).body.packageKilos,null);
    assert.equal(serviceWrites.at(-1).body.washingMinutes,null);
    assert.equal(serviceWrites.at(-1).body.dryingMinutes,null);
    assert.equal(serviceWrites.at(-1).body.color,'#5C374C');
    await clickText('Add Price Range'); await waitFor(editor);
    assert.equal(await evaluate('document.querySelectorAll("[data-testid=service-editor] input[type=range]").length'),2);
    async function arrow(label,key,times) {
      await evaluate(`document.querySelector('input[aria-label="'+${JSON.stringify(label)}+'"]').focus()`);
      for(let i=0;i<times;i++) {
        await command('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:key==='ArrowRight'?39:37});
        await command('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:key==='ArrowRight'?39:37});
      }
    }
    await arrow('Minimum weight','ArrowRight',3); await arrow('Maximum weight','ArrowLeft',3);
    assert.equal(await evaluate(`document.querySelector('input[aria-label="Minimum weight"]').value`),'4');
    assert.equal(await evaluate(`document.querySelector('input[aria-label="Maximum weight"]').value`),'9');
    const rangeShot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,'price-range-slider-phone.png'),Buffer.from(rangeShot.data,'base64'));
    for (const label of ['Price per Kilogram']) {
      await input(label,'letters');
      assert.equal(await evaluate(`document.querySelector('input[aria-label="'+${JSON.stringify(label)}+'"]').value`),'');
      await input(label,'25.50');
      await input(label,'25.50abc');
      assert.equal(await evaluate(`document.querySelector('input[aria-label="'+${JSON.stringify(label)}+'"]').value`),'25.50');
    }
    await clickText('Add Range'); await waitFor(closed);
    assert.deepEqual(priceRangeWrites[0],{minKilo:4,maxKilo:9,pricePerKilo:25.5});
    for (const width of [1100,1440,1920]) {
      await visit('/shop/services',width,'Weight-based pricing',`services-catalog-${width}`);
      assert.equal(await evaluate('document.querySelectorAll("[data-testid=service-weight-pricing]").length'),1,'Weight pricing has one consolidated section');
      assert.equal(await evaluate('document.querySelectorAll("[data-testid^=service-card-]").length'),3);
      assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=service-card-1]")).backgroundColor'),'rgb(255, 255, 255)','Desktop services use neutral cards');
      assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=service-accent-3]")).backgroundColor'),'rgb(92, 55, 76)','The saved service color is retained as an accent');
      assert.ok(await evaluate('document.querySelector("[data-testid=service-weight-pricing]").innerText.includes("4 kg – 9 kg")'),'Saved ranges remain visible');
      assert.ok(await evaluate('document.querySelector("[data-testid=service-weight-pricing]").innerText.includes("₱102.00")'),'Checkout example applies the configured rate at 4 kg');
    }
    await evaluate('document.querySelector("[data-testid=service-card-3] [aria-label=Edit]").click()');
    await waitFor(editor); await checkFit(false);
    await input('Price per kilogram','36'); await clickText('Save Changes'); await waitFor(closed);
    assert.equal(serviceWrites.at(-1).body.price,36,'Desktop editing saves the same service payload');
    await evaluate(`document.querySelector('[data-testid="service-card-3"] [aria-label^="More actions"]').click()`);
    await evaluate('document.querySelector("[data-testid=service-card-3] [aria-label=Delete]").click()');
    await waitFor('!!document.querySelector("[data-testid=app-dialog]")');
    await clickText('Cancel'); await waitFor('!document.querySelector("[data-testid=app-dialog]")');
    assert.ok(await evaluate('!!document.querySelector("[data-testid=service-card-3]")'),'Cancelling deletion preserves the service');
    await clickText('Add Service'); await waitFor(editor);
    await command('Emulation.setDeviceMetricsOverride',{width:390,height:360,deviceScaleFactor:1,mobile:false});
    await pause(100); await checkFit(false);
    await clickText('Cancel'); await waitFor(closed);
    assert.deepEqual(errors,[]);
    console.log('PASS compact service editor, fixed footer, pricing switch, standard times and persisted card colors');
    return;
  }
  if (dialogTest) {
    const dialogVisible = '!!document.querySelector("[data-testid=app-dialog]")';
    const dialogClosed = '!document.querySelector("[data-testid=app-dialog]")';
    async function openDelete() {
      await evaluate(`document.querySelector('[aria-label^="More actions"][aria-expanded="false"]') && !document.querySelector('[aria-label="Delete"]') && document.querySelector('[aria-label^="More actions"][aria-expanded="false"]').click()`);
      await waitFor('Array.from(document.querySelectorAll("[role=button]")).some(e=>e.getAttribute("aria-label")==="Delete"&&e.getAttribute("aria-disabled")!=="true")');
      await evaluate(`(()=>{const e=Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.getAttribute('aria-label')==='Delete');e.focus();e.click();})()`);
      await waitFor(dialogVisible);
      await waitFor('document.activeElement?.getAttribute("aria-label")==="Cancel"');
      assert.ok((await evaluate('document.querySelector("[data-testid=app-dialog]").innerText')).includes('Full Service'));
    }
    await visit('/login',390,'Log In'); await clickText('Log In'); await waitFor(dialogVisible);
    assert.ok((await evaluate('document.body.innerText')).includes('Please fill in all fields'));
    await clickText('Got it'); await waitFor(dialogClosed);
    await visit('/shop/services',1440,'Full Service'); await openDelete();
    const shot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,'delete-service-modal-desktop.png'),Buffer.from(shot.data,'base64'));
    for(let i=0;i<8;i++){await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});}
    assert.ok(await evaluate('document.querySelector("[data-testid=app-dialog]").contains(document.activeElement)'),'Keyboard focus stays in the modal');
    await clickText('Cancel'); await waitFor(dialogClosed); assert.equal(dialogWrites.length,0);
    await waitFor('document.activeElement?.getAttribute("aria-label")==="Delete"');
    await openDelete();
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await waitFor(dialogClosed);assert.equal(dialogWrites.length,0);
    await openDelete();await evaluate(`document.querySelector('[aria-label="Dismiss dialog"]').click()`);await waitFor(dialogClosed);
    await openDelete();await evaluate(`document.querySelector('[aria-label="Close dialog"]').click()`);await waitFor(dialogClosed);
    for(const width of [320,390]) {
      await visit('/shop/services',width,'Full Service');await openDelete();
      assert.ok(await evaluate('document.querySelector("[data-testid=app-dialog]").getBoundingClientRect().right<=innerWidth'),'Dialog fits narrow screens');
      const mobileShot=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(artifacts,`delete-service-modal-${width}.png`),Buffer.from(mobileShot.data,'base64'));
      await clickText('Cancel');await waitFor(dialogClosed);
    }
    assert.equal(dialogWrites.length,0,'All dismissal paths preserve services');
    failServiceDelete=true;await openDelete();await clickText('Delete Service');await waitFor(dialogClosed);
    await waitFor('document.body.innerText.includes("Unable to delete this service")');assert.equal(dialogWrites.length,1);assert.equal(shops[0].services.length,2);
    failServiceDelete=false;await openDelete();await evaluate(`(()=>{const e=document.querySelector('[data-testid=app-dialog] [aria-label="Delete Service"]');e.click();e.click();})()`);
    await waitFor('!document.body.innerText.includes("Full Service")');assert.equal(dialogWrites.length,2,'Double confirmation sends one request');assert.equal(shops[0].services.length,1);
    assert.deepEqual(nativeDialogs,[],'No browser-native dialogs');assert.deepEqual(errors,[]);
    console.log('PASS branded notices and service deletion: keyboard focus, Cancel, Escape, backdrop, close, narrow screens, API failure and single-submit confirmation');
    return;
  }
  if (applicationTest) {
    for (const width of [320,390,768,1187,1440]) {
      await visit('/register-shop',width,'Waiting for admin approval',width===390?'application-pending-phone':width===1187?'application-pending-desktop':undefined);
      const nameBounds = await evaluate(`(()=>{const e=Array.from(document.querySelectorAll('[data-testid="shop-application-status"] div')).find(e=>e.textContent===${JSON.stringify(shops[0].shopName)}&&!e.childElementCount);const range=document.createRange();range.setStart(e.firstChild,0);range.setEnd(e.firstChild,2);return {nameLeft:range.getBoundingClientRect().left,iconRight:e.parentElement.previousElementSibling.getBoundingClientRect().right};})()`);
      assert.ok(nameBounds.nameLeft >= nameBounds.iconRight + 6,`Shop name must not overlap its icon at ${width}px: ${JSON.stringify(nameBounds)}`);
    }
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).filter(e=>e.innerText.trim()==='Continue as Customer').length`),1,'Application has one primary customer action');
    await clickText('Refresh Status'); await waitFor('document.body.innerText.includes("Last checked at")');
    await clickText('Continue as Customer'); await waitFor('location.pathname==="/profile"');
    for (const [status,expected] of [['Rejected','Your application needs an update'],['Suspended','Your shop access is paused'],['Approved','Your shop is ready to go']]) {
      shops[0].approvalStatus=status;
      shops[0].reviewReason=status==='Approved'?null:'Please confirm the business contact details before your shop can receive orders.';
      await visit('/register-shop',390,expected,`application-${status.toLowerCase()}-phone`);
      if (status==='Rejected') { await clickText('Edit and Resubmit'); await waitFor('document.body.innerText.includes("Resubmit for Approval")'); await clickText('Cancel'); await waitFor('document.body.innerText.includes("Admin\'s feedback")'); }
      if (status==='Approved') { await clickText('Open My Shop'); await waitFor('location.pathname==="/shop/home"'); }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS application layout at five widths, all four statuses, refresh, customer navigation, rejection editing and approved shop access');
    return;
  }
  if (approvalTest) {
    await visit('/login',390,'Log In');
    await evaluate(`(()=>{for(const [label,value] of [['Email','admin-test@example.test'],['Password','test-password-only']]){const e=document.querySelector('input[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
    await clickText('Log In'); await waitFor('document.body.innerText.includes("Shop management")');
    assert.equal(await evaluate('location.pathname'),'/admin','Admin login opens the dashboard');
    for (const width of [390,1440]) {
      await visit('/admin',width,'Shop management');
      assert.equal(await evaluate('!!document.querySelector("input")'),false,'Dashboard has no application search');
      await clickText('View shop applications');
      await waitFor('location.pathname==="/admin/applications"');
      await visit('/admin/applications',width,'Shop application requests',`admin-approvals-${width}`);
    }
    const navLabels = await evaluate(`Array.from(document.querySelectorAll('[role="tablist"] [role="tab"]')).map(e=>e.innerText.trim())`);
    assert.ok(navLabels.includes('Dashboard'),'Admin navigation includes Dashboard');
    assert.ok(navLabels.includes('Customers'),'Admin navigation includes customer management');
    assert.ok(!navLabels.some(label=>['Home','Activities','Profile','Orders','Services'].includes(label)),'Admin navigation is separate from customer and shop tabs');
    assert.equal(await evaluate(`!!document.querySelector('[aria-label="Back"]')`),false,'Admin dashboard has no back arrow');
    assert.ok(!(await evaluate('document.body.innerText')).includes('Customer View'),'No customer-mode switch');
    for (const path of ['/home','/profile','/shop/home','/register-shop']) {
      await visit(path,390,'Shop management');
      assert.equal(await evaluate('location.pathname'),'/admin','Admin direct links stay in the admin panel');
    }
    await command('Page.reload'); await waitFor('document.body.innerText.includes("Shop management")');
    await evaluate('history.back()'); await waitFor('document.body.innerText.includes("Shop management")');
    assert.equal(await evaluate('location.pathname'),'/admin','Browser Back keeps admins in their panel');
    await clickText('Dashboard');
    await clickText('Reject Application'); await clickText('Reject Application');
    await waitFor('document.body.innerText.includes("Enter a reason")'); assert.equal(reviews.length,0);
    await evaluate(`(()=>{const e=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Please correct your business contact.');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await clickText('Reject Application'); await waitFor('document.body.innerText.includes("No matching applications")');
    assert.equal(reviews[0].status,'Rejected');
    user.isAdmin=false;
    await visit('/register-shop',390,'Please correct your business contact.','application-rejected');
    await clickText('Edit and Resubmit'); await waitFor('document.body.innerText.includes("Resubmit for Approval")');
    await clickText('Resubmit for Approval'); await waitFor('document.body.innerText.includes("Pending Approval")');
    await visit('/shop/home',390,'Pending Approval','application-pending');
    assert.ok((await evaluate('location.pathname')).includes('register-shop'),'Unapproved owner direct URL is guarded');
    user.isAdmin=true;
    await visit('/admin/applications',390,'Approve Shop'); await clickText('Approve Shop'); await clickText('Cancel');
    assert.equal(reviews.length,1,'Cancelled approval does not submit');
    await clickText('Approve Shop'); await clickText('Approve Shop'); await waitFor('document.body.innerText.includes("No matching applications")');
    user.isAdmin=false;
    await visit('/shop/home',390,'Recent orders');
    user.isAdmin=true;
    await visit('/admin/applications',390,'Shop application requests'); await clickText('Approved'); await clickText('Suspend Shop');
    await evaluate(`(()=>{const e=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Verification requires review.');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await clickText('Suspend Shop'); await waitFor('!document.body.innerText.includes("Test Laundry & Fabric Care")');
    user.isAdmin=false;
    await visit('/shop/home',390,'Verification requires review.','application-suspended');
    user.isAdmin=false; await visit('/admin',390,'Admin access required','admin-denied');
    assert.equal(await evaluate(`!!document.querySelector('[role="tab"][aria-label="Dashboard"]')`),false,'Customers do not receive admin navigation');
    user.isAdmin=true; await visit('/admin',390,'Shop management');
    await clickText('Sign Out'); await waitFor('!!document.querySelector("[data-testid=app-dialog]")'); await clickText('Log Out'); await waitFor('document.body.innerText.includes("Log In")');
    assert.equal(await evaluate('sessionStorage.getItem("auth_token")'),null,'Admin sign out clears the session');
    assert.deepEqual(reviews.map(review => review.status),['Rejected','Approved','Suspended']);
    console.log('PASS approval dashboard, reason validation, rejection, resubmission, direct URL guards, approval, suspension and admin denial');
    return;
  }
  if (photoTest) {
    await visit('/home',390,'Shop photo coming soon','customer-photo-cards');
    await clickText('Full Service');
    await waitFor('!document.querySelector("[data-testid=customer-shop-discovery]").innerText.includes("Test Neighborhood Laundry")');
    await visit('/shop/profile/shop-details',390,'Upload shop photo','shop-photo-editor');
    await evaluate(`(()=>{const input=document.querySelector('input[aria-label="Shop Name *"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Unsaved shop name');input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    async function choosePhoto(label) {
      await clickText(label);
      await waitFor('!!document.querySelector("input[type=file]")');
      const { root } = await command('DOM.getDocument');
      const { nodeId } = await command('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
      await command('DOM.setFileInputFiles',{nodeId,files:[path.join(artifacts,'upload-test.jpg')]});
    }
    await choosePhoto('Upload shop photo');
    await waitFor('document.body.innerText.includes("Shop photo updated")');
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('input')).find(input=>input.getAttribute('aria-label')==='Shop Name *').value`),'Unsaved shop name','Photo upload preserves unsaved shop details');
    await waitFor('Array.from(document.images).some(image=>image.src.includes("/photo?")&&image.complete&&image.naturalWidth>0)');
    await visit('/home',390,'Test Laundry');
    await waitFor('Array.from(document.images).some(image=>image.src.includes("/photo?")&&image.complete&&image.naturalWidth>0)');
    await visit('/shop/profile/shop-details',390,'Change shop photo');
    mode='error'; await choosePhoto('Change shop photo'); await waitFor('document.body.innerText.includes("Test photo upload failed")');
    assert.ok(hasPhoto,'Failed replacement retains original photo'); mode='populated';
    await clickText('Remove photo'); await waitFor('!!document.querySelector("[data-testid=app-dialog]")'); await clickText('Cancel'); assert.ok(hasPhoto,'Cancel removal preserves photo');
    await clickText('Remove photo'); await waitFor('!!document.querySelector("[data-testid=app-dialog]")'); await clickText('Remove Photo'); await waitFor('document.body.innerText.includes("Shop photo removed")');
    await visit('/home',390,'Shop photo coming soon');
    hasPhoto=true; brokenPhoto=true; shops[0].photoUrl=`/api/shops/101/photo?v=${Date.now()}`;
    // Force a fresh app boot so React Query can't serve the earlier successful
    // photo URL from the customer shop list cache.
    await visit(`/home?photo-fallback=${Date.now()}`,390,'Shop photo unavailable');
    assert.deepEqual(errors,[]);
    assert.deepEqual(nativeDialogs,[],'Photo removal uses an in-app modal');
    console.log('PASS photo picker, upload, display, filters, errors, confirmation, removal and image fallback');
    return;
  }
  if (analyticsTest) {
    for (const width of [320,390,768,1440]) {
      await visit('/shop/home',width,'Popular services',width===390?'dashboard-analytics-phone':width===1440?'dashboard-analytics-desktop':undefined);
      if (width === 390) {
        const dashboardCount = 'document.querySelector(\'[aria-label="12"]\')';
        const serviceBars = 'Array.from(document.querySelectorAll("[data-testid=dashboard-popular-services] [role=progressbar]"), el => el.firstElementChild.getBoundingClientRect().width)';
        assert.deepEqual(await evaluate(serviceBars), [0, 0], 'Service bars wait until their card comes into view');
        await waitFor(`${dashboardCount}?.textContent === "12"`);
        await evaluate('document.querySelector("[data-testid=dashboard-popular-services]").scrollIntoView({block:"start"})');
        await waitFor(`(() => { const [first, second] = ${serviceBars}; const track = document.querySelector("[data-testid=dashboard-popular-services] [role=progressbar]").getBoundingClientRect().width; return Math.abs(track - first) < 1 && Math.abs(track / 2 - second) < 1; })()`);
        await evaluate('document.querySelector("[data-testid=dashboard-performance]").scrollIntoView({block:"start"})');
        assert.equal(await evaluate(`${dashboardCount}?.textContent`), '12', 'Scrolling away keeps the completed count');
      }
      assert.equal(await evaluate('document.querySelector("[data-testid=dashboard-chart-total]").innerText'), '12 orders');
      if (width === 1440) {
        const chart = 'document.querySelector("[data-testid=dashboard-line-chart]")';
        const dot = `${chart}.querySelector('[id$="-draw-dot"]')`;
        const line = `${chart}.querySelector('[id$="-draw-line"]')`;
        const clip = `${chart}.querySelector('[id$="-draw-area"]')`;
        await evaluate(`${chart}.scrollIntoView({block:"center"})`);
        await waitFor(`getComputedStyle(${dot}).opacity === "1" && ${dot}.hasAttribute("transform") && !!${line}.style.strokeDasharray && Number(${clip}.getAttribute("width")) > 0`);
        const revealed = await evaluate(`Number(${clip}.getAttribute("width"))`);
        await waitFor(`Number(${clip}.getAttribute("width")) > ${revealed} && document.querySelector("[data-testid=dashboard-chart-readout]").textContent.includes("orders")`);
        await waitFor(`getComputedStyle(${dot}).opacity === "0"`);
      }
      await clickText('Show revenue graph');
      await waitFor('document.querySelector("[data-testid=dashboard-chart-total]").innerText.includes("645.00")');
      assert.equal(await evaluate('document.querySelectorAll("[data-testid=dashboard-line-chart] path[fill=none]").length'),1,'Only the selected metric has a line');
      await evaluate('document.querySelector("[data-testid=dashboard-line-chart] [role=button]").click()');
      await waitFor('document.querySelector("[data-testid=dashboard-performance]").innerText.includes("215.00")');
      if (width === 390) {
        await evaluate('document.querySelector("[data-testid=dashboard-performance]").scrollIntoView({block:"start"})');
        await pause(100);
        const shot = await command('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(artifacts,'dashboard-revenue-phone.png'),Buffer.from(shot.data,'base64'));
      }
    }
    const beforeToggle = analyticsRequests.length;
    await clickText('Show orders graph');
    assert.equal(analyticsRequests.length,beforeToggle,'Toggling metrics reuses the selected range');
    await clickText('Dashboard Today'); await waitFor('document.body.innerText.includes("Hourly totals")');
    await clickText('Dashboard Custom');
    async function dateInput(label,value) {
      await evaluate(`(()=>{const e=document.querySelector('input[aria-label=${JSON.stringify(label)}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    }
    await dateInput('Analytics start date','2020-01-03'); await dateInput('Analytics end date','2020-01-01');
    await clickText('Apply dates'); await waitFor('document.body.innerText.includes("End date must be on or after")');
    await dateInput('Analytics start date','2020-01-01'); await dateInput('Analytics end date','2020-06-01');
    await clickText('Apply dates'); await waitFor('document.body.innerText.includes("Monthly totals")');
    assert.deepEqual(analyticsRequests.at(-1), { start: '2020-01-01', end: '2020-06-01' });
    assert.equal(await evaluate('document.body.innerText.includes("Needs attention")'), false);
    orders.push(...Array.from({ length: 5 }, (_, index) => ({
      ...orders[0], id: 90 + index, userName: `Table customer ${index}`, totalAmount: 500 + index, orderReference: `LR-0482-719${index}`,
      customerPhotoUrl: index >= 3 ? `/api/users/7/photo?v=${index === 4 ? 1 : 2}` : null,
    })));
    await visit('/shop/home',1440,'Showing 8 of 8 recent orders');
    assert.equal(await evaluate(`!!document.querySelector('.recent-orders-footer nav, [data-order-row="42"]')`), false);
    await waitFor(`document.querySelector('[data-order-row="94"] .recent-orders-avatar img')?.naturalWidth > 0`);
    await waitFor(`document.querySelector('[data-order-row="93"] .recent-orders-avatar').textContent === "TC"`);
    await evaluate('document.querySelector(".recent-orders-header [data-column=total] button").click()');
    await waitFor('document.querySelector(".recent-orders-header [data-column=total]").getAttribute("aria-sort")==="descending"');
    const totals = await evaluate('Array.from(document.querySelectorAll(".recent-orders-body [data-column=total]"), item => Number(item.textContent.slice(1)))');
    assert.deepEqual(totals, [...totals].sort((a, b) => b - a));
    await evaluate(`(()=>{ const input = document.querySelector(".recent-orders-search"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "LR-0482-7194"); input.dispatchEvent(new Event("input", {bubbles:true})); })()`);
    await waitFor('document.querySelector(".recent-orders-body").innerText.includes("Table customer 4") && document.querySelectorAll("[data-order-row]").length===1');
    await evaluate(`(()=>{ const input = document.querySelector(".recent-orders-search"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ""); input.dispatchEvent(new Event("input", {bubbles:true})); })()`);
    await evaluate('document.querySelector(".recent-orders-chips button:last-child").click()');
    await waitFor('document.querySelector(".recent-orders-footer").innerText.includes("Showing 1 of 8")');
    await visit('/shop/home',390,'Showing 8 of 8 recent orders');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".recent-orders-header [data-column=date]")).display'), 'none');
    orders.splice(4);
    mode='empty'; await visit('/shop/home',390,'No completed services in this period.');
    assert.equal(await evaluate('document.querySelector("[data-testid=dashboard-chart-total]").innerText'),'0 orders');
    await clickText('Show revenue graph'); await waitFor('document.querySelector("[data-testid=dashboard-chart-total]").innerText.includes("0.00")');
    mode='error'; await visit('/shop/home',390,'Unable to load');
    assert.equal(await evaluate('!!document.querySelector("[data-testid=dashboard-performance]")'),false,'Errors never show invented chart data');
    assert.deepEqual(errors,[]);
    console.log('PASS dashboard metric toggle, exact values, presets, custom validation, aggregation, empty and error states');
    return;
  }
  if (manualTimersTest) {
    const openTimers = () => clickText('Optional wash and dry timers');
    const timer = `document.querySelector('[aria-label="Optional wash and dry timers"]').parentElement.querySelector('[data-testid="processing-timer"]')`;
    for(const width of [320,390]) await visit('/shop/transactions/shop-transaction?id=42',width,'Mark laundry ready',`manual-timers-waiting-${width}`);
    assert.equal(await evaluate(`!!${timer}`),false,'Optional timers start collapsed');
    await openTimers();
    assert.equal(await evaluate(`${timer}.innerText.includes("0:00 · Time elapsed")`),false,'Old processing time starts no timer');
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('[role=button]')).find(e=>e.innerText.trim()==='Start drying').getAttribute('aria-disabled')`),'true');
    assert.equal(manualTimerWrites.length,0);
    await clickText('Start washing');
    await waitFor(`!Array.from(document.querySelectorAll('[role=button]')).some(e=>e.innerText.trim()==='Start washing')`);
    assert.deepEqual(manualTimerWrites,[{phase:'washing'}]);
    assert.equal(orders[0].dryingStartedAt,null);
    const initial=await evaluate(`${timer}.innerText`);
    await waitFor(`${timer}.innerText!==${JSON.stringify(initial)}`,4000);
    assert.ok(await evaluate(`${timer}.innerText.includes("Not started")`));
    await visit('/shop/transactions/shop-transaction?id=42',390,'Mark laundry ready','manual-timers-washing-phone');
    await openTimers();
    assert.equal(manualTimerWrites.length,1,'Reopening never restarts washing');
    orders[0].washingStartedAt=new Date(Date.now()-2*3600000).toISOString();
    await visit('/shop/transactions/shop-transaction?id=42',390,'Mark laundry ready');
    await openTimers();
    await waitFor('document.body.innerText.includes("0:00 · Time elapsed")');
    assert.equal(orders[0].dryingStartedAt,null,'Washing expiry never starts drying');
    await clickText('Start drying');
    await waitFor(`!Array.from(document.querySelectorAll('[role=button]')).some(e=>e.innerText.trim()==='Start drying')`);
    assert.deepEqual(manualTimerWrites,[{phase:'washing'},{phase:'drying'}]);
    assert.ok(await evaluate(`${timer}.innerText.includes("Finished")`));
    assert.equal(orders[0].status,'Processing');
    await visit('/shop/transactions/shop-transaction?id=42',390,'Mark laundry ready','manual-timers-drying-phone');
    user.isShopOwner=false;
    await visit('/transaction-details?id=42',390,'Processing','manual-timers-customer-phone');
    assert.equal(await evaluate('!!document.querySelector("[data-testid=processing-timer]")'),false,'Machine timers stay in shop mode');
    assert.equal(manualTimerWrites.length,2);
    assert.deepEqual(errors,[]);
    console.log('PASS optional shop timers: independent starts, countdown, reload, no automatic drying, and mobile layouts');
    return;
  }
  if (originalOrderStepsTest) {
    orders[0].washingMinutes=30; orders[0].dryingMinutes=45;
    for (const [status, step] of [['Pending',1],['Accepted',2],['Queued',2],['Processing',3],['Ready',4],['Completed',5],['Cancelled',1]]) {
      Object.assign(orders[0],{ status, receivedAt:null,processingStartedAt:status==='Processing'?new Date(Date.now()-5*60000).toISOString():null,readyAt:null,completedAt:null });
      await visit('/shop/transactions/shop-transaction?id=42',390,`Step ${step} of 5`);
      assert.equal(await evaluate('document.querySelectorAll("[data-testid=order-step-indicator] [role=tab]").length'),5,status);
    }
    orders[0].status='Pending';
    await visit('/shop/transactions/shop-transaction?id=42',390,'Accept order');
    await clickText('Order step 5: Complete'); assert.equal(workflowWrites.length,0);
    await clickText('Back to current step');
    for (const [button, expected] of [['Accept order','Confirm laundry received'],['Receive and start processing','Mark laundry ready'],['Mark laundry ready','Confirm delivered to customer'],['Confirm delivered to customer','Order complete']]) {
      await clickText(button); await waitFor(`document.body.innerText.includes(${JSON.stringify(expected)})`);
    }
    assert.deepEqual(workflowWrites.map(body=>body.status),['Accepted','Processing','Ready','Completed']);
    assert.equal(workflowWrites[1].receiveAndStart,true);
    assert.equal(orders[0].receivedAt, orders[0].processingStartedAt);
    assert.ok(workflowWrites.every(body=>!body.action),'Status updates retain the original endpoint and payload');
    orders[0].status='Processing';
    for (const width of [320,390,768,1440]) {
      await visit('/shop/transactions/shop-transaction?id=42',width,'Mark laundry ready',`original-order-processing-${width}`);
      await clickText('Payment information');
      await waitFor('document.body.innerText.includes("Cash on Delivery")');
    }
    await clickText('Ready time estimate');
    await waitFor(`!!document.querySelector('[aria-label="Ready date"]')`);
    await waitFor('document.body.innerText.includes("Customer Details")');
    assert.ok(await evaluate('document.body.innerText.includes("Cash on Delivery")'));
    user.isShopOwner=false;
    for (const [status, step] of [['Pending',1],['Accepted',2],['Queued',2],['Processing',3],['Ready',4],['Completed',5],['Cancelled',1]]) {
      orders[0].status=status;
      if(status==='Cancelled') Object.assign(orders[0],{receivedAt:null,processingStartedAt:null,readyAt:null,completedAt:null});
      await visit('/transaction-details?id=42',390,`Step ${step} of 5`,status==='Processing'?'original-order-customer-phone':undefined);
      if(status==='Processing') assert.equal(await evaluate('document.querySelectorAll("[data-testid=processing-timer]").length'),0);
      if(status==='Pending') assert.ok(await evaluate('document.body.innerText.includes("Cancel Order")'));
      if(status==='Completed') assert.ok(await evaluate('document.body.innerText.includes("Order Again")'));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS original order steps for all statuses, both roles, legacy actions, timers, estimates, payment and mobile layouts');
    return;
  }
  if (orderStepsTest) {
    for (const width of [320,390,768,1440]) {
      await visit('/shop/transactions/shop-transaction?id=42',width,'Start processing',`order-steps-received-${width}`);
      await clickText('Order information');
      await waitFor('document.body.innerText.toLowerCase().includes("pickup & delivery address")');
      const cards = await evaluate(`Array.from(document.querySelector('[data-testid="order-bento-grid"]').children).map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y}))`);
      assert.equal(Math.abs(cards[0].y-cards[1].y)<2,width>=768,'Bento cards stack on phones and share a row on larger screens');
      await evaluate(`document.querySelectorAll('[data-testid="order-bento-grid"]')[1].scrollIntoView({block:'start'})`);
      await pause(150);
      const bentoShot = await command('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifacts,`order-bento-${width}.png`),Buffer.from(bentoShot.data,'base64'));
    }
    await clickText('Cancellation & issues');
    await waitFor(`!!document.querySelector('[aria-label="Reason or issue details"]')`);
    assert.equal(workflowWrites.length,0,'Opening issue actions never changes the order');
    await clickText('Cancellation & issues');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid=order-step-indicator] [role=tab]").length'),5);
    assert.equal(await evaluate(`!!document.querySelector('[aria-label="Measured weight (kg)"]')`),false,'Weight form is initially collapsed');
    assert.equal(await evaluate('document.body.innerText.includes("234567")'),false,'Return code is absent during receipt');
    await clickText('Order step 5: Complete');
    await waitFor('document.querySelector("[data-testid=order-step-content]").innerText.includes("Not reached")');
    assert.equal(workflowWrites.length,0,'Reviewing future steps never advances the order');
    await clickText('Back to current step');
    await clickText('Update weight & scale photo');
    await evaluate(`(()=>{const e=document.querySelector('[aria-label="Measured weight (kg)"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'7.2');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await clickText('Update weight & scale photo'); await clickText('Update weight & scale photo');
    assert.equal(await evaluate(`document.querySelector('[aria-label="Measured weight (kg)"]').value`),'7.2','Collapsing preserves unsaved input');
    await clickText('Order step 1: Booking'); await clickText('Back to current step');
    assert.equal(await evaluate(`document.querySelector('[aria-label="Measured weight (kg)"]').value`),'7.2','Reviewing a step preserves unsaved input');
    await clickText('Start processing');
    await waitFor('document.querySelector("[data-testid=order-step-content]").innerText.includes("Step 3 of 5")');
    assert.equal(workflowWrites.length,1);
    await visit('/shop/transactions/shop-transaction?id=42',390,'Mark laundry ready','order-steps-processing-phone');
    assert.equal(await evaluate('document.body.innerText.includes("Start drying")'),false);
    await clickText('Mark laundry ready'); await waitFor('document.querySelector("[data-testid=order-step-content]").innerText.includes("Step 4 of 5")');
    assert.deepEqual(workflowWrites.map(write=>write.action),['startProcessing','ready']);
    assert.ok(await evaluate('document.body.innerText.includes("Awaiting rider pickup")'));
    user.isShopOwner=false; orders[0].workflowStatus='Delivered';
    await visit('/order/tracking/42',390,'Confirm receipt','order-steps-customer-return');
    await clickText('Confirm receipt'); await clickText('Continue');
    await waitFor('document.querySelector("[data-testid=order-step-content]").innerText.includes("Step 5 of 5")');
    assert.equal(await evaluate('document.body.innerText.includes("Confirm receipt")'),false);
    assert.equal(await evaluate('document.body.innerText.includes("Cancellation & issues")'),false);
    user.isShopOwner=true; orders[0].workflowStatus='Cancelled';
    orders[0].events=[{id:1,toStatus:'LaundryReceived',createdAt:new Date().toISOString(),actor:{name:user.name}}];
    await visit('/shop/transactions/shop-transaction?id=42',390,'Order cancelled.');
    assert.equal(await evaluate('document.body.innerText.includes("Start washing")'),false);
    assert.equal(await evaluate('document.body.innerText.includes("Clean laundry received by the customer.")'),false);
    assert.deepEqual(errors,[]);
    console.log('PASS order steps: responsive layout, review-only navigation, preserved form input, current actions, timers, return handoff, completion and cancellation');
    return;
  }
  if (processingTimerTest) {
    await visit('/shop/transactions/shop-live-operations',390,'Wash & dry timers','processing-timers-shop');
    const washSelector = '[data-testid=live-order-43] [data-testid=processing-timer]';
    const read = () => evaluate(`document.querySelector(${JSON.stringify(washSelector)}).innerText`);
    const first = await read();
    assert.ok(first.includes('Not started'));
    await waitFor(`document.querySelector(${JSON.stringify(washSelector)}).innerText!==${JSON.stringify(first)}`,4000);
    assert.ok((await read()).match(/24:\d{2}/),'Washing counts down from recorded start, not page open');
    const drying = await evaluate('document.querySelector("[data-testid=live-order-42] [data-testid=processing-timer]").innerText');
    assert.ok(drying.includes('Finished')&&drying.match(/39:\d{2}/),'Drying has its own countdown');
    await evaluate(`document.querySelector('[aria-label="Compact live operations"]').click()`);
    assert.ok((await read()).includes('remaining'),'Compact mode keeps processing timers');
    await visit('/shop/transactions/shop-live-operations',320,'Wash & dry timers','processing-timers-small-phone');
    await visit('/shop/transactions',390,'Wash & dry timers');
    user.isShopOwner = false;
    orders[1].estimatedReadyAt = new Date(Date.now() + 60 * 60000).toISOString();
    const livePanel = 'document.querySelector("[data-testid=live-updates-content]")';
    const liveButton = 'document.querySelector("[data-testid=live-updates-button]")';
    const openLiveUpdates = async () => {
      await waitFor(`!!${liveButton}`);
      await clickText('Open live updates');
      await waitFor(`${livePanel} && getComputedStyle(${livePanel}).opacity === "1"`);
    };
    await visit('/activities',390,'Active Orders','processing-timers-customer');
    await waitFor(`!!${liveButton}`);
    assert.equal(await evaluate(`!!${livePanel}`),false,'Live updates starts closed');
    assert.equal(await evaluate(`${liveButton}.getBoundingClientRect().width`),56,'Live updates uses a compact floating button');
    assert.ok(await evaluate(`(() => {
      const button = ${liveButton};
      const { x, y, width, height } = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })()`),'Floating button can be tapped');
    const animateLiveUpdates = () => evaluate(`new Promise(resolve => {
      ${liveButton}.click();
      let frames = 0;
      const sample = () => {
        const panel = ${livePanel};
        const opacity = panel ? Number(getComputedStyle(panel).opacity) : 0;
        if ((opacity > 0 && opacity < 1) || ++frames > 60) resolve(opacity > 0 && opacity < 1);
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    })`);
    assert.ok(await animateLiveUpdates(),'Panel animates open');
    await waitFor(`${livePanel} && getComputedStyle(${livePanel}).opacity === "1"`);
    assert.ok(await evaluate('document.querySelector("[data-testid=customer-live-updates]").innerText.includes("Estimated ready")'));
    assert.equal(await evaluate('!!document.querySelector("[data-testid=processing-timer]")'),false);
    assert.ok(await animateLiveUpdates(),'Panel animates closed');
    await waitFor('!document.querySelector("[data-testid=live-updates-content]")');
    assert.ok(await evaluate('!!document.querySelector("[data-testid=live-processing-icon]")'));
    assert.ok(await evaluate('!!document.querySelector("[data-testid=customer-live-updates]")'));
    await openLiveUpdates();
    await clickText('View live order 43');
    await waitFor('location.pathname.includes("/order/tracking/43")');
    await visit('/activities',320,'Active Orders');
    await openLiveUpdates();
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'Live updates fits a narrow phone');
    await visit('/activities',390,'Active Orders');
    await clickText(`View order 43 from ${shops[0].shopName}`);
    await waitFor('document.body.innerText.includes("Step 3 of 5")&&document.body.innerText.includes("Estimated ready")');
    orders[1].workflowStatus = 'Processing';
    orders[1].processingStartedAt = new Date(Date.now() - 60 * 60000).toISOString();
    await visit('/activities',390,'Active Orders');
    await openLiveUpdates();
    assert.equal(orders[1].workflowStatus,'Processing');
    assert.equal(workflowWrites.length,0);
    orders[0].workflowStatus='Folding'; orders[0].washingMinutes=null; orders[0].dryingMinutes=null;
    orders[1].workflowStatus='ReadyForCollection';
    await visit('/activities',390,'Active Orders');
    await openLiveUpdates();
    assert.ok(!(await evaluate('document.querySelector("[data-testid=customer-live-updates]").innerText')).includes('remaining'));
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=live-countdown-]").length'),0);
    assert.equal(await evaluate('!!document.querySelector("[data-testid=live-progress-ring]")'),false);
    assert.ok(await evaluate('document.querySelector("[data-testid=customer-live-updates]").innerText.includes("Your laundry is being processed")'));
    await clickText('View live order 42');
    await waitFor('location.pathname.includes("/order/tracking/42")');
    orders[0].status='Ready'; orders[0].workflowStatus='ReadyForDelivery'; orders[0].deliveryType='Deliver';
    await visit('/activities',390,'Active Orders');
    await openLiveUpdates();
    assert.ok(await evaluate('document.querySelector("[data-testid=customer-live-updates]").innerText.includes("at the laundry shop")'));
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=live-countdown-]").length'),0);
    await clickText('Close live updates');
    await waitFor('!!document.querySelector("[data-testid=live-return-icon]")');
    assert.equal(await evaluate('!!document.querySelector("[data-testid=live-progress-ring]")'),false);
    user.isShopOwner=true;
    await visit('/shop/transactions/shop-transaction?id=42',1440,'Awaiting rider pickup');
    assert.ok(await evaluate('document.querySelector("[data-testid=order-step-content]").innerText.includes("at your shop")'));
    orders[0].workflowStatus='DeliveryAccepted';
    await visit('/shop/transactions/shop-transaction?id=42',1440,'Rider is on the way to the shop');
    assert.ok(await evaluate('document.querySelector("[data-testid=order-step-content]").innerText.includes("claimed the delivery job")'));
    user.isShopOwner=false;
    await visit('/activities',390,'Active Orders');
    await openLiveUpdates();
    assert.ok(await evaluate('document.querySelector("[data-testid=customer-live-updates]").innerText.includes("Rider is on the way to the shop")'));
    orders[0].handoff={kind:'collection',arrived:true,released:false};
    await visit('/profile',390,'Settings');
    await openLiveUpdates();
    assert.ok(await evaluate('document.querySelector("[data-testid=customer-live-updates]").innerText.includes("Rider arrived at the shop")'));
    user.isShopOwner=true;
    orders[0].assignments=[{id:333,riderId:22,stage:'Delivery',status:'Accepted',rider:{id:22,name:'Alex Santos',phone:'09123456789',photoUrl:null}}];
    await visit('/shop/transactions/shop-transaction?id=42',1440,'Rider arrived at the shop');
    assert.ok(await evaluate('document.querySelector("[data-testid=order-step-content]").innerText.includes("Confirm the handover")'));
    const riderInfo=await evaluate('document.querySelector("[data-testid=assigned-return-rider]").innerText');
    assert.ok(riderInfo.includes('Alex Santos')&&riderInfo.includes('09123456789'));
    assert.ok(!riderInfo.includes('Rider ID')&&!riderInfo.includes('#22'));
    assert.ok(await evaluate('!!document.querySelector("[data-testid=rider-avatar-fallback]")'));
    await evaluate('document.querySelector("[data-testid=assigned-return-rider] [aria-label=Call]").click()');
    await waitFor('document.body.innerText.includes("Copy number")');
    await clickText('Close contact');
    await evaluate(`Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));`);
    await pause(100);
    notificationRecords.push({id:8001,transactionId:42,userId:7,audience:'partner',shopMode:true,title:'Rider arrived at the shop',message:'The rider has arrived at your shop. Confirm the handover.',createdAt:new Date().toISOString(),readAt:null});
    await evaluate(`Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));`);
    await waitFor('document.querySelector("[data-testid=toast-info]")?.innerText.includes("Rider arrived at the shop")');
    const toastRect=await evaluate('(()=>{const r=document.querySelector("[data-testid=toast-info]").getBoundingClientRect();return {width:r.width,right:r.right};})()');
    assert.equal(toastRect.width,440); assert.ok(Math.abs(toastRect.right-1416)<1,'Shop toast appears at top right after returning from the rider tab');
    await clickText('Dismiss notification');
    user.isShopOwner=false;
    orders[0].workflowStatus='OutForDelivery';
    await visit('/activities',390,'Active Orders');
    await openLiveUpdates();
    assert.ok(await evaluate(`${livePanel}.innerText.includes("Laundry out for delivery")`));
    orders[0].status='Completed'; orders[0].workflowStatus='Completed';
    orders[1].status='Ready'; orders[1].workflowStatus='ReadyForCollection';
    await visit('/activities',390,'Active Orders');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid=processing-timer]").length'),0);
    assert.equal(await evaluate('!!document.querySelector("[data-testid=customer-live-updates]")'),false);
    assert.deepEqual(errors,[]);
    console.log('PASS shop timers, customer processing and estimates, and return delivery updates');
    return;
  }
  if (liveOperationsTest) {
    await visit('/shop/home',1440,'Recent orders');
    await clickText('Expand Orders');
    await waitFor('!!document.querySelector("[data-testid=orders-submenu]")');
    const menuHeight = 'document.querySelector("[data-testid=orders-submenu-reveal]").getBoundingClientRect().height';
    await waitFor(`${menuHeight} > 0`);
    await waitFor('new DOMMatrix(getComputedStyle(document.querySelector("[data-testid=orders-submenu-chevron]")).transform).b > 0.999');
    await clickText('Collapse Orders');
    await waitFor('!document.querySelector("[data-testid=orders-submenu]")');
    await waitFor(`${menuHeight} === 0`);
    await clickText('Expand Orders');
    await clickText('Live operations');
    await waitFor('location.pathname==="/shop/operations"&&!!document.querySelector("[data-testid=live-operations-board]")');
    await clickText('Open live order 42, Test Customer With A Long Name');
    await waitFor('location.pathname==="/shop/operations/shop-transaction"&&!!document.querySelector("[data-testid=order-step-indicator]")');
    await clickText('Back');
    await waitFor('location.pathname==="/shop/operations"');
    await visit('/shop/home',390,'Recent orders');
    assert.equal(await evaluate(`document.querySelector('[aria-label="Live operations"]').innerText`),'', 'Mobile header action uses only an icon');
    await clickText('Live operations');
    await waitFor('location.pathname==="/shop/home/shop-live-operations"&&!!document.querySelector("[data-testid=live-operations-board]")');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=live-stage-]").length'),5);
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=live-order-]").length'),8,'Closed orders excluded');
    for (const [stage, id] of [['awaiting',50],['queue',52],['processing',53],['ready',54],['returning',55]])
      assert.equal(await evaluate(`!!document.querySelector('[data-testid=live-stage-${stage}] [data-testid=live-order-${id}]')`),true);
    assert.ok(await evaluate('document.body.innerText.includes("Past ready estimate")'));
    await clickText('Open live order 42, Test Customer With A Long Name');
    await waitFor('location.pathname==="/shop/home/shop-transaction"&&!!document.querySelector("[data-testid=order-step-indicator]")');
    await clickText('Back');
    await waitFor('!!document.querySelector("[data-testid=live-operations-board]")');
    await visit('/shop/transactions',390,'Your laundry orders');
    await clickText('Live operations');
    await waitFor('location.pathname==="/shop/transactions/shop-live-operations"&&!!document.querySelector("[data-testid=live-operations-board]")');
    await clickText('Live service: Wash Only');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=live-order-]").length'),1);
    assert.equal(await evaluate('!!document.querySelector("[data-testid=live-order-43]")'),true);
    const detailedHeight = await evaluate('document.querySelector("[data-testid=live-order-43]").getBoundingClientRect().height');
    await evaluate(`document.querySelector('[aria-label="Compact live operations"]').click()`);
    await waitFor('!document.body.innerText.includes("Last fetched:")');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=live-order-]").length'),1,'Compact toggle preserves service filter');
    assert.ok(await evaluate('document.querySelector("[data-testid=live-order-43]").getBoundingClientRect().height') < detailedHeight,'Compact cards take less height');
    const compactCard = await evaluate('document.querySelector("[data-testid=live-order-43]").innerText');
    for (const text of ['#43',user.name,'Wash Only','8 kg','245.00','Laundry in progress','Past ready estimate']) assert.ok(compactCard.includes(text),'Compact keeps '+text);
    assert.equal(compactCard.includes('Drop-off'),false,'Compact hides transport details');
    assert.equal(compactCard.includes('(PHT)'),false,'Compact hides timestamp details');
    await evaluate(`document.querySelector('[aria-label="Compact live operations"]').click()`);
    await waitFor('document.body.innerText.includes("Last fetched:")');
    assert.equal(await evaluate('document.querySelector("[data-testid=live-order-43]").getBoundingClientRect().height'),detailedHeight,'Detailed view can be restored');
    const outline = await evaluate('(()=>{const s=getComputedStyle(document.querySelector("[data-testid=live-order-43]"));return [s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.borderLeftWidth,s.borderTopColor,s.borderRightColor,s.borderBottomColor,s.borderLeftColor]})()');
    assert.deepEqual(outline.slice(0,4),['2px','2px','2px','2px']);
    assert.deepEqual(outline.slice(4),Array(4).fill('rgb(208, 193, 232)'),'Service color outlines all four sides');
    await clickText('Live service: All services');
    async function search(value) {
      await evaluate(`(()=>{const e=document.querySelector('input[aria-label="Search order, customer or service"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    }
    await search('#52');
    await waitFor('document.querySelectorAll("[data-testid^=live-order-]").length===1');
    assert.equal(await evaluate('!!document.querySelector("[data-testid=live-stage-queue] [data-testid=live-order-52]")'),true);
    await search('no match'); await waitFor('document.body.innerText.includes("No matching orders")');
    await clickText('Clear filters');
    for (const width of [320,390,768]) {
      await visit('/shop/transactions/shop-live-operations',width,'Oldest orders first',`live-operations-${width}`);
      await evaluate(`document.querySelector('[aria-label="Compact live operations"]').click()`);
      await waitFor('!document.body.innerText.includes("Bookings, pickups & arrivals")');
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Compact fits viewport');
      const shot=await command('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(artifacts,`live-operations-compact-${width}.png`),Buffer.from(shot.data,'base64'));
    }
    for (const width of [1100,1440,1920]) {
      await visit('/shop/transactions/shop-live-operations',width,'Workflow moves left to right',`live-operations-desktop-${width}`);
      const stages = await evaluate(`Array.from(document.querySelectorAll('[data-testid^="live-stage-"]')).map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y}})`);
      assert.equal(stages.length,5);
      assert.ok(stages.every(stage=>Math.abs(stage.y-stages[0].y)<2),'Desktop stages align horizontally');
      assert.ok(stages.every((stage,index)=>!index||stage.x>stages[index-1].x),'Desktop workflow advances left to right');
      const cards = await evaluate(`Array.from(document.querySelectorAll('[data-testid="live-stage-awaiting"] [data-testid^="live-order-"]')).map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y}})`);
      assert.ok(cards.length>1);
      assert.ok(cards.every(card=>Math.abs(card.x-cards[0].x)<2),'Cards share the column width');
      assert.ok(cards.every((card,index)=>!index||card.y>cards[index-1].y),'Cards stack vertically within a stage');
      await evaluate(`document.querySelector('[aria-label="Compact live operations"]').click()`);
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'Desktop board scroll stays inside its container');
      await evaluate(`document.querySelector('[aria-label="Compact live operations"]').click()`);
    }
    // Refreshed server state moves the same card and removes completed work.
    await evaluate(`document.querySelector('.live-kanban-switch button:last-child').click()`);
    await waitFor('!!document.querySelector(".live-kanban-columns.is-list")');
    await evaluate(`document.querySelector('.live-kanban-switch button:first-child').click()`);
    async function setProcessingLimit(value) {
      await evaluate(`(() => { const input = document.querySelector('.live-kanban-limit input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)}); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    }
    await setProcessingLimit('2');
    await clickText('Start processing');
    await waitFor('document.body.innerText.includes("Processing is at its board limit of 2.")');
    assert.equal(workflowWrites.length, 0);
    await setProcessingLimit('3');
    await evaluate(`document.querySelector('[data-testid="live-order-52"]').scrollIntoView({ block: 'center' })`);
    const dragStart = await evaluate(`(() => { const rect = document.querySelector('[data-testid="live-order-52"]').getBoundingClientRect(); return { x: rect.left + 24, y: rect.top + 24 }; })()`);
    const dropPoint = await evaluate(`(() => { const rect = document.querySelector('[data-testid="live-stage-processing"]').getBoundingClientRect(); return { x: rect.left + 35, y: rect.top + 35 }; })()`);
    await command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, ...dragStart });
    await command('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'none', buttons: 1, x: dragStart.x + 12, y: dragStart.y });
    await waitFor(`!!document.querySelector('[data-live-card="52"][data-dragging]')`);
    assert.equal(await evaluate('!!document.querySelector(".live-kanban-ghost")'), true);
    const beforePreview = await evaluate(`document.querySelector('[data-live-card="53"]').offsetTop`);
    await command('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'none', buttons: 1, ...dropPoint });
    await waitFor(`!!document.querySelector('[data-testid="live-stage-processing"] [data-live-drop-preview]') && !!document.querySelector('[data-live-card="52"][data-preview-away]')`);
    assert.ok(await evaluate(`document.querySelector('[data-live-card="53"]').offsetTop`) > beforePreview, 'Existing cards make space for the preview');
    assert.equal(workflowWrites.length, 0);
    await command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, ...dropPoint });
    await waitFor('!!document.querySelector("[data-testid=app-dialog]")');
    assert.equal(await evaluate('!!document.querySelector(".live-kanban-ghost, [data-live-drop-preview]")'), false);
    assert.equal(workflowWrites.length, 0);
    await clickText('Start processing');
    await waitFor('!!document.querySelector("[data-testid=live-stage-processing] [data-testid=live-order-52]")');
    assert.equal(workflowWrites.length, 1);
    orders[0].status = 'Queued';
    orders.find(order => order.id===55).workflowStatus = 'Completed';
    await clickText('Refresh live operations');
    await waitFor('!!document.querySelector("[data-testid=live-stage-queue] [data-testid=live-order-42]")&&!document.querySelector("[data-testid=live-order-55]")');
    // The existing 15-second fallback also moves cards without a manual refresh.
    orders[0].status = 'Processing';
    await waitFor('!!document.querySelector("[data-testid=live-stage-processing] [data-testid=live-order-42]")',22000);
    mode='empty'; await visit('/shop/transactions/shop-live-operations',390,'No ongoing orders');
    mode='error'; await visit('/shop/transactions/shop-live-operations',390,'Unable to load');
    assert.deepEqual(errors,[]);
    console.log('PASS Live Operations navigation, five mobile rows, search, services, refresh, polling, empty/error');
    return;
  }
  if (shopOrdersTest) {
    await visit('/shop/transactions',390,'Your laundry orders');
    const ids = () => evaluate('Array.from(document.querySelectorAll("[data-testid^=shop-order-]")).map(e=>e.getAttribute("data-testid"))');
    assert.equal((await ids()).length,5,'Orders are paginated');
    await clickText('Page 2'); await waitFor('document.body.innerText.includes("Showing 6–8 of 8")');
    assert.equal((await ids()).length,3);
    await clickText('Filter Ready'); await waitFor('!!document.querySelector("[data-testid=shop-order-55]")');
    assert.equal((await ids()).length,2,'Ready includes orders out for delivery');
    assert.ok((await evaluate('document.body.innerText')).includes('Out for delivery'));
    await clickText('Past Orders'); await waitFor('!!document.querySelector("[data-testid=shop-order-44]")');
    assert.equal((await ids()).length,2,'Switching section resets the status filter');
    await clickText('Show pending orders'); await waitFor('!!document.querySelector("[data-testid=shop-order-42]")');
    assert.equal((await ids()).length,1);
    await visit('/shop/customers/shop-customers?status=Completed',390,'Your laundry orders');
    await waitFor('location.pathname==="/shop/transactions"&&!!document.querySelector("[data-testid=shop-order-44]")');
    assert.equal((await ids()).length,1,'Legacy status shortcut preserves its filter');
    await visit('/shop/transactions',390,'Your laundry orders');
    await clickText('Newest first'); await waitFor('document.body.innerText.includes("Oldest first")');
    assert.equal((await ids())[0],'shop-order-50','Oldest sort is chronological');
    for (const width of [320,390,768,1440]) {
      await visit('/shop/transactions',width,'Your laundry orders',width===390?'shop-orders-phone':width===1440?'shop-orders-desktop':undefined);
      const table = await evaluate(`(() => {
        const card = document.querySelector('.shop-orders-table');
        const header = card.querySelector('.recent-orders-header');
        const row = card.querySelector('.recent-orders-body .recent-orders-row');
        return { compact: getComputedStyle(header).display === 'none', fits: row.scrollWidth <= card.clientWidth,
          hasAvatar: !!row.querySelector('.recent-orders-avatar'), hasSchedule: getComputedStyle(row.querySelector('[data-column="schedule"]')).display !== 'none' };
      })()`);
      assert.deepEqual(table, { compact: width < 1440, fits: true, hasAvatar: true, hasSchedule: true });
    }
    await evaluate('document.querySelector(".shop-orders-table [data-column=total] button").click()');
    await waitFor('document.querySelector(".shop-orders-table [data-column=total]").getAttribute("aria-sort") === "descending"');
    await evaluate('document.querySelector(".shop-orders-table [data-column=total] button").click()');
    await waitFor('document.querySelector(".shop-orders-table [data-column=total]").getAttribute("aria-sort") === "ascending"');
    await evaluate('document.querySelector(".shop-orders-table [data-column=id] button").click()');
    await waitFor('Array.from(document.querySelectorAll(".shop-orders-table [data-order-row]")).some(row => row.getAnimations().some(animation => animation.effect.getTiming().duration === 587))');
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await evaluate('document.querySelector(".shop-orders-table [data-column=id] button").click()');
    await waitFor('document.querySelector(".shop-orders-table [data-column=id]").getAttribute("aria-sort") === "ascending"');
    assert.equal(await evaluate('Array.from(document.querySelectorAll(".shop-orders-table [data-order-row]")).some(row => row.getAnimations().length > 0)'), false);
    assert.deepEqual(errors,[]);
    console.log('PASS merged Orders workflow status, pagination, sort, legacy filters and responsive layouts');
    return;
  }
  for (const width of [320,390,768,1440]) {
    await visit('/home',width,'Test Laundry',width===390?'customer-phone':width===1440?'customer-desktop':undefined);
    await visit('/shop/home',width,'Recent orders',width===390?'shop-phone':width===1440?'shop-desktop':undefined);
    await visit('/shop/transactions',width,'Test Customer');
  }
  for (const width of [390,1440]) for (const [route,expected] of [
    ['/activities','View order details'],['/profile','Personal details'],['/shops/101','Browse services'],['/shops','All laundry shops'],
    ['/shop/services','Full Service'],['/shop/customers','Your laundry orders'],['/shop/profile','Account Information'],['/shop/profile/security','Current Password'],
    ['/shop/customers/orders/42','Order #42'],['/order/101','Review Order'],['/search','Search History']]) await visit(route,width,expected);
  await visit('/activities',390,'Active Orders (2)');
  await clickText('Past Orders (2)'); await waitFor('document.body.innerText.includes("Order #44")');
  await clickText('Cancelled'); await waitFor('document.body.innerText.includes("Order #45")&&!document.body.innerText.includes("Order #44")');
  await clickText('Active Orders (2)'); await clickText('Processing');
  await waitFor('document.body.innerText.includes("Order #43")&&!document.body.innerText.includes("Order #42")');
  await visit('/shop/transactions',390,'Test Customer');
  await clickText('Filter Pending'); await pause(100);
  assert.ok(!(await evaluate('document.body.innerText')).includes('#43'), 'Pending filter excludes processing orders');
  await clickText('Filter All');
  await clickText('Past Orders'); await waitFor('!!document.querySelector("[data-testid=shop-order-44]")');
  assert.equal(await evaluate('!!document.querySelector("[data-testid=shop-order-42]")'),false,'Past excludes pending');
  await clickText('Filter Cancelled'); await waitFor('!!document.querySelector("[data-testid=shop-order-45]")');
  assert.equal(await evaluate('!!document.querySelector("[data-testid=shop-order-44]")'),false,'Cancelled excludes completed');
  await clickText('Show in progress orders'); await waitFor('!!document.querySelector("[data-testid=shop-order-43]")');
  assert.equal(await evaluate('!!document.querySelector("[data-testid=shop-order-42]")'),false,'In progress excludes pending');
  await clickText('Show ready orders'); await waitFor('document.body.innerText.includes("No matching orders")');
  await clickText('Clear filters'); await waitFor('!!document.querySelector("[data-testid=shop-order-42]")');
  await evaluate(`(()=>{const e=document.querySelector('input[aria-label="Search customer, order ID or service"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'#42');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await waitFor('!!document.querySelector("[data-testid=shop-order-42]")&&!document.querySelector("[data-testid=shop-order-43]")');
  await clickText('View order 42, Test Customer With A Long Name');
  await waitFor('location.pathname==="/shop/transactions/shop-transaction"&&!!document.querySelector("[data-testid=order-step-indicator]")');
  await visit('/shop/transactions?status=Completed',390,'Your laundry orders');
  await waitFor('!!document.querySelector("[data-testid=shop-order-44]")');
  assert.equal(await evaluate('!!document.querySelector("[data-testid=shop-order-42]")'),false,'URL status selects Past');
  for (const width of [320,390,768,1440]) await visit('/shop/transactions',width,'Your laundry orders',width===390?'shop-orders-phone':width===1440?'shop-orders-desktop':undefined);
  await visit('/shop/services',390,'Full Service'); await clickText('Add Service'); await waitFor('document.body.innerText.includes("Service Name")');
  await clickText('Cancel');
  await visit('/order/101',390,'Review Order');
  await evaluate(`document.querySelector('[data-testid="shop-service-options"] [role="radio"]').click()`); await clickText('Review Order'); await waitFor('document.body.innerText.includes("Place Order")');
  await visit('/search',390,'Search History');
  await evaluate(`(()=>{const e=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'no-such-shop');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await waitFor('document.body.innerText.includes("No laundry shops matched")');
  mode='empty'; await visit('/home',390,'No shops available yet'); await visit('/activities',390,'No active orders'); await visit('/shop/transactions',390,'No active orders');
  mode='error'; await visit('/home',390,'Unable to load'); await visit('/shop/home',390,'Unable to load');
  mode='loading'; await command('Page.navigate',{ url:'http://127.0.0.1:4178/home' });
  await waitFor('!!document.querySelector("[role=progressbar]")'); console.log('PASS loading indicator');
  fs.writeFileSync(path.join(artifacts,'verification.txt'),'Chrome production UI checks passed.\nViewports: 320, 390, 768, 1440.\nBoth themes, shared flows, long text, search, filters, service dialog, order review, loading, empty and error states verified with intercepted fixtures.\nLive API, native maps, geolocation permission and physical-device behavior require device verification.\n');
  console.log('Application console warnings/errors:', JSON.stringify([...consoleMessages]));
})().catch(error => { console.error(error); if(errors.length) console.error('Browser errors:',JSON.stringify(errors)); process.exitCode=1; }).finally(async () => {
  closing = true;
  for (const item of pending.values()) { clearTimeout(item.timer); item.resolve({}); }
  pending.clear();
  try { if(socket?.readyState===1) socket.send(JSON.stringify({ id: ++nextId, method: 'Browser.close' })); } catch {}
  socket?.close(); browser?.kill(); server.closeAllConnections(); server.close();
});

