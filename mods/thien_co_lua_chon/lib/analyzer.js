// Phân tích ChoicePreview chính thức của game: phân loại Rủi ro & Bẫy, giữ nguyên bản phần thưởng để người chơi tự quyết
import { stripRichMarkers } from './glossary.js';

export const MOD_ID = 'thien_co_lua_chon';
const KEY_CFG = `mod:${MOD_ID}:cfg`;

export function loadCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    return {
      enabled: raw?.enabled !== false,
      showChainHint: raw?.showChainHint !== false,
      autoHideWhenMeoReveal: raw?.autoHideWhenMeoReveal !== false,
    };
  } catch {
    return { enabled: true, showChainHint: true, autoHideWhenMeoReveal: true };
  }
}

export function saveCfg(cfg) {
  try {
    localStorage.setItem(KEY_CFG, JSON.stringify(cfg));
  } catch {}
}

const STAT_LABEL = {
  can_cot: 'Căn cốt',
  than_phap: 'Thân pháp',
  than_thuc: 'Thần thức',
  ngo_tinh: 'Ngộ tính',
  khi_van: 'Khí vận',
  dao_tam: 'Đạo tâm',
  tam_ma: 'Tâm ma',
};

// Quét danh sách Effect[] của 1 nhánh để phát hiện chiến đấu, bẫy nặng, vật phẩm, chuỗi truyện, chuyển cảnh
function inspectEffects(effects = []) {
  const flags = {
    combat: false,
    bossCombat: false,
    enemyIds: [],
    itemIds: [],
    trapReasons: [],
    nextScene: '',
    chainHint: '',
    karmaSeed: false,
  };

  for (const ef of effects) {
    if (!ef || typeof ef !== 'object') continue;
    if (ef.combat) {
      flags.combat = true;
      if (typeof ef.combat === 'string') flags.enemyIds.push(ef.combat);
      else if (typeof ef.combat === 'object' && ef.combat.id) flags.enemyIds.push(ef.combat.id);
      if (ef.muc === 'boss' || ef.muc === 'tinh_anh') flags.bossCombat = true;
    }
    if (ef.add_item) {
      const id = typeof ef.add_item === 'string' ? ef.add_item : ef.add_item?.id;
      if (id) flags.itemIds.push(id);
    }
    if (ef.remove_item) {
      const id = typeof ef.remove_item === 'string' ? ef.remove_item : ef.remove_item?.id;
      if (id) flags.itemIds.push(id);
      flags.trapReasons.push('Mất vật phẩm');
    }
    if (ef.roi_mon_phai) flags.trapReasons.push('Rời tông môn (coi chừng Bội nghĩa)');
    if (typeof ef.tam_ma === 'number' && ef.tam_ma > 0) flags.trapReasons.push(`Tâm ma +${ef.tam_ma}`);
    if (ef.chi_so && typeof ef.chi_so === 'object' && Number(ef.chi_so.tam_ma) > 0) {
      flags.trapReasons.push(`Tâm ma +${ef.chi_so.tam_ma}`);
    }
    if ((typeof ef.thuong_the === 'number' && ef.thuong_the > 0) || (typeof ef.injury === 'number' && ef.injury > 0)) {
      flags.trapReasons.push('Bị thương');
    }
    if (typeof ef.tho_nguyen === 'number' && ef.tho_nguyen < 0) flags.trapReasons.push(`Mất ${Math.abs(ef.tho_nguyen)} năm thọ`);
    if (typeof ef.burn_lifespan === 'number' && ef.burn_lifespan > 0) flags.trapReasons.push(`Thiêu ${ef.burn_lifespan} năm thọ`);
    if (ef.truy_na || ef.wanted) flags.trapReasons.push('Bị truy nã');
    if (ef.mat_do) flags.trapReasons.push('Mất vật phẩm');
    if (ef.goto || ef.scene) flags.nextScene = String(ef.goto || ef.scene);
    if (ef.start_chain) flags.chainHint = 'Mở chuỗi duyên mới';
    if (ef.advance_chain) {
      flags.chainHint = typeof ef.advance_chain === 'object' && ef.advance_chain.end
        ? 'Kết thúc chuỗi duyên'
        : 'Đẩy tiếp chuỗi duyên';
    }
    if (ef.qua_cua || ef.seed_karma) flags.karmaSeed = true;
  }

  return flags;
}

/**
 * Phân loại 1 lựa chọn theo đúng trục Rủi ro & Bẫy (KHÔNG chấm điểm tối ưu hộ người chơi):
 * - trap  (đỏ son): có bẫy tâm ma / phản tông / mất thọ / thương nặng / truy nã ở nhánh chắc chắn hoặc tỉ lệ thua cao
 * - fight (vàng đồng): có đánh trận hoặc có kiểm tra chỉ số có rủi ro
 * - safe  (xanh ngọc): an toàn, có kết quả / thưởng rõ ràng, không bẫy
 * - skip  (xám): rời đi / bỏ qua / không có hiệu ứng thấy được
 */
export function analyzeChoice(preview) {
  if (!preview) return null;

  const b = preview.branches || {};
  const s = preview.summary || {};

  const fCommon = inspectEffects(b.common);
  const fSucc = inspectEffects(b.success);
  const fPart = inspectEffects(b.partial);
  const fFail = inspectEffects(b.failure);

  const hasCombat = fCommon.combat || fSucc.combat || fPart.combat || fFail.combat;
  const hasBoss = fCommon.bossCombat || fSucc.bossCombat || fPart.bossCombat || fFail.bossCombat;

  const directTraps = [...fCommon.trapReasons, ...fSucc.trapReasons];
  const failTraps = [...fPart.trapReasons, ...fFail.trapReasons];
  const failProb = preview.check ? (preview.check.pFailure || 0) : 0;

  let risk = 'safe';
  let tag = 'An toàn';

  if (directTraps.length > 0 || (failTraps.length > 0 && failProb >= 0.35)) {
    risk = 'trap';
    tag = directTraps.length > 0 ? 'Cảnh báo bẫy' : 'Rủi ro bẫy';
  } else if (hasCombat) {
    risk = 'fight';
    tag = hasBoss ? 'Đánh Tinh anh/Boss' : 'Đánh trận';
  } else if (preview.check && (preview.check.p < 0.7 || failTraps.length > 0)) {
    risk = 'fight';
    tag = 'Cân nhắc rủi ro';
  } else {
    const anySummary = (s.common?.length || 0) + (s.success?.length || 0) + (s.partial?.length || 0) + (s.failure?.length || 0);
    const anyChain = !!(fCommon.chainHint || fSucc.chainHint || fCommon.nextScene || fSucc.nextScene);
    if (!anySummary && !anyChain) {
      risk = 'skip';
      tag = 'Bỏ qua / Khác';
    }
  }

  // Dòng tóm tắt nguyên bản siêu gọn (đã lọc sạch ký tự mã hóa phẩm cấp để không hiện ô vuông)
  const parts = [];
  if (preview.check) {
    const statName = STAT_LABEL[preview.check.stat] || preview.check.stat;
    const pct = Math.round((preview.check.p || 0) * 100);
    parts.push(`${statName} ${pct}%`);
  }

  const rawRewards = [...(s.common || []), ...(s.success || [])].filter(Boolean);
  const cleanRewards = rawRewards.map((x) => stripRichMarkers(x)).filter(Boolean);
  if (cleanRewards.length) {
    parts.push(cleanRewards.slice(0, 3).join(' · ') + (cleanRewards.length > 3 ? ` (+${cleanRewards.length - 3})` : ''));
  }

  const trapsShown = [...new Set([...directTraps, ...(failProb > 0 ? failTraps : [])])];
  if (trapsShown.length) {
    parts.push(`Lưu ý: ${trapsShown.slice(0, 2).join(', ')}`);
  }

  const chainNote = fCommon.chainHint || fSucc.chainHint || (fCommon.nextScene || fSucc.nextScene ? 'Dẫn sang cảnh tiếp' : '');
  const karmaNote = (fCommon.karmaSeed || fSucc.karmaSeed || fFail.karmaSeed) ? 'Gieo nhân quả' : '';
  const allItemIds = [...new Set([...fCommon.itemIds, ...fSucc.itemIds, ...fPart.itemIds, ...fFail.itemIds])];
  const allEnemyIds = [...new Set([...fCommon.enemyIds, ...fSucc.enemyIds, ...fPart.enemyIds, ...fFail.enemyIds])];

  return {
    risk,
    tag,
    compactText: parts.join(' | ') || (chainNote || 'Không đổi tài nguyên trực tiếp'),
    rawRewards,
    trapsShown,
    itemIds: allItemIds,
    enemyIds: allEnemyIds,
    chainNote,
    karmaNote,
    check: preview.check || null,
    summary: {
      common: s.common || [],
      success: s.success || [],
      partial: s.partial || [],
      failure: s.failure || [],
    },
    traps: {
      direct: directTraps,
      onFail: failTraps,
    },
    hasCombat,
  };
}
