// Hộp Tin Sự Kiện Bản Đồ — thu thập cơ duyên sắp hết hạn, thế cục, Vô Tự Bia, cao nhân,
// kinh mạch tổn, ngự linh đủ đồ tiến hóa, kẻ thù gần, linh điền chín và nghị sự sơn môn/gia tộc.

const KEY_INBOX_PREFS = 'mod:thien_dao_dai_tu:inbox_prefs';

export const INBOX_CATEGORIES = Object.freeze([
  { id: 'opportunity', label: 'Cơ duyên & Bí địa' },
  { id: 'world_event', label: 'Thế cục & Hội lớn' },
  { id: 'enemy_near', label: 'Kẻ thù ở gần' },
  { id: 'meridian_damage', label: 'Kinh mạch tổn' },
  { id: 'familiar_evo', label: 'Ngự linh tiến hóa' },
  { id: 'dong_phu', label: 'Động phủ / Linh điền' },
  { id: 'admin_council', label: 'Nghị sự Tông / Tộc' },
]);

export function loadInboxPrefs() {
  const enabled = {};
  for (const c of INBOX_CATEGORIES) enabled[c.id] = true;
  try {
    if (typeof localStorage === 'undefined') return { enabled, seenKeys: [] };
    const raw = JSON.parse(localStorage.getItem(KEY_INBOX_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        enabled: { ...enabled, ...(raw.enabled || {}) },
        seenKeys: Array.isArray(raw.seenKeys) ? raw.seenKeys.slice(-200) : [],
      };
    }
  } catch {}
  return { enabled, seenKeys: [] };
}

export function saveInboxPrefs(prefs) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY_INBOX_PREFS, JSON.stringify(prefs));
  } catch {}
}

function formatTimeLeft(yearsLeft) {
  if (!Number.isFinite(yearsLeft) || yearsLeft <= 0) return 'sắp hết';
  const yrs = Math.floor(yearsLeft);
  const months = Math.round((yearsLeft - yrs) * 12);
  if (yrs <= 0) return `còn ${Math.max(1, months)} tháng`;
  if (months <= 0) return `còn ${yrs} năm`;
  return `còn ${yrs} năm ${months} tháng`;
}

function placeNameOf(tt, slot) {
  if (!slot) return '';
  try { return tt?.game?.env?.world?.info?.(slot)?.ten || slot; } catch { return slot; }
}

/**
 * Quét trực tiếp trạng thái kiếp hiện tại (`run`) để tạo danh sách tin báo theo mức độ ưu tiên (red / gold).
 */
export function scanWorldInbox(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!run || !nv) return [];

  const nowYear = Number(run.nam) || 1000;
  const msgs = [];

  // 1. Cơ duyên / sự kiện định thời trên bản đồ (coDuyen / opportunities / mapEvents)
  const oppSources = [
    ...(Array.isArray(run.coDuyen) ? run.coDuyen : []),
    ...(Array.isArray(run.opportunities) ? run.opportunities : []),
    ...(Array.isArray(run.suKienBanDo) ? run.suKienBanDo : []),
  ];
  for (const op of oppSources) {
    if (!op) continue;
    const endY = Number(op.hetNam ?? op.denNam ?? op.endYear);
    if (Number.isFinite(endY) && endY < nowYear) continue;
    const left = Number.isFinite(endY) ? endY - nowYear : Infinity;
    const title = op.ten || tt.content?.encounters?.get?.(op.id)?.ten || op.id || 'Cơ duyên kỳ ngộ';
    const where = placeNameOf(tt, op.slot);
    msgs.push({
      key: `opp:${op.id || title}:${op.slot || ''}:${Math.round(endY || 0)}`,
      kind: 'opportunity',
      severity: left <= 1 ? 'red' : 'gold',
      title: `Cơ duyên: ${title}${where ? ` ở ${where}` : ''}`,
      sub: Number.isFinite(endY) ? `${formatTimeLeft(left)} (năm ${Math.floor(endY)})` : 'Đang mở trên bản đồ',
      slot: op.slot || '',
    });
  }

  // 2. Thế cục đang diễn ra (Hội Rước Thần, Tông Môn Đại Bỉ, Đấu Giá Hội, Thú Triều...)
  const theCucList = Array.isArray(run.theCuc)
    ? run.theCuc
    : (run.theCuc && typeof run.theCuc === 'object' ? Object.values(run.theCuc) : []);
  for (const tc of theCucList) {
    if (!tc) continue;
    const endY = Number(tc.hetNam ?? tc.denNam ?? tc.endYear);
    if (Number.isFinite(endY) && endY < nowYear) continue;
    const left = Number.isFinite(endY) ? endY - nowYear : Infinity;
    const title = tc.ten || tt.content?.theCuc?.get?.(tc.id)?.ten || tc.id || 'Thế cục';
    const where = placeNameOf(tt, tc.slot);
    msgs.push({
      key: `tc:${tc.id || title}:${tc.slot || ''}:${Math.round(endY || 0)}`,
      kind: 'world_event',
      severity: left <= 0.75 ? 'red' : 'gold',
      title: `Thế cục: ${title}${where ? ` tại ${where}` : ''}`,
      sub: Number.isFinite(endY) ? `${formatTimeLeft(left)} (năm ${Math.floor(endY)})` : 'Đang diễn ra',
      slot: tc.slot || '',
    });
  }

  // 3. Kinh mạch bị tổn thương
  const damagedCells = (nv.kinhMach?.trangThai || []).filter((s) => s === 'ton' || s === 'tổn').length;
  if (damagedCells > 0) {
    msgs.push({
      key: `km_dmg:${damagedCells}`,
      kind: 'meridian_damage',
      severity: damagedCells >= 2 ? 'red' : 'gold',
      title: `Kinh mạch có ${damagedCells} ô tổn`,
      sub: 'Nên uống đan phục mạch hoặc dưỡng thương trước khi xung kích đột phá.',
      slot: '',
    });
  }

  // 4. Ngự linh đủ nguyên liệu tiến hóa / sẵn sàng đột phá
  const famList = Array.isArray(nv.nguLinh) ? nv.nguLinh : Object.values(nv.nguLinh || {});
  const evoMod = tt.core?.['familiar/evolve'] || tt.core?.['core/familiar/evolve'];
  for (const fm of famList) {
    if (!fm) continue;
    let ready = false;
    try {
      if (evoMod?.canEvolve && tt.game?.readCtx) ready = Boolean(evoMod.canEvolve(tt.game.readCtx(), fm));
      else if (fm.readyEvolve) ready = true;
    } catch {}
    if (ready) {
      msgs.push({
        key: `fam_evo:${fm.id || fm.ten}`,
        kind: 'familiar_evo',
        severity: 'gold',
        title: `${fm.ten || 'Linh thú'} đủ nguyên liệu tiến hóa`,
        sub: 'Mở thẻ Ngự linh để tiến hóa ngay.',
        slot: '',
      });
    }
  }

  // 5. Kẻ thù gần (trong phạm vi hoặc đang cùng vùng)
  const npcs = run.npc && typeof run.npc === 'object' ? Object.values(run.npc) : [];
  for (const n of npcs) {
    if (!n || n.chet || !n.slot) continue;
    const isFoe = (Number(n.haoCam) || 0) <= -40 || n.thu || n.keThu;
    if (!isFoe) continue;
    let dist = Infinity;
    try {
      if (run.viTri && tt.game?.env?.world?.distance) {
        dist = Number(tt.game.env.world.distance(run.viTri, n.slot));
      }
    } catch {}
    if (n.slot === run.viTri || dist <= 220) {
      msgs.push({
        key: `foe:${n.id || n.ten}:${n.slot}`,
        kind: 'enemy_near',
        severity: n.slot === run.viTri ? 'red' : 'gold',
        title: `Kẻ thù gần: ${n.ten || 'Tu sĩ'} tại ${placeNameOf(tt, n.slot)}`,
        sub: dist < Infinity ? `Cách khoảng ${Math.round(dist)} dặm` : 'Cùng khu vực hiện tại',
        slot: n.slot,
      });
    }
  }

  // 6. Động phủ / Linh điền chín
  for (const [slot, place] of Object.entries(run.noiChon || {})) {
    const dp = place?.dongPhu;
    if (!dp) continue;
    const ripeBeds = (dp.linhDien || []).filter((b) => b && b.item && Number(b.namChin) <= nowYear).length;
    if (ripeBeds > 0) {
      msgs.push({
        key: `dp_ripe:${slot}:${ripeBeds}`,
        kind: 'dong_phu',
        severity: 'gold',
        title: `Linh điền có ${ripeBeds} luống đã chín ở ${placeNameOf(tt, slot)}`,
        sub: 'Có thể dùng Trợ lý 1-click Động phủ để thu hoạch nhanh.',
        slot,
      });
    }
  }

  // 7. Nghị sự Tông môn / Gia tộc đang chờ duyệt
  try {
    const drawMod = tt.core?.['admin/council_draw'] || tt.core?.['core/admin/council_draw'];
    const pending = drawMod?.pendingMatterCount && tt.game?.readCtx ? Number(drawMod.pendingMatterCount(tt.game.readCtx())) : 0;
    if (pending > 0) {
      msgs.push({
        key: `admin_pending:${pending}:${Math.floor(nowYear)}`,
        kind: 'admin_council',
        severity: 'gold',
        title: `Có ${pending} việc nghị sự Tông môn / Gia tộc chờ quyết`,
        sub: 'Mở Trợ lý 1-click để xử lý nhanh theo mục tiêu ưu tiên.',
        slot: '',
      });
    }
  } catch {}

  msgs.sort((a, b) => (a.severity === 'red' ? 0 : 1) - (b.severity === 'red' ? 0 : 1));
  return msgs;
}
