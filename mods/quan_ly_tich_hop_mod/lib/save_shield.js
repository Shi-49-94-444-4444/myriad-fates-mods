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
