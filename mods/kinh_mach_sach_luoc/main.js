// Kinh Mạch Sách Lược — Gợi ý trận, Bộ trận & Cài đặt tự chiến đấu đồng bộ trực tiếp trên Kinh mạch (không khóa Tỉ thí)
import {
  MOD_ID,
  GOALS,
  evaluateLayout,
  computeSuggestion,
  applyLayoutSafe,
  getSeedLoadouts,
  saveSeedLoadouts,
} from './lib/solver.js';
import {
  WHEN_OPTIONS,
  RECALL_OPTIONS,
  HEAL_BELOW_OPTIONS,
  SPIRIT_BELOW_OPTIONS,
  SHIELD_BELOW_OPTIONS,
  GRADE_CAP_OPTIONS,
  TRIGGER_OPTIONS,
  ATTACK_TALISMAN_OPTIONS,
  readCombatAutoConfig,
  writeCombatAutoConfig,
  getPlayerCombatSkills,
  suggestSkillPriority,
  snapshotAutoForLoadout,
  restoreAutoFromLoadout,
  summarizeCombatAuto,
} from './lib/combat_auto.js';

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  ready(tt, mod) {
    let activeModal = null;
    const openModal = (defaultTab = 'goi_y') => {
      try { activeModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Kinh Mạch Sách Lược',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountUi(el, tt, { defaultTab });
        },
      });
      activeModal = h;
      h?.closed?.then?.(() => { if (activeModal === h) activeModal = null; });
    };

    // Mở nhanh từ nút Mod góc phải
    mod.ui.addPanel({
      id: 'sach_luoc_panel',
      title: 'Gợi ý, Bộ trận & Tự chiến',
      mount(el) {
        return mountUi(el, tt);
      },
    });

    // Gắn 3 nút gọn (Gợi ý · Bộ trận · Tự chiến) ngay trên thanh công cụ Kinh mạch trong màn Nhân vật
    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        const anchor = document.querySelector('.km-hien-thi-nut, .km-dan-nut');
        const bar = anchor?.parentElement;
        if (!bar || bar.querySelector('.kmsl-km-btn')) return;
        const helpBtn = bar.querySelector('.ui-help-nut');

        const mkBtn = (text, tab, tip) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-act btn-flat btn-xs km-dan-nut kmsl-km-btn';
          b.textContent = text;
          b.title = tip;
          b.onclick = (ev) => {
            ev.stopPropagation();
            openModal(tab);
          };
          return b;
        };

        const b1 = mkBtn('Gợi ý', 'goi_y', 'So sánh các cách xếp kinh mạch');
        const b2 = mkBtn('Bộ trận', 'bo_tran', 'Lưu và đổi nhanh bộ kinh mạch kèm cài đặt tự chiến');
        const b3 = mkBtn('Tự chiến', 'tu_chien', 'Cài đặt tự chiến đấu và thứ tự ưu tiên chiêu theo lưới kinh mạch');
        if (helpBtn) {
          bar.insertBefore(b1, helpBtn);
          bar.insertBefore(b2, helpBtn);
          bar.insertBefore(b3, helpBtn);
        } else {
          bar.append(b1, b2, b3);
        }
      };

      let queued = false;
      const obs = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; inject(); });
      });
      obs.observe(document.body, { childList: true, subtree: true });
      inject();
    }
  },
});

const KEY_KMSL_PREFS = `mod:${MOD_ID}:ui_prefs`;
function loadKmslPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_KMSL_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        goal: typeof raw.goal === 'string' ? raw.goal : 'can_bang',
        saveAutoWithLoadout: raw.saveAutoWithLoadout !== false,
        applyAutoWithLoadout: raw.applyAutoWithLoadout !== false,
      };
    }
  } catch {}
  return { goal: 'can_bang', saveAutoWithLoadout: true, applyAutoWithLoadout: true };
}
const savedPrefs = loadKmslPrefs();
function persistKmslPrefs() {
  try { localStorage.setItem(KEY_KMSL_PREFS, JSON.stringify(savedPrefs)); } catch {}
}

let savedLockSeed = null;
const savedLockedIndices = new Set();

function makeSectionHeading(text) {
  const h = document.createElement('div');
  h.className = 'kmsl-section-h';
  h.textContent = text;
  return h;
}

function makeNativeCheck(label, checked, onChange, title = '') {
  const wrap = document.createElement('label');
  wrap.className = 'kmsl-check';
  if (title) wrap.title = title;
  const inp = document.createElement('input');
  inp.type = 'checkbox';
  inp.checked = !!checked;
  inp.onchange = () => onChange(inp.checked);
  const txt = document.createElement('span');
  txt.textContent = label;
  wrap.append(inp, txt);
  return wrap;
}

function makeNativeSelect(options, value, onChange, cls = 'kmsl-select') {
  const sel = document.createElement('select');
  sel.className = cls;
  for (const opt of options) {
    const o = document.createElement('option');
    o.value = String(opt.value);
    o.textContent = opt.label;
    if (String(opt.value) === String(value)) o.selected = true;
    sel.append(o);
  }
  sel.onchange = () => onChange(sel.value);
  return sel;
}

function makeNativeBtn(text, onClick, { kind = 'flat', disabled = false, title = '', extraCls = '' } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  const kindCls = kind === 'primary' ? 'btn-primary nut-chinh' : `btn-${kind}`;
  b.className = `btn-act ${kindCls} btn-xs${extraCls ? ` ${extraCls}` : ''}`;
  b.textContent = text;
  b.disabled = !!disabled;
  if (title) b.title = title;
  b.onclick = (ev) => {
    ev.stopPropagation();
    if (!b.disabled) onClick?.(ev);
  };
  return b;
}

function mountUi(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'kmsl-root';
  el.append(root);

  let activeTab = opts.defaultTab || 'goi_y';
  let selectedGoal = savedPrefs.goal;
  const curSeed = tt.state?.()?.run?.seed || null;
  if (curSeed !== savedLockSeed) {
    savedLockSeed = curSeed;
    savedLockedIndices.clear();
  }
  const lockedIndices = savedLockedIndices;
  let lastResult = null;
  let showPillAdv = false;
  let showTalismanAdv = false;

  const render = () => {
    root.replaceChildren();
    const run = tt.state?.()?.run;
    if (!run?.nhanVat) {
      root.append(kit.empty({ text: 'Hãy vào một kiếp để phân tích, lưu bộ trận và chỉnh tự chiến đấu.' }));
      return;
    }

    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'goi_y', title: 'Gợi ý', mount: (b) => renderCompareTab(b) },
          { id: 'bo_tran', title: 'Bộ trận', mount: (b) => renderLoadoutTab(b) },
          { id: 'tu_chien', title: 'Tự chiến', mount: (b) => renderAutoCombatTab(b) },
        ],
      }),
    );
  };

  // =========================================================================
  // TAB 1: SO SÁNH HƠN–THUA & GỢI Ý BÀY TRẬN (TUYỆT ĐỐI KHÔNG AUTO)
  // =========================================================================
  function renderCompareTab(box) {
    const wrap = document.createElement('div');
    wrap.className = 'kmsl-root';
    box.append(wrap);

    const run = tt.state?.()?.run;
    const nv = run?.nhanVat;
    if (!nv) return;

    const curManh = nv.kinhMach?.manh || [];
    const curMet = evaluateLayout(tt, nv, curManh);

    const curCard = document.createElement('div');
    curCard.className = 'kmsl-card';
    curCard.append(makeSectionHeading('Lưới hiện tại'));

    const metLine = document.createElement('div');
    metLine.className = 'kmsl-sub';
    metLine.textContent = curMet
      ? `Thông mạch: ${curMet.connectedCount}/${curMet.totalCount} mảnh · Điểm nghịch: ${curMet.diemNghich} · Chiêu mạnh nhất: ${curMet.maxAtk} · Pháp lực: ${curMet.spellPower}${curMet.spellCap ? ` (trần Đan điền ${curMet.spellCap}, đồ cộng ${curMet.spellRaw})` : ''} · Tốc độ tu: +${curMet.tocDoTu}%`
      : 'Chưa đọc được số liệu kinh mạch.';
    curCard.append(metLine);

    if (curManh.length) {
      const hint = document.createElement('div');
      hint.className = 'kmsl-sub';
      hint.textContent = 'Bấm để giữ cố định vị trí các món trên lưới:';
      curCard.append(hint);
      const lockRow = document.createElement('div');
      lockRow.className = 'kmsl-row';
      curManh.forEach((m, idx) => {
        const name = tt.content?.items?.get?.(m.item)?.ten || m.item;
        const locked = lockedIndices.has(idx);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kmsl-chip' + (locked ? ' is-locked' : '');
        b.textContent = (locked ? '[Khóa] ' : '') + name;
        b.onclick = () => {
          if (locked) lockedIndices.delete(idx);
          else lockedIndices.add(idx);
          lastResult = null;
          render();
        };
        lockRow.append(b);
      });
      curCard.append(lockRow);
    }
    wrap.append(curCard);

    const ctrlCard = document.createElement('div');
    ctrlCard.className = 'kmsl-card';
    ctrlCard.append(makeSectionHeading('Hướng ưu tiên'));

    const goalInfo = GOALS.find((g) => g.value === selectedGoal);
    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'kmsl-row';
    ctrlRow.append(
      kit.select({
        prefix: 'Ưu tiên',
        value: selectedGoal,
        options: GOALS,
        onChange: (v) => {
          selectedGoal = v;
          savedPrefs.goal = v;
          persistKmslPrefs();
          lastResult = null;
          render();
        },
      }),
      makeNativeBtn(
        'So sánh',
        () => {
          lastResult = computeSuggestion(tt, nv, selectedGoal, lockedIndices);
          if (!lastResult) {
            tt.ui.toast('Chưa tính được gợi ý lúc này.');
          }
          render();
        },
        { kind: 'primary' },
      ),
    );
    ctrlCard.append(ctrlRow);
    if (goalInfo?.hint) {
      const gh = document.createElement('div');
      gh.className = 'kmsl-sub';
      gh.textContent = goalInfo.hint;
      ctrlCard.append(gh);
    }
    wrap.append(ctrlCard);

    if (lastResult) {
      const cmpCard = document.createElement('div');
      cmpCard.className = 'kmsl-card';
      cmpCard.append(makeSectionHeading('So sánh chỉ số'));

      const { before: b, after: a } = lastResult;
      const fmtDiff = (oldV, newV, suffix = '', lowerIsBetter = false) => {
        const d = Math.round((newV - oldV) * 10) / 10;
        if (d === 0) return { cls: 'kmsl-eq', txt: '—' };
        const good = lowerIsBetter ? d < 0 : d > 0;
        return {
          cls: good ? 'kmsl-up' : 'kmsl-down',
          txt: `${d > 0 ? '+' : ''}${d}${suffix}`,
        };
      };

      const rows = [
        ['Chiêu mạnh nhất', b.maxAtk, a.maxAtk, '', false],
        ['Tổng 3 chiêu đầu', b.sumTopAtk, a.sumTopAtk, '', false],
        ['Pháp lực', b.spellPower, a.spellPower, '', false],
        ['Khí huyết tối đa', b.maxHp, a.maxHp, '', false],
        ['Hộ thể', b.hoThe, a.hoThe, '%', false],
        ['Linh lực / hiệp', b.linhLuc, a.linhLuc, '', false],
        ['Tốc độ tu', b.tocDoTu, a.tocDoTu, '%', false],
        ['Đột phá', b.dotPha, a.dotPha, '%', false],
        ['Điểm nghịch', b.diemNghich, a.diemNghich, '', true],
        ['Mảnh thông mạch', b.connectedCount, a.connectedCount, '', false],
      ];

      const tbl = document.createElement('table');
      tbl.className = 'kmsl-table';
      tbl.innerHTML = '<thead><tr><th>Chỉ số</th><th class="num">Đang xếp</th><th class="num">Gợi ý</th><th class="num">Chênh lệch</th></tr></thead>';
      const tbody = document.createElement('tbody');
      for (const [label, ov, nv2, suf, lowGood] of rows) {
        const df = fmtDiff(ov, nv2, suf, lowGood);
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${label}</td><td class="num">${ov}${suf}</td><td class="num">${nv2}${suf}</td><td class="num ${df.cls}">${df.txt}</td>`;
        tbody.append(tr);
      }
      tbl.append(tbody);
      cmpCard.append(tbl);

      const diffBox = document.createElement('div');
      diffBox.className = 'kmsl-diff-box';
      const nameOf = (id) => tt.content?.items?.get?.(id)?.ten || id;
      const lines = [];
      if (lastResult.added.length) {
        lines.push(`Đặt thêm từ túi: ${lastResult.added.map((x) => `${nameOf(x.id)}${x.count > 1 ? ` ×${x.count}` : ''}`).join(', ')}`);
      }
      if (lastResult.removed.length) {
        lines.push(`Tháo về túi: ${lastResult.removed.map((x) => `${nameOf(x.id)}${x.count > 1 ? ` ×${x.count}` : ''}`).join(', ')}`);
      }
      if (!lines.length) {
        lines.push('Giữ nguyên danh sách món, chỉ xoay/dời lại vị trí tối ưu hơn trên lưới.');
      }
      diffBox.textContent = lines.join(' · ');
      cmpCard.append(diffBox);

      const actRow = document.createElement('div');
      actRow.className = 'kmsl-row';
      actRow.append(
        makeNativeBtn(
          'Áp dụng',
          () => {
            const r = applyLayoutSafe(tt, lastResult.manh);
            tt.ui.toast(r.msg);
            lastResult = null;
            lockedIndices.clear();
            render();
          },
          { kind: 'primary' },
        ),
        makeNativeBtn('Không đổi', () => {
          lastResult = null;
          render();
        }),
      );
      cmpCard.append(actRow);
      wrap.append(cmpCard);
    }
  }

  // =========================================================================
  // TAB 2: SỔ BỘ TRẬN CÁ NHÂN (LƯU & ĐỔI NHANH KÈM CÀI ĐẶT TỰ CHIẾN)
  // =========================================================================
  function renderLoadoutTab(box) {
    const wrap = document.createElement('div');
    wrap.className = 'kmsl-root';
    box.append(wrap);

    const run = tt.state?.()?.run;
    const nv = run?.nhanVat;
    if (!nv) return;

    const saveCard = document.createElement('div');
    saveCard.className = 'kmsl-card';
    saveCard.append(makeSectionHeading('Lưu bộ hiện tại'));

    let newTitle = '';
    const saveRow = document.createElement('div');
    saveRow.className = 'kmsl-row';
    const inp = kit.input({
      placeholder: 'Tên bộ trận (vd: Đánh boss, Bế quan, Thu ngự linh)…',
      onChange: (v) => { newTitle = v; },
    });
    inp.style.flex = '1';
    saveRow.append(
      inp,
      makeNativeBtn(
        'Lưu bộ',
        () => {
          const cur = (nv.kinhMach?.manh || []).map((m) => ({ item: m.item, x: m.x, y: m.y, xoay: m.xoay }));
          if (!cur.length) {
            tt.ui.toast('Lưới kinh mạch đang trống.');
            return;
          }
          const list = getSeedLoadouts(run.seed);
          const name = (newTitle || '').trim() || `Bộ trận #${list.length + 1}`;
          const met = evaluateLayout(tt, nv, cur);
          let combatAuto = null;
          if (savedPrefs.saveAutoWithLoadout) {
            const autoCfg = readCombatAutoConfig(tt);
            const { skills } = getPlayerCombatSkills(tt, autoCfg);
            combatAuto = snapshotAutoForLoadout(autoCfg, skills.map((s) => s.id));
          }
          list.unshift({
            name,
            pieces: cur,
            summary: met ? `${cur.length} mảnh · Chiêu ${met.maxAtk} · Tu +${met.tocDoTu}% · Nghịch ${met.diemNghich}` : `${cur.length} mảnh`,
            ...(combatAuto ? { combatAuto } : {}),
          });
          saveSeedLoadouts(run.seed, list.slice(0, 30));
          tt.ui.toast(combatAuto ? `Đã lưu bộ "${name}" kèm cài đặt Tự chiến.` : `Đã lưu bộ "${name}".`);
          render();
        },
        { kind: 'primary' },
      ),
    );
    saveCard.append(
      saveRow,
      makeNativeCheck(
        'Lưu kèm cài đặt Tự chiến và thứ tự ưu tiên chiêu hiện tại',
        savedPrefs.saveAutoWithLoadout,
        (on) => { savedPrefs.saveAutoWithLoadout = on; persistKmslPrefs(); },
      ),
    );
    wrap.append(saveCard);

    const listCard = document.createElement('div');
    listCard.className = 'kmsl-card';
    const saved = getSeedLoadouts(run.seed);
    const listHead = document.createElement('div');
    listHead.className = 'kmsl-row-between';
    listHead.append(
      makeSectionHeading(`Bộ đã lưu (${saved.length})`),
      makeNativeCheck(
        'Đổi kèm Tự chiến',
        savedPrefs.applyAutoWithLoadout,
        (on) => { savedPrefs.applyAutoWithLoadout = on; persistKmslPrefs(); },
        'Tự áp dụng cài đặt tự chiến đấu đã lưu cùng bộ trận khi bấm Dùng',
      ),
    );
    listCard.append(listHead);

    if (!saved.length) {
      const emptyNote = document.createElement('div');
      emptyNote.className = 'kmsl-sub';
      emptyNote.textContent = 'Chưa lưu bộ nào. Xếp xong lưới và thứ tự chiêu rồi bấm Lưu bộ.';
      listCard.append(emptyNote);
    } else {
      saved.forEach((ld, idx) => {
        const item = document.createElement('div');
        item.className = 'kmsl-loadout-item';

        const left = document.createElement('div');
        left.className = 'kmsl-loadout-info';
        const t = document.createElement('div');
        t.style.fontWeight = '700';
        t.textContent = ld.name;
        const sub = document.createElement('div');
        sub.className = 'kmsl-sub';
        sub.textContent = ld.summary || `${ld.pieces?.length || 0} mảnh`;
        left.append(t, sub);

        if (ld.combatAuto) {
          const autoLine = document.createElement('div');
          autoLine.className = 'kmsl-auto-tag';
          autoLine.textContent = summarizeCombatAuto(ld.combatAuto);
          left.append(autoLine);
        }

        const acts = document.createElement('div');
        acts.className = 'kmsl-row';
        acts.append(
          makeNativeBtn('Dùng', () => {
            const r = applyLayoutSafe(tt, ld.pieces || []);
            let msg = r.msg;
            if (r.ok && ld.combatAuto && savedPrefs.applyAutoWithLoadout) {
              const ar = restoreAutoFromLoadout(tt, ld.combatAuto);
              if (ar.ok) msg += ' Đã đồng bộ cài đặt Tự chiến.';
            }
            tt.ui.toast(msg);
            render();
          }),
          makeNativeBtn(
            'Xóa',
            () => {
              const cur = getSeedLoadouts(run.seed);
              cur.splice(idx, 1);
              saveSeedLoadouts(run.seed, cur);
              render();
            },
            { kind: 'danger' },
          ),
        );
        item.append(left, acts);
        listCard.append(item);
      });
    }
    wrap.append(listCard);
  }

  // =========================================================================
  // TAB 3: CÀI ĐẶT TỰ CHIẾN ĐẤU & ƯU TIÊN CHIÊU (ĐỒNG BỘ TRỰC TIẾP VỚI GAME)
  // =========================================================================
  function renderAutoCombatTab(box) {
    const wrap = document.createElement('div');
    wrap.className = 'kmsl-root';
    box.append(wrap);

    const cfg = readCombatAutoConfig(tt);
    const { skills, isDemonPath } = getPlayerCombatSkills(tt, cfg);
    const updateCfg = (patch) => {
      writeCombatAutoConfig(tt, { ...readCombatAutoConfig(tt), ...patch });
      render();
    };

    // Khối 1: Các tùy chọn tự chiến đấu
    const optCard = document.createElement('div');
    optCard.className = 'kmsl-card';
    const optHead = document.createElement('div');
    optHead.className = 'kmsl-row-between';
    optHead.append(
      makeSectionHeading('Cài đặt tự chiến đấu'),
      makeNativeCheck('Bật Auto sẵn', cfg.enabled, (on) => updateCfg({ enabled: on }), 'Bật sẵn chế độ Tự chiến đấu khi bước vào trận'),
    );
    optCard.append(optHead);

    const grid = document.createElement('div');
    grid.className = 'kmsl-auto-grid';
    grid.append(
      makeNativeCheck(
        'Tự kết lượt',
        cfg.autoEndTurn,
        (on) => updateCfg({ autoEndTurn: on }),
        'Tự kết lượt sau khi dùng hết chiêu phù hợp và đánh thường',
      ),
      makeNativeCheck(
        'Chồng thuẫn',
        cfg.stackShields,
        (on) => updateCfg({ stackShields: on }),
        'Vẫn dựng thêm thuẫn khi bị nhắm dù đang có thuẫn',
      ),
      makeNativeCheck(
        'Dùng Chân Nguyên Kích',
        cfg.useInnate,
        (on) => updateCfg({ useInnate: on }),
        'Tắt để Auto bỏ qua chiêu bẩm sinh, hết chiêu chính thì đánh thường',
      ),
      makeNativeCheck(
        'Khống chế chỉ dùng khi trói được',
        cfg.controlOnlyWhenBinding,
        (on) => updateCfg({ controlOnlyWhenBinding: on }),
        'Chỉ ra chiêu khống chế khi mục tiêu có thể bị trói',
      ),
    );
    if (isDemonPath) {
      grid.append(
        makeNativeCheck(
          'Không nạp ma niệm vượt Trần khống ma',
          cfg.noDemonOverCap,
          (on) => updateCfg({ noDemonOverCap: on }),
        ),
      );
    }
    optCard.append(grid);

    // Hàng Dùng đan + Dùng phù + Thu ngự linh
    const consumables = document.createElement('div');
    consumables.className = 'kmsl-auto-stack';

    const pillRow = document.createElement('div');
    pillRow.className = 'kmsl-row-between';
    pillRow.append(
      makeNativeCheck('Dùng đan', cfg.usePills, (on) => updateCfg({ usePills: on })),
      makeNativeBtn(showPillAdv ? 'Ẩn mức đan' : 'Mức dùng đan', () => { showPillAdv = !showPillAdv; render(); }),
    );
    consumables.append(pillRow);

    if (showPillAdv) {
      const adv = document.createElement('div');
      adv.className = 'kmsl-adv-grid';
      const pr = cfg.pillRules;
      const addAdvRow = (lbl, sel) => {
        const r = document.createElement('div');
        r.className = 'kmsl-adv-row';
        const s = document.createElement('span');
        s.textContent = lbl;
        r.append(s, sel);
        adv.append(r);
      };
      addAdvRow('Hồi khí huyết khi dưới', makeNativeSelect(HEAL_BELOW_OPTIONS, pr.healBelow, (v) => updateCfg({ pillRules: { ...pr, healBelow: Number(v) } })));
      addAdvRow('Hồi linh lực khi dưới', makeNativeSelect(SPIRIT_BELOW_OPTIONS, pr.spiritBelow, (v) => updateCfg({ pillRules: { ...pr, spiritBelow: Number(v) } })));
      addAdvRow('Phẩm đan tối đa', makeNativeSelect(GRADE_CAP_OPTIONS, pr.maxGrade, (v) => updateCfg({ pillRules: { ...pr, maxGrade: Number(v) } })));
      addAdvRow('Đan bộc phát khi gặp', makeNativeSelect(TRIGGER_OPTIONS, pr.burstOn, (v) => updateCfg({ pillRules: { ...pr, burstOn: v } })));
      consumables.append(adv);
    }

    const talRow = document.createElement('div');
    talRow.className = 'kmsl-row-between';
    talRow.append(
      makeNativeCheck('Dùng phù', cfg.useTalismans, (on) => updateCfg({ useTalismans: on })),
      makeNativeBtn(showTalismanAdv ? 'Ẩn mức phù' : 'Mức dùng phù', () => { showTalismanAdv = !showTalismanAdv; render(); }),
    );
    consumables.append(talRow);

    if (showTalismanAdv) {
      const adv = document.createElement('div');
      adv.className = 'kmsl-adv-grid';
      const tr = cfg.talismanRules;
      const addAdvRow = (lbl, sel) => {
        const r = document.createElement('div');
        r.className = 'kmsl-adv-row';
        const s = document.createElement('span');
        s.textContent = lbl;
        r.append(s, sel);
        adv.append(r);
      };
      addAdvRow('Dựng thuẫn khi khí huyết dưới', makeNativeSelect(SHIELD_BELOW_OPTIONS, tr.shieldBelow, (v) => updateCfg({ talismanRules: { ...tr, shieldBelow: Number(v) } })));
      addAdvRow('Phẩm phù tối đa', makeNativeSelect(GRADE_CAP_OPTIONS, tr.maxGrade, (v) => updateCfg({ talismanRules: { ...tr, maxGrade: Number(v) } })));
      addAdvRow('Phù khống chế khi gặp', makeNativeSelect(TRIGGER_OPTIONS, tr.controlOn, (v) => updateCfg({ talismanRules: { ...tr, controlOn: v } })));
      addAdvRow('Phù công khi gặp', makeNativeSelect(ATTACK_TALISMAN_OPTIONS, tr.attackOn, (v) => updateCfg({ talismanRules: { ...tr, attackOn: v } })));
      consumables.append(adv);
    }

    const recRow = document.createElement('div');
    recRow.className = 'kmsl-row-between';
    const recLbl = document.createElement('span');
    recLbl.textContent = 'Thu ngự linh khi khí huyết dưới';
    recRow.append(
      recLbl,
      makeNativeSelect(RECALL_OPTIONS, cfg.recallFamiliarBelow, (v) => updateCfg({ recallFamiliarBelow: Number(v) })),
    );
    consumables.append(recRow);
    optCard.append(consumables);
    wrap.append(optCard);

    // Khối 2: Ưu tiên chiêu theo lưới Kinh Mạch hiện tại
    const priCard = document.createElement('div');
    priCard.className = 'kmsl-card';
    const priHead = document.createElement('div');
    priHead.className = 'kmsl-row-between';
    const priTitle = document.createElement('div');
    priTitle.className = 'kmsl-row';
    priTitle.append(makeSectionHeading('Ưu tiên chiêu'));
    const statusBadge = document.createElement('span');
    statusBadge.className = 'kmsl-sub';
    statusBadge.textContent = cfg.skillPriority.length ? 'Đã xếp' : 'Auto tự chọn';
    priTitle.append(statusBadge);

    const priActs = document.createElement('div');
    priActs.className = 'kmsl-row';
    const goalLabel = GOALS.find((g) => g.value === selectedGoal)?.label || 'Cân bằng';
    priActs.append(
      makeNativeBtn(
        `Xếp theo ${goalLabel}`,
        () => {
          const order = suggestSkillPriority(skills, selectedGoal);
          updateCfg({ skillPriority: order });
          tt.ui.toast(`Đã xếp ${order.length} chiêu theo hướng ${goalLabel}.`);
        },
        { disabled: skills.length <= 1, title: 'Tự xếp thứ tự ưu tiên chiêu theo hướng đang chọn ở thẻ Gợi ý' },
      ),
      makeNativeBtn(
        'Auto tự chọn',
        () => {
          updateCfg({ skillPriority: [] });
          tt.ui.toast('Đã trả về chế độ Auto tự chọn chiêu theo hiệu quả.');
        },
        { disabled: !cfg.skillPriority.length },
      ),
    );
    priHead.append(priTitle, priActs);
    priCard.append(priHead);

    if (!skills.length) {
      const noSk = document.createElement('div');
      noSk.className = 'kmsl-sub';
      noSk.textContent = 'Chưa có chiêu thức nào trên lưới Kinh Mạch.';
      priCard.append(noSk);
    } else {
      const list = document.createElement('div');
      list.className = 'kmsl-skill-list';
      const disabledSet = new Set(cfg.disabledSkills || []);
      const curOrder = skills.map((s) => s.id);

      const moveSkill = (fromIdx, toIdx) => {
        if (toIdx < 0 || toIdx >= curOrder.length || fromIdx === toIdx) return;
        const next = [...curOrder];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        updateCfg({ skillPriority: next });
      };

      skills.forEach((sk, idx) => {
        const isDisabled = disabledSet.has(sk.id);
        const row = document.createElement('div');
        row.className = `kmsl-skill-card${isDisabled ? ' is-off' : ''}`;
        row.style.setProperty('--kmsl-elem', `var(--he-${sk.primaryElem}, #7a1f1a)`);

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.className = 'kmsl-skill-chk';
        chk.checked = !isDisabled;
        chk.title = isDisabled ? 'Đang tắt chiêu này trong Auto' : 'Auto được phép dùng chiêu này';
        chk.onchange = () => {
          const curDis = new Set(readCombatAutoConfig(tt).disabledSkills || []);
          if (chk.checked) curDis.delete(sk.id);
          else curDis.add(sk.id);
          updateCfg({ disabledSkills: [...curDis] });
        };

        const rank = document.createElement('span');
        rank.className = 'kmsl-skill-rank';
        rank.textContent = String(idx + 1);

        const iconBox = document.createElement('span');
        iconBox.className = 'kmsl-skill-icon';
        if (sk.glyphUrl) {
          const img = document.createElement('img');
          img.src = sk.glyphUrl;
          img.alt = '';
          img.decoding = 'async';
          if (sk.glyphFlip) img.style.transform = 'scaleX(-1)';
          iconBox.append(img);
        } else {
          iconBox.textContent = sk.dangLabel.slice(0, 1);
        }

        const info = document.createElement('div');
        info.className = 'kmsl-skill-info';
        const nm = document.createElement('div');
        nm.className = 'kmsl-skill-name';
        nm.textContent = sk.ten;
        const meta = document.createElement('div');
        meta.className = 'kmsl-skill-meta';
        const metaParts = [sk.dangLabel, sk.heLabel, `${sk.phi} LL`];
        if (sk.uy > 0) metaParts.push(`Uy ${sk.uy}`);
        if (sk.hoi > 0) metaParts.push(`Hồi ${sk.hoi}`);
        meta.textContent = metaParts.join(' · ');
        info.append(nm, meta);

        const whenSel = makeNativeSelect(
          WHEN_OPTIONS,
          cfg.skillWhen?.[sk.id] || '',
          (v) => {
            const nextWhen = { ...(readCombatAutoConfig(tt).skillWhen || {}) };
            if (v) nextWhen[sk.id] = v;
            else delete nextWhen[sk.id];
            updateCfg({ skillWhen: nextWhen });
          },
          'kmsl-select kmsl-when-sel',
        );

        const moveActs = document.createElement('div');
        moveActs.className = 'kmsl-move-btns';
        moveActs.append(
          makeNativeBtn('▲', () => moveSkill(idx, idx - 1), { disabled: idx === 0, title: 'Đưa lên trước', extraCls: 'kmsl-ord-btn' }),
          makeNativeBtn('▼', () => moveSkill(idx, idx + 1), { disabled: idx === skills.length - 1, title: 'Đưa xuống sau', extraCls: 'kmsl-ord-btn' }),
        );

        row.append(chk, rank, iconBox, info, whenSel, moveActs);
        list.append(row);
      });
      priCard.append(list);
    }

    const syncHint = document.createElement('div');
    syncHint.className = 'kmsl-sub';
    syncHint.textContent = 'Mọi thay đổi ở đây đồng bộ trực tiếp với Cài đặt tự chiến đấu trong trận và tự lưu kèm khi bạn tạo Bộ trận.';
    priCard.append(syncHint);
    wrap.append(priCard);
  }

  render();
  return () => {};
}
