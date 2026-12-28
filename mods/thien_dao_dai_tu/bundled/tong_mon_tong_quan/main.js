const __subModQueue = [];
// Tông Môn Tổng Quản & Lôi Đài — 100% chỉ đọc, không khóa Tỉ thí
import { MOD_ID, inspectSectStatus, appendSectEvent } from './lib/sect_monitor.js';
import { listArenaOpponents, runPracticeBout, compareBoutResults } from './lib/arena_sim.js';

const RANK_LABELS = {
  thuong: 'Thường',
  tinh_anh: 'Tinh anh',
  boss: 'Thủ lĩnh',
};

const ICON_SECT_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M3 10l9-6 9 6"/>' +
  '<path d="M5 10h14M6 10v9M18 10v9M10 19v-5h4v5M4 19h16"/>' +
  '</svg>';

function mountTopHudNavButton({ id, order, label, tip, iconSvg, isPrimary = false, onClick }) {
  if (typeof document === 'undefined' || !document.body) return;

  const findMainTopBar = () => {
    const hudPhai = document.querySelector('#hud .hud-phai');
    if (!hudPhai) return null;
    const bar = [...hudPhai.children].find(
      (el) => el.classList?.contains('hud-cong-cu') && !el.classList.contains('hud-status-nut'),
    );
    if (!bar) return null;
    const hasNv = [...bar.querySelectorAll('button')].some((b) =>
      (b.textContent || '').includes('Nhân vật'),
    );
    if (!hasNv) return null;
    return { hudPhai, bar };
  };

  const syncLayout = (hudPhai, bar, group) => {
    if (!hudPhai || !bar || !group) return;
    if (getComputedStyle(bar).position === 'fixed') {
      group.classList.remove('is-inline', 'chi-an');
      group.classList.add('is-mobile-hidden');
      return;
    }
    group.classList.remove('is-mobile-hidden');
    group.classList.toggle('chi-an', bar.classList.contains('chi-an'));

    const br = bar.getBoundingClientRect();
    const leftCol = document.querySelector('#hud .hud-trai');
    const lr = leftCol ? leftCol.getBoundingClientRect() : { right: 0, width: 0 };
    const prevInline = group.classList.contains('is-inline');
    group.classList.remove('is-inline');
    const gw = group.getBoundingClientRect().width || group.scrollWidth;
    const canInline = br.width > 0 && br.left - gw - 10 >= (lr.width > 0 ? lr.right : 0) + 14;
    if (canInline) {
      group.style.setProperty('--hud-native-w', `${Math.ceil(br.width)}px`);
      group.classList.add('is-inline');
    } else if (prevInline) {
      group.style.removeProperty('--hud-native-w');
    }
  };

  const inject = () => {
    const found = findMainTopBar();
    if (!found) {
      document.querySelectorAll('.hud-mod-nav-group').forEach((g) => g.remove());
      return;
    }
    const { hudPhai, bar } = found;

    let group = hudPhai.querySelector(':scope > .hud-mod-nav-group');
    if (!group) {
      group = document.createElement('div');
      group.className = 'hud-mod-nav-group';
      bar.insertAdjacentElement('afterend', group);
    }

    let btn = group.querySelector(`button[data-nav-id="${id}"]`);
    let added = false;
    if (!btn) {
      added = true;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-mod-nav-btn' + (isPrimary ? ' is-primary-nav' : '');
      btn.dataset.navId = id;
      btn.dataset.navOrder = String(order);
      btn.title = tip || label;
      btn.setAttribute('aria-label', label);

      const icon = document.createElement('span');
      icon.className = 'icon';
      icon.innerHTML = iconSvg;
      const txt = document.createElement('span');
      txt.className = 'hud-mod-nav-lbl';
      txt.textContent = label;
      btn.append(icon, txt);
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (ev.detail > 0) btn.blur();
        onClick(btn);
      };

      const siblings = [...group.querySelectorAll('button[data-nav-order]')];
      const before = siblings.find((s) => Number(s.dataset.navOrder) > order);
      if (before) group.insertBefore(btn, before);
      else group.append(btn);
    }
    if (typeof ResizeObserver === 'function' && !bar.dataset.modNavRo) {
      bar.dataset.modNavRo = '1';
      const onResize = () => syncLayout(hudPhai, bar, group);
      const ro = new ResizeObserver(onResize);
      ro.observe(bar);
      const leftCol = document.querySelector('#hud .hud-trai');
      if (leftCol) ro.observe(leftCol);
      const classObs = new MutationObserver(onResize);
      classObs.observe(bar, { attributes: true, attributeFilter: ['class'] });
      window.addEventListener('resize', onResize);
    }
    if (added) syncLayout(hudPhai, bar, group);
  };

  if (typeof window !== 'undefined' && window.__tddtBus) {
    window.__tddtBus.onDom(`nav:${id}`, inject);
  } else {
    let queued = false;
    const schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        inject();
      });
    };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
    inject();
  }
}

__subModQueue.push({
  id: MOD_ID,
  ready(tt, mod) {
    // 1. Ghi nhận các mốc biến cố Tông môn vào nhật ký riêng
    const logEv = (text, major = false) => {
      const run = tt.state?.()?.run;
      if (!run?.seed) return;
      appendSectEvent(run.seed, { year: run.nam || 1000, text, major });
    };

    const nameOf = (id) => {
      const w = tt.game?.env?.world;
      if (!w || !id) return id || 'Tông môn';
      try {
        const dd = w.diaDanh?.(id);
        if (dd?.ten) return dd.ten;
        if (typeof w.hasSlot !== 'function' || w.hasSlot(id)) {
          return w.info?.(id)?.ten || id;
        }
      } catch {}
      return id;
    };

    tt.on('sectRankChange', (ev) => logEv(`Đổi cấp bậc tại ${nameOf(ev.sect)} (bậc ${ev.rank}).`, true));
    tt.on('sectVerdict', (ev) => logEv(`Phán quyết tông môn tại ${nameOf(ev.sect || ev.slot)}.`, true));
    tt.on('headChanged', (ev) => logEv(`Thay đổi người đứng đầu tại ${nameOf(ev.sect || ev.faction)}.`, true));
    tt.on('councilDecided', () => logEv('Nghị sự tông môn vừa thông qua một quyết sách mới.', true));
    tt.on('adminCrisis', () => logEv('Cảnh báo: phát sinh khủng hoảng nội vụ trong thế lực.', true));
    tt.on('warDeclared', (ev) => logEv(`Chiến sự bùng nổ liên quan ${nameOf(ev.target || ev.sect)}.`, true));
    tt.on('warEnded', () => logEv('Một cuộc chiến sự tông môn vừa khép lại.', true));
    tt.on('expeditionDone', () => logEv('Đội thám hiểm bí cảnh của tông môn đã trở về.', false));

    // 2. Ô Dock báo nhanh cảnh báo môn hạ
    const dock = mod.ui.addDock({
      id: 'tong_mon_nhanh',
      title: 'Tông môn',
      mount(el) {
        const draw = () => {
          const st = inspectSectStatus(tt);
          if (!st.hasSect) {
            el.textContent = 'Tán tu · Lôi đài sẵn sàng';
            el.style.color = '';
            return;
          }
          if (st.activeSieges.length) {
            el.textContent = `Báo động vây sơn: ${st.sectName}`;
            el.style.color = 'var(--ui-accent, #9b221c)';
          } else if (st.grievanceAlerts.length) {
            el.textContent = `${st.sectName} · ${st.grievanceAlerts.length} môn hạ oán cao`;
            el.style.color = 'var(--ui-gold, #a36a10)';
          } else {
            el.textContent = `${st.sectName} · ${st.members.length} môn hạ ổn định`;
            el.style.color = '';
          }
        };
        draw();
        return tt.subscribe(draw);
      },
    });

    tt.subscribe(() => {
      try {
        const st = inspectSectStatus(tt);
        if (!st.hasSect) dock.setValue('Lôi đài');
        else if (st.activeSieges.length) dock.setValue('Vây sơn!');
        else if (st.grievanceAlerts.length) dock.setValue(`${st.grievanceAlerts.length} oán cao`);
        else dock.setValue(`${st.members.length} đệ tử`);
      } catch {}
    });

    // 3. Bảng chính 3 thẻ (mở từ thanh đầu, góc Mod, khung Tông môn và nút Lôi Đài ngay trên thanh Kinh mạch)
    let arenaModal = null;
    const setNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="tong_mon_tong_quan"]').forEach((b) => {
        b.classList.toggle('dang-mo', !!on);
      });
    };
    const openArenaModal = (defaultTab = 'arena', toggle = false) => {
      if (toggle && arenaModal) {
        try { arenaModal.close(); } catch {}
        arenaModal = null;
        setNavActive(false);
        return;
      }
      try { arenaModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Tông Môn & Lôi Đài',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountMain(el, tt, { defaultTab });
        },
      });
      arenaModal = h;
      setNavActive(true);
      h?.closed?.then?.(() => {
        if (arenaModal === h) {
          arenaModal = null;
          setNavActive(false);
        }
      });
    };

    // Khi tích hợp trong Thiên Đạo Đại Tu, Tông môn nằm gọn trong thẻ Tông môn của nút Động phủ (không tạo thêm nút riêng trên HUD)
    if (typeof window !== 'undefined') {
      window.__tddtMountTongMon = (el, ttApi, opts = {}) => mountMain(el, ttApi || tt, opts);
      window.__tddtOpenTongMonArena = (tab = 'arena') => openArenaModal(tab, false);
    }

    // Gắn nút Lôi Đài ngay cạnh thanh công cụ Kinh mạch để xếp xong là thử trận ngay
    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        const anchor = document.querySelector('.km-hien-thi-nut, .km-dan-nut');
        const bar = anchor?.parentElement;
        if (!bar || bar.querySelector('.tmtq-km-btn')) return;
        const helpBtn = bar.querySelector('.ui-help-nut');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-act btn-flat btn-xs km-dan-nut tmtq-km-btn';
        btn.textContent = 'Lôi đài';
        btn.title = 'Thử bộ trận kinh mạch với yêu thú hoặc thủ lĩnh (không mất khí huyết hay thời gian)';
        btn.onclick = (ev) => {
          ev.stopPropagation();
          openArenaModal('arena');
        };
        if (helpBtn) bar.insertBefore(btn, helpBtn);
        else bar.append(btn);
      };
      if (typeof window !== 'undefined' && window.__tddtBus) {
        window.__tddtBus.onDom('tmtq:kmBtn', inject, { pauseOnModal: true });
      } else {
        let queued = false;
        const obs = new MutationObserver(() => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => { queued = false; inject(); });
        });
        obs.observe(document.body, { childList: true, subtree: true });
        inject();
      }
    }

    // 4. Gắn ngay trong khung Vào Tông Môn của chính mình (placeInfo)
    mod.ui.addSlot('placeInfo', {
      id: 'tong_mon_place',
      title: 'Tông Môn & Lôi Đài',
      mount(el, ttApi) {
        const st = inspectSectStatus(ttApi);
        const curSlot = ttApi.state?.()?.run?.viTri || '';
        const world = ttApi.game?.env?.world;
        const curDd = (curSlot && world?.hasSlot?.(curSlot)) ? world.slot(curSlot)?.dia_danh : '';
        const isOwnSect = st.hasSect && ((st.sectSlot && curSlot === st.sectSlot) || (st.sectKey && (curDd === st.sectKey || curSlot === st.sectKey)));
        const det = el.closest('details');
        if (!isOwnSect) {
          if (det) det.hidden = true;
          return;
        }
        if (det) det.hidden = false;
        const kit = ttApi.ui.kit;
        const box = document.createElement('div');
        box.className = 'tmtq-inline';
        const line = document.createElement('div');
        line.textContent = `${st.sectName} (${st.roleLabel}) · ${st.members.length} môn hạ · ${st.grievanceAlerts.length} oán cao · ${st.expeditions.length} thám hiểm${st.openMattersCount ? ` · ${st.openMattersCount} việc nghị sự` : ''}`;
        box.append(line);
        if (st.activeSieges.length) {
          const w = document.createElement('div');
          w.style.color = 'var(--ui-accent, #9b221c)';
          w.style.fontWeight = '600';
          w.textContent = st.activeSieges[0].text;
          box.append(w);
        }
        const btns = document.createElement('div');
        btns.className = 'tmtq-row';
        btns.style.justifyContent = 'flex-start';
        btns.append(
          kit.button({
            text: 'Mở bảng tông môn',
            kind: 'flat',
            size: 'xs',
            onClick: () => {
              if (typeof window !== 'undefined' && typeof window.__tddtOpenDongPhu === 'function') {
                window.__tddtOpenDongPhu('tong_mon');
              } else {
                openArenaModal('sect');
              }
            },
          }),
        );
        box.append(btns);
        el.append(box);
      },
    });

    // 5. Gắn dòng chức vụ & độ oán khí ngay trên thẻ chi tiết NPC đồng môn (npcCard)
    mod.ui.addSlot('npcCard', {
      id: 'tong_mon_npc_rank',
      title: 'Tông Môn · Chức vụ',
      mount(el, ttApi, npcId) {
        const st = inspectSectStatus(ttApi);
        const mem = st.members.find((m) => m.id === npcId);
        if (!mem) {
          if (el.parentElement) el.parentElement.hidden = true;
          return;
        }
        if (el.parentElement) el.parentElement.hidden = false;
        const box = document.createElement('div');
        box.className = `tmtq-npc-line${mem.grievance >= 35 || mem.injured ? ' is-warn' : ''}`;
        const parts = [`${st.sectName} · ${mem.rankLabel}`];
        if (mem.grievance > 0) parts.push(`Oán khí ${mem.grievance}`);
        if (mem.injured) parts.push(`Trọng thương tới năm ${mem.injuredUntil}`);
        if (mem.onExpedition) parts.push(`Đang thám hiểm tới năm ${mem.expeditionUntil}`);
        box.textContent = parts.join(' · ');
        el.append(box);
      },
    });
  },
});

const KEY_ARENA_PREFS = `mod:${MOD_ID}:ui_prefs`;
function loadArenaPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_ARENA_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        enemyId: typeof raw.enemyId === 'string' ? raw.enemyId : '',
        rank: typeof raw.rank === 'string' ? raw.rank : 'thuong',
        trials: [1, 5, 10].includes(Number(raw.trials)) ? Number(raw.trials) : 5,
      };
    }
  } catch {}
  return { enemyId: '', rank: 'thuong', trials: 5 };
}
const sharedArenaState = {
  ...loadArenaPrefs(),
  lastResult: null,
  pinnedResult: null,
};
function saveArenaPrefs() {
  try {
    localStorage.setItem(
      KEY_ARENA_PREFS,
      JSON.stringify({ enemyId: sharedArenaState.enemyId, rank: sharedArenaState.rank, trials: sharedArenaState.trials }),
    );
  } catch {}
}

function mountMain(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'tmtq-root';
  el.append(root);

  let activeTab = opts.defaultTab || 'arena';
  const arenaState = sharedArenaState;

  const render = () => {
    root.replaceChildren();
    if (!tt.state?.()?.run) {
      root.append(kit.empty({ text: 'Hãy vào một kiếp để quản lý tông môn hoặc vào Lôi Đài thử bộ trận.' }));
      return;
    }
    const sectData = inspectSectStatus(tt);
    if (!opts.defaultTab && sectData.hasSect && activeTab === 'arena' && !arenaState.lastResult) {
      activeTab = 'sect';
    }
    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'sect', title: `Môn hạ (${sectData.members.length})`, mount: (b) => renderSectTab(b, tt, sectData) },
          { id: 'arena', title: 'Lôi đài', mount: (b) => renderArenaTab(b, tt, arenaState) },
          { id: 'log', title: `Nhật ký (${sectData.sectEvents.length})`, mount: (b) => renderLogTab(b, tt, sectData) },
        ],
      }),
    );
  };
  render();
  return () => {};
}

function renderSectTab(box, tt, st) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'tmtq-root';
  box.append(wrap);

  if (!st.hasSect) {
    wrap.append(kit.empty({ text: 'Bạn đang là Tán tu chưa gia nhập hay lập tông môn. Có thể dùng thẻ Lôi Đài bên cạnh để thử chiến lực bộ trận.' }));
    return;
  }

  // Khối chỉ số tổng quan
  const grid = document.createElement('div');
  grid.className = 'tmtq-grid';
  const stats = [
    [st.members.length, 'Môn hạ còn sống'],
    [st.grievanceAlerts.length, 'Độ oán cao (≥35)'],
    [st.expeditions.length, 'Đang thám hiểm'],
    [st.treasury !== null ? `${st.treasury} LT` : `${st.injuredCount} thương`, st.treasury !== null ? 'Ngân khố' : 'Đang trọng thương'],
  ];
  for (const [num, lbl] of stats) {
    const cell = document.createElement('div');
    cell.className = 'tmtq-stat';
    const n = document.createElement('div');
    n.className = 'tmtq-stat-num';
    n.textContent = String(num);
    const l = document.createElement('div');
    l.className = 'tmtq-stat-lbl';
    l.textContent = lbl;
    cell.append(n, l);
    grid.append(cell);
  }
  wrap.append(grid);

  // Cảnh báo vây sơn / nghị sự
  if (st.activeSieges.length || st.openMattersCount > 0) {
    const warnCard = document.createElement('div');
    warnCard.className = 'tmtq-card';
    warnCard.append(kit.text({ text: `Cần xử lý — ${st.sectName}`, variant: 'heading' }));
    for (const s of st.activeSieges) {
      const r = document.createElement('div');
      r.className = 'tmtq-entry is-danger';
      r.textContent = s.text;
      warnCard.append(r);
    }
    if (st.openMattersCount > 0) {
      const r = document.createElement('div');
      r.className = 'tmtq-entry is-warn';
      r.textContent = `Đang có ${st.openMattersCount} việc nghị sự chờ giải quyết tại sơn môn.`;
      warnCard.append(r);
    }
    wrap.append(warnCard);
  }

  // Danh sách môn hạ
  const memCard = document.createElement('div');
  memCard.className = 'tmtq-card';
  memCard.append(kit.text({ text: `Môn hạ — ${st.sectName} (${st.roleLabel})`, variant: 'heading' }));
  if (!st.members.length) {
    memCard.append(kit.text({ text: 'Chưa gặp hoặc ghi nhận môn hạ nào trong sổ Nhân mạch.', variant: 'muted', size: 'sm' }));
  } else {
    const list = document.createElement('div');
    list.className = 'tmtq-list';
    for (const m of st.members) {
      const cls = m.grievance >= 50 || m.injured ? 'is-danger' : m.grievance >= 35 || m.onExpedition ? 'is-warn' : '';
      const row = document.createElement('div');
      row.className = `tmtq-entry ${cls}`;

      const left = document.createElement('div');
      left.className = 'tmtq-entry-info';
      const title = document.createElement('strong');
      title.textContent = `${m.name} · ${m.rankLabel}`;
      const flags = [];
      if (m.grievance >= 35) flags.push(`Oán khí ${m.grievance}`);
      if (m.injured) flags.push(`Trọng thương tới năm ${m.injuredUntil}`);
      if (m.onExpedition) flags.push(`Thám hiểm tới năm ${m.expeditionUntil}`);
      const meta = document.createElement('div');
      meta.className = 'tmtq-meta';
      meta.textContent = `${m.realmName} · Hảo cảm ${m.affinity}${flags.length ? ` · ${flags.join(' · ')}` : ''}`;
      left.append(title, meta);
      row.append(left);

      if (m.slot) {
        row.append(
          kit.button({
            text: 'Đi tới',
            kind: 'flat',
            size: 'xs',
            onClick: () => {
              try {
                tt.game.travelTo(m.slot);
                tt.ui.toast(`Đang khởi hành tới gặp ${m.name}`);
              } catch (e) {
                tt.ui.toast(`Chưa thể đi ngay: ${e?.message || e}`);
              }
            },
          }),
        );
      }
      list.append(row);
    }
    memCard.append(list);
  }
  wrap.append(memCard);
}

function renderArenaTab(box, tt, state) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'tmtq-root';
  box.append(wrap);

  const opponents = listArenaOpponents(tt);
  const nv = tt.state?.()?.run?.nhanVat;
  if (!state.enemyId && opponents.length) {
    const near = opponents.find((o) => o.realm === (nv?.canhGioi || 0)) || opponents[0];
    state.enemyId = near.id;
    state.rank = near.defaultRank || 'thuong';
  }

  const resultBox = document.createElement('div');
  resultBox.className = 'tmtq-root';

  const drawResult = () => {
    resultBox.replaceChildren();
    const res = state.lastResult;
    if (!res) {
      resultBox.append(
        kit.text({
          text: 'Chọn đối thủ rồi bấm Đấu thử để kiểm tra bộ kinh mạch hiện tại (không mất khí huyết hay thời gian).',
          variant: 'muted',
          size: 'sm',
        }),
      );
      return;
    }

    const card = document.createElement('div');
    card.className = 'tmtq-card';
    const cls = res.winRate >= 70 ? 'is-good' : res.winRate >= 40 ? 'is-warn' : 'is-danger';

    const head = document.createElement('div');
    head.className = `tmtq-entry ${cls}`;
    const info = document.createElement('div');
    info.className = 'tmtq-entry-info';
    const t = document.createElement('strong');
    t.textContent = `${res.enemyName} (${res.realmName} · ${RANK_LABELS[res.rank] || res.rank})`;
    const m = document.createElement('div');
    m.className = 'tmtq-meta';
    m.textContent = `Thắng ${res.wins}/${res.trials} trận (${res.winRate}%) · Trung bình ${res.avgRounds} hiệp · Mất TB ${res.avgHpLost} khí huyết · ST ta ${res.avgPlayerDps}/hiệp vs Địch ${res.avgEnemyDps}/hiệp`;
    info.append(t, m);
    head.append(
      info,
      kit.button({
        text: 'Ghim mốc',
        kind: 'flat',
        size: 'xs',
        onClick: () => {
          state.pinnedResult = { ...res };
          tt.ui.toast('Đã ghim kết quả để so sánh sau khi chỉnh Kinh mạch');
          drawResult();
        },
      }),
    );
    card.append(head);

    // So sánh Trước <-> Sau nếu đã ghim mốc
    if (state.pinnedResult && state.pinnedResult.enemyId === res.enemyId && state.pinnedResult.rank === res.rank) {
      const cmp = compareBoutResults(state.pinnedResult, res);
      if (cmp) {
        const cmpBox = document.createElement('div');
        cmpBox.className = 'tmtq-entry';
        const fmt = (val, invert = false, suffix = '') => {
          const good = invert ? val < 0 : val > 0;
          const sign = val > 0 ? '+' : '';
          const span = document.createElement('span');
          span.className = val === 0 ? '' : good ? 'tmtq-delta-up' : 'tmtq-delta-down';
          span.textContent = `${sign}${val}${suffix}`;
          return span;
        };
        const line = document.createElement('div');
        line.append(
          document.createTextNode('So với mốc ghim: Tỉ lệ thắng '),
          fmt(cmp.winRateDelta, false, '%'),
          document.createTextNode(' · Số hiệp '),
          fmt(cmp.roundsDelta, true, ''),
          document.createTextNode(' · Khí huyết mất '),
          fmt(cmp.hpLostDelta, true, ''),
          document.createTextNode(' · ST/hiệp '),
          fmt(cmp.dpsDelta, false, ''),
        );
        cmpBox.append(line);
        card.append(cmpBox);
      }
    }

    // Chi tiết từng trận mô phỏng
    for (const s of res.samples) {
      const sRow = document.createElement('div');
      sRow.className = `tmtq-entry ${s.won ? 'is-good' : 'is-danger'}`;
      sRow.textContent = `Trận ${s.index}: ${s.won ? 'Thắng' : 'Thua'} sau ${s.rounds} hiệp · Mất ${s.hpLost} khí huyết (thấp nhất còn ${s.minHp})`;
      card.append(sRow);
    }
    resultBox.append(card);
  };

  const ctrlCard = document.createElement('div');
  ctrlCard.className = 'tmtq-card';
  ctrlCard.append(kit.text({ text: 'Thử sức lôi đài', variant: 'heading' }));

  const cb = kit.combobox({
    placeholder: 'Gõ tên yêu thú hoặc thủ lĩnh…',
    value: state.enemyId,
    options: opponents.map((o) => ({
      value: o.id,
      label: `${o.name} · ${o.realmName} (${o.kind})`,
      hint: RANK_LABELS[o.defaultRank] || o.defaultRank,
    })),
    onChange: (v) => { if (v) { state.enemyId = v; saveArenaPrefs(); } },
  });
  cb.style.width = '100%';

  const ctrlRow = document.createElement('div');
  ctrlRow.className = 'tmtq-row';
  ctrlRow.append(
    kit.select({
      size: 'xs',
      prefix: 'Cấp địch',
      value: state.rank,
      options: [
        { value: 'thuong', label: 'Thường' },
        { value: 'tinh_anh', label: 'Tinh anh' },
        { value: 'boss', label: 'Thủ lĩnh' },
      ],
      onChange: (v) => { state.rank = v; saveArenaPrefs(); },
    }),
    kit.select({
      size: 'xs',
      prefix: 'Số trận',
      value: String(state.trials),
      options: [
        { value: '1', label: '1 trận' },
        { value: '5', label: '5 trận' },
        { value: '10', label: '10 trận' },
      ],
      onChange: (v) => { state.trials = Number(v) || 5; saveArenaPrefs(); },
    }),
    kit.button({
      text: 'Đấu thử',
      kind: 'primary',
      size: 'xs',
      onClick: () => {
        try {
          state.lastResult = runPracticeBout(tt, {
            enemyId: state.enemyId,
            rank: state.rank,
            trials: state.trials,
          });
          drawResult();
        } catch (e) {
          tt.ui.toast(`Không chạy được trận thử: ${e?.message || e}`);
        }
      },
    }),
  );

  ctrlCard.append(cb, ctrlRow);
  wrap.append(ctrlCard, resultBox);
  drawResult();
}

function renderLogTab(box, tt, st) {
  const kit = tt.ui.kit;
  const card = document.createElement('div');
  card.className = 'tmtq-card';
  card.append(kit.text({ text: `Nhật ký tông môn (${st.sectEvents.length})`, variant: 'heading' }));
  if (!st.sectEvents.length) {
    card.append(kit.text({ text: 'Chưa có sự kiện tông môn nào được ghi nhận trong kiếp này.', variant: 'muted', size: 'sm' }));
  } else {
    const list = document.createElement('div');
    list.className = 'tmtq-list';
    for (const ev of st.sectEvents) {
      const row = document.createElement('div');
      row.className = `tmtq-entry ${ev.major ? 'is-warn' : ''}`;
      row.textContent = `Năm ${ev.year}: ${ev.text}`;
      list.append(row);
    }
    card.append(list);
  }
  box.append(card);
}

export const subMod = __subModQueue[0] || null;
