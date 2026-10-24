// 작동 확인용 (Electron 없이 실행)
//   node check.js watch          → 1초마다 "앞 앱 / 탭 주소 / 판정" 출력 (Ctrl+C 로 종료)
//   node check.js clean [폴더]   → 청소 미리보기만 (파일은 절대 안 옮김)
//   node check.js selftest       → 임시 폴더에서 판정·분류·이동·되돌리기·앱 지우기까지 실제로 검사
const fs = require('fs'), os = require('os'), path = require('path');
const lib = require('./lib');
const CFG = process.env.PIXEL_CFG || path.join(os.homedir(), 'Library', 'Application Support', 'pixel-desk-friends', 'config.json');
const cfg = lib.loadConfig(CFG);
const [cmd, arg] = process.argv.slice(2);
const LABEL = { meeting: '회의 중(엄마 숨음)', work: '작업 중', play: '딴짓!', neutral: '그냥 앱' };

(async () => {
  if (cmd === 'watch') {
    for (;;) {
      const f = await lib.frontInfo(), j = lib.judge(cfg, f);
      console.log(`${new Date().toLocaleTimeString()}  앱=${f.appName || '?'}  주소=${f.url || '-'}  → ${LABEL[j.state]}${j.hit ? ` (${j.hit})` : ''}  창=${f.bounds ? JSON.stringify(f.bounds) : '모름(손쉬운 사용 권한 없음)'}`);
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  if (cmd === 'clean') {
    const dir = arg || path.join(os.homedir(), 'Desktop');
    const { items, skipped } = lib.planClean(dir, cfg.clean);
    const by = {}; items.forEach(i => (by[i.cat] = by[i.cat] || []).push(i.name));
    console.log(`[미리보기] ${dir}\n옮길 파일 ${items.length}개 → '${cfg.clean.folderName}' 폴더 (실제로 옮기지 않음)`);
    for (const [k, v] of Object.entries(by)) console.log(`  ${k} ${v.length}개`);
    console.log(`건너뜀 ${skipped.length}개: ` + Object.entries(skipped.reduce((a, s) => (a[s.why] = (a[s.why] || 0) + 1, a), {})).map(([k, v]) => `${k} ${v}`).join(', '));
    return;
  }
  if (cmd === 'selftest') {
    const results = [];
    const t = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? '✅' : '❌'} ${name}${info ? '  ' + info : ''}`); };
    const d = lib.normalizeConfig({});

    // 판정
    t('유튜브 = 딴짓', lib.judge(d, { appName: 'Google Chrome', url: 'https://www.youtube.com/watch?v=1' }).state === 'play');
    t('깃허브 = 작업', lib.judge(d, { appName: 'Google Chrome', url: 'https://github.com/x' }).state === 'work');
    t('구글밋 = 회의', lib.judge(d, { appName: 'Google Chrome', url: 'https://meet.google.com/abc' }).state === 'meeting');
    t('작업 앱(VS Code) = 작업', lib.judge(d, { appName: 'Visual Studio Code' }).state === 'work');
    t('노는 앱(Steam) = 딴짓', lib.judge(d, { appName: 'Steam' }).state === 'play');
    t('작업 목록이 노는 목록보다 우선', lib.judge({ ...d, workSites: ['youtube.com/@mychannel'] }, { appName: 'Safari', url: 'https://youtube.com/@mychannel/videos' }).state === 'work');
    t('예전 설정 이름도 읽음', lib.normalizeConfig({ distractions: ['abc.com'] }).playSites[0] === 'abc.com');

    // 분류 규칙 (설정에서 바꾼 규칙이 그대로 쓰이는지)
    const custom = { ...d.clean, rules: [{ folder: '영수증', names: ['영수증'], exts: [] }, ...d.clean.rules] };
    t('파일명 규칙이 확장자보다 먼저', lib.classify(custom, '영수증_10월.pdf') === '영수증');
    t('확장자 규칙', lib.classify(d.clean, 'a.HWP') === '문서');
    t('규칙에 없으면 기타', lib.classify(d.clean, 'build.log') === '기타');

    // 이동 → 되돌리기
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-selftest-')), log = path.join(tmp, '_log');
    const names = ['스크린샷 2026-10-24 오후 3.12.04.png', '최종_진짜최종.pdf', 'IMG_4821.jpg', 'Figma.dmg', '압축풀기전.zip', '메모'];
    const old = new Date(Date.now() - 48 * 3600e3);
    for (const n of [...names, 'server.pem']) { fs.writeFileSync(path.join(tmp, n), 'x'); fs.utimesSync(path.join(tmp, n), old, old); }
    fs.mkdirSync(path.join(tmp, '내 폴더'));
    fs.writeFileSync(path.join(tmp, '방금 만든 파일.txt'), 'new');
    const { items, skipped } = lib.planClean(tmp, d.clean);
    t('옮길 파일 6개 / 건너뜀 3개(폴더·최근파일·보안파일)', items.length === 6 && skipped.length === 3, skipped.map(s => `${s.name}(${s.why})`).join(', '));
    const moved = items.map(i => lib.moveOne(tmp, d.clean.folderName, i.name, i.cat));
    lib.writeLog(log, moved);
    const after = fs.readdirSync(tmp).filter(n => !n.startsWith('_')).sort();
    t('이동 후 바탕화면에 남은 것', after.join() === ['server.pem', '내 폴더', '방금 만든 파일.txt', '정리됨'].sort().join(), after.join(', '));
    t('삭제된 파일 없음', moved.every(m => fs.existsSync(m.to)));
    t('되돌리기로 6개 원위치', lib.undoLast(log) === 6 && names.every(n => fs.existsSync(path.join(tmp, n))));
    fs.rmSync(tmp, { recursive: true, force: true });

    // 앱 지우기 (가짜 앱 폴더로 실제 실행, 가짜 휴지통에 들어가는지 확인)
    const fake = fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-uninstall-'));
    const appDir = path.join(fake, 'pixel-desk-friends'), ud = path.join(fake, 'userdata'), trash = path.join(fake, 'Trash'), desk = path.join(fake, 'Desktop', '정리됨', '문서');
    fs.mkdirSync(appDir, { recursive: true }); fs.writeFileSync(path.join(appDir, 'main.js'), '');
    fs.mkdirSync(ud, { recursive: true }); fs.writeFileSync(path.join(ud, 'config.json'), '{}');
    fs.mkdirSync(desk, { recursive: true }); fs.writeFileSync(path.join(desk, '내파일.pdf'), 'x');
    const gone = lib.uninstall(appDir, ud, trash);
    t('앱 지우기: 앱 폴더·설정이 휴지통으로', !fs.existsSync(appDir) && !fs.existsSync(ud) && gone.length === 2 && gone.every(p => fs.existsSync(p)));
    t('앱 지우기: 정리됨 폴더 속 내 파일은 그대로', fs.existsSync(path.join(desk, '내파일.pdf')));
    fs.rmSync(fake, { recursive: true, force: true });

    const ok = results.every(Boolean);
    console.log(ok ? `\n전부 통과 (${results.length}개)` : `\n실패 있음 (${results.filter(r => !r).length}/${results.length})`);
    process.exit(ok ? 0 : 1);
  }
  console.log('사용법: node check.js watch | clean [폴더] | selftest');
})();
