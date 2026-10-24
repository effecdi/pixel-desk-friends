// 핵심 로직 — Electron 없이도 돌아감 (check.js 로 그대로 검사 가능)
// AI·외부 서버 호출 없음. 전부 이 컴퓨터 안에서만 동작.
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const run = (cmd, args) => new Promise(res => execFile(cmd, args, { timeout: 4000 }, (e, out) => res(e ? '' : String(out).trim())));
const osa = s => run('osascript', ['-e', s]);
const BROWSERS = /^(Google Chrome|Arc|Brave Browser|Microsoft Edge|Whale|Naver Whale|Chromium)$/;

// ---------- 설정 ----------
const DEFAULTS = {
  nag: true,
  pets: true,
  checkEverySec: 3,
  shoutAfterSec: 60,
  coverAfterSec: 180,
  playSites: ['youtube.com', 'netflix.com', 'instagram.com', 'tiktok.com', 'twitch.tv', 'x.com', 'twitter.com', 'chzzk.naver.com', 'sooplive.co.kr', 'comic.naver.com', 'coupang.com'],
  playApps: ['Steam', 'League of Legends', 'KakaoTalk'],
  workSites: ['github.com', 'figma.com', 'notion.so', 'docs.google.com', 'claude.ai'],
  workApps: ['Visual Studio Code', 'Cursor', 'Figma', 'Xcode', '터미널', 'Terminal'],
  meetingApps: ['zoom.us', 'Microsoft Teams', 'Webex', 'FaceTime'],
  meetingSites: ['meet.google.com', 'zoom.us/j', 'teams.microsoft.com'],
  clean: {
    folderName: '정리됨',
    skipNewerThanHours: 24,
    protectExts: ['pem', 'key', 'p12', 'p8', 'cer', 'crt', 'keystore', 'jks', 'mobileprovision', 'env', 'ovpn', 'kdbx', 'gpg', 'asc'],
    rules: [
      { folder: '스크린샷', names: ['스크린샷', '화면 기록', 'Screenshot', 'Screen Shot', 'Screen Recording', '카톡캡처'], exts: [] },
      { folder: '설치파일', names: [], exts: ['dmg', 'pkg', 'mpkg', 'exe', 'msi', 'apk', 'aab', 'ipa'] },
      { folder: '디자인', names: [], exts: ['ai', 'psd', 'fig', 'sketch', 'xd', 'indd', 'eps'] },
      { folder: '이미지·영상', names: [], exts: ['png', 'jpg', 'jpeg', 'gif', 'heic', 'webp', 'svg', 'mp4', 'mov', 'avi', 'mkv', 'webm', 'mp3', 'wav', 'm4a'] },
      { folder: '문서', names: [], exts: ['pdf', 'hwp', 'hwpx', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'pages', 'numbers', 'txt', 'md', 'rtf'] },
      { folder: '압축파일', names: [], exts: ['zip', 'rar', '7z', 'tar', 'gz', 'alz', 'egg'] },
    ],
    otherFolder: '기타',
  },
  positions: null, // { mom:{x,y}, house:{x,y}, cushion:{x,y} } — 드래그하면 저장됨
};
const clone = o => JSON.parse(JSON.stringify(o));
// 예전 설정 이름(distractions 등)도 읽어줌
function normalizeConfig(c = {}) {
  const cfg = { ...clone(DEFAULTS), ...c };
  if (c.distractions && !c.playSites) cfg.playSites = c.distractions;
  if (c.distractionApps && !c.playApps) cfg.playApps = c.distractionApps;
  if (c.meetingUrls && !c.meetingSites) cfg.meetingSites = c.meetingUrls;
  cfg.clean = { ...clone(DEFAULTS.clean), ...(c.clean || {}) };
  if (c.cleanSkipNewerThanHours != null && !(c.clean && c.clean.skipNewerThanHours != null)) cfg.clean.skipNewerThanHours = c.cleanSkipNewerThanHours;
  for (const k of ['distractions', 'distractionApps', 'meetingUrls', 'cleanSkipNewerThanHours']) delete cfg[k];
  return cfg;
}
function loadConfig(p) {
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
  return normalizeConfig(raw);
}
const saveConfig = (p, cfg) => fs.writeFileSync(p, JSON.stringify(cfg, null, 2));

// ---------- 1) 지금 보고 있는 것 ----------
async function frontInfo() {
  // lsappinfo: macOS 기본 명령, 권한 없이 앞 앱 이름을 알려줌
  const asn = await run('lsappinfo', ['front']);
  const nm = await run('lsappinfo', ['info', '-only', 'name', asn]);
  const appName = (nm.match(/"LSDisplayName"="([^"]*)"/) || [])[1] || '';
  let url = '', title = '';
  // 브라우저 탭 주소는 AppleScript 로 읽음 (처음 한 번 "자동화" 권한 창이 뜸)
  if (BROWSERS.test(appName)) {
    [url = '', title = ''] = (await osa(`tell application "${appName}" to get {URL, title} of active tab of front window`)).split(', ');
  } else if (appName === 'Safari') {
    [url = '', title = ''] = (await osa('tell application "Safari" to get {URL, name} of current tab of front window')).split(', ');
  }
  // 앞 창 위치/크기 (손쉬운 사용 권한 필요. 없으면 null → 화면 가운데로 감)
  let bounds = null;
  const n = (await osa('tell application "System Events" to tell (first application process whose frontmost is true) to get {position, size} of front window')).split(',').map(s => parseInt(s, 10));
  if (n.length === 4 && n.every(Number.isFinite)) bounds = { x: n[0], y: n[1], w: n[2], h: n[3] };
  return { appName, url, title, bounds };
}

// ---------- 2) 판정: 회의 > 작업 > 놀기 ----------
const findIn = (list, s) => (list || []).find(x => x && s.includes(String(x).toLowerCase())) || null;
function judge(cfg, f) {
  const low = ((f.url || '') + ' ' + (f.title || '')).toLowerCase();
  const app = f.appName || '';
  const hasUrl = !!f.url;
  if (cfg.meetingApps.includes(app) || (hasUrl && findIn(cfg.meetingSites, low))) return { state: 'meeting', meeting: true, distracted: false, hit: null };
  if (cfg.workApps.includes(app) || (hasUrl && findIn(cfg.workSites, low))) return { state: 'work', meeting: false, distracted: false, hit: null };
  const hit = cfg.playApps.find(a => a === app) || (hasUrl ? findIn(cfg.playSites, low) : null);
  return { state: hit ? 'play' : 'neutral', meeting: false, distracted: !!hit, hit };
}

// ---------- 3) 바탕화면 청소 ----------
function classify(c, name) {
  const ext = path.extname(name).slice(1).toLowerCase();
  for (const r of c.rules) {
    if ((r.names || []).some(p => p && name.toLowerCase().startsWith(String(p).toLowerCase()))) return r.folder;
    if ((r.exts || []).map(e => String(e).toLowerCase().replace(/^\./, '')).includes(ext) && ext) return r.folder;
  }
  return c.otherFolder || '기타';
}
function planClean(desktop, cleanCfg) {
  const c = { ...clone(DEFAULTS.clean), ...(cleanCfg || {}) };
  const cutoff = Date.now() - c.skipNewerThanHours * 3600 * 1000;
  const protect = c.protectExts.map(e => String(e).toLowerCase().replace(/^\./, ''));
  const items = [], skipped = [];
  for (const name of fs.readdirSync(desktop)) {
    if (name.startsWith('.') || name === c.folderName) continue;
    const full = path.join(desktop, name);
    let st; try { st = fs.lstatSync(full); } catch { continue; }
    if (st.isSymbolicLink()) { skipped.push({ name, why: '바로가기' }); continue; }
    if (st.isDirectory()) { skipped.push({ name, why: '폴더' }); continue; }
    const ext = path.extname(name).slice(1).toLowerCase();
    if (protect.includes(ext) || /^\.env/.test(name) || /id_rsa|id_ed25519/.test(name)) { skipped.push({ name, why: '보안 파일' }); continue; }
    if (c.skipNewerThanHours > 0 && st.mtimeMs > cutoff) { skipped.push({ name, why: `${c.skipNewerThanHours}시간 안에 수정한 파일` }); continue; }
    items.push({ name, cat: classify(c, name) });
  }
  return { items, skipped };
}
function uniqueDest(dir, name) {
  let dest = path.join(dir, name), i = 2;
  const ext = path.extname(name), base = path.basename(name, ext);
  while (fs.existsSync(dest)) dest = path.join(dir, `${base} (${i++})${ext}`);
  return dest;
}
// 파일 1개 이동 (삭제 없음). 같은 이름이 있으면 "이름 (2).pdf" 로 피함
function moveOne(desktop, folderName, name, cat) {
  const from = path.join(desktop, name), dir = path.join(desktop, folderName, cat);
  fs.mkdirSync(dir, { recursive: true });
  const to = uniqueDest(dir, name);
  fs.renameSync(from, to);
  return { from, to };
}
function writeLog(logDir, moved) {
  if (!moved.length) return null;
  fs.mkdirSync(logDir, { recursive: true });
  const p = path.join(logDir, `clean-${Date.now()}.json`);
  fs.writeFileSync(p, JSON.stringify(moved, null, 1));
  return p;
}
// 되돌리기: 마지막 기록을 거꾸로 옮김
function undoLast(logDir) {
  if (!fs.existsSync(logDir)) return 0;
  const logs = fs.readdirSync(logDir).filter(f => f.endsWith('.json')).sort();
  if (!logs.length) return 0;
  const p = path.join(logDir, logs.at(-1));
  let n = 0;
  for (const m of JSON.parse(fs.readFileSync(p, 'utf8')).reverse()) {
    try { if (fs.existsSync(m.to) && !fs.existsSync(m.from)) { fs.mkdirSync(path.dirname(m.from), { recursive: true }); fs.renameSync(m.to, m.from); n++; } } catch {}
  }
  fs.renameSync(p, p.replace(/\.json$/, '.undone'));
  return n;
}
// Finder 바탕화면 아이콘 위치 (자동화 권한 필요. 실패하면 빈 객체 → 앱이 대신 줄 세워 그림)
async function desktopPositions() {
  // 이름·위치를 한 번에 가져와서 빠름 (아이콘 수백 개도 1초 안쪽)
  const out = await new Promise(res => execFile('osascript', ['-e', `tell application "Finder"
    set ns to name of every item of desktop
    set ps to desktop position of every item of desktop
  end tell
  set o to ""
  repeat with k from 1 to count of ns
    set p to item k of ps
    set o to o & (item k of ns) & tab & (item 1 of p) & tab & (item 2 of p) & linefeed
  end repeat
  return o`], { timeout: 15000 }, (e, so) => res(e ? '' : String(so))));
  const pos = {};
  out.split('\n').forEach(l => { const [n, x, y] = l.split('\t'); if (n && x) pos[n] = { x: Number(x), y: Number(y) }; });
  return pos;
}

// ---------- 4) 자동 실행 / 앱 지우기 ----------
const AGENT_ID = 'com.pixel-desk-friends';
const agentPath = () => path.join(os.homedir(), 'Library', 'LaunchAgents', `${AGENT_ID}.plist`);
function setAutostart(on, appDir, electronBin) {
  const p = agentPath();
  if (!on) { try { fs.unlinkSync(p); } catch {} return false; }
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${AGENT_ID}</string>
  <key>ProgramArguments</key><array><string>${electronBin}</string><string>${appDir}</string></array>
  <key>RunAtLoad</key><true/>
</dict></plist>
`);
  return true;
}
const isAutostart = () => fs.existsSync(agentPath());
// 휴지통으로 옮김 (영구 삭제 아님 — 휴지통에서 되살릴 수 있음)
function toTrash(p, trashDir = path.join(os.homedir(), '.Trash')) {
  if (!p || !fs.existsSync(p)) return null;
  fs.mkdirSync(trashDir, { recursive: true });
  const dest = uniqueDest(trashDir, path.basename(p));
  try { fs.renameSync(p, dest); }
  catch { fs.cpSync(p, dest, { recursive: true }); fs.rmSync(p, { recursive: true, force: true }); } // 다른 디스크면 복사 후 정리
  return dest;
}
// 앱 지우기: 앱 폴더 + 설정·기록 + 자동실행 → 휴지통. 바탕화면 '정리됨' 폴더(내 파일)는 절대 안 건드림
function uninstallTargets(appDir, userDataDir) {
  return [appDir, userDataDir, agentPath()].filter(p => p && fs.existsSync(p));
}
function uninstall(appDir, userDataDir, trashDir) {
  try { fs.unlinkSync(agentPath()); } catch {}
  return [userDataDir, appDir].map(p => toTrash(p, trashDir)).filter(Boolean);
}

module.exports = { DEFAULTS, loadConfig, saveConfig, normalizeConfig, frontInfo, judge, classify, planClean, moveOne, writeLog, undoLast, desktopPositions, setAutostart, isAutostart, agentPath, toTrash, uninstallTargets, uninstall };
