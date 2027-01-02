// Sổ Luân Hồi — Biên niên sử xuyên kiếp & biểu đồ tiến độ cảnh giới (hiển thị trong tab Cẩm Nang)
// Đọc trực tiếp từ meta.shiLuanHoiCave.lifeLog + meta.ascended + trạng thái run hiện tại.

import {
  getCaveState,
  getReincarnationStorageBonus,
  getMaxNatalSlots,
  storageBonusForRealm,
} from './dong_phu_luan_hoi.js';
import { realmNameOf } from './runtime_bus.js';

function fmtNum(n) {
  return Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN');
}

function buildRealmChartSvg(points, tt) {
  if (!Array.isArray(points) || points.length === 0) return null;
  const W = 540;
  const H = 132;
  const padL = 36;
  const padR = 18;
  const padT = 18;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxR = Math.max(5, ...points.map((p) => Number(p.realm) || 0));

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padL + innerW / 2 : padL + (i / (points.length - 1)) * innerW;
    const y = padT + innerH - ((Number(p.realm) || 0) / maxR) * innerH;
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = coords.length > 1
    ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
    : '';

  const gridLines = [0, Math.ceil(maxR / 2), maxR].map((lv) => {
    const y = padT + innerH - (lv / maxR) * innerH;
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="3,3" />
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="currentColor" opacity="0.65">${lv}</text>`;
  }).join('');

  const dots = coords.map((c) => {
    const rName = c.realmName || realmNameOf(tt, c.realm);
    const fill = c.isCurrent ? '#a78bfa' : '#f59e0b';
    const r = c.isCurrent ? 4.5 : 3.4;
    return `<g>
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="#ffffff" stroke-width="1.2">
        <title>Kiếp ${c.kiep}: ${rName}${c.age ? ` (${c.age} tuổi)` : ''}</title>
      </circle>
      <text x="${c.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.7">K${c.kiep}</text>
    </g>`;
  }).join('');

  const wrap = document.createElement('div');
  wrap.className = 'tddt-slh-chart-wrap';
  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" class="tddt-slh-chart" role="img" aria-label="Biểu đồ cảnh giới các kiếp">
    <defs>
      <linearGradient id="tddtSlhArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#a78bfa" stop-opacity="0.34" />
        <stop offset="100%" stop-color="#a78bfa" stop-opacity="0.02" />
      </linearGradient>
    </defs>
    ${gridLines}
    ${areaPath ? `<path d="${areaPath}" fill="url(#tddtSlhArea)" />` : ''}
    ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="#a78bfa" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />` : ''}
    ${dots}
  </svg>`;
  return wrap;
}

export function renderSoLuanHoiTab(wrap, tt, { bannerUrl = '' } = {}) {
  const st = tt?.state?.();
  const run = st?.run;
  const meta = st?.meta;
  const nv = run?.nhanVat;
  const hasCave = Boolean(meta?.shiLuanHoiCave);
  const cave = hasCave ? getCaveState(meta) : null;

  const curKiep = Math.max(1, Number(run?.kiep) || (Number(meta?.kiep) || 0) + 1);
  const curRealm = Math.max(0, Math.floor(Number(nv?.canhGioi) || 0));
  const curRealmName = nv ? realmNameOf(tt, curRealm) : 'Chưa vào kiếp';
  const curAge = Math.max(0, Math.round(Number(nv?.tuoi) || 0));
  const curWealth = Math.max(0, Math.round(Number(nv?.linhThach) || 0));
  const curRelics = Array.isArray(meta?.tienLo?.relics) ? meta.tienLo.relics.length : 0;

  // Hợp nhất dữ liệu lifeLog + meta.ascended (nếu người chơi đã phi thăng trước khi cài mod)
  const rawLogs = Array.isArray(cave?.lifeLog) ? [...cave.lifeLog] : [];
  const ascList = Array.isArray(meta?.ascended) ? meta.ascended : [];
  const pastLogs = rawLogs.length > 0
    ? rawLogs
    : ascList.map((a, idx) => ({
        kiep: Number(a?.kiep) || idx + 1,
        name: String(a?.ten || a?.name || 'Tiền kiếp').trim(),
        maxRealm: Math.max(0, Math.floor(Number(a?.canhGioi ?? a?.realm ?? 5) || 5)),
        age: Math.max(0, Math.round(Number(a?.tuoi || a?.age) || 0)),
        linhThach: Math.max(0, Math.round(Number(a?.linhThach) || 0)),
        addSlots: 0,
        addNatal: 0,
        endYear: Math.round(Number(a?.nam) || 0),
        fromAscended: true,
      })).reverse();

  const totalLives = Math.max(curKiep, (Number(cave?.milestones?.totalLives) || 0) + (nv ? 1 : 0), pastLogs.length + (nv ? 1 : 0));
  const highestRealm = Math.max(curRealm, ...pastLogs.map((l) => Number(l.maxRealm) || 0));
  const bonusSlots = cave ? getReincarnationStorageBonus(cave) : 0;
  const maxNatals = cave ? getMaxNatalSlots(cave) : 1;

  // 1. Banner thủy mặc đầu trang (thích ứng cả Dark Mode lẫn Light Mode)
  const hero = document.createElement('div');
  hero.className = 'tddt-art-banner tddt-slh-hero';
  if (bannerUrl) {
    hero.style.setProperty('--tddt-banner-img', `url("${bannerUrl}")`);
  }
  const heroBody = document.createElement('div');
  heroBody.className = 'tddt-art-banner-body';
  heroBody.innerHTML = `<div class="tddt-art-banner-title">Sổ Luân Hồi · Biên Niên Sử Tu Tiên</div>
    <div class="tddt-art-banner-sub">Kiếp thứ ${curKiep}${nv ? ` · ${nv.ten || 'Đạo hữu'} (${curRealmName})` : ''} · Lưu bền vững theo từng file save</div>`;
  hero.append(heroBody);
  wrap.append(hero);

  // 2. 4 thẻ KPI tổng kết xuyên kiếp
  const kpiGrid = document.createElement('div');
  kpiGrid.className = 'tddt-slh-kpis';
  const kpis = [
    { label: 'Tổng số kiếp', val: `${totalLives} kiếp`, sub: pastLogs.length ? `${pastLogs.length} tiền kiếp đã ghi` : 'Kiếp khởi đầu' },
    { label: 'Cảnh giới đỉnh cao', val: realmNameOf(tt, highestRealm), sub: `Bậc ${highestRealm}` },
    { label: 'Thưởng Động Phủ LH', val: `+${bonusSlots} ô kho`, sub: `${maxNatals} ô Bản Mệnh Pháp Bảo` },
    { label: 'Kỳ vật & Tài phú', val: `${curRelics} kỳ vật`, sub: `${fmtNum(curWealth)} linh thạch` },
  ];
  for (const k of kpis) {
    const c = document.createElement('div');
    c.className = 'tddt-slh-kpi';
    c.innerHTML = `<div class="tddt-slh-kpi-lbl">${k.label}</div>
      <div class="tddt-slh-kpi-val">${k.val}</div>
      <div class="tddt-slh-kpi-sub">${k.sub}</div>`;
    kpiGrid.append(c);
  }
  wrap.append(kpiGrid);

  // 3. Biểu đồ SVG tiến độ cảnh giới qua các kiếp
  const chartPoints = [...pastLogs].reverse().slice(-12).map((l) => ({
    kiep: l.kiep || '?',
    realm: Number(l.maxRealm) || 0,
    realmName: l.maxRealmName || realmNameOf(tt, l.maxRealm),
    age: l.age || 0,
    isCurrent: false,
  }));
  if (nv) {
    chartPoints.push({
      kiep: curKiep,
      realm: curRealm,
      realmName: curRealmName,
      age: curAge,
      isCurrent: true,
    });
  }
  if (chartPoints.length > 0) {
    const chartCard = document.createElement('div');
    chartCard.className = 'tddt-card';
    const chHead = document.createElement('div');
    chHead.className = 'tddt-row-between';
    chHead.innerHTML = `<span class="tddt-section-h">Đồ thị Cảnh giới xuyên kiếp</span>
      <span class="tddt-sub">Chấm tím: Kiếp hiện tại · Chấm vàng: Tiền kiếp</span>`;
    chartCard.append(chHead);
    const svgEl = buildRealmChartSvg(chartPoints, tt);
    if (svgEl) chartCard.append(svgEl);
    wrap.append(chartCard);
  }

  // 4. Kiếp hiện tại & mốc thưởng dự kiến khi chuyển kiếp
  if (nv) {
    const curCard = document.createElement('div');
    curCard.className = 'tddt-card';
    const nextSlots = storageBonusForRealm(curRealm);
    const nextNatal = curRealm >= 3 ? 1 : 0;
    const sectId = nv.tongMon || nv.theLuc || nv.giaToc;
    const sectName = sectId ? (run?.theLuc?.[sectId]?.ten || '') : '';
    curCard.innerHTML = `<div class="tddt-row-between">
        <span class="tddt-section-h">Kiếp thứ ${curKiep} (Đang tu hành)</span>
        <span class="tddt-pill is-seal">${curRealmName}</span>
      </div>
      <div class="tddt-sub">
        <strong>${nv.ten || 'Nhân vật'}</strong> · ${curAge} tuổi · Năm ${Math.round(Number(run?.nam) || 1000)}${sectName ? ` · ${sectName}` : ''} · ${fmtNum(curWealth)} linh thạch
      </div>
      <div class="tddt-sub">
        Nếu chuyển kiếp ở cảnh giới hiện tại: Động Phủ Luân Hồi sẽ cộng vĩnh viễn <strong>+${nextSlots} ô kho</strong>${nextNatal ? ' và <strong>+1 ô Bản Mệnh Pháp Bảo</strong>' : ''} (tích lũy cho kiếp sau).
      </div>`;
    wrap.append(curCard);
  }

  // 5. Danh sách biên niên sử các tiền kiếp
  const logCard = document.createElement('div');
  logCard.className = 'tddt-card';
  const logHead = document.createElement('div');
  logHead.className = 'tddt-row-between';
  logHead.innerHTML = `<span class="tddt-section-h">Biên niên sử Tiền kiếp (${pastLogs.length})</span>
    <span class="tddt-sub">Tự động ghi lại mỗi khi bạn sang kiếp mới</span>`;
  logCard.append(logHead);

  if (pastLogs.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tddt-sub';
    empty.textContent = 'Chưa có tiền kiếp nào được ghi trong save này. Khi bạn chuyển sang kiếp mới, Sổ Luân Hồi sẽ tự động lưu lại cảnh giới đỉnh cao, tuổi thọ, linh thạch và phần thưởng Động Phủ của kiếp vừa qua.';
    logCard.append(empty);
  } else {
    const list = document.createElement('div');
    list.className = 'tddt-scroll-list';
    for (const item of pastLogs) {
      const row = document.createElement('div');
      row.className = 'tddt-box is-gold';
      const rName = item.maxRealmName || realmNameOf(tt, item.maxRealm);
      const left = document.createElement('div');
      left.className = 'tddt-item-info';
      const metaBits = [
        item.name ? `<strong>${item.name}</strong>` : '',
        item.age ? `${item.age} tuổi` : '',
        item.endYear ? `Năm ${item.endYear}` : '',
        item.linhThach ? `${fmtNum(item.linhThach)} LT` : '',
        item.sectName ? item.sectName : '',
      ].filter(Boolean).join(' · ');
      left.innerHTML = `<div class="tddt-item-head">
          <strong>Kiếp ${item.kiep}</strong>
          <span class="tddt-pill is-seal">${rName}</span>
          ${item.fromAscended ? '<span class="tddt-pill is-ok">Phi thăng</span>' : ''}
        </div>
        ${metaBits ? `<div class="tddt-sub">${metaBits}</div>` : ''}`;
      const right = document.createElement('div');
      right.className = 'tddt-row';
      if (item.addSlots > 0) {
        const sPill = document.createElement('span');
        sPill.className = 'tddt-pill is-ok';
        sPill.textContent = `+${item.addSlots} ô kho`;
        right.append(sPill);
      }
      if (item.addNatal > 0) {
        const nPill = document.createElement('span');
        nPill.className = 'tddt-pill is-seal';
        nPill.textContent = `+${item.addNatal} Bản Mệnh`;
        right.append(nPill);
      }
      row.append(left, right);
      list.append(row);
    }
    logCard.append(list);
  }
  wrap.append(logCard);
}
