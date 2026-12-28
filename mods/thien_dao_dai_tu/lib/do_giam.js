// Đồ Giám Vạn Kiếp — kết hợp trực tiếp tt.content (bao gồm mọi mod ngoài như Hồng Trần Tiên / Thái Hư)
// cùng dữ liệu cách kiếm từ WikiVanKiep (kdarknessk1402) & Vạn Kiếp Cẩm Nang.
// Sắp xếp theo Cảnh giới -> Loại, theo dõi chính xác số món đã mở khóa / tổng số.

import { WIKI_CODEX } from './wiki_codex_data.js';
import { getDynamicRealms, realmNameOf } from './runtime_bus.js';
import { getCaveState } from './dong_phu_luan_hoi.js';

const KEY_DISCOVERED = 'mod:thien_dao_dai_tu:do_giam_seen';

const KIND_LABELS = {
  bao_vat: 'Bảo vật / Kỳ vật',
  cong_phap: 'Công pháp / Tâm pháp',
  phap_khi: 'Pháp khí',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  don_phuong: 'Bí phương',
  di_hoa: 'Dị Hỏa',
  trung_thu: 'Trứng thú',
  khoi_loi: 'Bộ phận khôi lỗi',
  tran_ban: 'Trận bàn',
  dung_cu: 'Dụng cụ',
  tru_vat: 'Túi / Nhẫn trữ vật',
  phuong_tien: 'Phương tiện',
  linh_duoc: 'Linh dược',
  nguyen_lieu: 'Nguyên liệu',
  yeu_tai: 'Yêu tài',
  dac_san: 'Hàng buôn',
};

function loadDiscoveredSet() {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const arr = JSON.parse(localStorage.getItem(KEY_DISCOVERED) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveDiscoveredSet(set) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY_DISCOVERED, JSON.stringify([...set]));
    }
  } catch {}
}

export function collectUnlockedIds(tt) {
  const unlocked = loadDiscoveredSet();
  const st = tt?.state?.() || {};
  const meta = st.meta || {};
  const run = st.run || {};
  const nv = run.nhanVat || {};

  // 1. Meta relics & memories (sống qua luân hồi)
  for (const id of meta?.tienLo?.relics || []) unlocked.add(id);
  for (const id of meta?.vatTheoKiep || []) unlocked.add(id);
  for (const id of meta?.kyUcCo?.congPhap || []) unlocked.add(id);

  // 2. Động Phủ Luân Hồi
  const cave = getCaveState(meta);
  for (const e of cave.vault || []) if (e?.itemId) unlocked.add(e.itemId);
  if (cave.savedNatal?.itemId) unlocked.add(cave.savedNatal.itemId);

  // 3. Toàn bộ kho kiếp hiện tại (túi, kinh mạch, trang bị, bí phương, động phủ, chỗ cất)
  for (const [id, q] of Object.entries(nv.tuiDo || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
  for (const m of nv.kinhMach?.manh || []) if (m?.item) unlocked.add(m.item);
  for (const id of nv.kinhMach?.daLinhNgo || []) unlocked.add(id);
  for (const v of Object.values(nv.trangBi || {})) {
    const id = typeof v === 'string' ? v : v?.id;
    if (id) unlocked.add(id);
  }
  if (nv.natal?.itemId) unlocked.add(nv.natal.itemId);
  for (const pl of Object.values(run.noiChon || {})) {
    for (const [id, q] of Object.entries(pl?.dongPhu?.kho || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
    for (const [id, q] of Object.entries(pl?.cat || {})) if ((Number(q) || 0) > 0) unlocked.add(id);
  }

  saveDiscoveredSet(unlocked);
  return unlocked;
}

function buildLiveSourceText(tt, it) {
  if (!it) return '';
  if (WIKI_CODEX.relicSources[it.id]) return WIKI_CODEX.relicSources[it.id];
  const parts = [];
  if (WIKI_CODEX.recipeByOut[it.ten]) parts.push(WIKI_CODEX.recipeByOut[it.ten]);

  // Quét nhanh trong tt.content.recipes nếu là đồ mod mới
  if (!parts.length && tt?.content?.recipes) {
    for (const rec of tt.content.recipes.values()) {
      if (rec?.ra === it.id || rec?.ra_cuc === it.id) {
        parts.push(`Luyện chế: ${rec.ten || rec.id}`);
        break;
      }
    }
  }
  if (it.xuat_xu) parts.push(`Đặc sản vùng: ${it.xuat_xu}`);
  if (it.nguon && Array.isArray(it.nguon) && it.nguon.length) parts.push(`Nguồn: ${it.nguon.join(', ')}`);
  if (it.theo_kiep && !parts.length) parts.push('Kỳ vật sự kiện / bí cảnh (mang qua luân hồi)');
  if (!parts.length && (Number(it.gia) || 0) > 0) parts.push('Tiệm phường thị / rơi từ yêu thú & sự kiện');
  return parts.join(' · ') || 'Khám phá thế giới / bí cảnh';
}

export function buildDoGiamEntries(tt, { onlyRelics = false, realmFilter = -1, kindFilter = 'all', query = '', onlyMissing = false } = {}) {
  const itemsMap = tt?.content?.items;
  if (!itemsMap) return [];
  const unlocked = collectUnlockedIds(tt);
  const realms = getDynamicRealms(tt);
  const q = String(query || '').trim().toLowerCase();

  const out = [];
  for (const it of itemsMap.values()) {
    if (!it || !it.id) continue;
    const isRelic = Boolean(it.theo_kiep || Number(it.pham_cap) === 8);
    if (onlyRelics && !isRelic) continue;

    const cg = Math.max(0, Number(it.canh_gioi) || 0);
    if (realmFilter >= 0 && cg !== realmFilter) continue;
    if (kindFilter && kindFilter !== 'all' && it.loai !== kindFilter) continue;

    const isUnlocked = unlocked.has(it.id);
    if (onlyMissing && isUnlocked) continue;

    const ten = it.ten || it.id;
    const source = buildLiveSourceText(tt, it);
    if (q && !ten.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q) && !source.toLowerCase().includes(q)) {
      continue;
    }

    out.push({
      id: it.id,
      ten,
      loai: it.loai || 'khac',
      loaiLabel: KIND_LABELS[it.loai] || it.loai || 'Khác',
      canhGioi: cg,
      realmName: realms[cg]?.ten || realmNameOf(tt, cg),
      phamCap: Number(it.pham_cap) || 1,
      gia: Number(it.gia) || 0,
      isRelic,
      isUnlocked,
      source,
    });
  }

  out.sort((a, b) =>
    a.canhGioi - b.canhGioi ||
    a.loaiLabel.localeCompare(b.loaiLabel, 'vi') ||
    b.phamCap - a.phamCap ||
    a.ten.localeCompare(b.ten, 'vi'),
  );
  return out;
}

export function summarizeDoGiam(entries) {
  const total = entries.length;
  let unlocked = 0;
  let relicsTotal = 0;
  let relicsUnlocked = 0;
  for (const e of entries) {
    if (e.isUnlocked) unlocked += 1;
    if (e.isRelic) {
      relicsTotal += 1;
      if (e.isUnlocked) relicsUnlocked += 1;
    }
  }
  const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;
  return { total, unlocked, missing: total - unlocked, pct, relicsTotal, relicsUnlocked };
}
