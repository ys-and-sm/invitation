/**
 * 정연석 · 김수민 모바일 청첩장 — 참석 의사 · 방명록 수집 (Google Apps Script)
 *
 * 설치 (docs/구글시트_설정_안내.md 참고)
 *  1. 응답 시트에서 [확장 프로그램 > Apps Script]를 열고 이 파일 내용을 그대로 붙여 넣기
 *  2. 위쪽 함수 선택에서 setup 을 고르고 [실행] → 권한 허용 (처음 한 번)
 *  3. [배포 > 새 배포] → 유형: 웹 앱 / 다음 사용자로 실행: 나 / 액세스 권한: 모든 사용자 → [배포]
 *  4. 나오는 웹 앱 URL(https://script.google.com/macros/s/.../exec)을 index.html 의 SHEET_URL 에 넣기
 *  ※ 코드를 고친 뒤에는 [배포 > 배포 관리 > 수정(연필) > 버전: 새 버전 > 배포]를 해야 반영돼요. URL은 그대로예요.
 *
 * 보안 원칙
 *  - 하객은 참석 응답을 '보내기'만 할 수 있고, 다른 사람의 응답은 볼 수 없어요.
 *  - 방명록 공개 목록에는 비밀글·숨긴 글이 빠지고, 비밀번호는 암호화한 값만 저장해요.
 *  - 시트에 '=' 등으로 시작하는 글이 수식으로 실행되지 않도록 막아요.
 */

const SHEET = { RSVP: '참석응답', GB: '방명록', SUM: '집계' };

const RSVP_HEAD = ['제출시각', '구분', '성함', '참석여부', '동반인원', '총인원', '성인', '어린이', '어린이나이',
  '식사', '식사인원', '성인식사', '어린이식사', '개인정보동의', '수정횟수', '관리자메모', 'ID'];
const R = Object.fromEntries(RSVP_HEAD.map((h, i) => [h, i]));

const GB_HEAD = ['작성시각', '성함', '메시지', '비밀글', '숨김', '수정시각', 'ID', '비밀번호(암호화)'];
const G = Object.fromEntries(GB_HEAD.map((h, i) => [h, i]));

const LABEL = {
  side: { groom: '신랑측', bride: '신부측' },
  attend: { yes: '참석', no: '불참', maybe: '미정' },
  meal: { yes: '예정', no: '안 함', maybe: '미정' },
};

/* ───────────── 처음 한 번 실행: 시트 탭 · 머리글 · 집계 수식 만들기 ───────────── */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Asia/Seoul');

  const rsvp = ss.getSheetByName(SHEET.RSVP) || ss.insertSheet(SHEET.RSVP);
  prepareHeader_(rsvp, RSVP_HEAD);
  rsvp.getRange('A2:A').setNumberFormat('yyyy-mm-dd hh:mm');
  rsvp.hideColumns(R['ID'] + 1);

  const gb = ss.getSheetByName(SHEET.GB) || ss.insertSheet(SHEET.GB);
  prepareHeader_(gb, GB_HEAD);
  gb.getRange('A2:A').setNumberFormat('yyyy-mm-dd hh:mm');
  gb.getRange('F2:F').setNumberFormat('yyyy-mm-dd hh:mm');
  gb.setColumnWidth(G['메시지'] + 1, 360);
  gb.hideColumns(G['ID'] + 1, 2);

  const sum = ss.getSheetByName(SHEET.SUM) || ss.insertSheet(SHEET.SUM, 0);
  sum.clear();
  const S = `'${SHEET.RSVP}'!`;
  const col = h => `${S}${colLetter_(R[h] + 1)}:${colLetter_(R[h] + 1)}`;
  const side = `${col('구분')}`, att = `${col('참석여부')}`;
  const rows = [
    ['참석 응답 (건)',      s => `=COUNTIFS(${side},"${s}",${att},"참석")`],
    ['참석 인원',           s => `=SUMIFS(${col('총인원')},${side},"${s}",${att},"참석")`],
    ['  성인',              s => `=SUMIFS(${col('성인')},${side},"${s}",${att},"참석")`],
    ['  어린이',            s => `=SUMIFS(${col('어린이')},${side},"${s}",${att},"참석")`],
    ['식사 인원',           s => `=SUMIFS(${col('식사인원')},${side},"${s}",${att},"참석")`],
    ['  성인 식사',         s => `=SUMIFS(${col('성인식사')},${side},"${s}",${att},"참석")`],
    ['  어린이 식사',       s => `=SUMIFS(${col('어린이식사')},${side},"${s}",${att},"참석")`],
    ['미정 응답 (건)',      s => `=COUNTIFS(${side},"${s}",${att},"미정")`],
    ['미정 예상 인원',      s => `=SUMIFS(${col('총인원')},${side},"${s}",${att},"미정")`],
    ['불참 응답 (건)',      s => `=COUNTIFS(${side},"${s}",${att},"불참")`],
  ];
  sum.getRange(1, 1, 1, 4).setValues([['', '신랑측', '신부측', '합계']]).setFontWeight('bold');
  rows.forEach(([label, f], i) => {
    const r = i + 2;
    sum.getRange(r, 1).setValue(label);
    sum.getRange(r, 2).setFormula(f('신랑측'));
    sum.getRange(r, 3).setFormula(f('신부측'));
    sum.getRange(r, 4).setFormula(`=B${r}+C${r}`);
  });
  sum.setFrozenRows(1);
  sum.setColumnWidth(1, 150);
  sum.getRange(rows.length + 3, 1).setValue('※ 같은 구분·성함으로 다시 보내면 기존 응답이 새 내용으로 바뀌어요. 예식 직후 참석응답·방명록 탭의 내용을 삭제해 주세요.');

  const first = ss.getSheetByName('시트1') || ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1 && first.getLastRow() === 0) ss.deleteSheet(first);
  return '설정 완료';
}

function prepareHeader_(sh, head) {
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#f4ecea');
  sh.setFrozenRows(1);
}

function colLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/* ───────────── 웹 앱 입구 ───────────── */
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.action === 'photo_status') return json_({ ok: true, open: photoOpen_() });
    if (p.action === 'guestbook_list') return json_(guestbookList_(Number(p.limit) || 5, Number(p.offset) || 0));
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: code_(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.website) return json_({ ok: true });        // 자동 입력 봇(숨긴 칸을 채움)은 조용히 무시
    const d = body.data || {};
    if (body.action === 'photo_add') return json_(photoAdd_(d));   // 사진은 따로 제한
    rateLimit_();
    switch (body.action) {
      case 'rsvp':             return json_(saveRsvp_(d));
      case 'guestbook_add':    return json_(guestbookAdd_(d));
      case 'guestbook_edit':   return json_(guestbookEdit_(d));
      case 'guestbook_delete': return json_(guestbookDelete_(d));
      default:                 throw new Error('UNKNOWN_ACTION');
    }
  } catch (err) {
    return json_({ ok: false, error: code_(err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function code_(err) {
  const m = String((err && err.message) || err);
  return /^[A-Z_]+$/.test(m) ? m : 'SERVER_ERROR';
}

/* ───────────── 공통 도우미 ───────────── */
// 1분에 60건이 넘으면 잠시 거절 (장난 입력으로 시트가 채워지는 것 방지)
function rateLimit_() {
  const cache = CacheService.getScriptCache();
  const key = 'rl:' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(key) || 0) + 1;
  if (n > 60) throw new Error('BUSY');
  cache.put(key, String(n), 120);
}

function throttle_(key, seconds) {
  const cache = CacheService.getScriptCache();
  if (cache.get(key)) throw new Error('TOO_FAST');
  cache.put(key, '1', seconds);
}

// 시트에 넣는 글이 '=', '+', '-', '@' 로 시작하면 수식으로 해석되지 않게 앞에 ' 를 붙임
function safe_(s) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function unsafe_(s) {
  s = String(s == null ? '' : s);
  return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s;
}

function text_(v, min, max) {
  const s = String(v == null ? '' : v).trim();
  if (s.length < min || s.length > max) throw new Error('INVALID');
  return s;
}

function int_(v, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error('INVALID');
  return n;
}

function oneOf_(v, list) {
  if (list.indexOf(v) < 0) throw new Error('INVALID');
  return v;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('NOT_SET_UP');
  return sh;
}

function hash_(salt, password) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + password, Utilities.Charset.UTF_8);
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

/* ───────────── 참석 의사 ───────────── */
function saveRsvp_(d) {
  if (d.agree !== true) throw new Error('INVALID');
  const side = oneOf_(d.side, ['groom', 'bride']);
  const name = text_(d.name, 1, 20);
  const attend = oneOf_(d.attend, ['yes', 'no', 'maybe']);

  let companions = 0, kids = 0, kidAges = [], meal = '', mealCount = 0, kidMeal = 0;
  if (attend !== 'no') {
    companions = int_(d.companions, 0, 20);
    kids = int_(d.kids, 0, companions);
    kidAges = Array.isArray(d.kidAges) ? d.kidAges.map(a => int_(a, 0, 13)) : [];
    if (kidAges.length !== kids) throw new Error('INVALID');
    meal = oneOf_(d.meal, ['yes', 'no', 'maybe']);
    if (meal === 'yes') {
      mealCount = int_(d.mealCount, 1, 1 + companions);
      kidMeal = int_(d.kidMealCount, 0, Math.min(kids, mealCount));
      if (mealCount - kidMeal > 1 + companions - kids) throw new Error('INVALID');
    }
  }
  const total = attend === 'no' ? 0 : 1 + companions;
  const values = {
    '제출시각': new Date(), '구분': LABEL.side[side], '성함': safe_(name), '참석여부': LABEL.attend[attend],
    '동반인원': companions, '총인원': total, '성인': total - kids, '어린이': kids,
    '어린이나이': kidAges.map(a => (a === 0 ? '돌 전' : a + '세')).join(', '),
    '식사': meal ? LABEL.meal[meal] : '', '식사인원': mealCount, '성인식사': mealCount - kidMeal, '어린이식사': kidMeal,
    '개인정보동의': '동의',
  };

  return withLock_(() => {
    const sh = sheet_(SHEET.RSVP);
    const last = sh.getLastRow();
    const rows = last > 1 ? sh.getRange(2, 1, last - 1, RSVP_HEAD.length).getValues() : [];
    const key = (LABEL.side[side] + '|' + name).replace(/\s+/g, '');
    const idx = rows.findIndex(r => (r[R['구분']] + '|' + unsafe_(r[R['성함']])).replace(/\s+/g, '') === key);
    if (idx >= 0) {
      const old = rows[idx];
      const row = RSVP_HEAD.map(h => (h in values ? values[h] : old[R[h]]));
      row[R['수정횟수']] = Number(old[R['수정횟수']] || 0) + 1;
      sh.getRange(idx + 2, 1, 1, RSVP_HEAD.length).setValues([row]);
      return { ok: true, updated: true };
    }
    const row = RSVP_HEAD.map(h => (h in values ? values[h] : ''));
    row[R['수정횟수']] = 0;
    row[R['ID']] = Utilities.getUuid();
    sh.appendRow(row);
    return { ok: true, updated: false };
  });
}

/* ───────────── 방명록 ───────────── */
function guestbookRows_() {
  const sh = sheet_(SHEET.GB);
  const last = sh.getLastRow();
  return { sh, rows: last > 1 ? sh.getRange(2, 1, last - 1, GB_HEAD.length).getValues() : [] };
}

function guestbookList_(limit, offset) {
  limit = Math.min(Math.max(limit, 1), 50);
  offset = Math.max(offset, 0);
  const pub = guestbookRows_().rows
    .filter(r => r[G['ID']] && r[G['비밀글']] !== true && r[G['숨김']] !== true)
    .sort((a, b) => new Date(b[G['작성시각']]) - new Date(a[G['작성시각']]));
  return {
    ok: true,
    total: pub.length,
    items: pub.slice(offset, offset + limit).map(r => ({
      id: r[G['ID']],
      name: unsafe_(r[G['성함']]),
      message: unsafe_(r[G['메시지']]),
      at: new Date(r[G['작성시각']]).toISOString(),
      edited: !!r[G['수정시각']],
    })),
  };
}

function guestbookAdd_(d) {
  const name = text_(d.name, 1, 20);
  const message = text_(d.message, 1, 300);
  const password = text_(d.password, 4, 20);
  const secret = d.secret === true;
  throttle_('gb:' + name.replace(/\s+/g, ''), 10);
  const salt = Utilities.getUuid().slice(0, 8);
  return withLock_(() => {
    const id = Utilities.getUuid();
    const row = [];
    row[G['작성시각']] = new Date();
    row[G['성함']] = safe_(name);
    row[G['메시지']] = safe_(message);
    row[G['비밀글']] = secret;
    row[G['숨김']] = false;
    row[G['수정시각']] = '';
    row[G['ID']] = id;
    row[G['비밀번호(암호화)']] = salt + '$' + hash_(salt, password);
    const sh = sheet_(SHEET.GB);
    sh.appendRow(row);
    // 비밀글 · 숨김 칸을 체크박스로 (관리자가 '숨김'을 체크하면 공개 목록에서 빠짐)
    sh.getRange(sh.getLastRow(), G['비밀글'] + 1, 1, 2).insertCheckboxes();
    return { ok: true, id: id, secret: secret };
  });
}

// 비밀번호 확인 (같은 글에 10분 동안 5번 넘게 틀리면 잠금)
function checkPassword_(row, id, password) {
  const cache = CacheService.getScriptCache();
  const key = 'pw:' + id;
  const fails = Number(cache.get(key) || 0);
  if (fails >= 5) throw new Error('LOCKED');
  const parts = String(row[G['비밀번호(암호화)']]).split('$');
  if (parts.length !== 2 || hash_(parts[0], String(password || '')) !== parts[1]) {
    cache.put(key, String(fails + 1), 600);
    throw new Error('WRONG_PASSWORD');
  }
  cache.remove(key);
}

function guestbookEdit_(d) {
  const id = text_(d.id, 1, 64);
  const message = text_(d.message, 1, 300);
  return withLock_(() => {
    const { sh, rows } = guestbookRows_();
    const i = rows.findIndex(r => r[G['ID']] === id);
    if (i < 0) throw new Error('NOT_FOUND');
    checkPassword_(rows[i], id, d.password);
    sh.getRange(i + 2, G['메시지'] + 1).setValue(safe_(message));
    sh.getRange(i + 2, G['수정시각'] + 1).setValue(new Date());
    return { ok: true };
  });
}

function guestbookDelete_(d) {
  const id = text_(d.id, 1, 64);
  return withLock_(() => {
    const { sh, rows } = guestbookRows_();
    const i = rows.findIndex(r => r[G['ID']] === id);
    if (i < 0) throw new Error('NOT_FOUND');
    checkPassword_(rows[i], id, d.password);
    sh.deleteRow(i + 2);
    return { ok: true };
  });
}

/* ───────────── 당일 하객 촬영 사진 ─────────────
   [프로젝트 설정 > 스크립트 속성]의 PHOTO_FOLDER_ID 폴더에 사진을 저장해요. (폴더 ID는 공개 코드에 적지 않기)
   속성이 없으면 이 시트가 들어 있는 폴더 안에 PHOTO.FOLDER 폴더를 만들어요.
   - 처음 한 번 photoSetup 을 [실행]하고 드라이브 권한을 허용해야 해요. (허용 전에 새 버전을 배포하지 않기)
   - 예식 당일부터 PHOTO.CLOSE 까지만 받아요. 미리 시험할 땐 photoTestOn 을 실행하면 30분 동안 열려요. */
const PHOTO = {
  FOLDER: '당일 하객 촬영 사진',
  OPEN: '2027-05-08T00:00:00+09:00',
  CLOSE: '2027-06-08T00:00:00+09:00',
  MAX: 20 * 1024 * 1024,          // 한 장 20MB
  PER_MINUTE: 150,
  KEEP_FREE: 500 * 1024 * 1024,   // 드라이브 여유가 500MB보다 적으면 받지 않음
};

function photoSetup() {
  const f = photoFolder_();
  Logger.log('저장 폴더: ' + f.getName() + ' / ' + f.getUrl());
  Logger.log('드라이브 남은 용량(GB): ' + ((DriveApp.getStorageLimit() - DriveApp.getStorageUsed()) / 1073741824).toFixed(1));
  return '사진 설정 완료';
}

function photoTestOn() {
  PropertiesService.getScriptProperties().setProperty('PHOTO_TEST_UNTIL', String(Date.now() + 30 * 60000));
}

function photoOpen_() {
  const now = Date.now();
  if (now >= Date.parse(PHOTO.OPEN) && now < Date.parse(PHOTO.CLOSE)) return true;
  return now < Number(PropertiesService.getScriptProperties().getProperty('PHOTO_TEST_UNTIL') || 0);
}

function photoFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PHOTO_FOLDER_ID');
  if (id) {
    const f = DriveApp.getFolderById(id);
    if (f.isTrashed()) throw new Error('NOT_SET_UP');
    return f;
  }
  return withLock_(() => {
    const parents = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId()).getParents();
    if (!parents.hasNext()) throw new Error('NOT_SET_UP');
    const parent = parents.next();
    const found = parent.getFoldersByName(PHOTO.FOLDER);
    const f = found.hasNext() ? found.next() : parent.createFolder(PHOTO.FOLDER);
    props.setProperty('PHOTO_FOLDER_ID', f.getId());
    return f;
  });
}

// 확장자나 이름이 아니라 파일 앞부분을 보고 진짜 사진인지 확인
function photoType_(b) {
  const at = i => (b[i] + 256) % 256;
  const str = (i, n) => { let s = ''; for (let k = i; k < i + n; k++) s += String.fromCharCode(at(k)); return s; };
  if (b.length < 16) return null;
  if (at(0) === 0xFF && at(1) === 0xD8 && at(2) === 0xFF) return ['image/jpeg', 'jpg'];
  if (at(0) === 0x89 && str(1, 3) === 'PNG') return ['image/png', 'png'];
  if (str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') return ['image/webp', 'webp'];
  if (str(4, 4) === 'ftyp' && /^(heic|heix|heim|heis|hevc|mif1|msf1)$/.test(str(8, 4))) return ['image/heic', 'heic'];
  return null;
}

function photoAdd_(d) {
  if (!photoOpen_()) throw new Error('PHOTO_CLOSED');
  const name = text_(d.name, 0, 20).replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ ]/g, '').trim() || '하객';
  const key = String(d.key || '');
  if (!/^[0-9a-z-]{8,40}$/.test(key)) throw new Error('INVALID');
  if (typeof d.file !== 'string' || !d.file) throw new Error('INVALID');
  if (d.file.length > PHOTO.MAX * 4 / 3 + 8) throw new Error('PHOTO_TOO_BIG');

  const cache = CacheService.getScriptCache();
  if (cache.get('ph:' + key)) return { ok: true, again: true };   // 연결이 끊겨 다시 보낸 같은 사진
  const slot = 'phrl:' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(slot) || 0) + 1;
  if (n > PHOTO.PER_MINUTE) throw new Error('BUSY');
  cache.put(slot, String(n), 120);

  let bytes;
  try { bytes = Utilities.base64Decode(d.file); } catch (e) { throw new Error('INVALID'); }
  const type = photoType_(bytes);
  if (!type) throw new Error('PHOTO_TYPE');
  if (DriveApp.getStorageLimit() - DriveApp.getStorageUsed() < PHOTO.KEEP_FREE + bytes.length) throw new Error('PHOTO_FULL');

  const at = Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd_HHmmss');
  photoFolder_().createFile(Utilities.newBlob(bytes, type[0], `${name}_${at}_${key.slice(0, 6)}.${type[1]}`));
  cache.put('ph:' + key, '1', 21600);
  return { ok: true };
}
