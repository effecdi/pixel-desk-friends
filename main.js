// 픽셀 데스크 친구 — 메인 프로세스
// 잔소리 엄마(딴짓 감시) + 청소 냥멍(바탕화면 정리). AI·외부 서버 호출 없음.
// 화면 전체를 덮는 투명·클릭 통과 창 1개 + 메뉴바 아이콘 + 설정 창.
const { app, BrowserWindow, Tray, Menu, nativeImage, screen, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const lib = require('./lib');

app.setName('pixel-desk-friends'); // 설정 저장 위치: ~/Library/Application Support/pixel-desk-friends
const CFG_PATH = process.env.PIXEL_CFG || path.join(app.getPath('userData'), 'config.json');
let cfg = lib.loadConfig(CFG_PATH);
const expand = p => p.replace(/^~/, os.homedir());
const DEMO = !!cfg.demo; // 녹화용 데모 설정(가짜 바탕화면 폴더)일 때만 true
const DESKTOP = DEMO ? expand(cfg.demo.desktopDir) : path.join(os.homedir(), 'Desktop');
const LOG_DIR = path.join(app.getPath('userData'), 'undo');
const saveCfg = () => lib.saveConfig(CFG_PATH, cfg);

let win, tray, settingsWin = null, tickTimer = null;
let state = { distractedSince: 0, level: 0, meeting: false, snoozeUntil: 0, calm: 0 };
const send = (ch, d) => win && !win.isDestroyed() && win.webContents.send(ch, d);

// ---------- 잔소리 루프 ----------
// 앞 앱/탭 주소를 읽고 → 설정 목록과 비교 → 머문 시간에 따라 1·2·3단계
async function tick() {
  if (!cfg.nag || !win) return;
  const f = await lib.frontInfo();
  const j = lib.judge(cfg, f);
  if (j.meeting !== state.meeting) { state.meeting = j.meeting; send('meeting', j.meeting); }
  if (j.meeting) return;
  if (j.distracted) state.calm = 0; else state.calm++;
  const now = Date.now();
  if (j.distracted && now > state.snoozeUntil) {
    if (!state.distractedSince) state.distractedSince = now;
    const sec = (now - state.distractedSince) / 1000;
    const level = sec >= cfg.coverAfterSec ? 3 : sec >= cfg.shoutAfterSec ? 2 : 1;
    if (level > state.level) {
      state.level = level;
      const wa = screen.getPrimaryDisplay().workArea;
      const b = f.bounds || (DEMO && cfg.demo.targetBounds ? { ...cfg.demo.targetBounds, x: cfg.demo.targetBounds.x + wa.x, y: cfg.demo.targetBounds.y + wa.y } : null);
      send('nag', { level, bounds: b ? { x: b.x - wa.x, y: b.y - wa.y, w: b.w, h: b.h } : null, hit: j.hit });
    }
  } else if (!j.distracted && state.distractedSince && state.calm >= 2) { // 주소 읽기가 한 번 비는 경우가 있어 2번 연속 확인
    const wasLevel = state.level;
    state.distractedSince = 0; state.level = 0;
    send('praise', { wasLevel });
  }
}
function restartTick() { clearInterval(tickTimer); tickTimer = setInterval(tick, Math.max(1, cfg.checkEverySec) * 1000); }

// ---------- 바탕화면 청소 ----------
let session = null, leftovers = [];
function moveOne(name, cat) {
  try { const m = lib.moveOne(DESKTOP, cfg.clean.folderName, name, cat); session && session.push(m); } catch { /* 사용 중 파일 등은 건너뜀 */ }
}
function finishClean() {
  leftovers.forEach(i => moveOne(i.name, i.cat)); leftovers = []; // 화면 밖(다른 모니터) 아이콘은 마지막에 한꺼번에
  if (session) lib.writeLog(LOG_DIR, session);
  session = null;
}
async function iconImg(full) {
  try { const t = await nativeImage.createThumbnailFromPath(full, { width: 128, height: 128 }); if (!t.isEmpty()) return t.toDataURL(); } catch {}
  try { return (await app.getFileIcon(full, { size: 'large' })).toDataURL(); } catch { return ''; }
}
// 데모: 가짜 바탕화면 폴더를 아이콘처럼 그림
async function sendDemoIcons(folderKeys = []) {
  const L = cfg.demo.layout;
  const names = fs.readdirSync(DESKTOP).filter(n => !n.startsWith('.') && n !== cfg.clean.folderName).sort();
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list = [];
  for (let i = 0; i < names.length; i++) {
    const col = i % L.cols, row = Math.floor(i / L.cols);
    list.push({ name: names[i], label: names[i], img: await iconImg(path.join(DESKTOP, names[i])), x: L.x + col * L.dx + (rnd() - .5) * L.jitter, y: L.y + row * L.dy + (rnd() - .5) * L.jitter });
  }
  const F = cfg.demo.folderRow;
  for (let i = 0; i < folderKeys.length; i++) {
    const dir = path.join(DESKTOP, cfg.clean.folderName, folderKeys[i]); fs.mkdirSync(dir, { recursive: true });
    list.push({ name: 'folder:' + folderKeys[i], label: folderKeys[i], img: await iconImg(dir), x: F.x + i * F.dx, y: F.y, hidden: true });
  }
  send('icons', list);
}
// 실제: Finder 아이콘 위치를 읽어 그 자리에서 물고 감 (권한 없으면 오른쪽에 줄 세워 그림)
async function sendRealIcons(items) {
  const wa = screen.getPrimaryDisplay().workArea;
  const sorted = path.join(DESKTOP, cfg.clean.folderName);
  fs.mkdirSync(sorted, { recursive: true });
  let pos = await lib.desktopPositions(); // 실패(권한 없음)면 빈 객체 → 바로 대체 배치
  if (Object.keys(pos).length && !pos[cfg.clean.folderName]) { await new Promise(r => setTimeout(r, 700)); pos = await lib.desktopPositions(); }
  const finder = Object.keys(pos).length > 0;
  const list = [], anim = []; leftovers = [];
  items.forEach((it, i) => {
    let p = pos[it.name];
    if (!finder) p = { x: wa.x + wa.width - 90 - Math.floor(i / 8) * 110, y: wa.y + 70 + (i % 8) * 110 };
    const lx = p ? p.x - wa.x : -1, ly = p ? p.y - wa.y : -1;
    if (!p || lx < 0 || ly < 0 || lx > wa.width || ly > wa.height) { leftovers.push(it); return; }
    anim.push(it);
    list.push({ name: it.name, label: it.name, x: lx - 48, y: ly - 36, real: finder, hidden: finder });
  });
  for (const f of list) f.img = await iconImg(path.join(DESKTOP, f.name));
  const fp = pos[cfg.clean.folderName] || { x: wa.x + wa.width - 90, y: wa.y + wa.height - 120 };
  list.push({ name: 'folder:all', label: cfg.clean.folderName, img: await iconImg(sorted), x: fp.x - wa.x - 48, y: fp.y - wa.y - 36, hidden: true, overlay: finder });
  send('icons', list);
  return anim;
}
async function startClean(skipAsk = false) {
  let { items } = lib.planClean(DESKTOP, DEMO ? { ...cfg.clean, skipNewerThanHours: 0 } : cfg.clean);
  if (process.env.PIXEL_ONLY_PREFIX) items = items.filter(i => i.name.startsWith(process.env.PIXEL_ONLY_PREFIX)); // 검사용: 이 이름으로 시작하는 파일만
  if (!items.length) { send('say', '치울 파일이 없다냥! 깨끗해 ✨'); return; }
  const counts = {};
  items.forEach(i => counts[i.cat] = (counts[i.cat] || 0) + 1);
  const r = skipAsk ? { response: 0 } : await dialog.showMessageBox({
    type: 'question', buttons: ['정리하기', '취소'], defaultId: 0, cancelId: 1,
    message: `바탕화면 파일 ${items.length}개를 '${cfg.clean.folderName}' 폴더로 옮길까요?`,
    detail: Object.entries(counts).map(([k, v]) => `· ${k}  ${v}개`).join('\n') +
      `\n\n삭제는 하지 않아요. 폴더·보안 파일·${cfg.clean.skipNewerThanHours}시간 안에 수정한 파일은 건너뛰어요.\n메뉴의 '되돌리기'로 원래 자리로 돌릴 수 있어요.`,
  });
  if (r.response !== 0) return;
  session = [];
  const cats = Object.keys(counts);
  if (DEMO) {
    await sendDemoIcons(cats);
    send('clean-run', { items, folders: Object.fromEntries(cats.map(c => [c, 'folder:' + c])) });
  } else {
    const anim = await sendRealIcons(items);
    send('clean-run', { items: anim, folders: Object.fromEntries(cats.map(c => [c, 'folder:all'])), total: items.length });
  }
}
function undo() {
  const n = lib.undoLast(LOG_DIR);
  if (DEMO) sendDemoIcons();
  send('say', n ? `${n}개 원래 자리로 돌려놨다냥!` : '되돌릴 게 없다냥');
}

// ---------- 창 ----------
function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    x: wa.x, y: wa.y, width: wa.width, height: wa.height,
    transparent: true, frame: false, hasShadow: false, resizable: false, movable: false,
    focusable: false, skipTaskbar: true, alwaysOnTop: true, enableLargerThanScreen: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.on('did-finish-load', pushState);
  // 마우스가 캐릭터 위에 왔는지 확인용: 커서 위치를 계속 알려줌
  // (클릭 통과 상태에선 창이 마우스 이동을 못 받을 때가 있어서 직접 읽어서 보냄)
  let last = '';
  setInterval(() => {
    if (!win || win.isDestroyed()) return;
    const p = screen.getCursorScreenPoint(), key = p.x + ',' + p.y;
    if (key === last) return; last = key;
    const b = win.getBounds(); // 화면 해상도가 바뀌어도 맞게 현재 창 위치 기준
    send('cursor', { x: p.x - b.x, y: p.y - b.y });
  }, 50);
}
function defaultPositions() {
  const wa = screen.getPrimaryDisplay().workArea;
  return { mom: { x: wa.width - 140, y: wa.height - 90 }, house: { x: wa.width - 420, y: wa.height - 75 }, cushion: { x: wa.width - 270, y: wa.height - 36 } };
}
function pushState() {
  const wa = screen.getPrimaryDisplay().workArea;
  const raw = { ...defaultPositions(), ...(DEMO && cfg.demo.positions || {}), ...(cfg.positions || {}) };
  // 해상도가 바뀌어 화면 밖으로 나간 위치는 화면 안으로 당겨옴
  const clamp = q => ({ x: Math.max(0, Math.min(wa.width - 80, q.x)), y: Math.max(0, Math.min(wa.height - 70, q.y)) });
  const p = { mom: clamp(raw.mom), house: clamp(raw.house), cushion: clamp(raw.cushion) };
  send('positions', p);
  send('enabled', { nag: cfg.nag, pets: cfg.pets });
  if (DEMO) sendDemoIcons();
}

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 760, height: 720, minWidth: 620, minHeight: 560, title: '픽셀 데스크 친구 설정', backgroundColor: '#fff8ec',
    webPreferences: { preload: path.join(__dirname, 'preload-settings.js') },
  });
  settingsWin.setAlwaysOnTop(true, 'screen-saver', 1); // 캐릭터 창보다 위에 떠서 가려지지 않게
  settingsWin.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  if (app.dock) app.dock.show();
  settingsWin.on('closed', () => { settingsWin = null; if (app.dock) app.dock.hide(); });
}

function trayIcon() {
  const S = 16, buf = Buffer.alloc(S * S * 4);
  const px = ['..KK........KK..', '.KKKK......KKKK.', '.KKKKKKKKKKKKKK.', 'KKKKKKKKKKKKKKKK', 'KKK..KKKKKK..KKK', 'KKK..KKKKKK..KKK', 'KKKKKKK..KKKKKKK', 'KKKKKKKKKKKKKKKK', '.KKKKK.KK.KKKKK.', '..KKKKKKKKKKKK..', '...KKKKKKKKKK...', '................', '................', '................', '................', '................'];
  px.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'K') buf[(y * S + x) * 4 + 3] = 255; }));
  const img = nativeImage.createFromBitmap(buf, { width: S, height: S });
  img.setTemplateImage(true);
  return img;
}
function buildMenu() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '잔소리 엄마', type: 'checkbox', checked: cfg.nag, click: m => { cfg.nag = m.checked; saveCfg(); send('enabled', { nag: cfg.nag, pets: cfg.pets }); } },
    { label: '청소 냥멍', type: 'checkbox', checked: cfg.pets, click: m => { cfg.pets = m.checked; saveCfg(); buildMenu(); send('enabled', { nag: cfg.nag, pets: cfg.pets }); } },
    { type: 'separator' },
    { label: '청소해줘 🧹', enabled: cfg.pets, click: () => startClean() },
    { label: '되돌리기 (마지막 청소)', click: undo },
    { type: 'separator' },
    { label: '설정…', click: openSettings },
    { type: 'separator' },
    { label: '종료', click: () => app.quit() },
  ]));
}

// ---------- 메인 창 ↔ 렌더러 ----------
ipcMain.on('mouse', (_e, over) => win && win.setIgnoreMouseEvents(!over, { forward: true }));
ipcMain.on('dismiss-cover', () => { state.snoozeUntil = Date.now() + 5 * 60 * 1000; state.distractedSince = 0; state.level = 0; });
ipcMain.on('move-one', (_e, { name, cat }) => moveOne(name, cat));
ipcMain.on('clean-finished', () => finishClean());
// 캐릭터 우클릭 메뉴: 메뉴바 아이콘을 못 찾아도 여기서 숨기기·종료 가능
ipcMain.on('context-menu', (_e, who) => {
  const setEnabled = (k, v) => { cfg[k] = v; saveCfg(); buildMenu(); send('enabled', { nag: cfg.nag, pets: cfg.pets }); };
  Menu.buildFromTemplate([
    ...(who === 'mom' ? [{ label: '엄마 숨기기', click: () => setEnabled('nag', false) }] : [{ label: '냥멍 숨기기', click: () => setEnabled('pets', false) }]),
    ...(who !== 'mom' ? [{ label: '청소해줘 🧹', click: () => startClean() }] : []),
    { type: 'separator' },
    { label: '설정…', click: openSettings },
    { label: '종료 (바탕화면에서 없애기)', click: () => app.quit() },
  ]).popup({ window: win });
});
ipcMain.on('save-positions', (_e, p) => { cfg.positions = { ...(cfg.positions || {}), ...p }; saveCfg(); });

// ---------- 설정 창 ↔ 메인 ----------
ipcMain.handle('cfg:get', () => ({ cfg, defaults: lib.DEFAULTS, autostart: lib.isAutostart(), paths: { config: CFG_PATH, app: __dirname, userData: app.getPath('userData'), desktop: DESKTOP } }));
ipcMain.handle('cfg:save', (_e, next) => {
  cfg = lib.normalizeConfig({ ...next, demo: cfg.demo, positions: cfg.positions });
  saveCfg(); buildMenu(); restartTick();
  send('enabled', { nag: cfg.nag, pets: cfg.pets });
  state = { distractedSince: 0, level: 0, meeting: false, snoozeUntil: 0, calm: 0 };
  return true;
});
ipcMain.handle('cfg:preview-clean', () => lib.planClean(DESKTOP, cfg.clean));
ipcMain.handle('cfg:reset-positions', () => { cfg.positions = null; saveCfg(); pushState(); return true; });
ipcMain.handle('cfg:autostart', (_e, on) => lib.setAutostart(on, __dirname, process.execPath));
ipcMain.handle('cfg:open', (_e, which) => shell.showItemInFolder(which === 'config' ? CFG_PATH : path.join(DESKTOP, cfg.clean.folderName)));
ipcMain.handle('cfg:quit', () => { setTimeout(() => app.quit(), 100); return true; });
ipcMain.handle('cfg:uninstall', async () => {
  const targets = lib.uninstallTargets(__dirname, app.getPath('userData'));
  const r = await dialog.showMessageBox(settingsWin, {
    type: 'warning', buttons: ['지우기', '취소'], defaultId: 1, cancelId: 1,
    message: '픽셀 데스크 친구를 지울까요?',
    detail: `아래 항목을 휴지통으로 옮겨요 (휴지통에서 되살릴 수 있어요):\n${targets.map(t => '· ' + t.replace(os.homedir(), '~')).join('\n')}\n\n바탕화면 '${cfg.clean.folderName}' 폴더와 그 안의 내 파일은 그대로 둬요.`,
  });
  if (r.response !== 0) return false;
  const ud = app.getPath('userData');
  lib.uninstall(__dirname, ud);
  // Electron 이 꺼지면서 설정 폴더(캐시)를 다시 만들기 때문에, 꺼진 뒤에 한 번 더 휴지통으로
  require('child_process').spawn('/bin/sh', ['-c', 'sleep 2; [ -d "$D" ] && mv "$D" "$HOME/.Trash/pixel-desk-friends-cache-$(date +%s)"'],
    { detached: true, stdio: 'ignore', env: { ...process.env, D: ud } }).unref();
  app.quit();
  return true;
});

// 데모 녹화용: 파일로 명령 받기
function watchCommands() {
  // 개발·검사용: 데모 설정 또는 PIXEL_CMD_FILE 환경변수가 있을 때만 켜짐
  const file = process.env.PIXEL_CMD_FILE || (DEMO && cfg.demo.commandFile);
  if (!file) return;
  const f = expand(file);
  setInterval(() => {
    if (!fs.existsSync(f)) return;
    const c = fs.readFileSync(f, 'utf8').trim(); fs.unlinkSync(f);
    if (c === 'clean') startClean(true);
    if (c === 'clean-ask') startClean();
    if (c === 'undo') undo();
    if (c === 'settings') openSettings();
    if (c === 'quit') app.quit();
  }, 300);
}

// 해상도·모니터가 바뀌면 캐릭터 창을 새 화면 크기에 다시 맞춤
function refitWindow() {
  if (!win || win.isDestroyed()) return;
  const wa = screen.getPrimaryDisplay().workArea, b = win.getBounds();
  if (b.x === wa.x && b.y === wa.y && b.width === wa.width && b.height === wa.height) return;
  win.setBounds(wa);
  win.webContents.reload(); // 다시 그리면서 위치도 새 화면 기준으로
}

// 이미 켜져 있는데 또 실행하면(npm start 두 번) 캐릭터를 겹쳐 띄우지 않고 설정 창을 열어줌
// → 메뉴바 아이콘을 못 찾을 때도 터미널에서 npm start 한 번이면 설정으로 들어갈 수 있음
if (!app.requestSingleInstanceLock()) { app.quit(); }
else app.on('second-instance', () => { cfg.nag = true; cfg.pets = true; saveCfg(); buildMenu(); send('enabled', { nag: cfg.nag, pets: cfg.pets }); openSettings(); });

app.whenReady().then(() => {
  if (app.dock) app.dock.hide();
  if (!fs.existsSync(CFG_PATH)) { fs.mkdirSync(path.dirname(CFG_PATH), { recursive: true }); saveCfg(); }
  createWindow();
  ['display-metrics-changed', 'display-added', 'display-removed'].forEach(ev => screen.on(ev, () => setTimeout(refitWindow, 500)));
  setInterval(refitWindow, 5000); // 놓친 변경 대비
  tray = new Tray(trayIcon());
  tray.setToolTip('픽셀 데스크 친구');
  buildMenu();
  restartTick();
  watchCommands();
});
app.on('window-all-closed', e => e.preventDefault());
