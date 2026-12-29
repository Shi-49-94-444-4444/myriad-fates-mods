// Huy Hiệu Lưu Quang Toàn Diện cho CẢ Nhân Vật Chính (Main) lẫn NPC!
// Tham khảo tinh túy 6 ảnh mẫu Drive (Triệu Mộng · Đệ Nhất Ma Tu, Hóa Thần Đại Viên Mãn · Nhân Gian Chí Tôn,
// Luyện Hư Sơ Kỳ · Hạng 6/239 Nhất Phương Bá Chủ) và mở rộng tự động cho MỌI cảnh giới mod thêm (Hồng Trần Tiên / Thái Hư)!

const REALM_STYLES = [
  { key: 'r0', bg: 'linear-gradient(110deg, #4b5563 0%, #6b7280 55%, #9ca3af 100%)', border: '#9ca3af', text: '#f9fafb', glow: 'rgba(156,163,175,0.35)' }, // Phàm Nhân
  { key: 'r1', bg: 'linear-gradient(110deg, #14532d 0%, #15803d 55%, #22c55e 100%)', border: '#4ade80', text: '#f0fdf4', glow: 'rgba(34,197,94,0.42)' }, // Luyện Khí
  { key: 'r2', bg: 'linear-gradient(110deg, #1e3a8a 0%, #1d4ed8 55%, #38bdf8 100%)', border: '#7dd3fc', text: '#f0f9ff', glow: 'rgba(56,189,248,0.45)' }, // Trúc Cơ
  { key: 'r3', bg: 'linear-gradient(110deg, #4c1d95 0%, #7c3aed 55%, #c084fc 100%)', border: '#d8b4fe', text: '#faf5ff', glow: 'rgba(168,85,247,0.48)' }, // Kết Đan
  { key: 'r4', bg: 'linear-gradient(110deg, #78350f 0%, #d97706 52%, #fbbf24 100%)', border: '#fde68a', text: '#fffbeb', glow: 'rgba(245,158,11,0.52)' }, // Nguyên Anh
  { key: 'r5', bg: 'linear-gradient(110deg, #881337 0%, #b91c1c 48%, #d97706 100%)', border: '#fbbf24', text: '#fffbeb', glow: 'rgba(220,38,38,0.55)' }, // Hóa Thần
  { key: 'r6', bg: 'linear-gradient(110deg, #7f1d1d 0%, #be123c 45%, #f59e0b 100%)', border: '#fcd34d', text: '#fffbeb', glow: 'rgba(245,158,11,0.62)' }, // Luyện Hư / Tàn Tiên
  { key: 'r7', bg: 'linear-gradient(110deg, #4a044e 0%, #a21caf 45%, #f472b6 100%)', border: '#f9a8d4', text: '#fdf4ff', glow: 'rgba(232,121,249,0.65)' }, // Hợp Thể / Chân Tiên
  { key: 'r8', bg: 'linear-gradient(110deg, #0f172a 0%, #0d9488 45%, #5eead4 100%)', border: '#99f6e4', text: '#f0fdfa', glow: 'rgba(45,212,191,0.68)' }, // Đại Thừa / Tiên Vương
  { key: 'r9', bg: 'linear-gradient(110deg, #451a03 0%, #b45309 32%, #facc15 58%, #fef08a 100%)', border: '#fef08a', text: '#422006', glow: 'rgba(250,204,21,0.78)' }, // Tiên Đế / Chí Tôn
];

export function getRealmStyle(realmIndex) {
  const idx = Math.max(0, Math.min(REALM_STYLES.length - 1, Math.floor(Number(realmIndex) || 0)));
  return REALM_STYLES[idx];
}

/**
 * Dựng bộ huy hiệu cảnh giới + danh hiệu lưu quang cho cả Nhân vật chính (Main) lẫn NPC.
 */
export function buildPrestigeBadges({
  isMain = false,
  realmIndex = 0,
  realmName = 'Phàm Nhân',
  minorName = '',
  isDemon = false,
  isRighteous = false,
  rankPos = 0,
  rankTotal = 0,
  isSectLeader = false,
  isClanLeader = false,
  topCraftLabel = '',
  hasStrangeFire = false,
  wealth = 0,
} = {}) {
  const rStyle = getRealmStyle(realmIndex);
  const fullRealm = minorName && realmIndex > 0 ? `${realmName} ${minorName}` : realmName;
  const realmPill = {
    text: realmIndex >= 4 ? `✦ ${fullRealm} ✦` : fullRealm,
    style: rStyle,
    tier: realmIndex,
  };

  const titlePills = [];

  // 1. Huy hiệu Đệ Nhất Ma Tu / Đệ Nhất Chính Đạo / Chí Tôn theo cảnh giới & hạng
  if (rankPos === 1 && isDemon) {
    titlePills.push({ text: '☾ Đệ Nhất Ma Tu', variant: 'demon_supreme' });
  } else if (rankPos === 1 && isRighteous) {
    titlePills.push({ text: '✦ Đệ Nhất Chính Đạo', variant: 'righteous_supreme' });
  } else if (realmIndex >= 7) {
    titlePills.push({ text: '✦ Tiên Giới Chí Tôn', variant: 'celestial_gold' });
  } else if (realmIndex >= 5) {
    titlePills.push({ text: '▲ Nhân Gian Chí Tôn', variant: 'imperial_gold' });
  }

  // 2. Huy hiệu Xếp hạng thiên hạ (Hạng X/Y · Nhất Phương Bá Chủ)
  if (rankPos > 0 && rankTotal > 0) {
    const rankTitle = rankPos <= 3
      ? 'Thiên Hạ Cự Đầu'
      : rankPos <= 10
        ? 'Nhất Phương Bá Chủ'
        : rankPos <= 30
          ? 'Danh Chấn Nhất Phương'
          : 'Thiên Kiêu Trỗi Dậy';
    titlePills.push({
      text: `Hạng ${rankPos}/${rankTotal} · ${rankTitle}`,
      variant: rankPos <= 10 ? 'crimson_rank' : 'jade_rank',
    });
  }

  // 3. Huy hiệu thân phận đặc biệt (Tông Chủ, Gia Chủ, Nghề Đỉnh, Dị Hỏa, Cự Phú)
  if (isSectLeader) titlePills.push({ text: '✦ Nhất Tông Chi Chủ', variant: 'sect_gold' });
  if (isClanLeader) titlePills.push({ text: '✦ Nhất Tộc Chi Chủ', variant: 'sect_gold' });
  if (topCraftLabel) titlePills.push({ text: topCraftLabel, variant: 'craft_teal' });
  if (hasStrangeFire) titlePills.push({ text: '✦ Dị Hỏa Chi Chủ', variant: 'flame_ruby' });
  if (isMain && wealth >= 100000) titlePills.push({ text: '✦ Vạn Bảo Cự Phú', variant: 'imperial_gold' });

  return {
    isMain,
    realmPill,
    titlePills: titlePills.slice(0, 3),
  };
}

const MINOR_LABELS = ['Sơ Kỳ', 'Trung Kỳ', 'Hậu Kỳ', 'Đại Viên Mãn'];
let _playerPrestigeCache = { key: '', value: null };

export function computePlayerPrestige(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return null;

  const npcKeys = run.npc ? Object.keys(run.npc).length : 0;
  const cacheKey = `${run.seed || ''}|${Math.floor(Number(run.nam) || 0)}|${nv.canhGioi ?? 0}|${nv.tieuCanhGioi ?? 0}|${Math.floor((Number(nv.linhThach) || 0) / 10000)}|${nv.duongTu || ''}|${npcKeys}|${run.flags?.tong_chu ? 1 : 0}|${run.flags?.gia_chu ? 1 : 0}|${nv.trangBi?.di_hoa || nv.diHoa ? 1 : 0}`;
  if (_playerPrestigeCache.key === cacheKey && _playerPrestigeCache.value) {
    return _playerPrestigeCache.value;
  }

  const rMod = tt.core?.['kernel/realms'] || tt.core?.['core/kernel/realms'];
  const realms = Array.isArray(rMod?.CANH_GIOI) ? rMod.CANH_GIOI : [];
  const cg = Math.max(0, Number(nv.canhGioi) || 0);
  const tcg = Math.max(0, Math.min(3, Number(nv.tieuCanhGioi) || 0));
  const realmName = realms[cg]?.ten || `Cảnh giới ${cg}`;
  const minorName = cg > 0 ? (MINOR_LABELS[tcg] || '') : '';

  // Tính thứ hạng thực tế của Main trong toàn bộ tu sĩ còn sống (đã cache O(1) theo năm & cảnh giới -> 0ms khi cuộn/bấm trong Nhân vật!)
  const living = Object.values(run.npc || {}).filter((n) => n && !n.chet);
  const myScore = cg * 10 + tcg;
  let higher = 0;
  for (const n of living) {
    const ns = (Number(n.canhGioi) || 0) * 10 + (Number(n.tieuCanhGioi) || 0);
    if (ns > myScore) higher += 1;
  }
  const rankPos = higher + 1;
  const rankTotal = living.length + 1;

  const isDemon = String(nv.duongTu || '').includes('ta') || String(nv.duongTu || '').includes('ma');
  const isRighteous = !isDemon && String(nv.duongTu || '').includes('chinh');

  // Nghề cao nhất
  let topCraftLabel = '';
  const craftNames = { luyen_dan: 'Đan Đạo Tông Sư', che_phu: 'Phù Đạo Tông Sư', luyen_bao: 'Khí Đạo Tông Sư', tran_phap: 'Trận Đạo Tông Sư' };
  for (const [k, lbl] of Object.entries(craftNames)) {
    const lv = Number(nv.nghe?.[k]?.bac ?? nv.nghe?.[k] ?? 0);
    if (lv >= 4) { topCraftLabel = `✦ ${lbl}`; break; }
  }

  const built = buildPrestigeBadges({
    isMain: true,
    realmIndex: cg,
    realmName,
    minorName,
    isDemon,
    isRighteous,
    rankPos,
    rankTotal,
    isSectLeader: Boolean(run.flags?.tong_chu || nv.chucVu === 'leader'),
    isClanLeader: Boolean(run.flags?.gia_chu),
    topCraftLabel,
    hasStrangeFire: Boolean(nv.trangBi?.di_hoa || nv.diHoa),
    wealth: Number(nv.linhThach) || 0,
  });
  _playerPrestigeCache = { key: cacheKey, value: built };
  return built;
}

export function renderBadgeNode(badgeData, { animated = true } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `qlth-badge-stack${animated ? ' is-anim' : ''}`;

  const rp = document.createElement('span');
  rp.className = 'qlth-realm-pill';
  rp.textContent = badgeData.realmPill.text;
  rp.style.background = badgeData.realmPill.style.bg;
  rp.style.borderColor = badgeData.realmPill.style.border;
  rp.style.color = badgeData.realmPill.style.text;
  rp.style.setProperty('--qlth-glow', badgeData.realmPill.style.glow);
  wrap.append(rp);

  for (const tp of badgeData.titlePills || []) {
    const el = document.createElement('span');
    el.className = `qlth-title-pill is-${tp.variant}`;
    el.textContent = tp.text;
    wrap.append(el);
  }
  return wrap;
}
