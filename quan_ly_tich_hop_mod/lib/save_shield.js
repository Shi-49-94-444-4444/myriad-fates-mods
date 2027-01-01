// Chẩn đoán lỗi mod trực tiếp, Sao lưu / Khôi phục Save (.vkt / JSON) và Đồng bộ Save khi đổi bản mod

const KEY_BACKUPS = 'mod:quan_ly_tich_hop_mod:save_backups';
const MAX_LOCAL_BACKUPS = 3;

export const capturedErrors = [];
export const capturedLongTasks = [];
const SESSION_STARTED_AT = new Date().toISOString();

export function installErrorCapture() {
  if (typeof window === 'undefined' || window.__qlthErrHooked) return;
  window.__qlthErrHooked = true;

  const guessModFromStack = (stack, msg) => {
    const s = `${stack || ''} ${msg || ''}`;
    const m = s.match(/mods\/([a-z0-9_-]+)/i) || s.match(/(thien_dao_dai_tu|quan_ly_tich_hop_mod|dong_tu|ho_tro_tan_thu_hd|van_kiep_hoa_do_giam|hong_tran|doc_hanh|guigu|chan_dung|so_thuong_hoi|kinh_mach_sach_luoc|van_kiep_cam_nang|thai_hu_dang_tien)/i);
    return m ? m[1] : 'Không rõ nguồn (game / mod chưa định danh)';
  };

  const record = (kind, msg, stack) => {
    const modGuess = guessModFromStack(stack, msg);
    capturedErrors.unshift({
      at: new Date().toLocaleTimeString('vi-VN'),
      kind,
      mod: modGuess,
      message: String(msg || 'Lỗi không rõ nguyên nhân').slice(0, 260),
      stack: String(stack || '').slice(0, 500),
    });
    if (capturedErrors.length > 30) capturedErrors.length = 30;
  };

  window.addEventListener('error', (ev) => {
    record('Runtime', ev.message || ev.error?.message, ev.error?.stack || ev.filename);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason;
    record('Promise', r?.message || String(r), r?.stack || '');
  });
  if (typeof PerformanceObserver !== 'undefined') {
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          capturedLongTasks.unshift({
            at: new Date().toISOString(),
            durationMs: Math.round(entry.duration * 10) / 10,
            startTimeMs: Math.round(entry.startTime * 10) / 10,
            name: entry.name || 'longtask',
          });
        }
        if (capturedLongTasks.length > 100) capturedLongTasks.length = 100;
      });
      po.observe({ entryTypes: ['longtask'] });
    } catch {}
  }
  const originalConsoleError = console.error;
  console.error = (...args) => {
    const msg = args.map((x) => {
      if (x instanceof Error) return x.message;
      if (typeof x === 'string') return x;
      try { return JSON.stringify(x); } catch { return String(x); }
    }).join(' ');
    record('Console', msg, new Error().stack || '');
    originalConsoleError.apply(console, args);
  };
}

export async function downloadSessionLog() {
  let storageEstimate = null;
  try {
    if (navigator?.storage?.estimate) storageEstimate = await navigator.storage.estimate();
  } catch {}
  const data = {
    sessionStartedAt: SESSION_STARTED_AT,
    exportedAt: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    errors: [...capturedErrors],
    longTasks: [...capturedLongTasks],
    metrics: {
      domNodes: typeof document !== 'undefined' ? document.querySelectorAll('*').length : 0,
      styleSheets: typeof document !== 'undefined' ? document.styleSheets.length : 0,
      memory: typeof performance !== 'undefined' && performance.memory
        ? {
            usedJSHeapSize: performance.memory.usedJSHeapSize,
            totalJSHeapSize: performance.memory.totalJSHeapSize,
            jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
          }
        : null,
      storageEstimate,
    },
  };
  const json = JSON.stringify(data, null, 2);
  const filename = `qlth-session-log-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  if (typeof window !== 'undefined' && typeof window.tuTienDesktop?.writeLog === 'function') {
    try {
      const r = await window.tuTienDesktop.writeLog(filename, json);
      if (r?.ok) return { ok: true, msg: `Đã ghi log phiên tại ${r.path}` };
    } catch {}
  }
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, msg: `Đã tải log phiên (${capturedErrors.length} lỗi, ${capturedLongTasks.length} long task).` };
}

/**
 * Gom toàn bộ khóa save của game + mod từ localStorage tạo bản sao lưu an toàn.
 */
export function collectSaveSnapshot() {
  const keys = {};
  if (typeof localStorage !== 'undefined') {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k === KEY_BACKUPS) continue;
      if (k.startsWith('tu-tien') || k.startsWith('mod:') || k.includes('save') || k.includes('slot')) {
        keys[k] = localStorage.getItem(k);
      }
    }
  }
  return {
    createdAt: new Date().toISOString(),
    label: new Date().toLocaleString('vi-VN'),
    keyCount: Object.keys(keys).length,
    keys,
  };
}

export function listLocalBackups() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const arr = JSON.parse(localStorage.getItem(KEY_BACKUPS) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function createLocalSaveBackup(note = '') {
  const snap = collectSaveSnapshot();
  if (note) snap.label = `${snap.label} · ${note}`;
  const list = listLocalBackups();
  list.unshift(snap);
  while (list.length > MAX_LOCAL_BACKUPS) list.pop();
  try {
    localStorage.setItem(KEY_BACKUPS, JSON.stringify(list));
    return { ok: true, snap, msg: `Đã sao lưu ${snap.keyCount} khóa save vào bộ nhớ máy.` };
  } catch (e) {
    return { ok: false, snap, msg: `Bộ nhớ trình duyệt đầy, hãy dùng nút Tải tệp Backup: ${e?.message || e}` };
  }
}

export function restoreLocalSaveBackup(index = 0) {
  const list = listLocalBackups();
  const snap = list[index];
  if (!snap || !snap.keys) return { ok: false, msg: 'Không tìm thấy mốc sao lưu này.' };
  let restored = 0;
  for (const [k, v] of Object.entries(snap.keys)) {
    if (typeof v === 'string') {
      try { localStorage.setItem(k, v); restored += 1; } catch {}
    }
  }
  return { ok: true, restored, msg: `Đã khôi phục ${restored} khóa save từ mốc ${snap.label}. Hãy tải lại game.` };
}

export function downloadBackupFile(snap = null) {
  const data = snap || collectSaveSnapshot();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `van-kiep-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, msg: `Đã tải tệp backup (${data.keyCount} khóa save).` };
}

/**
 * Đồng bộ save hiện tại với bản mod mới (vá cảnh giới vượt trần hoặc vật phẩm đã bị gỡ khỏi mod để chơi tiếp không crash!).
 */
export function repairCurrentSaveForUpdates(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, fixes: [], msg: 'Hãy vào một kiếp chơi rồi mới đồng bộ save.' };

  const fixes = [];
  if (typeof run.oNoi === 'boolean') {
    delete run.oNoi;
    fixes.push('Sửa trường oNoi sai kiểu');
  }
  const rMod = tt.core?.['kernel/realms'] || tt.core?.['core/kernel/realms'];
  const maxRealm = Array.isArray(rMod?.CANH_GIOI) ? rMod.CANH_GIOI.length - 1 : 5;
  if (Number(nv.canhGioi) > maxRealm) {
    fixes.push(`Hạ cảnh giới vượt trần ${nv.canhGioi} -> ${maxRealm}`);
    nv.canhGioi = maxRealm;
  }

  // Gỡ mảnh kinh mạch hoặc món túi trỏ tới item không còn tồn tại sau khi gỡ mod
  const items = tt.content?.items;
  if (items && typeof items.has === 'function') {
    const badBag = Object.keys(nv.tuiDo || {}).filter((id) => !items.has(id));
    for (const id of badBag) delete nv.tuiDo[id];
    if (badBag.length) fixes.push(`Dọn ${badBag.length} mã vật phẩm hỏng trong túi`);

    if (Array.isArray(nv.kinhMach?.manh)) {
      const beforeLen = nv.kinhMach.manh.length;
      nv.kinhMach.manh = nv.kinhMach.manh.filter((m) => m?.item && items.has(m.item));
      const diff = beforeLen - nv.kinhMach.manh.length;
      if (diff > 0) fixes.push(`Gỡ ${diff} mảnh kinh mạch mất dữ liệu`);
    }
  }

  try { tt.game?.store?.setState?.((s) => ({ ...s })); } catch {}
  return {
    ok: true,
    fixes,
    msg: fixes.length ? `Đã đồng bộ save: ${fixes.join(' · ')}.` : 'Save hiện tại hoàn toàn sạch, không có mã cảnh giới hay vật phẩm lỗi.',
  };
}

// =========================================================================
// TỰ ĐỘNG XUẤT TỆP LƯU CHUẨN GAME (.vkt) VÀO THƯ MỤC <GỐC GAME>/saves
// =========================================================================
const KEY_AUTO_VKT = 'mod:quan_ly_tich_hop_mod:auto_vkt_enabled';
const KEY_PENDING_VKT = 'mod:quan_ly_tich_hop_mod:pending_vkt';
const KEY_LAST_AUTO_VKT = 'mod:quan_ly_tich_hop_mod:last_auto_vkt';
const IDB_NAME = 'qlth_auto_save_v1';

export function getLastAutoVktInfo() {
  try {
    return JSON.parse(localStorage.getItem(KEY_LAST_AUTO_VKT) || 'null');
  } catch {
    return null;
  }
}
const IDB_STORE = 'handles';
const IDB_KEY_DIR = 'saves_dir';
const MAX_AUTO_VKT_FILES = 15;

export function isAutoVktEnabled() {
  try {
    return localStorage.getItem(KEY_AUTO_VKT) !== '0';
  } catch {
    return true;
  }
}

export function setAutoVktEnabled(on) {
  try {
    localStorage.setItem(KEY_AUTO_VKT, on ? '1' : '0');
  } catch {}
}

function openHandleDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('Không hỗ trợ IndexedDB'));
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveDirHandle(handle) {
  const db = await openHandleDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(handle, IDB_KEY_DIR);
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getLinkedSavesDirHandle() {
  try {
    const db = await openHandleDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY_DIR);
      req.onsuccess = () => { db.close(); resolve(req.result || null); };
      req.onerror = () => { db.close(); resolve(null); };
    });
  } catch {
    return null;
  }
}

export function isElectronDesktop() {
  return typeof window !== 'undefined' && (
    Boolean(window.tuTienDesktop) ||
    /Electron/i.test(String(window.navigator?.userAgent || ''))
  );
}

let _dirPickerActive = false;

/**
 * Cho người dùng chọn thư mục gốc của game 1 lần duy nhất (trên trình duyệt Chrome/Edge);
 * trên App Desktop (Electron), showDirectoryPicker bị sandbox chặn nên báo rõ và chuyển sang sao lưu ngầm trong máy + tải .vkt thủ công.
 */
export async function pickAutoSaveDirectory() {
  if (isElectronDesktop()) {
    return {
      ok: false,
      unsupported: true,
      msg: 'App Desktop (Electron) khóa API ghi ngầm ra ổ đĩa ngoài (showDirectoryPicker). Hãy dùng sao lưu ngầm trong máy (khôi phục 1 chạm) và bấm "Tải tệp lưu .vkt" khi muốn lưu ra thư mục /saves.',
    };
  }
  if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') {
    return { ok: false, unsupported: true, msg: 'Trình duyệt hiện tại không hỗ trợ chọn thư mục trực tiếp; bạn vẫn có thể dùng nút Tải tệp lưu .vkt.' };
  }
  if (_dirPickerActive) {
    return { ok: false, msg: 'Hộp thoại chọn thư mục đang mở — hãy hoàn tất hoặc đóng hộp thoại trước.' };
  }
  _dirPickerActive = true;
  try {
    const picked = await window.showDirectoryPicker({ id: 'qlth_game_saves', mode: 'readwrite' });
    const targetDir = String(picked.name || '').toLowerCase() === 'saves'
      ? picked
      : await picked.getDirectoryHandle('saves', { create: true });
    await saveDirHandle(targetDir);
    return {
      ok: true,
      name: `${picked.name}${picked === targetDir ? '' : '/saves'}`,
      msg: `Đã liên kết thư mục lưu tự động: ${picked.name}${picked === targetDir ? '' : '/saves'}`,
    };
  } catch (e) {
    if (e?.name === 'AbortError') return { ok: false, msg: 'Đã hủy chọn thư mục.' };
    return { ok: false, msg: `Không chọn được thư mục: ${e?.message || e}` };
  } finally {
    _dirPickerActive = false;
  }
}

function resolvePackSave(tt) {
  if (typeof tt?.core?.['kernel/save']?.packSave === 'function') return tt.core['kernel/save'].packSave;
  if (typeof tt?.core?.['core/kernel/save']?.packSave === 'function') return tt.core['core/kernel/save'].packSave;
  try {
    const entry = globalThis.__tuTienPatch?.['core/kernel/save'];
    if (entry && typeof entry[0] === 'string' && typeof entry[1] === 'function') {
      const idx = entry[0].split(',').indexOf('packSave');
      if (idx >= 0) {
        const fn = entry[1]()[idx];
        if (typeof fn === 'function') return fn;
      }
    }
  } catch {}
  return null;
}

export function buildNativeVktSave(tt, tag = 'auto') {
  try {
    const st = tt?.state?.() || tt?.game?.store?.getState?.();
    let data = '';
    if (typeof tt?.game?.exportSave === 'function') {
      data = tt.game.exportSave();
    } else {
      const packSave = resolvePackSave(tt);
      if (typeof packSave === 'function' && st?.meta) {
        const runArg = st.run && !st.run.ketThuc ? st.run : undefined;
        data = packSave(st.meta, runArg);
      }
    }
    if (typeof data !== 'string' || !data) return null;
    const kiep = (Number(st?.meta?.kiep) || 0) + (st?.run ? 1 : 0);
    const stamp = new Date().toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-');
    const name = `van-kiep-tu-tien-${tag}-kiep${kiep}-${stamp}.vkt`;
    return { name, data, kiep };
  } catch {
    return null;
  }
}

async function writeVktToDir(dirHandle, filename, content) {
  const perm = await dirHandle.queryPermission?.({ mode: 'readwrite' });
  if (perm !== 'granted') return { ok: false, reason: 'no_permission' };
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();

  // Giữ tối đa MAX_AUTO_VKT_FILES bản tự động mới nhất để không phình ổ đĩa
  try {
    const autoNames = [];
    for await (const [n, h] of dirHandle.entries()) {
      if (h.kind === 'file' && n.startsWith('van-kiep-tu-tien-auto-') && n.endsWith('.vkt')) {
        autoNames.push(n);
      }
    }
    autoNames.sort();
    while (autoNames.length > MAX_AUTO_VKT_FILES) {
      const oldest = autoNames.shift();
      if (oldest) await dirHandle.removeEntry(oldest).catch(() => {});
    }
  } catch {}
  try {
    localStorage.setItem(KEY_LAST_AUTO_VKT, JSON.stringify({ filename, at: new Date().toLocaleTimeString('vi-VN', { hour12: false }) }));
  } catch {}
  return { ok: true, filename };
}

export async function flushPendingVktToLinkedDir() {
  try {
    const raw = localStorage.getItem(KEY_PENDING_VKT);
    if (!raw) return false;
    const pending = JSON.parse(raw);
    if (!pending?.name || !pending?.data) {
      localStorage.removeItem(KEY_PENDING_VKT);
      return false;
    }
    const dir = await getLinkedSavesDirHandle();
    if (!dir) return false;
    const r = await writeVktToDir(dir, pending.name, pending.data);
    if (r.ok) {
      localStorage.removeItem(KEY_PENDING_VKT);
      return true;
    }
  } catch {}
  return false;
}

export async function exportNativeVktToLinkedDir(tt, { tag = 'auto', requestPerm = false, fallbackDownload = false } = {}) {
  const payload = buildNativeVktSave(tt, tag);
  if (!payload) return { ok: false, msg: 'Chưa có dữ liệu save để xuất .vkt.' };

  // Lưu đệm đồng bộ phòng khi cửa sổ đóng ngay lập tức trước khi ghi đĩa xong
  try {
    if (payload.data.length < 3_500_000) {
      localStorage.setItem(KEY_PENDING_VKT, JSON.stringify({ name: payload.name, data: payload.data }));
    }
  } catch {}

  const dir = await getLinkedSavesDirHandle();
  if (dir) {
    try {
      let perm = await dir.queryPermission?.({ mode: 'readwrite' });
      if (perm !== 'granted' && requestPerm) {
        perm = await dir.requestPermission?.({ mode: 'readwrite' });
      }
      if (perm === 'granted') {
        const wr = await writeVktToDir(dir, payload.name, payload.data);
        if (wr.ok) {
          try { localStorage.removeItem(KEY_PENDING_VKT); } catch {}
          return { ok: true, msg: `Đã xuất ${payload.name} vào thư mục saves.` };
        }
      }
    } catch {}
  }

  if (fallbackDownload) {
    const blob = new Blob([payload.data], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = payload.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, msg: `Đã tải tệp lưu chuẩn game: ${payload.name}` };
  }
  return { ok: false, msg: 'Chưa liên kết thư mục saves (đã lưu đệm an toàn trong máy).' };
}

// =========================================================================
// XUẤT / NHẬP TOÀN BỘ CẤU HÌNH MOD (1 TỆP .JSON NHẸ, KHÔNG CHỨA SAVE)
// =========================================================================
const CONFIG_KEY_PREFIXES = [
  'mod:quan_ly_tich_hop_mod:',
  'mod:thien_dao_dai_tu:',
  'mod:khac_an_linh_van:',
  'mod:thien_co_lua_chon:',
  'mod:so_thuong_hoi:',
  'mod:van_kiep_cam_nang:',
  'mod:thien_dao_chinh_sua:',
];
const CONFIG_SKIP_KEYS = new Set([
  'mod:quan_ly_tich_hop_mod:pending_vkt',
  'mod:quan_ly_tich_hop_mod:save_backups_v1',
]);

export function exportModConfigBundle() {
  try {
    const entries = {};
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || CONFIG_SKIP_KEYS.has(k)) continue;
      if (CONFIG_KEY_PREFIXES.some((p) => k.startsWith(p))) {
        entries[k] = localStorage.getItem(k);
        count++;
      }
    }
    const payload = {
      format: 'myriad-fates-mod-config-v1',
      exportedAt: new Date().toISOString(),
      keyCount: count,
      entries,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `cau-hinh-mod-myriad-fates-${stamp}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, msg: `Đã xuất ${count} mục cấu hình mod ra tệp ${filename}.` };
  } catch (e) {
    return { ok: false, msg: `Xuất cấu hình thất bại: ${e?.message || e}` };
  }
}

export function importModConfigBundle(jsonText) {
  try {
    const parsed = JSON.parse(String(jsonText || ''));
    if (!parsed || parsed.format !== 'myriad-fates-mod-config-v1' || !parsed.entries || typeof parsed.entries !== 'object') {
      return { ok: false, msg: 'Tệp không đúng định dạng cấu hình mod (myriad-fates-mod-config-v1).' };
    }
    let applied = 0;
    for (const [k, v] of Object.entries(parsed.entries)) {
      if (CONFIG_SKIP_KEYS.has(k)) continue;
      if (!CONFIG_KEY_PREFIXES.some((p) => k.startsWith(p))) continue;
      if (typeof v === 'string') {
        localStorage.setItem(k, v);
        applied++;
      }
    }
    return { ok: true, applied, msg: `Đã nhập ${applied} mục cấu hình mod. Tải lại trang để áp dụng toàn bộ.` };
  } catch (e) {
    return { ok: false, msg: `Không đọc được tệp cấu hình: ${e?.message || e}` };
  }
}
