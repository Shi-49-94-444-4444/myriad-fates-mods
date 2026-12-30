// Huy Hiệu Lưu Quang Toàn Diện cho CẢ Nhân Vật Chính (Main) lẫn NPC!
// Tham khảo tinh túy 6 ảnh mẫu Drive (Triệu Mộng · Đệ Nhất Ma Tu, Hóa Thần Đại Viên Mãn · Nhân Gian Chí Tôn,
// Luyện Hư Sơ Kỳ · Hạng 6/239 Nhất Phương Bá Chủ) và mở rộng tự động cho MỌI cảnh giới mod thêm (Hồng Trần Tiên / Thái Hư)!

const REALM_STYLES = [
  { key: 'r0', bg: 'linear-gradient(110deg, #374151 0%, #4b5563 55%, #6b7280 100%)', border: '#9ca3af', text: '#f9fafb', glow: 'rgba(156,163,175,0.3)' }, // Phàm Nhân
  { key: 'r1', bg: 'linear-gradient(110deg, #064e3b 0%, #065f46 55%, #047857 100%)', border: '#6ee7b7', text: '#f0fdf4', glow: 'rgba(16,185,129,0.3)' }, // Luyện Khí
  { key: 'r2', bg: 'linear-gradient(110deg, #1e3a8a 0%, #1d4ed8 55%, #1e40af 100%)', border: '#93c5fd', text: '#eff6ff', glow: 'rgba(59,130,246,0.3)' }, // Trúc Cơ
  { key: 'r3', bg: 'linear-gradient(110deg, #4c1d95 0%, #6b21a8 55%, #7e22ce 100%)', border: '#d8b4fe', text: '#faf5ff', glow: 'rgba(168,85,247,0.32)' }, // Kết Đan
  { key: 'r4', bg: 'linear-gradient(110deg, #78350f 0%, #92400e 52%, #a16207 100%)', border: '#fcd34d', text: '#fffbeb', glow: 'rgba(245,158,11,0.3)' }, // Nguyên Anh
  { key: 'r5', bg: 'linear-gradient(110deg, #7f1d1d 0%, #991b1b 48%, #b91c1c 100%)', border: '#fca5a5', text: '#fff1f2', glow: 'rgba(220,38,38,0.32)' }, // Hóa Thần
  { key: 'r6', bg: 'linear-gradient(110deg, #881337 0%, #9f1239 45%, #be123c 100%)', border: '#fda4af', text: '#fff1f2', glow: 'rgba(244,63,94,0.32)' }, // Luyện Hư / Tàn Tiên
  { key: 'r7', bg: 'linear-gradient(110deg, #4a044e 0%, #701a75 45%, #86198f 100%)', border: '#e9d5ff', text: '#fdf4ff', glow: 'rgba(192,38,211,0.34)' }, // Hợp Thể / Chân Tiên
  { key: 'r8', bg: 'linear-gradient(110deg, #134e4a 0%, #0f766e 45%, #115e59 100%)', border: '#99f6e4', text: '#f0fdfa', glow: 'rgba(45,212,191,0.3)' }, // Đại Thừa / Tiên Vương
  { key: 'r9', bg: 'linear-gradient(110deg, #422006 0%, #713f12 52%, #854d0e 100%)', border: '#fef08a', text: '#fffbeb', glow: 'rgba(250,204,21,0.34)' }, // Tiên Đế / Chí Tôn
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
let _playerPrestigeCache = { key: '', npcRef: null, value: null };

export function computePlayerPrestige(tt) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return null;

  const npcKeys = run.npc ? Object.keys(run.npc).length : 0;
  const cacheKey = `${run.seed || ''}|${Math.floor(Number(run.nam) || 0)}|${nv.canhGioi ?? 0}|${nv.tieuCanhGioi ?? 0}|${Math.floor((Number(nv.linhThach) || 0) / 10000)}|${nv.duongTu || ''}|${npcKeys}|${run.flags?.tong_chu ? 1 : 0}|${run.flags?.gia_chu ? 1 : 0}|${nv.trangBi?.di_hoa || nv.diHoa ? 1 : 0}`;
  if (_playerPrestigeCache.key === cacheKey && _playerPrestigeCache.npcRef === run.npc && _playerPrestigeCache.value) {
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
  _playerPrestigeCache = { key: cacheKey, npcRef: run.npc, value: built };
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
  const realmShine = document.createElement('span');
  realmShine.className = 'qlth-pill-shine';
  realmShine.setAttribute('aria-hidden', 'true');
  const realmLabel = document.createElement('span');
  realmLabel.className = 'qlth-pill-label';
  realmLabel.textContent = badgeData.realmPill.text;
  rp.append(realmShine, realmLabel);
  wrap.append(rp);

  for (const tp of badgeData.titlePills || []) {
    const el = document.createElement('span');
    el.className = `qlth-title-pill is-${tp.variant}`;
    const shine = document.createElement('span');
    shine.className = 'qlth-pill-shine';
    shine.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'qlth-pill-label';
    label.textContent = tp.text;
    el.append(shine, label);
    wrap.append(el);
  }
  return wrap;
}
