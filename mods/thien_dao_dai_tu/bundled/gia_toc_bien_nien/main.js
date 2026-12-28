const __subModQueue = [];
// Gia Tộc Hộ Đạo & Biên Niên Sử — 100% chỉ đọc, không khóa Tỉ thí
import {
  MOD_ID,
  CANH_GIOI,
  GRADE_LABEL,
  resolveKinRole,
  collectKinStatus,
  appendChronicle,
  buildFullChronicle,
  exportChronicleFile,
} from './lib/tracker.js';

__subModQueue.push({
  id: MOD_ID,
  ready(tt, mod) {
    // 1. Lắng nghe các cột mốc trọng đại trong kiếp để tự chép Biên Niên Sử
    const rec = (text, major = false) => {
      const run = tt.state?.()?.run;
      if (!run?.nhanVat) return;
      appendChronicle(run.seed, {
        year: run.nam || 1000,
        age: Math.floor(run.nhanVat.tuoi || 0),
        text,
        major,
      });
    };

    tt.on('breakthrough', (ev) => {
      const cg = CANH_GIOI[ev.realm] || `Cảnh giới ${ev.realm}`;
      const gradeText = ev.grade ? (GRADE_LABEL[ev.grade] || ev.grade) : '';
      if (ev.success) rec(`Đột phá thành công bước vào ${cg}${gradeText ? ` (${gradeText})` : ''}.`, true);
      else rec(`Xung kích ${cg} thất bại, đạo cơ rung chuyển.`, true);
    });
    tt.on('sectRankChange', (ev) => {
      const sName = tt.game?.env?.world?.info?.(ev.sect)?.ten || ev.sect;
      rec(`Đổi vị trí tại ${sName} (cấp bậc ${ev.rank}).`, true);
    });
    tt.on('npcDied', (ev) => {
      const run = tt.state?.()?.run;
      const n = run?.npc?.[ev.npc];
      if (!n) return;
      const role = resolveKinRole(run, ev.npc);
      if (role && role !== 'Bằng hữu') rec(`${n.ten} (${role}) đã qua đời.`, true);
    });
    tt.on('combatEnd', (ev) => {
      if (ev.result === 'win' && Array.isArray(ev.enemies) && ev.enemies.length) {
        const names = ev.enemies.slice(0, 2).map((id) => tt.content?.enemies?.get?.(id)?.ten || id);
        if (ev.enemies.some((id) => tt.content?.enemies?.get?.(id)?.muc === 'boss')) {
          rec(`Đánh bại cường địch: ${names.join(', ')}.`, true);
        }
      }
    });
    tt.on('worldEvent', (ev) => {
      const def = tt.content?.theCuc?.get?.(ev.id);
      if (def?.ten) rec(`Thế cục thiên hạ: ${def.ten}.`, false);
    });

    // 2. Ô Dock báo nhanh số người thân đang gặp nguy / sắp hết thọ
    const dock = mod.ui.addDock({
      id: 'gia_toc_canh_bao',
      title: 'Gia tộc',
      mount(el) {
        const draw = () => {
          const kin = collectKinStatus(tt);
          const danger = kin.filter((k) => k.severity >= 2);
          const warn = kin.filter((k) => k.severity === 1);
          if (danger.length) {
            el.textContent = `Cảnh báo: ${danger.length} người thân nguy cấp (${danger[0].name})`;
            el.style.color = 'var(--ui-accent, #9b221c)';
          } else if (warn.length) {
            el.textContent = `Lưu ý: ${warn.length} người thân tuổi cao`;
            el.style.color = 'var(--ui-gold, #9a6b20)';
          } else {
            el.textContent = `${kin.filter((k) => k.alive).length} người thân đều bình an`;
            el.style.color = '';
          }
        };
        draw();
        return tt.subscribe(draw);
      },
    });
    tt.subscribe(() => {
      try {
        const kin = collectKinStatus(tt);
        const d = kin.filter((k) => k.severity >= 2).length;
        dock.setValue(d ? `${d} nguy cấp` : `${kin.filter((k) => k.alive).length} người`);
      } catch {}
    });

    // 3. Gắn dòng thọ nguyên & cảnh báo lên thẻ chi tiết NPC (slot npcCard)
    mod.ui.addSlot('npcCard', {
      id: 'ho_dao_tho',
      title: 'Gia tộc · Thọ nguyên',
      mount(el, ttApi, npcId) {
        const kin = collectKinStatus(ttApi).find((k) => k.id === npcId);
        if (!kin) {
          if (el.parentElement) el.parentElement.hidden = true;
          return;
        }
        if (el.parentElement) el.parentElement.hidden = false;
        const box = document.createElement('div');
        box.className = 'gtbn-npc-badge' + (kin.severity >= 2 ? ' is-danger' : '');
        box.textContent = kin.alive
          ? `${kin.role} · Thọ ${kin.age}/${kin.maxAge} tuổi (còn ~${kin.left} năm)${kin.alerts.length ? ` · ${kin.alerts.join(' · ')}` : ''}`
          : `${kin.role} · Đã qua đời`;
        el.append(box);
      },
    });

    // 4. Bảng chính 2 thẻ: mở từ góc Mod VÀ nút «Gia tộc & Sử ký» gắn ngay trên thanh tab màn Nhân mạch
    let relModal = null;
    const openRelModal = () => {
      try { relModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Gia Tộc & Biên Niên Sử',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountMain(el, tt);
        },
      });
      relModal = h;
      h?.closed?.then?.(() => { if (relModal === h) relModal = null; });
    };

    mod.ui.addPanel({
      id: 'gia_toc_panel',
      title: 'Gia tộc & Sử ký',
      mount(el) {
        return mountMain(el, tt);
      },
    });

    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        const relDialog = document.querySelector('.ui-relations');
        if (!relDialog) return;
        const tabBar = relDialog.querySelector('[role="tablist"], .ui-tabs');
        if (!tabBar || tabBar.querySelector('.gtbn-rel-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-act btn-flat btn-xs gtbn-rel-btn';
        btn.textContent = 'Biên niên sử';
        btn.title = 'Theo dõi thọ nguyên người thân và xuất Biên Niên Sử';
        btn.onclick = (ev) => {
          ev.stopPropagation();
          openRelModal();
        };
        tabBar.append(btn);
      };
      if (typeof window !== 'undefined' && window.__tddtBus) {
        window.__tddtBus.onDom('gtbn:relBtn', inject, { pauseOnModal: true });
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
  },
});

function mountMain(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'gtbn-root';
  el.append(root);

  let activeTab = 'gia_toc';
  const render = () => {
    root.replaceChildren();
    if (!tt.state?.()?.run) {
      root.append(kit.empty({ text: 'Hãy vào một kiếp để theo dõi gia tộc và xem Biên Niên Sử.' }));
      return;
    }
    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: [
          { id: 'gia_toc', title: 'Gia tộc', mount: (b) => renderGiaToc(b, tt) },
          { id: 'bien_nien', title: 'Biên niên sử', mount: (b) => renderBienNien(b, tt) },
        ],
      }),
    );
  };
  render();
  return () => {};
}

function renderGiaToc(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'gtbn-root';
  box.append(wrap);

  const kin = collectKinStatus(tt);
  if (!kin.length) {
    wrap.append(kit.empty({ text: 'Chưa có người thân, đạo lữ, sư phụ hay tri kỷ nào trong sổ.' }));
    return;
  }

  const aliveCount = kin.filter((k) => k.alive).length;
  const dangerCount = kin.filter((k) => k.severity >= 2).length;
  const card = document.createElement('div');
  card.className = 'gtbn-card';
  card.append(
    kit.text({
      text: `Người thân (${aliveCount}/${kin.length} còn sống${dangerCount ? ` · ${dangerCount} nguy cấp` : ''})`,
      variant: 'heading',
    }),
  );

  for (const k of kin) {
    const cls = !k.alive ? 'is-dead' : k.severity >= 2 ? 'is-danger' : k.severity === 1 ? 'is-warn' : '';
    const row = document.createElement('div');
    row.className = `gtbn-kin-row ${cls}`;

    const left = document.createElement('div');
    left.className = 'gtbn-kin-info';
    const title = document.createElement('div');
    title.style.fontWeight = '700';
    title.textContent = `${k.name} · ${k.role}`;
    const meta = document.createElement('div');
    meta.className = 'gtbn-meta';
    meta.textContent = k.alive
      ? `${k.realmName} · ${k.age}/${k.maxAge} tuổi (còn ~${k.left} năm) · Hảo cảm ${k.affinity} · Ở ${k.placeName}`
      : `${k.realmName} · ${k.alerts.join(' · ')}`;
    left.append(title, meta);
    if (k.alive && k.alerts.length) {
      const warn = document.createElement('div');
      warn.className = 'gtbn-warn-line';
      warn.textContent = k.alerts.join(' · ');
      left.append(warn);
    }

    const right = document.createElement('div');
    right.className = 'gtbn-row';
    if (k.alive && k.slot) {
      right.append(
        kit.button({
          text: 'Đi tới',
          kind: 'flat',
          size: 'xs',
          onClick: () => {
            try {
              tt.game.travelTo(k.slot);
              tt.ui.toast(`Đang khởi hành tới ${k.placeName} thăm ${k.name}`);
            } catch (e) {
              tt.ui.toast(`Chưa thể đi ngay: ${e?.message || e}`);
            }
          },
        }),
      );
    }
    row.append(left, right);
    card.append(row);
  }
  wrap.append(card);
}

function renderBienNien(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'gtbn-root';
  box.append(wrap);

  const timeline = buildFullChronicle(tt);
  const card = document.createElement('div');
  card.className = 'gtbn-card';
  const expRow = document.createElement('div');
  expRow.className = 'gtbn-export-row';
  expRow.append(
    kit.button({
      text: 'Xuất HTML',
      kind: 'primary',
      size: 'sm',
      onClick: () => {
        if (exportChronicleFile(tt, 'html')) tt.ui.toast('Đã tải xuống Biên Niên Sử (.html)');
      },
    }),
    kit.button({
      text: 'Xuất Markdown',
      kind: 'flat',
      size: 'sm',
      onClick: () => {
        if (exportChronicleFile(tt, 'md')) tt.ui.toast('Đã tải xuống Biên Niên Sử (.md)');
      },
    }),
  );
  card.append(
    kit.text({ text: `Biên niên sử (${timeline.length} mốc)`, variant: 'heading' }),
    expRow,
  );

  const listEl = document.createElement('div');
  listEl.className = 'gtbn-timeline';
  if (!timeline.length) {
    listEl.append(kit.text({ text: 'Kiếp mới vừa bắt đầu, chưa có dấu mốc lớn nào.', variant: 'muted', size: 'sm' }));
  } else {
    for (const e of [...timeline].reverse()) {
      const row = document.createElement('div');
      row.className = 'gtbn-entry' + (e.major ? ' is-major' : '');
      const yr = document.createElement('span');
      yr.className = 'gtbn-year';
      yr.textContent = `Năm ${e.year} (${e.age}t)`;
      const tx = document.createElement('span');
      tx.className = 'gtbn-entry-text';
      tx.textContent = e.text;
      row.append(yr, tx);
      listEl.append(row);
    }
  }
  card.append(listEl);
  wrap.append(card);
}

export const subMod = __subModQueue[0] || null;
