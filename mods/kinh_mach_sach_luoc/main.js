// Kinh Mạch Sách Lược — Nút Gợi ý trận & Bộ trận ngay trên thanh công cụ Kinh mạch (không khóa Tỉ thí)
import {
  MOD_ID,
  GOALS,
  evaluateLayout,
  computeSuggestion,
  applyLayoutSafe,
  getSeedLoadouts,
  saveSeedLoadouts,
} from './lib/solver.js';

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
      title: 'Kinh Mạch Sách Lược',
      mount(el) {
        return mountUi(el, tt);
      },
    });

    // Gắn 2 nút gọn (Gợi ý trận · Bộ trận) ngay trên thanh công cụ Kinh mạch trong màn Nhân vật
    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        const anchor = document.querySelector('.km-hien-thi-nut, .km-dan-nut');
        const bar = anchor?.parentElement;
        if (!bar || bar.querySelector('.kmsl-km-btn')) return;
        const helpBtn = bar.querySelector('.ui-help-nut');

        const mkBtn = (text, tab, tip) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'km-dan-nut kmsl-km-btn';
          b.textContent = text;
          b.title = tip;
          b.onclick = (ev) => {
            ev.stopPropagation();
            openModal(tab);
          };
          return b;
        };

        const b1 = mkBtn('Gợi ý trận', 'goi_y', 'So sánh các cách xếp kinh mạch và xem gợi ý (không tự sửa lưới)');
        const b2 = mkBtn('Bộ trận', 'bo_tran', 'Lưu và đổi nhanh các bộ kinh mạch của kiếp này');
        if (helpBtn) {
          bar.insertBefore(b1, helpBtn);
          bar.insertBefore(b2, helpBtn);
        } else {
          bar.append(b1, b2);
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

function mountUi(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'kmsl-root';
  el.append(root);

  let activeTab = opts.defaultTab || 'goi_y';
  let selectedGoal = 'can_bang';
  const lockedIndices = new Set();
  let lastResult = null;

  const render = () => {
    root.replaceChildren();
    const run = tt.state?.()?.run;
    if (!run?.nhanVat) {
      root.append(kit.empty({ text: 'Hãy vào một kiếp để phân tích và lưu bộ trận Kinh mạch.' }));
      return;
    }

    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'goi_y', title: 'Gợi Ý Bày Trận', mount: (b) => renderCompareTab(b) },
          { id: 'bo_tran', title: 'Sổ Bộ Trận', mount: (b) => renderLoadoutTab(b) },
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

    // 1. Hiện trạng lưới đang xếp
    const curCard = document.createElement('div');
    curCard.className = 'kmsl-card';
    curCard.append(
      kit.text({ text: 'Hiện Trạng Lưới Kinh Mạch Của Bạn', variant: 'heading' }),
      kit.text({
        text: curMet
          ? `Thông mạch: ${curMet.connectedCount}/${curMet.totalCount} mảnh · Điểm nghịch: ${curMet.diemNghich} · Chiêu mạnh nhất: ${curMet.maxAtk} · Pháp lực: ${curMet.spellPower}${curMet.spellCap ? ` (trần nén Đan điền: ${curMet.spellCap}, đồ đang cộng ${curMet.spellRaw})` : ''} · Tốc độ tu: +${curMet.tocDoTu}%`
          : 'Chưa đọc được số liệu kinh mạch.',
        size: 'sm',
      }),
    );

    // Khóa giữ nguyên những mảnh người chơi không muốn đụng tới
    if (curManh.length) {
      curCard.append(kit.text({ text: 'Bấm để khóa giữ nguyên vị trí những món bạn không muốn thay đổi:', variant: 'muted', size: 'sm' }));
      const lockRow = document.createElement('div');
      lockRow.className = 'kmsl-row';
      curManh.forEach((m, idx) => {
        const name = tt.content?.items?.get?.(m.item)?.ten || m.item;
        const locked = lockedIndices.has(idx);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kmsl-chip' + (locked ? ' is-locked' : '');
        b.textContent = (locked ? '🔒 ' : '') + name;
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

    // 2. Chọn hướng & bấm tự tính gợi ý
    const ctrlCard = document.createElement('div');
    ctrlCard.className = 'kmsl-card';
    ctrlCard.append(kit.text({ text: 'Tính phương án so sánh', variant: 'heading' }));

    const goalInfo = GOALS.find((g) => g.value === selectedGoal);
    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'kmsl-row';
    ctrlRow.append(
      kit.select({
        prefix: 'Hướng ưu tiên',
        value: selectedGoal,
        options: GOALS,
        onChange: (v) => {
          selectedGoal = v;
          lastResult = null;
          render();
        },
      }),
      kit.button({
        text: 'Tính & So sánh hơn–thua',
        kind: 'primary',
        size: 'sm',
        onClick: () => {
          lastResult = computeSuggestion(tt, nv, selectedGoal, lockedIndices);
          if (!lastResult) {
            tt.ui.toast('Không thể tính gợi ý lúc này.');
          }
          render();
        },
      }),
    );
    ctrlCard.append(ctrlRow);
    if (goalInfo?.hint) {
      ctrlCard.append(kit.text({ text: goalInfo.hint, variant: 'hint', block: true }));
    }
    wrap.append(ctrlCard);

    // 3. Bảng so sánh Hơn–Thua trực diện
    if (lastResult) {
      const cmpCard = document.createElement('div');
      cmpCard.className = 'kmsl-card';
      cmpCard.append(kit.text({ text: 'Bảng Đối Chiếu Hơn – Thua (Tính Bằng Công Thức Gốc Của Game)', variant: 'heading' }));

      const { before: b, after: a } = lastResult;
      const fmtDiff = (oldV, newV, suffix = '', lowerIsBetter = false) => {
        const d = Math.round((newV - oldV) * 10) / 10;
        if (d === 0) return { cls: 'kmsl-eq', txt: 'Không đổi' };
        const good = lowerIsBetter ? d < 0 : d > 0;
        return {
          cls: good ? 'kmsl-up' : 'kmsl-down',
          txt: `${d > 0 ? '+' : ''}${d}${suffix}`,
        };
      };

      const rows = [
        ['Chiêu công mạnh nhất', b.maxAtk, a.maxAtk, '', false],
        ['Tổng uy 3 chiêu mạnh nhất', b.sumTopAtk, a.sumTopAtk, '', false],
        ['Pháp lực thực (sau nén)', b.spellPower, a.spellPower, '', false],
        ['Khí huyết tối đa', b.maxHp, a.maxHp, '', false],
        ['Hộ thể (%)', b.hoThe, a.hoThe, '%', false],
        ['Linh lực / hiệp', b.linhLuc, a.linhLuc, '', false],
        ['Tốc độ tu luyện (%)', b.tocDoTu, a.tocDoTu, '%', false],
        ['Cộng tỉ lệ đột phá (%)', b.dotPha, a.dotPha, '%', false],
        ['Số điểm nghịch (thấp hơn là tốt)', b.diemNghich, a.diemNghich, '', true],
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

      // Liệt kê món thêm / tháo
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

      const actBar = kit.actionBar({
        buttons: [
          {
            text: 'Áp dụng cách xếp gợi ý này',
            kind: 'primary',
            onClick: () => {
              const r = applyLayoutSafe(tt, lastResult.manh);
              tt.ui.toast(r.msg);
              lastResult = null;
              lockedIndices.clear();
              render();
            },
          },
          {
            text: 'Giữ nguyên lưới của tôi',
            kind: 'flat',
            onClick: () => {
              lastResult = null;
              render();
            },
          },
        ],
      });
      cmpCard.append(actBar);
      wrap.append(cmpCard);
    }
  }

  // =========================================================================
  // TAB 2: SỔ BỘ TRẬN CÁ NHÂN (TỰ LƯU & ĐỔI NHANH 1 BẤM)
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
    saveCard.append(kit.text({ text: 'Lưu Bộ Trận Bạn Đang Xếp', variant: 'heading' }));

    let newTitle = '';
    const saveRow = document.createElement('div');
    saveRow.className = 'kmsl-row';
    const inp = kit.input({
      placeholder: 'Đặt tên bộ trận (vd: Bộ Đánh Boss, Bộ Bế Quan Tu Luyện)…',
      onChange: (v) => { newTitle = v; },
    });
    inp.style.flex = '1';
    saveRow.append(
      inp,
      kit.button({
        text: 'Lưu lưới hiện tại',
        kind: 'primary',
        size: 'sm',
        onClick: () => {
          const cur = (nv.kinhMach?.manh || []).map((m) => ({ item: m.item, x: m.x, y: m.y, xoay: m.xoay }));
          if (!cur.length) {
            tt.ui.toast('Lưới kinh mạch đang trống, chưa có mảnh nào để lưu.');
            return;
          }
          const list = getSeedLoadouts(run.seed);
          const name = (newTitle || '').trim() || `Bộ trận #${list.length + 1}`;
          const met = evaluateLayout(tt, nv, cur);
          list.unshift({
            name,
            pieces: cur,
            summary: met ? `${cur.length} mảnh · Chiêu ${met.maxAtk} · Tu +${met.tocDoTu}% · Nghịch ${met.diemNghich}` : `${cur.length} mảnh`,
          });
          saveSeedLoadouts(run.seed, list.slice(0, 30));
          tt.ui.toast(`Đã lưu bộ trận «${name}»`);
          render();
        },
      }),
    );
    saveCard.append(saveRow);
    wrap.append(saveCard);

    // Danh sách bộ đã lưu của kiếp này
    const listCard = document.createElement('div');
    listCard.className = 'kmsl-card';
    const saved = getSeedLoadouts(run.seed);
    listCard.append(kit.text({ text: `Bộ Trận Đã Lưu Của Kiếp Này (${saved.length})`, variant: 'heading' }));

    if (!saved.length) {
      listCard.append(kit.text({ text: 'Chưa lưu bộ trận nào. Hãy tự xếp 1 bộ ưng ý trên lưới rồi bấm "Lưu lưới hiện tại".', variant: 'muted', size: 'sm' }));
    } else {
      saved.forEach((ld, idx) => {
        const item = document.createElement('div');
        item.className = 'kmsl-loadout-item';

        const left = document.createElement('div');
        const t = document.createElement('div');
        t.style.fontWeight = '700';
        t.textContent = ld.name;
        const sub = document.createElement('div');
        sub.style.cssText = 'font-size:11.5px;color:var(--ui-ink-soft,#6b6558)';
        sub.textContent = ld.summary || `${ld.pieces?.length || 0} mảnh`;
        left.append(t, sub);

        const acts = document.createElement('div');
        acts.className = 'kmsl-row';
        acts.append(
          kit.button({
            text: 'Đổi sang bộ này',
            kind: 'flat',
            size: 'xs',
            onClick: () => {
              const r = applyLayoutSafe(tt, ld.pieces || []);
              tt.ui.toast(r.msg);
              render();
            },
          }),
          kit.button({
            text: 'Xóa',
            kind: 'danger',
            size: 'xs',
            onClick: () => {
              const cur = getSeedLoadouts(run.seed);
              cur.splice(idx, 1);
              saveSeedLoadouts(run.seed, cur);
              render();
            },
          }),
        );
        item.append(left, acts);
        listCard.append(item);
      });
    }
    wrap.append(listCard);
  }

  render();
  return () => {};
}
