// Phân tích ChoicePreview chính thức của game: phân loại Rủi ro & Bẫy, giải mã 30+ hiệu ứng & nhánh thắng/thua
import { stripRichMarkers } from './glossary.js';

export const MOD_ID = 'thien_co_lua_chon';
const KEY_CFG = `mod:${MOD_ID}:cfg`;

export function loadCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_CFG) || 'null');
    return {
      enabled: raw?.enabled !== false,
      showChainHint: raw?.showChainHint !== false,
      showEnemyDropsOnHover: raw?.showEnemyDropsOnHover !== false,
      autoHideWhenMeoReveal: raw?.autoHideWhenMeoReveal !== false,
    };
  } catch {
    return { enabled: true, showChainHint: true, showEnemyDropsOnHover: true, autoHideWhenMeoReveal: true };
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

const PROF_LABEL = {
  luyen_dan: 'Luyện đan',
  che_phu: 'Chế phù',
  luyen_bao: 'Luyện bảo',
  tran_phap: 'Trận pháp',
  tay_nghe: 'Tay nghề',
};

const LOI_CHOI_LABEL = {
  dieu_tra: 'Mở điều tra phá án',
  thuong_luong: 'Mở thương lượng',
  ban_bac: 'Mở bàn bạc',
  dau_tri: 'Mở đấu trí',
  truy_duoi: 'Mở truy đuổi',
  pha_tran: 'Mở phá trận',
};

const DANH_PHAN_LABEL = {
  bang_huu: 'Bằng hữu',
  su_phu: 'Sư phụ',
  de_tu: 'Đệ tử',
  dao_lu: 'Đạo lữ',
  ke_thu: 'Kẻ thù',
};

function classifyIfCondition(cond) {
  if (!cond) return 'always';
  if (typeof cond === 'string') {
    if (cond === 'won' || cond === 'luyen_thuong' || cond === 'luyen_thanh') return 'won';
    if (cond === 'lost') return 'lost';
    return 'other';
  }
  if (typeof cond === 'object') {
    if (cond.node_flag === 'won') return 'won';
    if (cond.node_flag === 'lost') return 'lost';
    if (Array.isArray(cond.all)) {
      if (cond.all.some((x) => x === 'won' || x?.node_flag === 'won')) return 'won';
      if (cond.all.some((x) => x === 'lost' || x?.node_flag === 'lost')) return 'lost';
    }
  }
  return 'other';
}

function pushUnique(arr, line) {
  if (!line) return;
  if (!arr.includes(line)) arr.push(line);
}

function resolveTemplateRef(tt, raw) {
  const s = typeof raw === 'string' ? raw : raw?.id;
  if (!s || typeof s !== 'string') return '';
  if (!s.includes('{')) return s;
  const vars = tt?.state?.()?.run?.active?.vars;
  if (!vars || typeof vars !== 'object') return s;
  return s.replace(/\{([^}]+)\}/g, (m, k) => {
    const v = vars[k.trim()];
    return v !== undefined && v !== null ? String(v) : m;
  });
}

function resolveItemName(tt, raw) {
  const id = resolveTemplateRef(tt, raw);
  if (!id || typeof id !== 'string') return { id: '', name: '' };
  const it = tt?.content?.items?.get?.(id);
  return { id, name: it?.ten || '' };
}

function resolveEncounterName(tt, raw) {
  const firstId = Array.isArray(raw) ? raw[0] : (typeof raw === 'string' ? raw : raw?.id);
  if (!firstId || typeof firstId !== 'string') return '';
  const enc = tt?.content?.encounters?.get?.(firstId);
  if (enc?.ten) return enc.ten;
  if (firstId.includes('library') || firstId.includes('tang_kinh')) return 'Tàng Kinh Các';
  return '';
}

// Quét danh sách Effect[] của 1 nhánh để phát hiện chiến đấu, bẫy nặng, vật phẩm, 30+ hiệu ứng phụ & nhánh thắng/thua
function inspectEffects(effects = [], tt = null) {
  const flags = {
    combat: false,
    bossCombat: false,
    eliteCombat: false,
    deathCombat: false,
    combatEntries: [],
    enemyIds: [],
    itemIds: [],
    trapReasons: [],
    extraCommon: [],
    onWin: [],
    onLose: [],
    combatRuleNote: '',
    nextScene: '',
    chainHint: '',
    karmaSeed: false,
    hasNarrativeOnly: false,
  };

  for (const ef of effects) {
    if (!ef || typeof ef !== 'object') continue;
    const condBucket = classifyIfCondition(ef.if);
    const addLine = (text) => {
      if (!text) return;
      if (condBucket === 'won') pushUnique(flags.onWin, text);
      else if (condBucket === 'lost') pushUnique(flags.onLose, text);
      else pushUnique(flags.extraCommon, text);
    };

    if (ef.log || ef.say) flags.hasNarrativeOnly = true;

    // 1. Chiến đấu & luật trận
    if (ef.combat) {
      flags.combat = true;
      const eid = resolveTemplateRef(tt, ef.combat);
      if (eid) flags.enemyIds.push(eid);
      if (ef.muc === 'boss') flags.bossCombat = true;
      else if (ef.muc === 'tinh_anh') flags.eliteCombat = true;
      if (ef.tu_chien) {
        flags.deathCombat = true;
        pushUnique(flags.trapReasons, 'Tử chiến (thua có nguy cơ bỏ mạng)');
      }
      flags.combatEntries.push({
        id: eid || '',
        ten: resolveTemplateRef(tt, ef.ten || ''),
        muc: ef.muc || '',
        coLuat: !!ef.co_luat,
        khongGayThu: !!ef.khong_gay_thu,
        tuChien: !!ef.tu_chien,
        xuTri: ef.xu_tri,
        allies: Array.isArray(ef.kem) ? ef.kem : [],
      });
      if (!flags.combatRuleNote) {
        if (ef.tu_chien) flags.combatRuleNote = 'Tử chiến';
        else if (ef.co_luat && ef.khong_gay_thu) flags.combatRuleNote = 'Đấu có luật · không gây thù';
        else if (ef.co_luat) flags.combatRuleNote = 'Đấu có luật';
        else if (ef.khong_gay_thu) flags.combatRuleNote = 'Không gây thù';
      }
    }

    // 2. Vật phẩm & mua/đổi/rơi bảo vật
    if (ef.add_item) {
      const id = typeof ef.add_item === 'string' ? ef.add_item : ef.add_item?.id;
      if (id) flags.itemIds.push(id);
    }
    if (ef.remove_item) {
      const id = typeof ef.remove_item === 'string' ? ef.remove_item : ef.remove_item?.id;
      if (id) flags.itemIds.push(id);
      pushUnique(flags.trapReasons, 'Mất vật phẩm');
    }
    if (ef.roi_quy) {
      const { id, name } = resolveItemName(tt, ef.roi_quy);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Rơi bảo vật: ${name}` : 'Có cơ hội rơi bảo vật');
    }
    if (ef.roi_ho) {
      addLine('Rơi chiến lợi phẩm của đối thủ');
    }
    if (ef.mua) {
      const { id, name } = resolveItemName(tt, ef.mua);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Mua: ${name}` : 'Mua vật phẩm');
    }
    if (ef.doi) {
      const { id, name } = resolveItemName(tt, ef.doi);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Đổi: ${name}` : 'Đổi vật phẩm');
    }
    if (ef.linh_ngo) {
      const { id, name } = resolveItemName(tt, ef.linh_ngo);
      if (id) flags.itemIds.push(id);
      addLine(name ? `Lĩnh ngộ: ${name}` : 'Lĩnh ngộ công pháp');
    }

    // 3. Thách đấu / Luận bàn / Tiểu trò chơi / Chuyển sự kiện
    if (ef.thach_dau !== undefined && ef.thach_dau !== 'ket') {
      if (ef.thach_dau === 'mo') {
        addLine('Đặt cược linh thạch lên đài');
        pushUnique(flags.onWin, 'Nhận vật cược của đối thủ');
        pushUnique(flags.onLose, 'Mất linh thạch đã cược');
      } else {
        const { id, name } = resolveItemName(tt, ef.thach_dau);
        if (id) flags.itemIds.push(id);
        addLine(name ? `Đặt cược ${name} lên đài` : 'Đặt cược vật phẩm lên đài');
        pushUnique(flags.onWin, 'Nhận vật cược của đối thủ');
        pushUnique(flags.onLose, 'Mất vật phẩm đã cược');
      }
    }
    if (ef.sect_spar === 'start') {
      addLine('Luận bàn tông môn');
    }
    if (ef.goto_encounter) {
      const targetName = resolveEncounterName(tt, ef.goto_encounter);
      addLine(targetName ? `Mở ${targetName}` : 'Mở sự kiện tiếp nối');
    }
    if (ef.goto_scene) {
      flags.nextScene = String(ef.goto_scene);
      if (condBucket === 'won' || condBucket === 'lost') addLine('Chuyển sang cảnh kết quả');
    }
    if (ef.loi_choi && typeof ef.loi_choi === 'object') {
      addLine(LOI_CHOI_LABEL[ef.loi_choi.kieu] || 'Mở tiểu trò chơi sự kiện');
    }
    if (ef.luyen_thu) {
      addLine('Thử tay luyện chế trên đài');
    }

    // 4. Tu luyện, nghề, ý cảnh, đạo chướng, thế lực, nhân quả
    if (ef.tu_luyen && typeof ef.tu_luyen === 'object') {
      const nam = Number(ef.tu_luyen.nam) || 0;
      const hs = Number(ef.tu_luyen.he_so) || 1;
      addLine(nam > 0 ? `Tu luyện ${nam} năm${hs > 1 ? ` (×${hs})` : ''}` : 'Hiệu quả tu luyện');
    }
    if (ef.kinh_nghiem_nghe && typeof ef.kinh_nghiem_nghe === 'object') {
      const items = Object.entries(ef.kinh_nghiem_nghe)
        .filter(([, v]) => Number(v))
        .map(([k, v]) => `${PROF_LABEL[k] || k} +${v}`);
      if (items.length) addLine(`Kinh nghiệm nghề: ${items.join(', ')}`);
    }
    if (ef.truyen_don_phuong) {
      addLine('Học bí phương mới');
    }
    if (ef.y_canh && typeof ef.y_canh === 'object') {
      const d = Number(ef.y_canh.diem) || 0;
      addLine(d > 0 ? `Ý cảnh +${d} điểm` : 'Tăng cảm ngộ Ý cảnh');
    }
    if (ef.break_obstacle) {
      addLine('Hóa giải Đạo chướng');
    }
    if (ef.treo_thuong_xong) {
      addLine('Hoàn thành nhiệm vụ treo thưởng');
    }
    if (ef.ket_thuc_the_cuc) {
      addLine('Khép lại thế cục lớn');
    }
    if (ef.phuc_phan) {
      addLine('Tích thêm phúc phần');
    }
    if (ef.danh_vong_lap && typeof ef.danh_vong_lap === 'object') {
      const total = Object.values(ef.danh_vong_lap).reduce((s, v) => s + (Number(v) || 0), 0);
      if (total) addLine(`Danh vọng ${total > 0 ? '+' : ''}${total}`);
    }
    if (typeof ef.hung_thinh === 'number' && ef.hung_thinh !== 0) {
      addLine(`Hưng thịnh thế lực ${ef.hung_thinh > 0 ? '+' : ''}${ef.hung_thinh}`);
    }
    if (typeof ef.hung_thinh_doi_phuong === 'number' && ef.hung_thinh_doi_phuong !== 0) {
      addLine(`Hưng thịnh phe địch ${ef.hung_thinh_doi_phuong > 0 ? '+' : ''}${ef.hung_thinh_doi_phuong}`);
    }
    if (ef.nhan_khach_khanh) {
      addLine('Trở thành Khách khanh');
    }
    if (ef.lore) {
      addLine('Mở ghi chép dị văn');
    }
    if (ef.npc_danh_phan && typeof ef.npc_danh_phan === 'object') {
      const lbl = DANH_PHAN_LABEL[ef.npc_danh_phan.danh_phan] || ef.npc_danh_phan.danh_phan || 'mới';
      addLine(`Kết quan hệ: ${lbl}`);
    }
    if (ef.mortal_stat || ef.chi_so_quan_ly) {
      addLine('Tác động thế tục / quản lý');
    }
    if (ef.cong_pha_phu_de) {
      addLine('Công phá phủ đệ');
    }
    if (ef.plant_seed && typeof ef.plant_seed === 'object') {
      flags.karmaSeed = true;
      if (ef.plant_seed.loai === 'thu_han') {
        pushUnique(flags.trapReasons, 'Gieo mầm thù hận');
      } else if (ef.plant_seed.loai === 'an_nghia') {
        addLine('Gieo duyên ân nghĩa');
      }
    }

    // 5. Bẫy & cảnh báo nặng
    if (ef.roi_mon_phai) pushUnique(flags.trapReasons, 'Rời tông môn (coi chừng Bội nghĩa)');
    if (ef.npc_truc_xuat) pushUnique(flags.trapReasons, 'Bị trục xuất khỏi tông môn');
    if (ef.ghi_thu) pushUnique(flags.trapReasons, 'Ghi thù thế lực');
    if (ef.fail_chain) pushUnique(flags.trapReasons, 'Đứt chuỗi duyên');
    if (typeof ef.tam_ma === 'number' && ef.tam_ma > 0) pushUnique(flags.trapReasons, `Tâm ma +${ef.tam_ma}`);
    if (ef.chi_so && typeof ef.chi_so === 'object' && Number(ef.chi_so.tam_ma) > 0) {
      pushUnique(flags.trapReasons, `Tâm ma +${ef.chi_so.tam_ma}`);
    }
    if ((typeof ef.thuong_the === 'number' && ef.thuong_the > 0) || (typeof ef.injury === 'number' && ef.injury > 0)) {
      pushUnique(flags.trapReasons, 'Bị thương');
    }
    if (typeof ef.tho_nguyen === 'number' && ef.tho_nguyen < 0) pushUnique(flags.trapReasons, `Mất ${Math.abs(ef.tho_nguyen)} năm thọ`);
    if (typeof ef.burn_lifespan === 'number' && ef.burn_lifespan > 0) pushUnique(flags.trapReasons, `Thiêu ${ef.burn_lifespan} năm thọ`);
    if (ef.truy_na || ef.wanted) pushUnique(flags.trapReasons, 'Bị truy nã');
    if (ef.mat_do) pushUnique(flags.trapReasons, 'Mất vật phẩm');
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
 * - trap  (đỏ son): có bẫy tâm ma / phản tông / mất thọ / thương nặng / truy nã / tử chiến
 * - fight (vàng đồng): có đánh trận hoặc có kiểm tra chỉ số có rủi ro
 * - safe  (xanh ngọc): an toàn, có kết quả / thưởng rõ ràng, không bẫy
 * - skip  (xám): rời đi / bỏ qua / không có hiệu ứng thấy được
 */
export function analyzeChoice(preview, tt = null) {
  if (!preview) return null;

  const b = preview.branches || {};
  const s = preview.summary || {};

  const fCommon = inspectEffects(b.common, tt);
  const fSucc = inspectEffects(b.success, tt);
  const fPart = inspectEffects(b.partial, tt);
  const fFail = inspectEffects(b.failure, tt);

  const hasCombat = fCommon.combat || fSucc.combat || fPart.combat || fFail.combat;
  const hasBoss = fCommon.bossCombat || fSucc.bossCombat || fPart.bossCombat || fFail.bossCombat;
  const hasElite = fCommon.eliteCombat || fSucc.eliteCombat || fPart.eliteCombat || fFail.eliteCombat;
  const hasDeath = fCommon.deathCombat || fSucc.deathCombat || fPart.deathCombat || fFail.deathCombat;

  const directTraps = [...new Set([...fCommon.trapReasons, ...fSucc.trapReasons])];
  const failTraps = [...new Set([...fPart.trapReasons, ...fFail.trapReasons])];
  const failProb = preview.check ? (preview.check.pFailure || 0) : 0;

  const extraCommon = [...new Set([...fCommon.extraCommon, ...fSucc.extraCommon])];
  const onWinLines = [...new Set([...fCommon.onWin, ...fSucc.onWin])];
  const onLoseLines = [...new Set([...fCommon.onLose, ...fSucc.onLose, ...fFail.onLose])];
  const combatEntries = [...fCommon.combatEntries, ...fSucc.combatEntries, ...fPart.combatEntries, ...fFail.combatEntries];
  const combatRuleNote = fCommon.combatRuleNote || fSucc.combatRuleNote || fPart.combatRuleNote || fFail.combatRuleNote || '';

  let risk = 'safe';
  let tag = 'An toàn';

  if (hasDeath) {
    risk = 'trap';
    tag = 'Tử chiến';
  } else if (directTraps.length > 0 || (failTraps.length > 0 && failProb >= 0.35)) {
    risk = 'trap';
    tag = directTraps.length > 0 ? 'Cảnh báo bẫy' : 'Rủi ro bẫy';
  } else if (hasCombat) {
    risk = 'fight';
    tag = hasBoss ? 'Đánh Thủ lĩnh' : hasElite ? 'Đánh Tinh anh' : 'Đánh trận';
  } else if (preview.check && (preview.check.p < 0.7 || failTraps.length > 0)) {
    risk = 'fight';
    tag = 'Cân nhắc rủi ro';
  } else {
    const anySummary =
      (s.common?.length || 0) +
      (s.success?.length || 0) +
      (s.partial?.length || 0) +
      (s.failure?.length || 0) +
      extraCommon.length +
      onWinLines.length;
    const anyChain = !!(fCommon.chainHint || fSucc.chainHint || fCommon.nextScene || fSucc.nextScene);
    if (!anySummary && !anyChain) {
      risk = 'skip';
      tag = 'Bỏ qua / Khác';
    }
  }

  const parts = [];
  if (preview.check) {
    const statName = STAT_LABEL[preview.check.stat] || preview.check.stat;
    const pct = Math.round((preview.check.p || 0) * 100);
    parts.push(`${statName} ${pct}%`);
  }

  const rawRewards = [...new Set([...(s.common || []), ...(s.success || []), ...extraCommon])].filter(Boolean);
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
  const hasNarrativeOnly = fCommon.hasNarrativeOnly || fSucc.hasNarrativeOnly;

  return {
    risk,
    tag,
    compactText: parts.join(' | ') || (chainNote || (hasNarrativeOnly ? 'Hội thoại / diễn tiến tiếp' : 'Rời đi / không phát sinh thêm')),
    rawRewards,
    onWinLines,
    onLoseLines,
    trapsShown,
    itemIds: allItemIds,
    enemyIds: allEnemyIds,
    combatEntries,
    combatRuleNote,
    chainNote,
    karmaNote,
    hasNarrativeOnly,
    check: preview.check || null,
    summary: {
      common: [...new Set([...(s.common || []), ...fCommon.extraCommon])],
      success: [...new Set([...(s.success || []), ...fSucc.extraCommon])],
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
