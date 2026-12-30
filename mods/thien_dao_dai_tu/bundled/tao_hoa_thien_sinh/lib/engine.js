// Lõi xử lý Tạo Hóa Thiên Sinh: lưu cấu hình, ghép Đa Thể Chất / Đa Mệnh, can thiệp createRun & phá trần Bảo vật theo hồn
import { createDefaultConfig, HE_NGU_HANH, HE_BIEN_DI, NGHE_LIST } from './presets.js';

export const MOD_ID = 'tao_hoa_thien_sinh';
const KEY_CFG = `mod:${MOD_ID}:cfg`;
const KEY_PRESETS = `mod:${MOD_ID}:presets`;

export function loadConfig() {
  const base = createDefaultConfig();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        ...base,
        ...raw,
        chiSo: { ...base.chiSo, ...(raw.chiSo || {}) },
        giaPhaCustom: { ...base.giaPhaCustom, ...(raw.giaPhaCustom || {}) },
        linhCanHe: Array.isArray(raw.linhCanHe) ? raw.linhCanHe : [],
        extraTheChat: Array.isArray(raw.extraTheChat) ? raw.extraTheChat : [],
        ngheKhoiDau: Array.isArray(raw.ngheKhoiDau) ? raw.ngheKhoiDau : [],
        hanhTrang: Array.isArray(raw.hanhTrang) ? raw.hanhTrang : [],
      };
    }
  } catch {}
  return base;
}

export function saveConfig(cfg) {
  try {
    localStorage.setItem(KEY_CFG, JSON.stringify(cfg));
  } catch {}
}

export function loadUserPresets() {
  try {
    const arr = JSON.parse(localStorage.getItem(KEY_PRESETS) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveUserPresets(list) {
  try {
    localStorage.setItem(KEY_PRESETS, JSON.stringify(list));
  } catch {}
}

// =========================================================================
// 1. GHÉP ĐA THỂ CHẤT / ĐA MỆNH & KHUÔN KINH MẠCH RIÊNG
// =========================================================================
const mergedCache = new Map();

const ADDITIVE_KEYS = [
  'khi_huyet', 'hoan_my_khi_huyet', 'toc_do', 'ho_the', 'ho_the_nguong', 'ho_the_tran',
  'kiem_uy_luc', 'the_uy_luc', 'khang_hieu_ung', 'khang_hoa', 'khang_bang', 'khang_doc',
  'duoc_khang', 'dan_tran', 'doc_uy_luc', 'doc_tang', 'doc_duong', 'doat_sinh',
  'ep_am', 'ep_bang',
];

export function buildMergedTheChat(content, primaryId, extraIds, customKhuonId) {
  const primary = content?.theChat?.get?.(primaryId);
  if (!primary) return primary;
  const extras = (extraIds || [])
    .filter((id) => id && id !== primaryId && content.theChat.has(id))
    .map((id) => content.theChat.get(id));
  const khuonDef = customKhuonId && customKhuonId !== primaryId ? content.theChat.get(customKhuonId) : null;
  if (!extras.length && !khuonDef) return primary;

  const cacheKey = `${primaryId}|${extras.map((x) => x.id).sort().join(',')}|${khuonDef?.id || ''}`;
  if (mergedCache.has(cacheKey)) return mergedCache.get(cacheKey);

  const dt = { ...(primary.dac_tinh || {}) };
  if (dt.uy_luc_he) dt.uy_luc_he = { ...dt.uy_luc_he };
  if (dt.craft_points) dt.craft_points = { ...dt.craft_points };
  if (dt.giam_ngu_luc) dt.giam_ngu_luc = { ...dt.giam_ngu_luc };

  const nets = [...(primary.net || [])];
  for (const ex of extras) {
    const edt = ex.dac_tinh || {};
    for (const k of ADDITIVE_KEYS) {
      if (typeof edt[k] === 'number') {
        dt[k] = Number(((dt[k] || 0) + edt[k]).toFixed(4));
      }
    }
    // Trần kinh lộ lấy mức cao hơn
    if (typeof edt.kinh_lo_toi_da === 'number') {
      dt.kinh_lo_toi_da = Math.max(dt.kinh_lo_toi_da || 0, edt.kinh_lo_toi_da);
    }
    // Âm khí: bật nếu bất kỳ thể chất nào có
    if (edt.than_am) dt.than_am = true;
    // Phản phệ: nếu có thể chất giảm phản phệ (< 1) thì ưu tiên mức có lợi hơn
    if (typeof edt.phan_phe === 'number') {
      if (dt.phan_phe == null) dt.phan_phe = edt.phan_phe;
      else dt.phan_phe = Math.min(dt.phan_phe, edt.phan_phe);
    }
    // Thọ nhân: chỉ cộng nếu dương (không kéo tụt thọ vì bệnh thể phụ)
    if (typeof edt.tho_nhan === 'number' && edt.tho_nhan > 0) {
      dt.tho_nhan = Number(((dt.tho_nhan || 0) + edt.tho_nhan).toFixed(4));
    }
    // Uy lực theo hệ
    if (edt.uy_luc_he) {
      dt.uy_luc_he ??= {};
      for (const [he, val] of Object.entries(edt.uy_luc_he)) {
        dt.uy_luc_he[he] = Number(((dt.uy_luc_he[he] || 0) + val).toFixed(4));
      }
    }
    // Điểm nghề
    if (edt.craft_points) {
      dt.craft_points ??= {};
      for (const [nghe, val] of Object.entries(edt.craft_points)) {
        dt.craft_points[nghe] = (dt.craft_points[nghe] || 0) + val;
      }
    }
    // Giảm ngự lực (kẹp trần 0.85 để không âm ngự lực)
    if (edt.giam_ngu_luc) {
      dt.giam_ngu_luc ??= {};
      for (const [kind, val] of Object.entries(edt.giam_ngu_luc)) {
        dt.giam_ngu_luc[kind] = Math.min(0.85, Number(((dt.giam_ngu_luc[kind] || 0) + val).toFixed(4)));
      }
    }
    if (Array.isArray(ex.net) && ex.net.length) {
      nets.push(...ex.net);
    }
  }

  const merged = {
    ...primary,
    khuon: khuonDef ? khuonDef.khuon : primary.khuon,
    dac_tinh: dt,
    ...(nets.length ? { net: nets } : {}),
  };
  if (mergedCache.size > 120) mergedCache.clear();
  mergedCache.set(cacheKey, merged);
  return merged;
}

// Đồng bộ dữ liệu Đa Thể Chất từ run.modData sang thuộc tính tạm trên run.nhanVat (để theChatCua đọc nhanh 0 chi phí)
export function syncRunMultiTheChat(run) {
  if (!run?.nhanVat) return;
  const saved = run.modData?.[MOD_ID] || run.modData?.thien_dao_dai_tu?.thts;
  if (!saved) return;
  const nv = run.nhanVat;
  if (Array.isArray(saved.extraTheChat) && saved.extraTheChat.length) {
    nv._thtsExtra = saved.extraTheChat;
  } else {
    delete nv._thtsExtra;
  }
  if (saved.customKhuon) {
    nv._thtsKhuon = saved.customKhuon;
  } else {
    delete nv._thtsKhuon;
  }
}

// =========================================================================
// 2. XÂY DỰNG LINH CĂN THEO TÙY CHỌN
// =========================================================================
function buildLinhCan(tt, pham, chosenHe) {
  const nguHanh = HE_NGU_HANH.map((x) => x.id);
  const bienDi = HE_BIEN_DI.map((x) => x.id);
  const picked = (chosenHe || []).filter(Boolean);
  const km = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
  const heGoc = (h) => {
    try {
      if (km?.heGoc) return km.heGoc(h);
    } catch {}
    return HE_BIEN_DI.find((x) => x.id === h)?.goc || 'moc';
  };

  if (pham === 'vo' || pham === 'phe') {
    return { pham, he: [] };
  }
  if (pham === 'ngu_hanh') {
    return { pham, he: [...nguHanh] };
  }
  if (pham === 'thien') {
    const h = picked.find((x) => nguHanh.includes(x)) || nguHanh[0];
    return { pham, he: [h] };
  }
  if (pham === 'song') {
    const list = [...new Set(picked.filter((x) => nguHanh.includes(x)))].slice(0, 2);
    for (const h of nguHanh) {
      if (list.length >= 2) break;
      if (!list.includes(h)) list.push(h);
    }
    return { pham, he: list };
  }
  if (pham === 'tap') {
    const list = [...new Set(picked.filter((x) => nguHanh.includes(x)))].slice(0, 4);
    for (const h of nguHanh) {
      if (list.length >= 3) break;
      if (!list.includes(h)) list.push(h);
    }
    return { pham, he: list };
  }
  if (pham === 'bien_di') {
    const mut = picked.find((x) => bienDi.includes(x)) || 'loi';
    return { pham, he: [mut] };
  }
  return null;
}

// =========================================================================
// 3. TỐI ƯU KINH MẠCH KHỞI ĐẦU & NÂNG GIA PHẢ KHỞI ĐẦU
// =========================================================================
function applyKinhMachMode(tt, run, content, mode) {
  if (!mode || mode === 'mac_dinh') return;
  const nv = run.nhanVat;
  const km = nv.kinhMach;
  const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
  const getTemplate = kmMod?.templateOf || kmMod?.khuonCua;
  if (!km || !getTemplate) return;

  const khuon = getTemplate.call(kmMod, content, nv);
  const hePool = nv.linhCan?.he?.length ? nv.linhCan.he : ['kim', 'moc', 'thuy', 'hoa', 'tho'];

  // Mở toàn lưới cho chế độ Tiên Thiên Thánh Mạch
  if (mode === 'hoan_my') {
    for (let i = 0; i < km.trangThai.length; i++) {
      km.trangThai[i] = 'thong';
    }
  } else {
    // Thông sạch các ô tắc ở vùng đã mở
    for (let i = 0; i < km.trangThai.length; i++) {
      if (km.trangThai[i] === 'tac' || km.trangThai[i] === 'ton') {
        km.trangThai[i] = 'thong';
      }
    }
  }

  // Bỏ ô xám (thay bằng hệ của linh căn)
  if (mode === 'it_xam' || mode === 'thong_suot' || mode === 'hoan_my') {
    for (let i = 0; i < km.mau.length; i++) {
      if (km.mau[i] === 'vo_sac' || !km.mau[i]) {
        if (mode === 'it_xam' && km.trangThai[i] === 'an') continue;
        km.mau[i] = hePool[i % hePool.length];
      }
    }
  }

  // Thêm huyệt linh khí
  const addCount = mode === 'hoan_my' ? 6 : mode === 'thong_suot' ? 3 : 0;
  if (addCount > 0) {
    const existing = new Set([...(km.huyetGoc || khuon.huyet || []), ...(km.huyetThem || [])]);
    const danDien = khuon.danDien;
    km.huyetThem = [...(km.huyetThem || [])];
    let added = 0;
    for (let i = 0; i < km.trangThai.length && added < addCount; i++) {
      if (i === danDien || existing.has(i)) continue;
      if (km.trangThai[i] === 'thong') {
        km.huyetThem.push(i);
        existing.add(i);
        added++;
      }
    }
  }
}

function applyGiaPha(run, cfg) {
  const mode = cfg.giaPhaMode;
  if (!mode || mode === 'mac_dinh' || !run.birth || !run.npc) return;

  const collectIds = () => {
    const ids = new Map(); // id -> role
    const add = (kin, role) => {
      if (kin && typeof kin === 'object' && 'id' in kin && kin.id && run.npc[kin.id]) {
        ids.set(kin.id, role);
      }
    };
    add(run.birth.father, 'parent');
    add(run.birth.mother, 'parent');
    add(run.birth.grandfather, 'elder');
    add(run.birth.mentor, 'mentor');
    for (const sid of run.birth.siblings || []) {
      if (run.npc[sid]) ids.set(sid, 'sibling');
    }
    return ids;
  };

  const kinMap = collectIds();
  if (!kinMap.size) return;

  for (const [id, role] of kinMap.entries()) {
    const npc = run.npc[id];
    if (!npc || !npc.song) continue;

    if (mode === 'truong_tho') {
      npc.extraLifespan = (npc.extraLifespan || 0) + 120;
      npc.haoCam = Math.min(100, (npc.haoCam || 0) + 25);
    } else if (mode === 'the_gia') {
      const targetRealm = role === 'mentor' || role === 'elder' ? 3 : role === 'parent' ? 2 : 1;
      npc.canhGioi = Math.max(npc.canhGioi || 0, targetRealm);
      npc.tieuCanhGioi = Math.max(npc.tieuCanhGioi || 0, 1);
      npc.extraLifespan = (npc.extraLifespan || 0) + 150;
      npc.haoCam = Math.min(100, (npc.haoCam || 0) + 35);
    } else if (mode === 'tong_mon') {
      const targetRealm = role === 'mentor' || role === 'elder' ? 4 : role === 'parent' ? 3 : 2;
      npc.canhGioi = Math.max(npc.canhGioi || 0, targetRealm);
      npc.tieuCanhGioi = Math.max(npc.tieuCanhGioi || 0, 2);
      npc.extraLifespan = (npc.extraLifespan || 0) + 250;
      npc.haoCam = Math.min(100, (npc.haoCam || 0) + 50);
    } else if (mode === 'tu_chinh') {
      const c = cfg.giaPhaCustom || {};
      const maxCg = Math.max(5, (tt?.core?.['kernel/realms']?.CANH_GIOI?.length || 6) - 1);
      const r = Math.max(0, Math.min(maxCg, Number(c.canhGioi) || 0));
      const tho = Math.max(0, Number(c.thoThem) || 0);
      const hc = Math.max(0, Number(c.haoCamThem) || 0);
      if (r > (npc.canhGioi || 0)) {
        npc.canhGioi = r;
        npc.tieuCanhGioi = 1;
      }
      if (tho > 0) npc.extraLifespan = (npc.extraLifespan || 0) + tho;
      if (hc > 0) npc.haoCam = Math.min(100, (npc.haoCam || 0) + hc);
    }
  }
}

// =========================================================================
// 4. ĐĂNG KÝ PATCH Ở PHA BOOT
// =========================================================================
export function installBootPatches(tt, mod) {
  // 4.1. Ghép Đa Thể Chất / Đa Mệnh & Khuôn Kinh Mạch riêng (1 điểm chạm sạch sẽ)
  try {
    mod.patch('core/character/meridians', 'constitutionOf', (goc) => (content, nv) => {
      if (nv && (nv._thtsExtra?.length || nv._thtsKhuon)) {
        const merged = buildMergedTheChat(content, nv.theChat, nv._thtsExtra, nv._thtsKhuon);
        if (merged) return merged;
      }
      return goc(content, nv);
    }, { expect: '02e14105' });
  } catch (e) {
    mod.log('Không patch được constitutionOf:', e?.message);
  }

  // 4.2. Phá trần số Bảo vật mang theo hồn tại Bến Vong Xuyên
  try {
    mod.patch('core/progress/relicCarry', 'relicCarrySlots', (goc) => (meta) => {
      const cfg = loadConfig();
      if (cfg.enabled && cfg.unlimitedRelicCarry) return 99;
      return goc(meta);
    }, { expect: '1450876b' });
  } catch (e) {
    mod.log('Không patch được relicCarrySlots:', e?.message);
  }

  // 4.3. Tương thích Dị hỏa cho Thể chất phụ khi bật Đa Thể Chất
  try {
    mod.patch('core/character/fire', 'fireFitOf', (goc) => (nv, elements) => {
      const res = goc(nv, elements);
      if (!nv?._thtsExtra?.length || !res) return res;
      let best = res;
      for (const extraId of nv._thtsExtra) {
        try {
          const alt = goc({ ...nv, theChat: extraId }, elements);
          if (alt && (alt.factor || 0) > (best.factor || 0)) best = alt;
        } catch {}
      }
      return best;
    }, { expect: '8d9f8c6c' });
  } catch {}

  // 4.4. Can thiệp createRun để áp toàn bộ cấu hình Tạo Hóa Thiên Sinh khi vào kiếp mới
  try {
    mod.patch('core/kernel/run', 'createRun', (goc) => (env, realMeta, opts) => {
      const cfg = loadConfig();
      if (!cfg.enabled) return goc(env, realMeta, opts);

      const pointsBefore = realMeta?.diemLuanHoi ?? 0;
      const nextOpts = { ...(opts || {}) };

      // Xuất thân, Giới tính, Tên, Nơi sinh, Miễn lệ phí
      if (cfg.xuatThan) nextOpts.xuatThan = cfg.xuatThan.replace(/^origin\./, '');
      if (cfg.gioiTinh === 'nam' || cfg.gioiTinh === 'nu') nextOpts.gioiTinh = cfg.gioiTinh;
      if (cfg.ten && cfg.ten.trim()) nextOpts.ten = cfg.ten.trim();
      if (cfg.noGateFees) nextOpts.noGateFees = true;
      if (cfg.slotKhoiDau && env?.world?.info?.(cfg.slotKhoiDau)) {
        nextOpts.slot = cfg.slotKhoiDau;
      } else if (cfg.quocGia && env?.world?.slots) {
        // Nếu chỉ chọn quốc gia mà không chọn địa danh cụ thể, chọn ngẫu nhiên 1 nơi an toàn trong nước đó
        try {
          const allSlots = Array.isArray(env.world.slots)
            ? env.world.slots.map((s) => (typeof s === 'string' ? s : s?.id)).filter(Boolean)
            : [];
          const matching = allSlots.filter((sid) => {
            const info = env.world.info(sid);
            return info && info.quocGia === cfg.quocGia && ['thon', 'tran', 'thanh', 'kinh_do'].includes(info.loai);
          }, { expect: '10fcfc68' });
          if (matching.length) {
            nextOpts.slot = matching[Math.floor(Math.random() * matching.length)];
          }
        } catch {}
      }

      const run = goc(env, realMeta, nextOpts);
      const content = env.content;
      const nv = run.nhanVat;

      // Hoàn điểm Luân hồi nếu bật miễn phí Thiên Mệnh
      if (cfg.freeThienMenh && realMeta && realMeta.diemLuanHoi < pointsBefore) {
        realMeta.diemLuanHoi = pointsBefore;
      }
      // Giữ thưởng Ngẫu nhiên nếu bật
      if (cfg.keepRandomBonus) {
        run.ngauNhien = true;
      }

      // Linh căn & Thể chất + Đa Thể Chất + Khuôn kinh mạch
      let needRebuildKm = false;
      if (cfg.linhCanPham) {
        const built = buildLinhCan(tt, cfg.linhCanPham, cfg.linhCanHe);
        if (built) {
          nv.linhCan = built;
          needRebuildKm = true;
        }
      }

      if (cfg.theChat && content.theChat.has(cfg.theChat)) {
        nv.theChat = cfg.theChat;
        needRebuildKm = true;
      }

      const extras = cfg.daTheChat
        ? (cfg.extraTheChat || []).filter((id) => id && id !== nv.theChat && content.theChat.has(id))
        : [];
      const customKhuon = cfg.daTheChat && cfg.customKhuon && content.theChat.has(cfg.customKhuon)
        ? cfg.customKhuon
        : '';

      if (extras.length || customKhuon) {
        nv._thtsExtra = extras;
        if (customKhuon) nv._thtsKhuon = customKhuon;
        run.modData ??= {};
        run.modData[MOD_ID] = {
          extraTheChat: extras,
          customKhuon: customKhuon || undefined,
        };
        needRebuildKm = true;
      }

      // Dựng lại Kinh mạch nếu đổi Linh căn / Thể chất / Khuôn (tương thích cả 0.3.5n lẫn 0.3.6a)
      if (needRebuildKm) {
        const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
        const rngMod = tt.core?.['kernel/rng'];
        const lcDef = content.linhCan?.get?.(`linh_can.${nv.linhCan.pham}`);
        const getConst = kmMod?.constitutionOf || kmMod?.theChatCua;
        const tcDef = getConst ? getConst.call(kmMod, content, nv) : content.theChat.get(nv.theChat);
        const mkKm = kmMod?.createMeridians || kmMod?.taoKinhMach;
        if (mkKm && lcDef && tcDef) {
          const rng = rngMod?.Rng?.fromSeed
            ? rngMod.Rng.fromSeed(`${run.seed}|thts_km`)
            : { int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), next: () => Math.random(), chance: (p) => Math.random() < p, pick: (arr) => arr[Math.floor(Math.random() * arr.length)] };
          nv.kinhMach = mkKm.call(kmMod, tcDef, nv.linhCan, rng, lcDef);
        }
        // Cập nhật lại thoNguyenThem theo thể chất chính mới (tránh dính hạn thọ cũ nếu ban đầu bốc trúng Cửu Âm / Bệnh thể)
        const dt = tcDef?.dac_tinh || {};
        const realmsMod = tt.core?.['kernel/realms'];
        const realm0 = realmsMod?.realmDef ? realmsMod.realmDef(0) : realmsMod?.canhGioi?.(0);
        const phamTho = realm0?.thoNguyen ?? 70;
        if (dt.tho_pham_nhan) {
          nv.thoNguyenThem = dt.tho_pham_nhan - phamTho;
        } else if (nv.thoNguyenThem < 0) {
          nv.thoNguyenThem = 0;
        }
        if (dt.tho_nhan) {
          nv.lifespanBonusPct = Math.max(0, (nv.lifespanBonusPct || 0) + dt.tho_nhan);
        }
      }

      // Chế độ Kinh mạch khởi đầu
      applyKinhMachMode(tt, run, content, cfg.kinhMachMode);

      // 6 Chỉ số Thiên Sinh
      if (cfg.statMode === 'tu_dat' && cfg.chiSo) {
        for (const k of ['can_cot', 'than_phap', 'than_thuc', 'ngo_tinh', 'khi_van', 'dao_tam']) {
          const val = Number(cfg.chiSo[k]);
          if (Number.isFinite(val) && val >= 1) nv.chiSo[k] = Math.round(val);
        }
      }

      // Tuổi, Túc tuệ, Thọ, Đột phá, Đường tu, Linh thạch
      if (cfg.tuoiKhoiDau > 0) nv.tuoi = Math.max(6, Math.min(999, Math.round(cfg.tuoiKhoiDau)));
      if (cfg.tucTueBonus > 0) nv.tucTue = Number(((nv.tucTue || 0) + cfg.tucTueBonus / 100).toFixed(3));
      if (cfg.thoThem > 0) nv.thoNguyenThem = (nv.thoNguyenThem || 0) + Math.round(cfg.thoThem);
      if (cfg.dotPhaBonus > 0) nv.breakthroughBonus = Number(((nv.breakthroughBonus || 0) + cfg.dotPhaBonus / 100).toFixed(3));
      if (cfg.duongTu) nv.path = cfg.duongTu;
      if (cfg.linhThachThem > 0) nv.linhThach = (nv.linhThach || 0) + Math.round(cfg.linhThachThem);

      // Cảnh giới khởi đầu (nếu > Phàm nhân; tự nhận diện mọi cảnh giới từ mod mở rộng như Hồng Trần Tiên / Thái Hư)
      const dynRealms = typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function' ? window.__tddtGetDynamicRealms(tt) : null;
      const maxCg = Math.max(5, ((dynRealms?.length || tt.core?.['kernel/realms']?.CANH_GIOI?.length) || 6) - 1);
      const startRealm = Math.max(0, Math.min(maxCg, Math.round(Number(cfg.canhGioiKhoiDau) || 0)));
      if (startRealm > 0) {
        nv.canhGioi = startRealm;
        nv.tieuCanhGioi = 0;
        nv.tuVi = 0;
        if (startRealm >= 2) nv.peakCleared = true;
        // Mở vùng kinh mạch tương ứng cảnh giới
        const kmMod = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
        const getTemplate = kmMod?.templateOf || kmMod?.khuonCua;
        if (getTemplate && nv.kinhMach?.trangThai) {
          const kh = getTemplate.call(kmMod, content, nv);
          for (let i = 0; i < kh.vung.length; i++) {
            if (kh.vung[i] <= startRealm && nv.kinhMach.trangThai[i] === 'an') {
              nv.kinhMach.trangThai[i] = 'thong';
            }
          }
        }
      }

      // 4 Nghề khởi đầu (Đan / Phù / Khí / Trận)
      if (Array.isArray(cfg.ngheKhoiDau) && cfg.ngheKhoiDau.length) {
        nv.nghe ??= {};
        nv.donPhuong ??= [];
        const starterTools = {
          luyen_dan: { recipe: 'don_phuong.hoi_xuan_dan', tool: 'item.dan_lo_dat' },
          che_phu: { recipe: 'don_phuong.hoa_dan_phu', tool: 'item.phu_but_go' },
          luyen_bao: { recipe: 'don_phuong.thiet_kiem', tool: 'item.thach_dinh' },
          tran_phap: { recipe: 'don_phuong.thach_bich_tran', tool: 'item.tran_but_thuong' },
        };
        for (const ngheId of cfg.ngheKhoiDau) {
          if (!nv.nghe[ngheId]) {
            nv.nghe[ngheId] = { bac: 0, kinhNghiem: 0, insights: [] };
          }
          // Tìm món khởi đầu từ mo_khoa tương ứng trong content
          const info = NGHE_LIST.find((x) => x.id === ngheId);
          const mk = info ? content.moKhoa?.get?.(info.moKhoa) : null;
          const effects = mk?.khoi_dau || [];
          let addedSomething = false;
          for (const ef of effects) {
            if (ef.hoc_don_phuong && content.donPhuong?.has?.(ef.hoc_don_phuong)) {
              if (!nv.donPhuong.includes(ef.hoc_don_phuong)) nv.donPhuong.push(ef.hoc_don_phuong);
              addedSomething = true;
            }
            if (ef.add_item) {
              const id = typeof ef.add_item === 'string' ? ef.add_item : ef.add_item.id;
              const so = typeof ef.add_item === 'object' ? ef.add_item.so || 1 : 1;
              if (id && content.items?.has?.(id)) {
                nv.tuiDo[id] = (nv.tuiDo[id] || 0) + so;
                addedSomething = true;
              }
            }
          }
          if (!addedSomething && starterTools[ngheId]) {
            const st = starterTools[ngheId];
            if (content.donPhuong?.has?.(st.recipe) && !nv.donPhuong.includes(st.recipe)) {
              nv.donPhuong.push(st.recipe);
            }
            if (content.items?.has?.(st.tool)) {
              nv.tuiDo[st.tool] = (nv.tuiDo[st.tool] || 0) + 1;
            }
          }
        }
      }

      // Hành trang khởi đầu
      if (Array.isArray(cfg.hanhTrang) && cfg.hanhTrang.length) {
        for (const entry of cfg.hanhTrang) {
          if (entry?.id && content.items?.has?.(entry.id)) {
            const qty = Math.max(1, Math.min(999, Math.round(Number(entry.qty) || 1)));
            nv.tuiDo[entry.id] = (nv.tuiDo[entry.id] || 0) + qty;
          }
        }
      }

      // Gia phả & Người thân khởi đầu
      applyGiaPha(run, cfg);

      // Ghi nhật ký 1 dòng gọn gàng báo Thiên Sinh đã ứng nghiệm
      if (Array.isArray(run.log)) {
        const extraNames = extras.map((id) => content.theChat.get(id)?.ten || id);
        const note = extraNames.length
          ? `Tạo Hóa Thiên Sinh ứng nghiệm (kiêm mang: ${extraNames.join(', ')}).`
          : 'Tạo Hóa Thiên Sinh đã ứng nghiệm vào kiếp này.';
        run.log.push({ nam: run.nam, text: note, kind: 'system' });
      }

      return run;
    });
  } catch (e) {
    mod.log('Không patch được createRun:', e?.message);
  }
}
