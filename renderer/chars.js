// 픽셀 캐릭터 3종: 잔소리 엄마(24x32), 청소 고양이·강아지(24x18, 오른쪽 보는 옆모습)
(function (root) {
  const fit = rows => rows.map(r => (r + '.'.repeat(24)).slice(0, 24));
  const set = (rows, r, c, ch) => { const a = rows[r].split(''); a[c] = ch; rows[r] = a.join(''); };

  // ---------- 엄마 ----------
  const MOM_PAL = {
    K: '#1d1416', H: '#5b3424', h: '#7e4c33', S: '#f6d2bd', s: '#ee9f96', E: '#231a1c', W: '#ffffff',
    M: '#c8505f', m: '#7a2a36', A: '#ff8fab', a: '#e0607f', J: '#8a6bc0', j: '#6b4f9e',
    L: '#3c3346', F: '#7b5b4a', Y: '#ffd84a', T: '#c9ced8', t: '#9aa0ad',
  };
  const MOM_HEAD = [
    '.....KK..KKKKKK..KK.....',
    '....KhhKKHHHHHHKKhhK....',
    '...KhHHhHHHhHHHHhHHhK...',
    '...KHHhHHHHHHHHHHhHHK...',
    '..KHhHHHHhHHHHHhHHHhHK..',
    '..KHHHHHHHHHHHHHHHHHHK..',
    '..KHHHHSSSSSSSSSSHHHHK..',
    '..KHHHSSSSSSSSSSSSHHHK..',
    '..KHHSSKKSSSSSSKKSSHHK..',
    '..KHHSSSSSSSSSSSSSSHHK..',
    '..KHHSSSEESSSSEESSSHHK..',
    '..KHHSSSEESSSSEESSSHHK..',
    '..KHHSSSSSSSSSSSSSSHHK..',
    '..KHHSsSSSSSSSSSSsSHHK..',
    '..KHHSsSSSSMMSSSSsSHHK..',
    '...KHHSSSSSSSSSSSSHHK...',
    '....KKHSSSSSSSSSSHKK....',
    '......KKSSSSSSSSKK......',
  ];
  const MOM_BODY = [
    '....KJJJJJSSSSJJJJJK....',
    '...KJJJJAAAAAAAAJJJJK...',
    '..KJJJJJAAAAAAAAJJJJJK..',
    '..KJJJJJAAAaaAAAJJJJJK..',
    '..KJJJJJAAAAAAAAJJJJJK..',
    '..SJJJJAAAAAAAAAAJJJJS..',
    '..SSJJJAAAAAAAAAAJJJSS..',
    '....JJJAAAAAAAAAAJJJ....',
    '....JJJAAAAAAAAAAJJJ....',
  ];
  const MOM_LEGS = {
    stand: ['......SSSSS..SSSSS......', '......SSSSS..SSSSS......', '......SSSS....SSSS......', '.....FFFFF....FFFFF.....', '.....FFFFF....FFFFF.....'],
    walkA: ['......SSSSS..SSSSS......', '.....SSSSS....SSSSS.....', '.....SSSS......SSSS.....', '....FFFFF.......SSS.....', '....FFFFF......FFFFF....'],
    walkB: ['......SSSSS..SSSSS......', '.....SSSSS....SSSSS.....', '.....SSS......SSSS......', '.....SSS.......FFFFF....', '....FFFFF......FFFFF....'],
    walkC: ['......SSSSS..SSSSS......', '......SSSS....SSSS......', '......SSSS....SSSS......', '.....FFFFF...FFFFF......', '.....FFFFF...FFFFF......'],
  };
  function mom({ legs = 'stand', blink = false, mouth = 'smile', arms = 'down', brow = false } = {}) {
    const rows = [...MOM_HEAD, ...MOM_BODY, ...MOM_LEGS[legs]];
    if (blink) { rows[10] = '..KHHSSSSSSSSSSSSSSHHK..'; rows[11] = '..KHHSSSKKSSSSKKSSSHHK..'; }
    if (brow) { rows[8] = '..KHHSSSKKSSSSKKSSSHHK..'; rows[9] = '..KHHSSSSKSSSSKSSSSHHK..'; } // 화난 눈썹
    if (mouth === 'open') { rows[14] = '..KHHSsSSSmMMmSSSsSHHK..'; rows[15] = '...KHHSSSSMmmMSSSSHHK...'; }
    if (mouth === 'shout') { rows[14] = '..KHHSsSSmMMMMmSSsSHHK..'; rows[15] = '...KHHSSSmmmmmmSSSHHK...'; }
    if (mouth === 'grin') { rows[14] = '..KHHSsSSMWWWWMSSsSHHK..'; }
    if (arms === 'hips') { rows[23] = '..KJJJJAAAAAAAAAAJJJJK..'; rows[24] = '...SJJJAAAAAAAAAAJJJS...'; set(rows, 22, 1, 'S'); set(rows, 22, 22, 'S'); }
    if (arms === 'point' || arms === 'ladle') { // 오른팔 앞으로 (국자)
      rows[23] = '..SJJJJAAAAAAAAAAJJJJK..'; rows[24] = '..SSJJJAAAAAAAAAAJJJ....';
      [20, 21].forEach(r => { set(rows, r, 21, 'J'); set(rows, r, 22, 'J'); set(rows, r, 23, 'S'); });
      if (arms === 'ladle') { for (let r = 13; r < 20; r++) set(rows, r, 23, 't'); set(rows, 12, 22, 'T'); set(rows, 12, 23, 'T'); set(rows, 13, 22, 'T'); }
    }
    if (arms === 'cheerL' || arms === 'cheerR') {
      const L = arms === 'cheerL', c0 = L ? 0 : 22, c1 = L ? 1 : 23;
      rows[23] = L ? '..KJJJJAAAAAAAAAAJJJJS..' : '..SJJJJAAAAAAAAAAJJJJK..';
      for (const r of [8, 9]) { set(rows, r, c0, 'S'); set(rows, r, c1, 'S'); }
      for (let r = 10; r < 20; r++) { set(rows, r, c0, 'J'); set(rows, r, c1, 'J'); }
    }
    return rows;
  }
  const MOM = {
    W: 24, H: 32, PAL: MOM_PAL,
    FRAMES: {
      idle: [mom(), mom(), mom(), mom({ blink: true })],
      walk: [mom({ legs: 'walkA' }), mom({ legs: 'walkC' }), mom({ legs: 'walkB' }), mom({ legs: 'walkC' })],
      talk: [mom({ arms: 'hips', mouth: 'open', brow: true }), mom({ arms: 'hips', brow: true })],
      shout: [mom({ arms: 'ladle', mouth: 'shout', brow: true }), mom({ arms: 'ladle', mouth: 'open', brow: true })],
      dance: [mom({ arms: 'cheerL', mouth: 'grin' }), mom({ arms: 'cheerR', mouth: 'grin', legs: 'walkC' })],
    },
  };

  // ---------- 고양이 / 강아지 (공통 몸통) ----------
  const BODY4 = [
    '....KOOOoOOoOOOOOOOK....',
    '....KOOOOoOOoOOOOOOK....',
    '....KOOOOOOOOOOOOOOK....',
    '....KOWWWWWWWWWWWOOK....',
    '.....KWWWWWWWWWWWWK.....',
  ];
  const LEGS4 = {
    stand: ['.....KOK.KOK..KOK.KOK...', '.....KOK.KOK..KOK.KOK...', '.....KWK.KWK..KWK.KWK...', '.....KKK.KKK..KKK.KKK...'],
    walkA: ['....KOK..KOK...KOK.KOK..', '...KOK....KOK.KOK...KOK.', '...KWK....KWK.KWK...KWK.', '...KKK....KKK.KKK...KKK.'],
    walkB: ['......KOKKOK...KOKKOK...', '......KOKKOK...KOKKOK...', '......KWKKWK...KWKKWK...', '......KKKKKK...KKKKKK...'],
  };
  const CAT_HEAD = [
    '..............KK....KK..',
    '..KK..........KPK..KPK..',
    '.KOK..........KOOKKOOK..',
    '.KOK.........KOOOOOOOOK.',
    '.KOK.........KOEOOOOEOK.',
    '..KOK........KOOOOOOOOOK',
    '..KOK........KOOWWPWWOK.',
    '...KOK.KKKKKKKOOWWWWOK..',
    '....KOKOOOOOOOKKOOOOKK..',
  ];
  const DOG_HEAD = [
    '..............KKKKKKK...',
    '.............KOOOOOOOK..',
    '..KK........KDKOOOOOOOKK',
    '.KOK........KDKOEOOOEOOK',
    '.KOK........KDKOOOOOOOKK',
    '..KOK.......KDKOOOWWWKKK',
    '...KK........KKOOWWWWKEK',
    '....K..KKKKKKKOOWWWWWKK.',
    '....KKKOOOOOOOKKOOOOKK..',
  ];
  function animal(head, { legs = 'stand', mouth = 'closed', blink = false, happy = false, dog = false } = {}) {
    const rows = fit([...head, ...BODY4, ...LEGS4[legs]]);
    const eyeRow = dog ? 3 : 4;
    if (blink || happy) rows[eyeRow] = rows[eyeRow].replace(/E/g, happy ? 'K' : 'O');
    if (happy) { rows[eyeRow - 1] = rows[eyeRow - 1]; }
    if (mouth === 'open') { const r = dog ? 6 : 7; rows[r] = rows[r].replace('WWWW', 'WKMW'); }
    if (mouth === 'shout') { const r = dog ? 6 : 7; rows[r] = rows[r].replace('WWWW', 'KMMK'); }
    return rows;
  }
  function animalChar(head, pal, dog) {
    const a = o => animal(head, { ...o, dog });
    return {
      W: 24, H: 18, PAL: pal,
      FRAMES: {
        idle: [a({}), a({}), a({}), a({ blink: true })],
        walk: [a({ legs: 'walkA' }), a({ legs: 'stand' }), a({ legs: 'walkB' }), a({ legs: 'stand' })],
        talk: [a({ mouth: 'open' }), a({})],
        shout: [a({ mouth: 'shout' }), a({ mouth: 'open' })],
        carry: [a({ legs: 'walkA' }), a({ legs: 'stand' }), a({ legs: 'walkB' }), a({ legs: 'stand' })],
        lift: [a({})],
        dance: [a({ happy: true, mouth: 'open' }), a({ happy: true, legs: 'walkB' })],
      },
      mouth: dog ? { x: 21, y: 7 } : { x: 19, y: 8 }, // 물건 무는 위치(픽셀)
    };
  }
  const CAT = animalChar(CAT_HEAD, { K: '#2b1d14', O: '#f29b38', o: '#c96f1c', W: '#fff4e6', P: '#ff9fb0', E: '#1b1b1b', M: '#d8586a' }, false);
  const DOG = animalChar(DOG_HEAD, { K: '#2a1f18', O: '#f3d7a7', o: '#d9b47a', W: '#ffffff', D: '#8a5a36', E: '#1b1b1b', M: '#d8586a' }, true);

  
  // ---------- 꼬마 고양이·강아지 (18x17) + 집·쿠션 ----------
const fitW=(rows,w)=>rows.map(r=>(r+'.'.repeat(w)).slice(0,w));
const CAT_HEAD2=[
'..K..........K....',
'.KPK........KPK...',
'.KPOKKKKKKKKOPK...',
'.KOOOOOOOOOOOOK...',
'KOOoOOOOOOOOoOOK..',
'KOOOOOOOOOOOOOOK..',
'KOOEEOOOOOOEEOOK..',
'KOOEWOOOOOOEWOOK..',
'KOssOOOKKOOOssOK..',
'KOOOOOOKMKOOOOOK..',
'.KOOOOOOOOOOOOK...',
'..KKOOOOOOOOKK....'];
const DOG_HEAD2=[
'....KKKKKKKK......',
'...KOOOOOOOOK.....',
'.KKOOOOOOOOOOKK...',
'KDDKOOOOOOOOKDDK..',
'KDDOOOOOOOOOODDK..',
'KDDOOOOOOOOOODDK..',
'KDDOEEOOOOEEODDK..',
'KDKOEWOOOOEWOKDK..',
'.KKssOOKKOOssKK...',
'..KOOOOKMKOOOK....',
'..KOOOOOMOOOOK....',
'...KKOOOOOOKK.....'];
const BODY2={
 stand:['...KOOWWWWOOK..KK.','...KOOWWWWOOK.KOK.','...KOOWWWWOOKKOK..','...KWWKOOKWWKK....','...KKK.KK.KKK.....'],
 walkA:['...KOOWWWWOOK..KK.','...KOOWWWWOOK.KOK.','...KOOWWWWOOKKOK..','..KWWK.KOOKWWK....','..KKK...KK.KKK....'],
 walkB:['...KOOWWWWOOK.KK..','...KOOWWWWOOKKOK..','...KOOWWWWOOKOK...','....KWWKOOKWWK....','....KKK.KK.KKK....'],
};
function mk2(head,{legs='stand',mouth='closed',blink=false,happy=false}={}){
 const r=fitW([...head,...BODY2[legs]],18);
 const er=r.findIndex(x=>x.includes('EE'));
 if(happy) blink=true;
 if(blink){r[er]=r[er].replace(/E/g,'O');r[er+1]=r[er+1].replace(/EW/g,'KK');}
 const mr=r.findIndex(x=>x.includes('KMK'));
 if(mouth==='open'){r[mr]=r[mr].replace('KMK','KMMK').slice(0,18);}
 return r;
}
function char2(head,pal){const a=o=>mk2(head,o);return{W:18,H:17,PAL:pal,FRAMES:{
 sleep:[a({blink:true})],
 idle:[a(),a(),a(),a({blink:true})],walk:[a({legs:'walkA'}),a(),a({legs:'walkB'}),a()],
 carry:[a({legs:'walkA'}),a(),a({legs:'walkB'}),a()],lift:[a()],
 talk:[a({mouth:'open'}),a()],shout:[a({mouth:'open'}),a()],
 dance:[a({happy:true,mouth:'open'}),a({happy:true,legs:'walkB'})]},carryTop:true};}

const CAT2=char2(CAT_HEAD2,{K:'#3a2a20',O:'#f6a64a',o:'#d98232',W:'#fff6ea',P:'#ffb3c1',E:'#2a2020',s:'#ffb3a8',M:'#e0607a'});
const DOG2=char2(DOG_HEAD2,{K:'#3a2c22',O:'#fbe6c4',W:'#ffffff',D:'#a9744a',E:'#2a2020',s:'#ffb3a8',M:'#e0607a'});
const HOUSE={W:24,H:21,PAL:{K:'#3a2c22',R:'#e2574c',r:'#b83c33',B:'#f2c37a',b:'#d9a35a',D:'#2b2230'},rows:[
'...........KK...........','.........KKRRKK.........','.......KKRRRRRRKK.......','.....KKRRRRRRRRRRKK.....','...KKRRRRRRRRRRRRRRKK...',
'.KKRRRRRRRRRRRRRRRRRRKK.','KRRRRRRRRRRRRRRRRRRRRRRK','KrrrrrrrrrrrrrrrrrrrrrrK','.KBBBBBBBBBBBBBBBBBBBBK.','.KBBBbBKKKKKKKKKKBbBBBK.',
'.KBBBBKDDDDDDDDDDKBBBBK.','.KBbBKDDDDDDDDDDDDKBbBK.','.KBBBKDDDDDDDDDDDDKBBBK.','.KBBBKDDDDDDDDDDDDKBBBK.','.KBBbKDDDDDDDDDDDDKbBBK.',
'.KBBBKDDDDDDDDDDDDKBBBK.','.KBBBKDDDDDDDDDDDDKBBBK.','.KBbBKDDDDDDDDDDDDKBbBK.','.KBBBKDDDDDDDDDDDDKBBBK.','.KBBBKDDDDDDDDDDDDKBBBK.','.KKKKKKKKKKKKKKKKKKKKKK.']};
// 집 문 안에서 얼굴만 내밀고 자는 강아지 (12x8) — 문 안쪽 x=6, 아래 붙임
const DOG_PEEK={W:12,H:8,PAL:{K:'#3a2c22',O:'#fbe6c4',W:'#ffffff',D:'#a9744a',s:'#ffb3a8'},rows:[
'..KKKKKKKK..','.KOOOOOOOOK.','KDOOOOOOOODK','KDOKKOOKKODK','KDOOOKKOOODK','KDsOOOOOOsDK','.KKOOOOOOKK.','.KWWK..KWWK.']};
const CUSH={W:26,H:8,PAL:{K:'#3a2c22',C:'#9ec7ff',c:'#7aa8ee',L:'#ffffff'},rows:[
'....KKKKKKKKKKKKKKKKKK....','..KKCCCCCCCCCCCCCCCCCCKK..','.KCCCLCCCCCCCCCCCCCCLCCCK.','KCCCCCCCCCCCCCCCCCCCCCCCCK',
'KcCCCCCCCCCCCCCCCCCCCCCCcK','KccCCCCCCCCCCCCCCCCCCCCccK','.KccccccccccccccccccccccK.','..KKKKKKKKKKKKKKKKKKKKKK..']};

  // ---------- 꼬마 엄마 (뽀글파마·헤어롤·앞치마·고무장갑) ----------
const fit2=(rows,w)=>rows.map(r=>(r+'.'.repeat(w)).slice(0,w));
const MOM2_HEAD=[
'......KKKKK.......',
'...KK.KRRRK.KK....',
'..KhhKKKKKKKKhhK..',
'.KhHHhHHhHHhHHhHK.',
'KhHHHHHHHHHHHHHHhK',
'KHHHSSSSSSSSSSHHHK',
'KhHSSSSSSSSSSSSHhK',
'KHHSSSSSSSSSSSSHHK',
'KhHSSESSSSSSESSHhK',
'KHHSsSSSSSSSSsSHHK',
'.KhHSSSSMMSSSSHhK.',
'.KHHKSSSSSSSSKHHK.',
'..KK.KKKKKKKK.KK..'];
const MOM2_BODY={
 down:['...KGGWAAAAWGGK...','..KGGGAAAAAAGGGK..','..rKGGAWWWWAGGKr..','..rrKAAWWWWAAKrr..','....KAAAAAAAAK....','....KWKWKWKWKK....'],
 hips:['..rKGWAAAAAAWGKr..','..KGGGAAAAAAGGGK..','...KGGAWWWWAGGK...','....KAAWWWWAAK....','....KAAAAAAAAK....','....KWKWKWKWKK....'],
};
const MOM2_LEGS={stand:['.....KSSKKSSK.....','.....KFFKKFFK.....'],walkA:['....KSSK..KSSK....','....KFFK...KFFK...'],walkB:['......KSSKSSK.....','......KFFKFFK.....']};
function momc({legs='stand',arms='down',mouth='',blink=false,brow=false,ladle=false,happy=false}={}){
  const r=fit2([...MOM2_HEAD,...MOM2_BODY[arms],...MOM2_LEGS[legs]],18);
  const set=(i,c,ch)=>{const a=r[i].split('');a[c]=ch;r[i]=a.join('');};
  if(blink||happy){r[8]='KhHSKKSSSSSSKKSHhK';}
  if(brow){set(7,4,'K');set(6,3,'K');set(7,13,'K');set(6,14,'K');}
  if(mouth==='open'){r[10]='.KhHSSSSmmSSSSHhK.';r[11]='.KHHKSSSMMSSSKHHK.';}
  if(mouth==='shout'){r[10]='.KhHSSSmmmmSSSHhK.';r[11]='.KHHKSSmMMmSSKHHK.';}
  if(ladle){ // 오른손 번쩍 + 국자
    r[13]='...KGGWAAAAWGGKr..';r[14]='..KGGGAAAAAAGGKr..';r[15]='..rKGGAWWWWAGK....';r[16]='..rrKAAWWWWAAK....';
    set(12,15,'r');for(const rr of [7,8,9,10,11])set(rr,16,'T');for(const cc of [15,16,17]){set(5,cc,'T');set(6,cc,'T');}
  }
  return r;
}
const MOM2={W:18,H:21,PAL:{R:'#ff8fb1',r:'#e8413c',K:'#2a1d1a',H:'#3b2a24',h:'#5a4036',S:'#f8d3bf',s:'#f2a29a',E:'#2a1d1a',W:'#ffffff',M:'#c8505f',m:'#8a2c3a',G:'#7fc8b0',A:'#ff9db5',a:'#ff7a9a',F:'#5b4a8a',T:'#b9c0cc'},FRAMES:{
 idle:[momc(),momc(),momc(),momc({blink:true})],
 walk:[momc({legs:'walkA'}),momc(),momc({legs:'walkB'}),momc()],
 talk:[momc({arms:'hips',mouth:'open',brow:true}),momc({arms:'hips',brow:true})],
 shout:[momc({ladle:true,mouth:'shout',brow:true}),momc({ladle:true,mouth:'open',brow:true})],
 dance:[momc({happy:true,mouth:'open'}),momc({happy:true,legs:'walkB'})]}};

  function draw(ctx, ch, rows, x, y, scale, flip = false) {
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
      const k = rows[r][c]; if (k === '.' || !k || !ch.PAL[k]) continue;
      ctx.fillStyle = ch.PAL[k]; const cx = flip ? rows[r].length - 1 - c : c;
      ctx.fillRect(Math.round(x + cx * scale), Math.round(y + r * scale), Math.ceil(scale), Math.ceil(scale));
    }
  }
  const api = { mom: MOM2, cat: CAT2, dog: DOG2, house: HOUSE, cushion: CUSH, dogPeek: DOG_PEEK, draw };
  if (typeof module !== 'undefined') module.exports = api; else root.PixelChars = api;
})(typeof window !== 'undefined' ? window : globalThis);
