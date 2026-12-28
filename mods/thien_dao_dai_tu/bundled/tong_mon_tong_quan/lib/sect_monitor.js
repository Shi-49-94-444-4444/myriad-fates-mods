// Mô-đun sâu theo dõi Tông môn / Gia tộc, Môn hạ, Độ oán khí, Vây sơn & Nhật ký Tông môn (100% chỉ đọc)

export const MOD_ID = 'tong_mon_tong_quan';
const KEY_SECT_LOG = `mod:${MOD_ID}:sect_log`;
const GRIEVANCE_WARN_THRESHOLD = 35;

const RANK_LABELS = ['Ngoại môn', 'Nội môn', 'Chân truyền', 'Trưởng lão', 'Chưởng môn'];
const FACTION_RANK_LABEL = {
  ancestor: 'Thái thượng lão tổ',
  guardian: 'Hộ pháp',
  leader: 'Chưởng môn',
  vice_leader: 'Phó chưởng môn',
  elder: 'Trưởng lão',
  core_disciple: 'Chân truyền',
  inner_disciple: 'Nội môn',
  outer_disciple: 'Ngoại môn',
  ngoai_mon: 'Ngoại môn',
  noi_mon: 'Nội môn',
  chan_truyen: 'Chân truyền',
  truong_lao: 'Trưởng lão',
  chuong_mon: 'Chưởng môn',
  toc_truong: 'Tộc trưởng',
  thai_thuong: 'Thái thượng lão tổ',
};

function safePlaceInfo(world, id) {
  if (!world || !id || typeof id !== 'string') return null;
  try {
    if (typeof world.hasSlot === 'function') {
      return world.hasSlot(id) ? world.info?.(id) : null;
    }
    return world.info?.(id) || null;
  } catch {
    return null;
  }
}

function safePlaceName(world, id, fallback = '') {
  if (!id) return fallback;
  try {
    const dd = world?.diaDanh?.(id);
    if (dd?.ten) return dd.ten;
  } catch {}
  const info = safePlaceInfo(world, id);
  return info?.ten || info?.diaDanh?.ten || fallback || id;
}

function resolveNavigableSlot(world, candidates) {
  if (!world) return '';
  const slots = Array.isArray(world.slots) ? world.slots : [];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    try {
      if (typeof world.hasSlot === 'function') {
        if (world.hasSlot(raw)) return raw;
        const matched = slots.find((s) => s && typeof s === 'object' && (s.dia_danh === raw || s.diaDanh === raw || s.id === raw));
        if (matched?.id && world.hasSlot(matched.id)) return matched.id;
      } else {
        return raw;
      }
    } catch {}
  }
  return '';
}

function getRealmName(tt, idx) {
  if (typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function') {
    const dyn = window.__tddtGetDynamicRealms(tt);
    if (Array.isArray(dyn) && dyn[idx]?.ten) return dyn[idx].ten;
  }
  const list = tt?.core?.['kernel/realms']?.CANH_GIOI;
  if (Array.isArray(list) && list[idx]?.ten) return list[idx].ten;
  const fallback = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần', 'Luyện Hư', 'Hợp Thể', 'Đại Thừa'];
  return fallback[idx] || `Cảnh giới ${idx}`;
}

function resolveFactionName(tt, run, world, key, st) {
  if (!key) return '';
  try {
    const fn = tt?.core?.['world/faction_name']?.factionDisplayName || tt?.core?.['core/world/faction_name']?.factionDisplayName;
    if (typeof fn === 'function') {
      const n = fn(run, key) || fn(key, run);
      if (n && typeof n === 'string' && n !== key && !/^new:\d+$/i.test(n)) return n;
    }
  } catch {}
  if (st?.ten) return st.ten;
  if (st?.name) return st.name;
  const fromRun = run?.customFactions?.[key]?.ten || run?.factions?.[key]?.ten || run?.theLuc?.[key]?.ten || run?.admin?.[key]?.ten;
  if (fromRun) return fromRun;
  const placeName = safePlaceName(world, key, '');
  if (placeName && placeName !== key && !/^new:\d+$/i.test(placeName)) return placeName;
  if (String(key).startsWith('new:')) {
    const ho = run?.nhanVat?.ho || (run?.nhanVat?.ten || '').trim().split(/\s+/)[0] || '';
    if (st?.kind === 'clan' && ho) return `${ho} gia`;
    return st?.kind === 'clan' ? 'Gia tộc tự lập' : 'Tông môn tự lập';
  }
  return key;
}

function loadAllLogs() {
  try {
    const obj = JSON.parse(localStorage.getItem(KEY_SECT_LOG) || '{}');
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

export function appendSectEvent(seed, entry) {
  if (!seed || !entry?.text) return;
  const all = loadAllLogs();
  const list = Array.isArray(all[seed]) ? all[seed] : [];
  if (list.some((x) => x.year === entry.year && x.text === entry.text)) return;
  list.push(entry);
  all[seed] = list.slice(-250);
  const keys = Object.keys(all);
  if (keys.length > 8) {
    for (const old of keys.slice(0, keys.length - 8)) delete all[old];
  }
  try { localStorage.setItem(KEY_SECT_LOG, JSON.stringify(all)); } catch {}
}

/**
 * Giao diện công khai (seam) gom toàn bộ trạng thái tông môn / thế lực của người chơi.
 */
export function inspectSectStatus(tt) {
  const run = tt?.state?.()?.run;
  const world = tt?.game?.env?.world;
  if (!run) {
    return {
      hasSect: false,
      sectKey: '',
      sectSlot: '',
      sectName: '',
      roleLabel: '',
      treasury: null,
      openMattersCount: 0,
      members: [],
      grievanceAlerts: [],
      expeditions: [],
      injuredCount: 0,
      activeSieges: [],
      sectEvents: [],
    };
  }

  const now = run.nam || 0;
  // Xác định thế lực chính: ưu tiên admin mình đang giữ (Chưởng môn / Tộc trưởng / Thái thượng), sau đó tới run.tongMon
  const adminEntries = Object.entries(run.admin || {});
  const primaryAdmin = adminEntries[0] || null;
  const tm = run.tongMon || null;

  let sectSlot = tm?.slot || '';
  let sectKey = '';
  let sectName = '';
  let roleLabel = '';
  let treasury = null;
  let openMattersCount = 0;

  if (primaryAdmin) {
    sectKey = primaryAdmin[0];
    const st = primaryAdmin[1] || {};
    treasury = typeof st.treasury === 'number' ? Math.round(st.treasury) : null;
    openMattersCount = Array.isArray(st.matters) ? st.matters.length : 0;
    roleLabel = st.role === 'ancestor' ? 'Thái thượng lão tổ' : st.kind === 'clan' ? 'Tộc trưởng' : 'Chưởng môn';
    sectName = resolveFactionName(tt, run, world, sectKey, st);
  }

  if (tm?.slot) {
    const info = safePlaceInfo(world, tm.slot);
    if (!sectKey) sectKey = info?.diaDanh?.id || tm.slot;
    if (!sectName) sectName = info?.ten || info?.diaDanh?.ten || safePlaceName(world, tm.slot, tm.slot);
    if (!roleLabel) roleLabel = RANK_LABELS[tm.capBac] || `Cấp bậc ${tm.capBac}`;
  }

  const hasSect = !!(sectKey || sectSlot);
  const members = [];
  const grievanceAlerts = [];
  const expeditions = [];
  let injuredCount = 0;

  if (hasSect && run.npc) {
    for (const [id, n] of Object.entries(run.npc)) {
      if (!n || !n.song) continue;
      const belongs = (sectKey && n.theLuc === sectKey) || (sectSlot && n.theLuc === sectSlot);
      if (!belongs) continue;

      const grievance = Number(n.grievance) || 0;
      const injured = !!(n.injuredUntil && n.injuredUntil > now);
      const onExpedition = !!(n.expeditionUntil && n.expeditionUntil > now);
      if (injured) injuredCount += 1;

      const slot = resolveNavigableSlot(
        world,
        n.trip && n.trip.until > now && n.trip.to ? [n.trip.to] : [n.home, n.theLuc, n.que, sectSlot],
      );
      const rec = {
        id,
        name: n.ten || id,
        realm: n.canhGioi || 0,
        realmName: getRealmName(tt, n.canhGioi || 0),
        rankLabel: FACTION_RANK_LABEL[n.factionRank] || n.factionRank || 'Môn hạ',
        affinity: n.haoCam ?? 0,
        grievance,
        injured,
        injuredUntil: n.injuredUntil || 0,
        onExpedition,
        expeditionUntil: n.expeditionUntil || 0,
        slot,
      };
      members.push(rec);
      if (grievance >= GRIEVANCE_WARN_THRESHOLD) grievanceAlerts.push(rec);
      if (onExpedition) expeditions.push(rec);
    }
  }

  members.sort((a, b) => b.grievance - a.grievance || b.realm - a.realm || b.affinity - a.affinity);
  grievanceAlerts.sort((a, b) => b.grievance - a.grievance);

  // Kiểm tra cảnh báo vây sơn / chiến sự
  const activeSieges = [];
  const live = sectKey ? run.factionLive?.[sectKey] : null;
  if (live?.siege) {
    const atkId = live.siege.attacker || live.siege.by || '';
    const atkName = atkId ? safePlaceName(world, atkId, atkId) : 'Thế lực thù địch';
    activeSieges.push({
      attacker: atkName,
      until: live.siege.until || 0,
      text: `${atkName} đang gây áp lực / vây sơn${live.siege.until ? ` (đến năm ${live.siege.until})` : ''}.`,
    });
  }

  // Gom nhật ký tông môn (từ bộ nghe sự kiện + run.log lọc từ khóa tông môn)
  const seen = new Set();
  const sectEvents = [];
  const pushEv = (year, text, major = false) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    const key = `${year}|${clean}`;
    if (seen.has(key)) return;
    seen.add(key);
    sectEvents.push({ year: Number(year) || 0, text: clean, major });
  };

  for (const e of loadAllLogs()[run.seed] || []) {
    pushEv(e.year, e.text, !!e.major);
  }
  for (const lg of run.log || []) {
    const tx = lg?.text || '';
    if (!tx) continue;
    if ((sectName && tx.includes(sectName)) || /tông môn|chưởng môn|trưởng lão|nghị sự|vây sơn|chiến tranh|phân đà|thám hiểm|công hiến|trục xuất/i.test(tx)) {
      pushEv(lg.nam || now, tx, /vây sơn|chiến tranh|chưởng môn|trục xuất|nghị sự/i.test(tx));
    }
  }
  sectEvents.sort((a, b) => b.year - a.year);

  return {
    hasSect,
    sectKey,
    sectSlot,
    sectName,
    roleLabel,
    treasury,
    openMattersCount,
    members,
    grievanceAlerts,
    expeditions,
    injuredCount,
    activeSieges,
    sectEvents: sectEvents.slice(0, 80),
  };
}
