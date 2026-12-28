const __subModQueue = [];
// Thái Hư Đăng Tiên Lục — Mở rộng Luyện Hư · Hợp Thể · Đại Thừa + Thánh phẩm / Chí Bảo / Đạo Bảo + Mật cảnh Thái Hư
import {
  INTENT_VIEN_MAN_TIER,
  REALM_PROFILES,
  getRealmTierProfile,
  computeRealmSheetBonus,
  computeRealmDamageMult,
  computeRealmSupportMult,
  checkVoidBreakthroughGate,
} from './lib/realm_laws.js';

const MOD_ID = 'thai_hu_dang_tien';
const KEY_LIVE = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

export const UPGRADED_ZONES = [
  { id: 'hoang:4', ten: 'Thất Xà Nguyên', tier: 6, realmName: 'Luyện Hư', bossHint: 'Hư Không Kim Điêu · Thái Hư Huyền Giao' },
  { id: 'hoang:9', ten: 'Thần Sương Dã', tier: 6, realmName: 'Luyện Hư', bossHint: 'Hư Không Kim Điêu · Thái Hư Huyền Giao' },
  { id: 'yeu:4:sao:351', ten: 'Lang Sào', tier: 6, realmName: 'Luyện Hư', bossHint: 'Yêu thú Luyện Hư · Lục Giai Yêu Đan' },
  { id: 'hoang:34', ten: 'Băng Lang Uyên', tier: 7, realmName: 'Hợp Thể', bossHint: 'Hợp Đạo Thạch Tượng · Hỗn Nguyên Cự Viên' },
  { id: 'hoang:46', ten: 'Đao Bình Nguyên', tier: 7, realmName: 'Hợp Thể', bossHint: 'Hợp Đạo Thạch Tượng · Hỗn Nguyên Cự Viên' },
  { id: 'yeu:28:sao:20604', ten: 'U Lang Huyệt', tier: 7, realmName: 'Hợp Thể', bossHint: 'Yêu thú Hợp Thể · Thất Giai Yêu Đan' },
  { id: 'hoang:51', ten: 'Hàn Lang Nguyên', tier: 8, realmName: 'Đại Thừa', bossHint: 'Thừa Thiên Cổ Loan · Thái Sơ Lôi Long' },
  { id: 'yeu:1:sao:122', ten: 'Đoạn Tinh Động', tier: 8, realmName: 'Đại Thừa', bossHint: 'Yêu thú Đại Thừa · Bát Giai Yêu Đan' },
  { id: 'yeu:34:sao:20470', ten: 'Mê Xà Sào', tier: 8, realmName: 'Đại Thừa', bossHint: 'Yêu thú Đại Thừa · Bát Giai Yêu Đan' },
];

const ZONE_BY_ID = new Map(UPGRADED_ZONES.map((z) => [z.id, z]));

const ITEM_ART_MAP = [
  'yeu_dan_6', 'yeu_dan_7', 'yeu_dan_8',
  'pha_hu_dan', 'hop_dao_dan', 'dai_thua_tien_dan',
  'tu_linh_dan', 'cuu_chuyen_dan', 'hu_khong_linh_chi', 'hop_dao_tien_lien',
  'dan_lo_hu', 'dan_lo_hop', 'dp_pha_hu', 'dp_hop_dao', 'dp_dai_thua',
  'thai_hu_gioi_chi', 'thai_hu_chu',
  'thai_hu_tam_kinh', 'pha_khong_kiem_quyet', 'hu_khong_kiem', 'van_hu_ngoc_boi',
  'hon_nguyen_dao_quyet', 'thien_loi_chan_phap', 'hop_thien_dao', 'tu_phu_tran_an',
  'dai_thua_chan_kinh', 'thai_so_diet_than_quyet', 'thua_thien_chien_kich', 'van_dao_lien_dai',
];

const ENEMY_ART_MAP = [
  'hu_khong_kim_dieu', 'thai_hu_huyen_giao',
  'hop_dao_thach_tuong', 'hon_nguyen_cu_vien',
  'thua_thien_co_loan', 'thai_so_loi_long',
  'thien_kiep_loi_tuong', 'thai_hu_co_ma',
];

function safeState(tt) {
  if (!tt || tt.phase !== 'ready') return null;
  try { return tt.state?.() || null; } catch { return null; }
}

function safeWorld(tt) {
  if (!tt || tt.phase !== 'ready') return null;
  try { return tt.game?.env?.world || null; } catch { return null; }
}

function readOpts(opts) {
  return {
    requireIntent: opts?.yeu_cau_y_canh !== false,
    upgradeZones: opts?.nang_cap_vung_hiem !== false,
    enableRealmPerks: opts?.bat_dac_quyen_canh_gioi !== false,
  };
}

function loadLiveCfg(opts) {
  const fromOpts = readOpts(opts);
  const snap = JSON.stringify(fromOpts);
  try {
    const prev = localStorage.getItem(KEY_OPTS_SNAP);
    if (prev !== snap) {
      localStorage.setItem(KEY_OPTS_SNAP, snap);
      localStorage.setItem(KEY_LIVE, snap);
      return fromOpts;
    }
    const saved = JSON.parse(localStorage.getItem(KEY_LIVE) || 'null');
    if (saved && typeof saved === 'object') return { ...fromOpts, ...saved };
  } catch {}
  return fromOpts;
}

function saveLiveCfg(next) {
  try { localStorage.setItem(KEY_LIVE, JSON.stringify(next)); } catch {}
}

function findSlotForPlace(world, placeId) {
  if (!world) return '';
  try {
    if (typeof world.hasSlot === 'function' && world.hasSlot(placeId)) return placeId;
    const slots = Array.isArray(world.slots) ? world.slots : [];
    for (const s of slots) {
      if (!s || typeof s !== 'object') continue;
      if (s.id === placeId || s.dia_danh === placeId || s.diaDanh === placeId) return s.id;
    }
  } catch {}
  return '';
}

function getPlayerIntent(tt, nv) {
  try {
    return nv ? tt.core?.['progress/intent']?.activeIntent?.(nv) : null;
  } catch {
    return null;
  }
}

function doesSkillMatchIntent(intentKey, skill) {
  if (!intentKey || !skill) return false;
  if (Array.isArray(skill.elements) && skill.elements.includes(intentKey)) return true;
  if (intentKey === 'the' && skill.body) return true;
  return false;
}

function registerSecretRealmPainter(tt) {
  if (!tt.mapgen?.setPainter) return;
  try {
    tt.mapgen.setPainter('thai_hu_painter', {
      ground(g, map) {
        g.save();
        g.strokeStyle = 'rgba(200, 138, 4, 0.24)';
        g.lineWidth = 1.4;
        for (const p of map.points(140)) {
          if (p.r < 0.45) continue;
          g.beginPath();
          g.moveTo(p.x - 18 * p.r, p.y - 6);
          g.lineTo(p.x, p.y + 4 * p.r);
          g.lineTo(p.x + 22 * p.r, p.y - 8);
          g.stroke();
        }
        g.restore();
      },
      air(g, map) {
        g.save();
        const flies = map.fly(48, { speed: 14, angle: 28, sway: 12 });
        for (const f of flies) {
          const alpha = 0.25 + 0.35 * Math.abs(Math.sin(map.time * 1.4 + f.r * 9));
          g.fillStyle = f.r > 0.62
            ? `rgba(230, 174, 24, ${alpha.toFixed(2)})`
            : f.r > 0.3
              ? `rgba(217, 22, 86, ${(alpha * 0.85).toFixed(2)})`
              : `rgba(14, 165, 198, ${(alpha * 0.9).toFixed(2)})`;
          g.beginPath();
          g.arc(f.x, f.y, 1.5 + f.r * 2.2, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      },
    });
  } catch {}
}

/**
 * Tự dò mã số phẩm cấp mà engine đã gán cho hu_pham / hop_pham / thua_pham (thường là 10, 11, 12)
 * rồi gắn hiệu ứng chữ & viền lưu quang (Kim sắc · Xích sắc · Vô sắc ngũ thái) cho các ô đồ và danh sách.
 */
function injectGradeShimmerCss(tt) {
  if (typeof document === 'undefined' || !document.head) return;
  let g6 = 10;
  let g7 = 11;
  let g8 = 12;
  try {
    const items = tt.content?.items;
    const i6 = items?.get?.(`item.${MOD_ID}_yeu_dan_6`);
    const i7 = items?.get?.(`item.${MOD_ID}_yeu_dan_7`);
    const i8 = items?.get?.(`item.${MOD_ID}_yeu_dan_8`);
    if (Number.isInteger(i6?.pham_cap)) g6 = i6.pham_cap;
    if (Number.isInteger(i7?.pham_cap)) g7 = i7.pham_cap;
    if (Number.isInteger(i8?.pham_cap)) g8 = i8.pham_cap;
  } catch {}

  const css = `
@keyframes thdt-shimmer-text {
  0% { background-position: 0% 50%; }
  100% { background-position: 220% 50%; }
}

/* THÁNH PHẨM (Kim sắc lưu quang — giàu tương phản trên nền giấy) */
:is(.bnv-pham, .ten-vat, .bm-pham).pham-${g6} {
  background-image: linear-gradient(105deg, #7a4b00 0%, #b87700 28%, #df9d0c 48%, #a66900 72%, #7a4b00 100%) !important;
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent !important;
  filter: drop-shadow(0 0 0.6px rgba(122, 75, 0, 0.35));
  animation: thdt-shimmer-text 4.4s linear infinite;
}
:is(.bnv-o, .bnv-tt-anh).pham-${g6} {
  --pc: #d89b08;
  border-color: #d89b08 !important;
  background-image:
    radial-gradient(circle at 50% 50%, rgba(255, 246, 198, 0.85) 0%, rgba(235, 180, 32, 0.36) 52%, transparent 82%),
    conic-gradient(from var(--goc-nt, 0deg), rgba(240, 184, 32, 0.42), rgba(255, 244, 188, 0.72), rgba(204, 136, 4, 0.38), rgba(255, 232, 130, 0.65), rgba(240, 184, 32, 0.42)) !important;
  box-shadow: 0 0 6px rgba(216, 155, 8, 0.7), inset 0 0 6px rgba(255, 238, 160, 0.55) !important;
  animation: nghich-thien 7s linear infinite;
}
.km-manh.pham-${g6} {
  --pc: #d89b08;
  --pcm: #ffe89a;
  background: conic-gradient(from var(--goc-nt, 0deg), rgba(240, 184, 32, 0.24), rgba(255, 244, 188, 0.42), rgba(204, 136, 4, 0.24), rgba(240, 184, 32, 0.24)) !important;
  animation: nghich-thien 7s linear infinite;
}

/* CHÍ BẢO (Xích sắc lưu ly — sắc đỏ son ánh kim rực rõ) */
:is(.bnv-pham, .ten-vat, .bm-pham).pham-${g7} {
  background-image: linear-gradient(105deg, #8a0b30 0%, #d91656 30%, #e84828 50%, #c81048 74%, #8a0b30 100%) !important;
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent !important;
  filter: drop-shadow(0 0 0.6px rgba(138, 11, 48, 0.35));
  animation: thdt-shimmer-text 3.8s linear infinite;
}
:is(.bnv-o, .bnv-tt-anh).pham-${g7} {
  --pc: #e11d48;
  border-color: #e11d48 !important;
  background-image:
    radial-gradient(circle at 50% 50%, rgba(255, 232, 238, 0.85) 0%, rgba(225, 29, 72, 0.34) 52%, transparent 82%),
    conic-gradient(from var(--goc-nt, 0deg), rgba(225, 29, 72, 0.48), rgba(255, 198, 92, 0.7), rgba(185, 16, 62, 0.46), rgba(255, 118, 146, 0.65), rgba(225, 29, 72, 0.48)) !important;
  box-shadow: 0 0 7px rgba(225, 29, 72, 0.68), 0 0 12px rgba(255, 180, 60, 0.42), inset 0 0 6px rgba(255, 214, 224, 0.5) !important;
  animation: nghich-thien 6.2s linear infinite;
}
.km-manh.pham-${g7} {
  --pc: #e11d48;
  --pcm: #ffd6de;
  background: conic-gradient(from var(--goc-nt, 0deg), rgba(225, 29, 72, 0.26), rgba(255, 196, 90, 0.38), rgba(185, 16, 62, 0.26), rgba(225, 29, 72, 0.26)) !important;
  animation: nghich-thien 6.2s linear infinite;
}

/* ĐẠO BẢO (Vô sắc ngũ thái hỗn độn) */
:is(.bnv-pham, .ten-vat, .bm-pham).pham-${g8} {
  background-image: linear-gradient(100deg, #1b365d 0%, #0d9488 22%, #6d28d9 42%, #c98600 58%, #be185d 76%, #0284c7 90%, #1b365d 100%) !important;
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent !important;
  filter: drop-shadow(0 0 1px rgba(15, 23, 42, 0.32));
  animation: thdt-shimmer-text 3.8s linear infinite;
}
:is(.bnv-o, .bnv-tt-anh).pham-${g8} {
  --pc: #ffffff;
  border-color: rgba(255, 255, 255, 0.96) !important;
  background-image:
    radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(242, 252, 255, 0.56) 34%, transparent 70%),
    conic-gradient(from var(--goc-nt, 0deg), rgba(56, 189, 248, 0.65), rgba(250, 204, 21, 0.62), rgba(244, 114, 182, 0.62), rgba(167, 139, 250, 0.66), rgba(45, 212, 191, 0.65), rgba(255, 255, 255, 0.78), rgba(56, 189, 248, 0.65)) !important;
  box-shadow: 0 0 7px rgba(255, 255, 255, 0.95), 0 0 13px rgba(56, 189, 248, 0.6), 0 0 18px rgba(167, 139, 250, 0.45) !important;
  animation: nghich-thien 5.5s linear infinite;
}
.km-manh.pham-${g8} {
  --pc: #e0f7ff;
  --pcm: #ffffff;
  background: conic-gradient(from var(--goc-nt, 0deg), rgba(56, 189, 248, 0.32), rgba(250, 204, 21, 0.3), rgba(244, 114, 182, 0.3), rgba(167, 139, 250, 0.34), rgba(45, 212, 191, 0.32), rgba(56, 189, 248, 0.32)) !important;
  animation: nghich-thien 5.5s linear infinite;
}

/* Lưu quang sáng rõ khi hiển thị trong tooltip nền tối (không có .ui-the-vat) */
.ui-hover-tip:not(:has(.ui-the-vat)) :is(.bnv-pham, .ten-vat, .bm-pham).pham-${g6} {
  background-image: linear-gradient(105deg, #fde68a 0%, #fbbf24 32%, #fffbeb 52%, #f59e0b 74%, #fde68a 100%) !important;
  filter: drop-shadow(0 0 2px rgba(251, 191, 36, 0.45));
}
.ui-hover-tip:not(:has(.ui-the-vat)) :is(.bnv-pham, .ten-vat, .bm-pham).pham-${g7} {
  background-image: linear-gradient(105deg, #fda4af 0%, #fb7185 30%, #fed7aa 52%, #f43f5e 74%, #fda4af 100%) !important;
  filter: drop-shadow(0 0 2px rgba(251, 113, 133, 0.45));
}
.ui-hover-tip:not(:has(.ui-the-vat)) :is(.bnv-pham, .ten-vat, .bm-pham).pham-${g8} {
  background-image: linear-gradient(100deg, #7dd3fc 0%, #fef08a 26%, #f9a8d4 50%, #c4b5fd 74%, #5eead4 92%, #7dd3fc 100%) !important;
  filter: drop-shadow(0 0 2px rgba(125, 211, 252, 0.48));
}

@media (prefers-reduced-motion: reduce) {
  :is(.bnv-pham, .ten-vat, .bm-pham, .bnv-o, .bnv-tt-anh, .km-manh):is(.pham-${g6}, .pham-${g7}, .pham-${g8}) {
    animation: none !important;
  }
}
`;
  let styleEl = document.getElementById('thdt-grade-vfx');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'thdt-grade-vfx';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
}

let cfg = readOpts({});

__subModQueue.push({
  id: MOD_ID,
  boot(tt, mod) {
    cfg = loadLiveCfg(mod.options);

    // 1. Đăng ký bộ ảnh vật phẩm & yêu thú (chỉ gọi assets.set khi assetUrl trả về chuỗi hợp lệ)
    if (tt.assets?.set && typeof mod.assetUrl === 'function') {
      for (const slug of ITEM_ART_MAP) {
        try {
          const url = mod.assetUrl(`img/items/${slug}.svg`);
          if (typeof url === 'string' && url) tt.assets.set('item', `item.${MOD_ID}_${slug}`, url);
        } catch {}
      }
      for (const slug of ENEMY_ART_MAP) {
        try {
          const url = mod.assetUrl(`img/enemies/${slug}.svg`);
          if (typeof url === 'string' && url) tt.assets.set('enemy', `enemy.${MOD_ID}_${slug}`, url);
        } catch {}
      }
    }

    // 2. Họa sĩ canvas cho mật cảnh Thái Hư Cổ Chiến Trường
    registerSecretRealmPainter(tt);

    // 3. Bảng cân bằng cho cảnh giới tầng 6–8 (chỉ gọi mod.setBalance khi khóa tầng 6 đã tồn tại sẵn để tránh toast cảnh báo withBalance)
    const combatBal = tt?.core?.['balance/combat'];
    const cultBal = tt?.core?.['balance/cultivation'];
    const btBal = tt?.core?.['balance/breakthrough'];
    const famBal = tt?.core?.['balance/familiar'];
    if (combatBal?.ENEMY_BASE_STAT && 6 in combatBal.ENEMY_BASE_STAT) {
      mod.setBalance({
        'combat.ENEMY_BASE_STAT.6': 36,
        'combat.ENEMY_BASE_STAT.7': 42,
        'combat.ENEMY_BASE_STAT.8': 50,
        'combat.ENEMY_PHYSIQUE.thuong.6': 72,
        'combat.ENEMY_PHYSIQUE.thuong.7': 95,
        'combat.ENEMY_PHYSIQUE.thuong.8': 125,
        'combat.ENEMY_PHYSIQUE.tinh_anh.6': 86,
        'combat.ENEMY_PHYSIQUE.tinh_anh.7': 112,
        'combat.ENEMY_PHYSIQUE.tinh_anh.8': 148,
        'combat.ENEMY_PHYSIQUE.boss.6': 105,
        'combat.ENEMY_PHYSIQUE.boss.7': 138,
        'combat.ENEMY_PHYSIQUE.boss.8': 180,
        'cultivation.DAN_DIEN.6': 24,
        'cultivation.DAN_DIEN.7': 34,
        'cultivation.DAN_DIEN.8': 48,
        'cultivation.QI_SENSE_BY_REALM.6': 1.8,
        'cultivation.QI_SENSE_BY_REALM.7': 2.1,
        'cultivation.QI_SENSE_BY_REALM.8': 2.5,
        'breakthrough.REALM_BREAKTHROUGH_BASE.6': 0.06,
        'breakthrough.REALM_BREAKTHROUGH_BASE.7': 0.04,
        'breakthrough.REALM_BREAKTHROUGH_BASE.8': 0.025,
        'familiar.NPC_SENSE_BY_REALM.6': 36,
        'familiar.NPC_SENSE_BY_REALM.7': 42,
        'familiar.NPC_SENSE_BY_REALM.8': 50,
      });
    } else {
      try {
        if (Array.isArray(combatBal?.ENEMY_BASE_STAT)) { combatBal.ENEMY_BASE_STAT[6] = 36; combatBal.ENEMY_BASE_STAT[7] = 42; combatBal.ENEMY_BASE_STAT[8] = 50; }
        if (Array.isArray(cultBal?.DAN_DIEN)) { cultBal.DAN_DIEN[6] = 24; cultBal.DAN_DIEN[7] = 34; cultBal.DAN_DIEN[8] = 48; }
        if (Array.isArray(cultBal?.QI_SENSE_BY_REALM)) { cultBal.QI_SENSE_BY_REALM[6] = 1.8; cultBal.QI_SENSE_BY_REALM[7] = 2.1; cultBal.QI_SENSE_BY_REALM[8] = 2.5; }
        if (Array.isArray(btBal?.REALM_BREAKTHROUGH_BASE)) { btBal.REALM_BREAKTHROUGH_BASE[6] = 0.06; btBal.REALM_BREAKTHROUGH_BASE[7] = 0.04; btBal.REALM_BREAKTHROUGH_BASE[8] = 0.025; }
        if (Array.isArray(famBal?.NPC_SENSE_BY_REALM)) { famBal.NPC_SENSE_BY_REALM[6] = 36; famBal.NPC_SENSE_BY_REALM[7] = 42; famBal.NPC_SENSE_BY_REALM[8] = 50; }
      } catch {}
    }

    // 4. Đẩy 9 hiểm địa hoang dã / yêu sào lên tầng 6–8
    if (cfg.upgradeZones) {
      for (const z of UPGRADED_ZONES) {
        try { mod.setTier(z.id, z.tier); } catch {}
      }
    }

    // 5. Đặc quyền cơ chế cảnh giới 6–8 (an toàn tuyệt đối ngay cả khi engine gọi sớm trước pha ready)
    const curNv = () => safeState(tt)?.run?.nhanVat || null;

    mod.modify('playerSheet', ({ value }) => {
      try {
        if (!cfg.enableRealmPerks) return value;
        const nv = curNv();
        if (!nv || (nv.canhGioi || 0) < 6) return value;
        const intent = getPlayerIntent(tt, nv);
        return computeRealmSheetBonus(nv.canhGioi, intent?.tier || 0, value);
      } catch {
        return value;
      }
    });

    mod.modify('damage', ({ attacker, target, skill, value }) => {
      try {
        if (!cfg.enableRealmPerks) return value;
        const nv = curNv();
        if (!nv || (nv.canhGioi || 0) < 6) return value;
        const attackerIsPlayer = attacker?.ma === 'ta';
        const targetIsPlayer = target?.ma === 'ta';
        if (!attackerIsPlayer && !targetIsPlayer) return value;
        const intent = getPlayerIntent(tt, nv);
        const tran = safeState(tt)?.run?.tran;
        const otherCode = attackerIsPlayer ? target?.ma : attacker?.ma;
        const foe = (tran?.dich || []).find((u) => u.ma === otherCode);
        const enemyRealm = foe?.canhGioi ?? 0;
        const mult = computeRealmDamageMult({
          playerRealm: nv.canhGioi,
          attackerIsPlayer,
          enemyRealm,
          intentMatchesSkill: doesSkillMatchIntent(intent?.key, skill),
        });
        const out = Number(value) * mult;
        return Number.isFinite(out) && out >= 0 ? out : value;
      } catch {
        return value;
      }
    });

    mod.modify('shieldAmount', ({ target, value }) => {
      try {
        if (!cfg.enableRealmPerks || target?.ma !== 'ta') return value;
        const cg = curNv()?.canhGioi || 0;
        if (cg < 6) return value;
        const out = Number(value) * computeRealmSupportMult(cg, 'shield');
        return Number.isFinite(out) && out >= 0 ? out : value;
      } catch {
        return value;
      }
    });

    mod.modify('healAmount', ({ target, value }) => {
      try {
        if (!cfg.enableRealmPerks || target?.ma !== 'ta') return value;
        const cg = curNv()?.canhGioi || 0;
        if (cg < 6) return value;
        const out = Number(value) * computeRealmSupportMult(cg, 'heal');
        return Number.isFinite(out) && out >= 0 ? out : value;
      } catch {
        return value;
      }
    });

    mod.modify('effectChance', ({ attacker, value }) => {
      try {
        if (!cfg.enableRealmPerks || attacker?.ma !== 'ta') return value;
        const cg = curNv()?.canhGioi || 0;
        if (cg < 6) return value;
        const out = Number(value) + computeRealmSupportMult(cg, 'effect');
        return Number.isFinite(out) ? Math.max(0, Math.min(1, out)) : value;
      } catch {
        return value;
      }
    });

    mod.modify('spiritQi', ({ value }) => {
      try {
        if (!cfg.enableRealmPerks) return value;
        const cg = curNv()?.canhGioi || 0;
        if (cg < 6) return value;
        const out = Number(value) * computeRealmSupportMult(cg, 'spiritQi');
        return Number.isFinite(out) && out >= 0 ? out : value;
      } catch {
        return value;
      }
    });

    mod.modify('fogRadius', ({ value }) => {
      try {
        if (!cfg.enableRealmPerks) return value;
        const cg = curNv()?.canhGioi || 0;
        if (cg < 6) return value;
        const out = Number(value) * computeRealmSupportMult(cg, 'fog');
        return Number.isFinite(out) && out >= 0 ? out : value;
      } catch {
        return value;
      }
    });

    // 6. Cửa ải Ý cảnh Viên mãn khi bước từ Hóa Thần (5) lên Luyện Hư (6)
    mod.modify('breakthroughBlock', ({ realmFrom, npc, value }) => {
      try {
        if (value) return value;
        const nv = curNv();
        const intent = getPlayerIntent(tt, nv);
        return checkVoidBreakthroughGate({
          realmFrom,
          isNpc: !!npc,
          requireIntent: cfg.requireIntent,
          intentTier: intent?.tier || 0,
        });
      } catch {
        return value;
      }
    });

    // 7. Hiển thị đặc quyền ở bảng Nhân vật, văn đột phá & ghi chú bản đồ
    mod.modify('characterStats', ({ value }) => {
      try {
        if (!cfg.enableRealmPerks || !Array.isArray(value)) return value;
        const profile = getRealmTierProfile(curNv()?.canhGioi);
        if (!profile) return value;
        if (value.some((r) => r?.key === 'thdt_law')) return value;
        return [...value, { key: 'thdt_law', label: 'Pháp tắc cảnh giới', value: profile.badge }];
      } catch {
        return value;
      }
    });

    mod.modify('breakthroughSummary', ({ realmTo, value }) => {
      try {
        const lines = Array.isArray(value) ? [...value] : [];
        if (realmTo === 6) {
          lines.push('Nguyên Thần hóa hư hòa vào nguyên khí đất trời — mở khóa Phản Hư Nguyên Khí.');
        } else if (realmTo === 7) {
          lines.push('Nhục thân và Nguyên Thần hợp nhất — mở khóa Pháp Tướng Thiên Địa.');
        } else if (realmTo === 8) {
          lines.push('Tiểu Thiên Địa trong đan điền tự thành — mở khóa Uy Áp Nhất Giới.');
        }
        return lines;
      } catch {
        return value;
      }
    });

    mod.modify('mapTooltip', ({ slot, diaDanh, value }) => {
      try {
        if (!cfg.upgradeZones) return value;
        const world = safeWorld(tt);
        const resolvedDd = diaDanh || (slot && world?.hasSlot?.(slot) ? world.slot?.(slot)?.dia_danh : '');
        const hit = ZONE_BY_ID.get(resolvedDd) || ZONE_BY_ID.get(slot);
        if (!hit) return value;
        const lines = Array.isArray(value) ? value : [];
        return [...lines, `Hiểm địa tầng ${hit.tier} (${hit.realmName})`];
      } catch {
        return value;
      }
    });
  },

  ready(tt, mod) {
    // Gắn hiệu ứng lưu quang cho 3 phẩm chất mới (Thánh phẩm / Chí Bảo / Đạo Bảo)
    injectGradeShimmerCss(tt);

    mod.ui.addPanel({
      id: 'thai_hu_panel',
      title: 'Cảnh giới & Mật cảnh',
      mount(el) {
        return mountPanel(el, tt);
      },
    });

    // Đăng ký thẻ Đăng tiên vào Vạn Kiếp Cẩm Nang nếu có cài; chỉ giữ fallback ở Nhân vật -> Mod khi không cài Cẩm nang
    if (typeof window !== 'undefined') {
      const reg = (window.__vkCamNangExtraTabs ??= []);
      const idx = reg.findIndex((t) => t?.id === 'dang_tien');
      const tabDef = {
        id: 'dang_tien',
        title: 'Đăng tiên',
        mount(el, ttApi) {
          return mountPanel(el, ttApi);
        },
      };
      if (idx >= 0) reg[idx] = tabDef;
      else reg.push(tabDef);
    }

    const hasHandbook =
      (typeof window !== 'undefined' && Boolean(window.__vkCamNangActive)) ||
      (typeof window !== 'undefined' && Array.isArray(window.tuTienMods) && window.tuTienMods.some((m) => m?.id === 'van_kiep_cam_nang')) ||
      (Array.isArray(tt?.mods) && tt.mods.some((m) => (m?.id || m) === 'van_kiep_cam_nang'));

    if (!hasHandbook) {
      mod.ui.addSlot('characterTab', {
        id: 'thai_hu_tab',
        title: 'Đăng tiên',
        mount(el, ttApi) {
          return mountPanel(el, ttApi);
        },
      });
    }

    // Nhắc hiểm địa tầng 6–8 hoặc lối mở Mật cảnh ngay trong khung Vào Nơi Chốn (placeInfo)
    mod.ui.addSlot('placeInfo', {
      id: 'thai_hu_place',
      title: 'Thái Hư Đăng Tiên',
      mount(el, ttApi) {
        const run = safeState(ttApi)?.run;
        const curSlot = run?.viTri || '';
        const world = safeWorld(ttApi);
        const info = (curSlot && world?.hasSlot?.(curSlot)) ? world.info?.(curSlot) : null;
        const dd = (curSlot && world?.hasSlot?.(curSlot)) ? world.slot?.(curSlot)?.dia_danh : '';
        const zone = cfg.upgradeZones ? (ZONE_BY_ID.get(dd) || ZONE_BY_ID.get(curSlot)) : null;
        const isCave = info?.diaDanh?.loai === 'dong_phu' || info?.loai === 'dong_phu';
        const det = el.closest('details');
        if (!zone && !isCave) {
          if (det) det.hidden = true;
          return;
        }
        if (det) det.hidden = false;
        const box = document.createElement('div');
        box.className = 'thdt-meta';
        if (zone) {
          box.textContent = `Hiểm địa tầng ${zone.tier} (${zone.realmName}): có ${zone.bossHint}.`;
        } else {
          const cg = run?.nhanVat?.canhGioi || 0;
          box.textContent = cg >= 5
            ? 'Mở được mật cảnh Thái Hư Cổ Chiến Trường ngay tại Động phủ này (hồi 10 năm) để săn linh dược thái cổ và Thái Hư Cổ Ma.'
            : 'Đạt Hóa Thần trở lên có thể mở mật cảnh Thái Hư Cổ Chiến Trường ngay tại Động phủ này.';
        }
        el.append(box);
      },
    });

    // Phù hiệu Pháp tắc cảnh giới 6–8 ở đầu màn chiến đấu (combatTop)
    mod.ui.addSlot('combatTop', {
      id: 'thai_hu_combat_law',
      mount(el, ttApi) {
        if (!cfg.enableRealmPerks) return;
        const nv = safeState(ttApi)?.run?.nhanVat;
        const prof = getRealmTierProfile(nv?.canhGioi);
        if (!prof) return;
        const pill = document.createElement('div');
        pill.className = `thdt-combat-pill is-r${nv.canhGioi}`;
        pill.textContent = `${prof.ten} · ${prof.badge}`;
        el.append(pill);
      },
    });
  },
});

function mountPanel(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'thdt-root';
  el.append(root);

  const draw = () => {
    root.replaceChildren();
    const run = safeState(tt)?.run;
    const nv = run?.nhanVat;
    const world = safeWorld(tt);

    // 1. Trạng thái hiện tại
    const banner = document.createElement('div');
    const cg = nv?.canhGioi || 0;
    banner.className = `thdt-banner${cg === 7 ? ' is-r7' : cg >= 8 ? ' is-r8' : ''}`;
    if (!nv) {
      banner.textContent = 'Đang ngoài kiếp. 3 cảnh giới sau Hóa Thần (Luyện Hư, Hợp Thể, Đại Thừa), 3 bậc đồ mới (Thánh phẩm, Chí Bảo, Đạo Bảo) và mật cảnh Thái Hư đã sẵn sàng.';
    } else {
      const intentMod = tt.core?.['progress/intent'];
      const active = getPlayerIntent(tt, nv);
      const intentText = active
        ? `${intentMod?.intentName?.(active.key) || active.key} · ${intentMod?.intentTierName?.(active.tier) || `tầng ${active.tier}`}`
        : 'Chưa có Ý cảnh';
      const prof = getRealmTierProfile(cg);
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.textContent = prof
        ? `Đang kích hoạt: ${prof.ten} — ${prof.title}`
        : `Cảnh giới tầng ${cg} · Ý cảnh: ${intentText}`;
      const subEl = document.createElement('div');
      subEl.className = 'thdt-meta';
      subEl.textContent = prof
        ? `Ý cảnh: ${intentText} · Mật cảnh Thái Hư Cổ Chiến Trường mở trong Động phủ (từ Hóa Thần).`
        : (!cfg.requireIntent || (active && active.tier >= INTENT_VIEN_MAN_TIER))
          ? 'Đã đủ điều kiện Ý cảnh để lên Luyện Hư. Từ Hóa Thần có thể vào mật cảnh Thái Hư ở Động phủ.'
          : 'Muốn bước lên Luyện Hư cần rèn Ý cảnh đạt Viên mãn (tầng 4).';
      banner.append(titleEl, subEl);
    }
    root.append(banner);

    // 2. Tùy chỉnh nhanh
    const optCard = document.createElement('div');
    optCard.className = 'thdt-card';
    optCard.append(
      kit.text({ text: 'Tùy chỉnh nhanh', variant: 'heading' }),
      kit.toggle({
        label: 'Bật đặc quyền của Luyện Hư / Hợp Thể / Đại Thừa',
        checked: cfg.enableRealmPerks,
        onChange: (on) => {
          cfg = { ...cfg, enableRealmPerks: on };
          saveLiveCfg(cfg);
          tt.ui.toast(on ? 'Đã bật đặc quyền cảnh giới 6–8' : 'Đã tắt đặc quyền cảnh giới 6–8');
          draw();
        },
      }),
      kit.toggle({
        label: 'Cần Ý cảnh Viên mãn (tầng 4) để lên Luyện Hư',
        checked: cfg.requireIntent,
        onChange: (on) => {
          cfg = { ...cfg, requireIntent: on };
          saveLiveCfg(cfg);
          draw();
        },
      }),
    );
    root.append(optCard);

    // 3. Đặc quyền 3 cảnh giới & 3 bậc trang bị mới
    const roadCard = document.createElement('div');
    roadCard.className = 'thdt-card';
    roadCard.append(kit.text({ text: '3 cảnh giới mới', variant: 'heading' }));
    for (const idx of [6, 7, 8]) {
      const p = REALM_PROFILES[idx];
      const box = document.createElement('div');
      box.className = `thdt-realm-box is-r${idx}${cg === idx ? ' is-current' : ''}`;
      const top = document.createElement('div');
      top.className = 'thdt-row';
      const title = document.createElement('strong');
      title.textContent = `${p.ten} — ${p.title}`;
      const badge = document.createElement('span');
      badge.className = `thdt-tag t${idx}`;
      badge.textContent = `${p.pham} · Thọ ${p.tho}`;
      top.append(title, badge);

      const meta = document.createElement('div');
      meta.className = 'thdt-meta';
      meta.textContent = `Đan đột phá: ${p.dan} · Yêu đan: ${p.yeuDan}`;

      const ul = document.createElement('ul');
      ul.className = 'thdt-perk-list';
      for (const line of p.perks) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.append(li);
      }
      box.append(top, meta, ul);
      roadCard.append(box);
    }
    root.append(roadCard);

    // 4. 9 Hiểm địa tầng 6–8
    if (cfg.upgradeZones) {
      const zoneCard = document.createElement('div');
      zoneCard.className = 'thdt-card';
      zoneCard.append(
        kit.text({ text: '9 hiểm địa tầng 6–8', variant: 'heading' }),
        kit.text({
          text: 'Mật cảnh Thái Hư Cổ Chiến Trường mở từ Động phủ (từ Hóa Thần, hồi 10 năm), có linh dược thái cổ và boss Thái Hư Cổ Ma.',
          variant: 'muted',
          size: 'sm',
        }),
      );
      for (const z of UPGRADED_ZONES) {
        const zRow = document.createElement('div');
        zRow.className = 'thdt-zone-row';
        const left = document.createElement('div');
        left.className = 'thdt-zone-info';
        const head = document.createElement('div');
        const tag = document.createElement('span');
        tag.className = `thdt-tag t${z.tier}`;
        tag.textContent = `Tầng ${z.tier}`;
        const nm = document.createElement('strong');
        nm.style.marginLeft = '6px';
        nm.textContent = `${z.ten} (${z.realmName})`;
        head.append(tag, nm);
        const sub = document.createElement('div');
        sub.className = 'thdt-meta';
        sub.textContent = z.bossHint;
        left.append(head, sub);

        const slotId = findSlotForPlace(world, z.id);
        zRow.append(left);
        if (nv && slotId) {
          zRow.append(
            kit.button({
              text: 'Đi tới',
              kind: 'flat',
              size: 'xs',
              onClick: () => {
                try {
                  tt.game.travelTo(slotId);
                  tt.ui.toast(`Đang đi tới ${z.ten} (tầng ${z.tier})`);
                } catch (e) {
                  tt.ui.toast(`Chưa đi được: ${e?.message || e}`);
                }
              },
            }),
          );
        }
        zoneCard.append(zRow);
      }
      root.append(zoneCard);
    }
  };

  draw();
  return tt.subscribe(draw);
}

export const subMod = __subModQueue[0] || null;
