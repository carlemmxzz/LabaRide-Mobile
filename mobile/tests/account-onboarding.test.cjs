const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');

function compileFunctions(file, names) {
  const source = fs.readFileSync(path.join(__dirname, '../src/design', file), 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  return ts.transpileModule(ast.statements
    .filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name?.text))
    .map(node => node.getText(ast)).join('\n'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}
const compiled = compileFunctions('AuthScreens.tsx', ['SignupForm', 'UserDetailsDesign', 'LoginDesign', 'SplashDesign']);
const formValues = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/design/form-values.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, formValues);
const onboarding = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/navigation/profile-onboarding.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: onboarding.exports, require: () => formValues.exports });

function elements(node, type) {
  if (Array.isArray(node)) return node.flatMap(child => elements(child, type));
  if (!React.isValidElement(node)) return [];
  return [...(node.type === type ? [node] : []), ...elements(node.props.children, type)];
}
const signupUser = { id: 7, name: 'Maria Santos', email: 'maria@example.invalid', isShopOwner: false };

function harness({ params = {}, signup = false, loginUser, postGate, putGate, saveFailure = false } = {}) {
  let cursor = 0, hooks = [], screen = loginUser ? 'LoginDesign' : signup ? 'SignupForm' : 'UserDetailsDesign';
  const posts = [], puts = [], navigation = [], cached = [], sessions = [];
  const state = { user: signup ? null : { ...signupUser }, token: signup ? null : 'signup-token',
    async setAuth(user, token) { sessions.push([user, token]); state.user = user; state.token = token; },
  };
  const store = select => select ? select(state) : state;
  store.getState = () => state;
  let failSave = saveFailure;
  const context = { exports: {}, React, styles: {}, ...formValues.exports, ...onboarding.exports,
    useWindowDimensions: () => ({ width: 390 }), useEffect() {}, useWalkthroughTransition: () => ({ navigate: (open, destination) => { assert.equal(destination, "welcome"); open(); } }), Platform: { OS: 'web' },
    toast: { error: error => { throw Error(error.message); } },
    useState(initial) {
      const slot = cursor++;
      if (!(slot in hooks)) hooks[slot] = typeof initial === 'function' ? initial() : initial;
      return [hooks[slot], value => { hooks[slot] = typeof value === 'function' ? value(hooks[slot]) : value; }];
    },
    useRef(value) { const slot = cursor++; if (!(slot in hooks)) hooks[slot] = { current: value }; return hooks[slot]; },
    useAuthStore: store, useLocalSearchParams: () => params, usePalette: () => ({}),
    useQueryClient: () => ({ clear: () => cached.push('cleared'), setQueryData: (...args) => cached.push(args) }),
    api: {
      async post(url, body) { posts.push([url, body]); if (postGate) await postGate; return { user: loginUser || { ...signupUser, name: body.name, email: body.email }, token: 'signup-token' }; },
      async put(url, body) { puts.push([url, body]); if (putGate) await putGate; if (failSave) throw Error('Could not save profile'); return { ...state.user, ...body }; },
    },
    replaceFlow(flow, next = {}) { navigation.push({ flow, ...next }); },
    router: { dismissTo: destination => navigation.push(destination), replace: destination => navigation.push(destination) },
    message: error => error.message,
  };
  for (const type of ['View', 'Screen', 'Brand', 'BrandMark', 'Txt', 'Field', 'PickerField', 'Choice', 'FormError', 'Button', 'StatusBar', 'SafeAreaView', 'KeyboardAvoidingView', 'ScrollView', 'LinearGradient', 'Sparkles', 'WashingMachine', 'Pressable', 'Bike', 'ArrowRight', 'ArrowLeft', 'Store', 'Asset']) context[type] = type;
  vm.runInNewContext(compiled + '\nexports.SignupForm = SignupForm;', context);
  function render() {
    cursor = 0;
    return context.exports[screen](screen === 'SignupForm' ? { shopSignup: params.intent === 'shop', returnShopId: params.returnShopId } : undefined);
  }
  return { render, state, posts, puts, navigation, cached, sessions,
    fields: () => elements(render(), 'Field'),
    edit(label, value) { elements(render(), 'Field').find(field => (field.props.accessibilityLabel || field.props.label) === label).props.onChangeText(value); },
    pickBirthdate(value) { elements(render(), 'PickerField')[0].props.onChange(value); },
    choose(value) { elements(render(), 'Choice').find(choice => choice.props.label === value).props.onPress(); },
    submit: () => elements(render(), 'Button')[0].props.onPress(),
    error: () => elements(render(), 'FormError')[0].props.error,
    retry() { failSave = false; },
    openOnboarding() { screen = 'UserDetailsDesign'; hooks = []; Object.assign(params, navigation.at(-1)); },
    openSplash() { screen = 'SplashDesign'; hooks = []; },
  };
}
function fillSignup(app) {
  for (const [label, value] of Object.entries({ 'Full name': ' Maria Santos ', Email: ' maria@example.invalid ', Password: 'Password123', 'Confirm Password': 'Password123' })) app.edit(label, value);
}
function fillDetails(app) { app.edit('Phone number', ' 09123456789 '); app.pickBirthdate('2000-02-29'); app.choose('Female'); }

test('every account creation field is marked required and an empty value prevents account creation', async () => {
  for (const label of ['Full name', 'Email', 'Password', 'Confirm Password']) {
    const app = harness({ signup: true }); fillSignup(app);
    assert.ok(app.fields().every(field => field.props.label.endsWith(' *') && field.props.accessibilityHint === 'Required'));
    app.edit(label, ''); await app.submit();
    assert.ok(app.error()); assert.equal(app.posts.length, 0); assert.equal(app.navigation.length, 0);
  }
});

for (const [description, params, expected] of [
  ['customer', {}, '/(user)/home'],
  ['shop owner', { intent: 'shop' }, { flow: 'register-shop' }],
  ['guest returning to a shop', { returnShopId: '101' }, { pathname: '/(user)/shops/[id]', params: { id: '101' } }],
]) {
  test(`${description} completes basic onboarding after signup before continuing`, async () => {
    const app = harness({ signup: true, params });
    fillSignup(app); await app.submit();
    assert.equal(app.posts[0][0], '/auth/signup');
    assert.equal(app.navigation[0].flow, 'user-details');
    assert.equal(app.sessions[0][1], 'signup-token');
    app.openOnboarding();
    assert.deepEqual(app.fields().map(field => field.props.label), ['Full name *', 'Email *', 'Phone number *']);
    assert.equal(app.fields()[0].props.value, 'Maria Santos');
    assert.equal(app.fields()[1].props.value, 'maria@example.invalid');
    assert.equal(app.fields()[1].props.editable, false);
    fillDetails(app); await app.submit();
    assert.deepEqual(JSON.parse(JSON.stringify(app.puts)), [['/users/7', { name: 'Maria Santos', phone: '09123456789', birthdate: '2000-02-29', gender: 'Female' }]]);
    assert.deepEqual(JSON.parse(JSON.stringify(app.navigation.at(-1))), expected);
    assert.equal(app.state.user.phone, '09123456789');
    assert.equal(app.state.user.email, 'maria@example.invalid');
    assert.equal(app.state.user.birthdate, '2000-02-29');
    assert.equal(app.cached.at(-1)[0][1], 7);
  });
}

test('onboarding allows editing the prefilled name and saves no email, password or address', async () => {
  const app = harness();
  app.edit('Full name', ' Maria Reyes '); fillDetails(app); await app.submit();
  assert.deepEqual(Object.keys(app.puts[0][1]).sort(), ['birthdate', 'gender', 'name', 'phone']);
  assert.equal(app.puts[0][1].name, 'Maria Reyes');
});

test('invalid names, phone numbers and missing sex assigned at birth stay on onboarding without saving', async () => {
  const app = harness();
  app.edit('Full name', ' '); await app.submit(); assert.match(app.error(), /full name/);
  app.edit('Full name', 'Maria Santos');
  for (const phone of ['', 'abc', '123', '091234567890']) { app.edit('Phone number', phone); await app.submit(); assert.match(app.error(), /phone number/); }
  app.edit('Phone number', '09123456789'); await app.submit(); assert.match(app.error(), /sex assigned at birth/);
  assert.equal(app.puts.length, 0); assert.equal(app.navigation.length, 0);
});

test('birthdate is required and rejects impossible and future dates before saving', async () => {
  const app = harness(); fillDetails(app);
  const picker = elements(app.render(), 'PickerField')[0];
  assert.equal(picker.props.label, 'Birthdate *');
  assert.equal(picker.props.mode, 'date');
  assert.ok(picker.props.maximumDate.getTime() <= Date.now());
  for (const date of ['', '2025-02-29', '2000-02-30', '9999-01-01']) {
    app.pickBirthdate(date); await app.submit();
    assert.match(app.error(), /valid birthdate/);
  }
  assert.equal(app.puts.length, 0); assert.equal(app.navigation.length, 0);
  app.pickBirthdate('2000-02-29'); await app.submit();
  assert.equal(app.puts[0][1].birthdate, '2000-02-29');
});

test('a saved birthdate prefills as a calendar date when onboarding is reopened', () => {
  const app = harness(); app.state.user.birthdate = '2000-02-29T00:00:00.000Z';
  assert.equal(elements(app.render(), 'PickerField')[0].props.value, '2000-02-29');
});

test('failed saves retain entered details and allow retry without another account creation', async () => {
  const app = harness({ saveFailure: true }); fillDetails(app); await app.submit();
  assert.equal(app.error(), 'Could not save profile');
  assert.equal(app.navigation.length, 0); assert.equal(app.sessions.length, 0);
  assert.equal(app.fields()[2].props.value, ' 09123456789 ');
  assert.equal(elements(app.render(), 'PickerField')[0].props.value, '2000-02-29');
  app.retry(); await app.submit();
  assert.equal(app.navigation[0], '/(user)/home'); assert.equal(app.posts.length, 0);
});

test('repeated signup and profile submissions send only one request while pending', async () => {
  let releaseSignup, releaseSave;
  const postGate = new Promise(resolve => { releaseSignup = resolve; });
  const putGate = new Promise(resolve => { releaseSave = resolve; });
  const app = harness({ signup: true, postGate, putGate }); fillSignup(app);
  const signupButton = elements(app.render(), 'Button')[0];
  const creating = signupButton.props.onPress(); await signupButton.props.onPress();
  assert.equal(app.posts.length, 1); releaseSignup(); await creating;
  app.openOnboarding(); fillDetails(app);
  const saveButton = elements(app.render(), 'Button')[0];
  const saving = saveButton.props.onPress(); await saveButton.props.onPress();
  assert.equal(app.puts.length, 1); assert.equal(app.navigation.length, 1);
  assert.ok(app.fields().every(field => field.props.editable === false));
  releaseSave(); await saving; assert.equal(app.navigation.length, 2);
});

test('an expired onboarding session returns to login without a profile write', async () => {
  const app = harness(); fillDetails(app); app.state.user = null; app.state.token = null;
  await app.submit(); assert.equal(app.puts.length, 0); assert.equal(app.navigation[0], '/(auth)/login');
});

test('opening the onboarding URL as a guest redirects to sign in', () => {
  const context = { exports: {}, React, Redirect: 'Redirect', useAuthStore: select => select({ user: null }),
    useSegments: () => ['(flows)', '[flow]'], useFlowNavigation: () => ({}),
    useLocalSearchParams: () => ({ flow: 'user-details' }),
  };
  vm.runInNewContext(compileFunctions('FlowScreens.tsx', ['DesignFlow']), context);
  const result = context.exports.default();
  assert.equal(result.type, 'Redirect'); assert.equal(result.props.href, '/(auth)/login');
});

const completedUser = { ...signupUser, phone: '09123456789', birthdate: '2000-02-29', gender: 'Female' };
for (const field of ['name', 'email', 'phone', 'birthdate', 'gender']) {
  test(`login returns to onboarding when saved ${field} is missing`, async () => {
    const app = harness({ loginUser: { ...completedUser, [field]: null }, params: { returnShopId: '101' } });
    app.edit('Email address', signupUser.email); app.edit('Password', 'Password123'); await app.submit();
    assert.equal(app.navigation[0].flow, 'user-details');
    assert.equal(app.navigation[0].returnShopId, '101');
  });
}

test('completed users go directly home on login and incomplete shop owners resume shop mode after saving', async () => {
  const complete = harness({ loginUser: completedUser });
  complete.edit('Email address', signupUser.email); complete.edit('Password', 'Password123'); await complete.submit();
  assert.equal(complete.navigation[0], '/(user)/home');
  const owner = harness({ loginUser: { ...signupUser, isShopOwner: true } });
  owner.edit('Email address', signupUser.email); owner.edit('Password', 'Password123'); await owner.submit();
  assert.equal(owner.navigation[0].flow, 'user-details');
  owner.openOnboarding(); fillDetails(owner); await owner.submit();
  assert.equal(owner.navigation.at(-1), '/shop/home');
});

test('the splash entry point also returns incomplete restored users to onboarding', () => {
  const app = harness(); app.openSplash();
  elements(app.render(), 'Pressable')[0].props.onPress();
  assert.equal(app.navigation[0].flow, 'user-details');
});

test('login back button returns directly to the landing page', () => {
  const app = harness({ loginUser: signupUser });
  const back = elements(app.render(), 'Pressable').find(button =>
    elements(button.props.children, 'Txt').some(label => label.props.children === 'Back to home'));
  back.props.onPress();
  assert.deepEqual(app.navigation, ['/(onboarding)/welcome']);
});
