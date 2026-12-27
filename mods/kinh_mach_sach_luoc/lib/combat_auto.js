// Mô-đun sâu quản lý Cài đặt tự chiến đấu (đồng bộ trực tiếp với meta.settings['tu-tien:combat-automation'] của 0.3.5k)
// 100% chỉ dùng API setSetting chuẩn của game — không mod.patch, không khóa Tỉ thí

export const COMBAT_AUTO_SETTING_KEY = 'tu-tien:combat-automation';

export const DEFAULT_PILL_RULES = Object.freeze({
  healBelow: 0.45,
  spiritBelow: 0.3,
  maxGrade: 0,
  burstOn: 'strong',
});

export const DEFAULT_TALISMAN_RULES = Object.freeze({
  shieldBelow: 0.8,
  maxGrade: 0,
  controlOn: 'strong',
  attackOn: 'strong',
});

export const DEFAULT_COMBAT_AUTO = Object.freeze({
  enabled: false,
  autoEndTurn: true,
  usePills: false,
  useTalismans: false,
  stackShields: false,
  useInnate: true,
  controlOnlyWhenBinding: false,
  noDemonOverCap: false,
  recallFamiliarBelow: 0.2,
  skillPriority: [],
  disabledSkills: [],
  skillWhen: {},
  pillRules: { ...DEFAULT_PILL_RULES },
  talismanRules: { ...DEFAULT_TALISMAN_RULES },
});

export const WHEN_OPTIONS = [
  { value: '', label: 'Luôn' },
  { value: 'spirit50', label: 'Linh lực ≥ 50%' },
  { value: 'spirit75', label: 'Linh lực ≥ 75%' },
  { value: 'strong', label: 'Tinh anh, boss' },
];

export const RECALL_OPTIONS = [
  { value: '0', label: 'Không thu' },
  { value: '0.2', label: '20%' },
  { value: '0.35', label: '35%' },
  { value: '0.5', label: '50%' },
];

export const HEAL_BELOW_OPTIONS = [
  { value: '0.3', label: '30%' },
  { value: '0.45', label: '45%' },
  { value: '0.6', label: '60%' },
  { value: '0.75', label: '75%' },
];

export const SPIRIT_BELOW_OPTIONS = [
  { value: '0.2', label: '20%' },
  { value: '0.3', label: '30%' },
  { value: '0.5', label: '50%' },
];

export const SHIELD_BELOW_OPTIONS = [
  { value: '0.5', label: '50%' },
  { value: '0.8', label: '80%' },
  { value: '1', label: 'Luôn (100%)' },
];

export const GRADE_CAP_OPTIONS = [
  { value: '0', label: 'Không giới hạn' },
  { value: '1', label: 'Phàm phẩm' },
  { value: '2', label: 'Hoàng phẩm' },
  { value: '3', label: 'Huyền phẩm' },
  { value: '4', label: 'Địa phẩm' },
  { value: '5', label: 'Thiên phẩm' },
  { value: '6', label: 'Tiên phẩm' },
  { value: '7', label: 'Thần phẩm' },
];

export const TRIGGER_OPTIONS = [
  { value: 'strong', label: 'Tinh anh + boss' },
  { value: 'boss', label: 'Chỉ boss' },
  { value: 'never', label: 'Không dùng' },
];

export const ATTACK_TALISMAN_OPTIONS = [
  { value: 'all', label: 'Mọi trận' },
  ...TRIGGER_OPTIONS,
];

const VALID_WHEN = new Set(['spirit50', 'spirit75', 'strong']);
const VALID_TRIG = new Set(['strong', 'boss', 'never']);
const VALID_ATK_TRIG = new Set(['all', 'strong', 'boss', 'never']);

const clampRatio = (v, fb) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : fb);
const clampInt = (v, fb) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : fb);

function sanitizePillRules(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    healBelow: clampRatio(Number(r.healBelow), DEFAULT_PILL_RULES.healBelow),
    spiritBelow: clampRatio(Number(r.spiritBelow), DEFAULT_PILL_RULES.spiritBelow),
    maxGrade: clampInt(Number(r.maxGrade), DEFAULT_PILL_RULES.maxGrade),
    burstOn: VALID_TRIG.has(r.burstOn) ? r.burstOn : DEFAULT_PILL_RULES.burstOn,
  };
}

function sanitizeTalismanRules(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    shieldBelow: clampRatio(Number(r.shieldBelow), DEFAULT_TALISMAN_RULES.shieldBelow),
    maxGrade: clampInt(Number(r.maxGrade), DEFAULT_TALISMAN_RULES.maxGrade),
    controlOn: VALID_TRIG.has(r.controlOn) ? r.controlOn : DEFAULT_TALISMAN_RULES.controlOn,
    attackOn: VALID_ATK_TRIG.has(r.attackOn) ? r.attackOn : DEFAULT_TALISMAN_RULES.attackOn,
  };
}

/**
 * Chuẩn hóa cấu hình tự chiến đấu theo đúng validator Pve của engine 0.3.5k.
 */
export function normalizeCombatAutoConfig(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const skillPriority = Array.isArray(s.skillPriority)
    ? [...new Set(s.skillPriority.filter((x) => typeof x === 'string' && x.length > 0))]
    : [];
  const disabledSkills = Array.isArray(s.disabledSkills)
    ? [...new Set(s.disabledSkills.filter((x) => typeof x === 'string' && x.length > 0))]
    : [];
  const skillWhen = {};
  if (s.skillWhen && typeof s.skillWhen === 'object' && !Array.isArray(s.skillWhen)) {
    for (const [k, v] of Object.entries(s.skillWhen)) {
      if (typeof k === 'string' && VALID_WHEN.has(v)) skillWhen[k] = v;
    }
  }
  const itemMarks = {};
  if (s.itemMarks && typeof s.itemMarks === 'object' && !Array.isArray(s.itemMarks)) {
    for (const [k, v] of Object.entries(s.itemMarks)) {
      if (typeof k === 'string' && (v === 'first' || v === 'never')) itemMarks[k] = v;
    }
  }

  const out = {
    enabled: Boolean(s.enabled),
    autoEndTurn: s.autoEndTurn !== false,
    usePills: Boolean(s.usePills),
    useTalismans: Boolean(s.useTalismans),
    stackShields: Boolean(s.stackShields),
    useInnate: s.useInnate !== false,
    controlOnlyWhenBinding: Boolean(s.controlOnlyWhenBinding),
    noDemonOverCap: Boolean(s.noDemonOverCap),
    recallFamiliarBelow: clampRatio(
      s.recallFamiliarBelow === undefined ? 0.2 : Number(s.recallFamiliarBelow),
      0.2,
    ),
    skillPriority,
    disabledSkills,
    skillWhen,
    pillRules: sanitizePillRules(s.pillRules),
    talismanRules: sanitizeTalismanRules(s.talismanRules),
  };
  if (Object.keys(itemMarks).length) out.itemMarks = itemMarks;
  return out;
}

export function readCombatAutoConfig(tt) {
  const raw = tt?.state?.()?.meta?.settings?.[COMBAT_AUTO_SETTING_KEY];
  return normalizeCombatAutoConfig(raw);
}

export function writeCombatAutoConfig(tt, nextCfg) {
  const clean = normalizeCombatAutoConfig(nextCfg);
  if (typeof tt?.game?.setSetting === 'function') {
    tt.game.setSetting(COMBAT_AUTO_SETTING_KEY, clean);
    return { ok: true, config: clean };
  }
  return { ok: false, config: clean };
}

function getCombatArtHelper() {
  try {
    const entry = globalThis.__tuTienPatch?.['hud/art/combatArt'];
    if (!Array.isArray(entry) || typeof entry[1] !== 'function') return null;
    const names = String(entry[0] || '').split(',');
    const vals = entry[1]();
    const map = {};
    names.forEach((n, i) => { map[n.trim()] = vals[i]; });
    return map;
  } catch {
    return null;
  }
}

export const SKILL_KIND_LABEL = {
  cong: 'Công',
  thu: 'Thủ',
  hoi_phuc: 'Hồi phục',
  khong_che: 'Khống chế',
};

export const ELEM_LABEL = {
  kim: 'Kim',
  moc: 'Mộc',
  thuy: 'Thủy',
  hoa: 'Hỏa',
  tho: 'Thổ',
  loi: 'Lôi',
  bang: 'Băng',
  phong: 'Phong',
  am: 'Ám',
  quang: 'Quang',
  vo_sac: 'Vô sắc',
};

/**
 * Lấy danh sách chiêu thức thực chiến hiện có từ lưới Kinh Mạch (qua taoBenTa),
 * sắp xếp đúng theo thứ tự skillPriority đang lưu và đính kèm biểu tượng chiêu thật.
 */
export function getPlayerCombatSkills(tt, cfg = null) {
  const nv = tt?.state?.()?.run?.nhanVat;
  const content = tt?.content;
  const setup = tt?.core?.['combat/setup'];
  if (!nv || !content || !setup?.taoBenTa) return { skills: [], isDemonPath: false };

  let benTa = null;
  try { benTa = setup.taoBenTa(nv, content); } catch { return { skills: [], isDemonPath: false }; }
  const rawSkills = Array.isArray(benTa?.chieu) ? benTa.chieu : [];
  const art = getCombatArtHelper();
  const activeCfg = cfg || readCombatAutoConfig(tt);

  const byId = new Map();
  for (const ch of rawSkills) {
    if (!ch?.id || byId.has(ch.id)) continue;
    let glyph = null;
    try {
      if (art?.skillGlyph) glyph = art.skillGlyph(ch);
    } catch {}
    const heArr = Array.isArray(ch.he) && ch.he.length ? ch.he : ['vo_sac'];
    byId.set(ch.id, {
      id: ch.id,
      ten: ch.ten || ch.id,
      dang: ch.dang || 'cong',
      dangLabel: SKILL_KIND_LABEL[ch.dang] || 'Công',
      he: heArr,
      heLabel: heArr.map((h) => ELEM_LABEL[h] || h).join('/'),
      primaryElem: heArr[0] || 'vo_sac',
      phi: Number(ch.phi) || 0,
      uy: Math.round(Number(ch.uy) || 0),
      hoi: Number(ch.hoi) || 0,
      nap: Boolean(ch.nap),
      glyphUrl: glyph?.url || '',
      glyphFlip: Boolean(glyph?.flip),
    });
  }

  const orderedIds = [
    ...(activeCfg.skillPriority || []).filter((id) => byId.has(id)),
    ...[...byId.keys()].filter((id) => !(activeCfg.skillPriority || []).includes(id)),
  ];

  const isDemonPath = benTa?.demon?.path === 'ta' && rawSkills.some((c) => c?.nap);
  return {
    skills: orderedIds.map((id) => byId.get(id)),
    isDemonPath,
  };
}

/**
 * Đề xuất thứ tự ưu tiên chiêu theo hướng chiến đấu của Kinh Mạch Sách Lược.
 */
export function suggestSkillPriority(skills, goal = 'can_bang') {
  if (!Array.isArray(skills) || !skills.length) return [];
  const isInnate = (s) => s.id === 'chieu.chan_nguyen' || /chân nguyên kích/i.test(s.ten || '');

  const rankOf = (s) => {
    if (isInnate(s)) return -1000;
    if (goal === 'thu') {
      if (s.dang === 'hoi_phuc') return 400 + s.uy;
      if (s.dang === 'thu') return 350 + s.uy;
      if (s.dang === 'khong_che') return 220 + s.uy;
      return 100 + s.uy;
    }
    if (goal === 'cong') {
      if (s.dang === 'cong') return 400 + s.uy * 2 - s.phi * 3;
      if (s.dang === 'khong_che') return 300 + s.uy;
      if (s.dang === 'thu') return 180 + s.uy;
      return 120 + s.uy;
    }
    // Cân bằng / Tu luyện: ưu tiên hồi máu -> khống chế/công mạnh -> thuẫn -> chiêu bẩm sinh cuối
    if (s.dang === 'hoi_phuc') return 360 + s.uy;
    if (s.dang === 'khong_che') return 320 + s.uy;
    if (s.dang === 'cong') return 260 + s.uy * 1.5 - s.phi * 2;
    if (s.dang === 'thu') return 220 + s.uy;
    return 100 + s.uy;
  };

  return [...skills]
    .sort((a, b) => rankOf(b) - rankOf(a))
    .map((s) => s.id);
}

/**
 * Chụp bản sao cài đặt tự chiến đấu gắn kèm 1 Bộ trận (không ghi đè trạng thái bật/tắt Auto chung).
 */
export function snapshotAutoForLoadout(cfg, activeSkillIds = null) {
  const clean = normalizeCombatAutoConfig(cfg);
  const validSet = Array.isArray(activeSkillIds) && activeSkillIds.length ? new Set(activeSkillIds) : null;
  const skillPriority = validSet ? clean.skillPriority.filter((id) => validSet.has(id)) : [...clean.skillPriority];
  const disabledSkills = validSet ? clean.disabledSkills.filter((id) => validSet.has(id)) : [...clean.disabledSkills];
  const skillWhen = {};
  for (const [k, v] of Object.entries(clean.skillWhen || {})) {
    if (!validSet || validSet.has(k)) skillWhen[k] = v;
  }
  return {
    autoEndTurn: clean.autoEndTurn,
    usePills: clean.usePills,
    useTalismans: clean.useTalismans,
    stackShields: clean.stackShields,
    useInnate: clean.useInnate,
    controlOnlyWhenBinding: clean.controlOnlyWhenBinding,
    noDemonOverCap: clean.noDemonOverCap,
    recallFamiliarBelow: clean.recallFamiliarBelow,
    skillPriority,
    disabledSkills,
    skillWhen,
    pillRules: { ...clean.pillRules },
    talismanRules: { ...clean.talismanRules },
  };
}

/**
 * Khôi phục cài đặt tự chiến đấu từ 1 Bộ trận đã lưu, giữ nguyên cờ enabled và itemMarks hiện tại của người chơi.
 */
export function restoreAutoFromLoadout(tt, savedAuto) {
  if (!savedAuto || typeof savedAuto !== 'object') return { ok: false, skipped: true };
  const current = readCombatAutoConfig(tt);
  const merged = {
    ...current,
    ...savedAuto,
    enabled: current.enabled,
    ...(current.itemMarks ? { itemMarks: { ...current.itemMarks } } : {}),
  };
  return writeCombatAutoConfig(tt, merged);
}

/**
 * Tóm tắt ngắn gọn 1 dòng cho cài đặt tự chiến đấu gắn với Bộ trận.
 */
export function summarizeCombatAuto(autoCfg) {
  if (!autoCfg || typeof autoCfg !== 'object') return '';
  const parts = [];
  if (autoCfg.usePills) parts.push('Đan');
  if (autoCfg.useTalismans) parts.push('Phù');
  if (autoCfg.stackShields) parts.push('Chồng thuẫn');
  if (autoCfg.useInnate === false) parts.push('Tắt CNK');
  if (Array.isArray(autoCfg.skillPriority) && autoCfg.skillPriority.length) {
    parts.push(`${autoCfg.skillPriority.length} chiêu xếp sẵn`);
  }
  return parts.length ? `Tự chiến: ${parts.join(' · ')}` : 'Tự chiến: mặc định';
}
