/* หน้าเว็บหลัก: ภาพรวม (#/) และหน้าตรวจรับรายหน่วย (#/area/<id>) */
(function () {
  const { esc, n, sum, thDate, thShort, thDateTime, GRADES, STATUS, statusOf, statusDetail, badge, daysBetween } = window.U;
  const $app = document.getElementById('app');
  const state = { init: null, q: '', type: '', status: '' };

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 3500);
  }
  function fail(err) {
    $app.innerHTML = `<div class="card" style="margin-top:24px"><h2>โหลดข้อมูลไม่สำเร็จ</h2>
      <p class="error">${esc(err.message || err)}</p><p class="muted">ตรวจสอบ API_URL ใน js/config.js และการ Deploy ของ Apps Script</p>
      <button class="btn ghost" onclick="location.reload()">ลองใหม่</button></div>`;
  }
  async function loadInit(force) {
    if (!state.init || force) state.init = await Api.init();
    if (state.init.settings && state.init.settings.title) {
      document.getElementById('app-title').textContent = state.init.settings.title;
    }
    return state.init;
  }

  /* ============================ DASHBOARD ============================ */
  function filtered() {
    const { areas, today } = state.init;
    const q = state.q.trim().toLowerCase();
    return areas.filter(a =>
      (!state.type || a.type === state.type) &&
      (!state.status || statusOf(a, today) === state.status) &&
      (!q || (a.name + ' ' + a.address + ' ' + a.area_id).toLowerCase().includes(q)));
  }

  function renderDashboard() {
    const { areas, today, settings } = state.init;
    const c = { ontime: 0, late: 0, pending: 0, overdue: 0 };
    let bAll = 0, bOk = 0, bLate = 0;
    areas.forEach(a => {
      const st = statusOf(a, today);
      c[st]++;
      const b = sum(a.b);
      bAll += b;
      if (st === 'ontime') bOk += b;
      if (st === 'late') bLate += b;
    });
    const types = [...new Set(areas.map(a => a.type))];
    const pct = v => (bAll ? (v / bAll) * 100 : 0);
    const kpi = (key, label, val, sub) =>
      `<button class="kpi ${key} ${state.status === (key === 'all' ? '' : key) ? 'active' : ''}" data-st="${key === 'all' ? '' : key}">
        <div class="k">${label}</div><div class="v">${n(val)}</div><div class="s">${sub}</div></button>`;

    $app.innerHTML = `
      <h1>สถานะการส่งมอบสมุดใบงาน</h1>
      <p class="lead">กำหนดส่งมอบให้หน่วยรับภายในวันที่ <b>${thDate(settings.dueDate)}</b> · ข้อมูล ณ วันที่ ${thDate(today)}</p>
      <div class="kpis">
        ${kpi('all', 'หน่วยรับทั้งหมด', areas.length, n(sum(areas.map(a => a.school_count))) + ' โรงเรียน')}
        ${kpi('ontime', 'รับแล้ว · ตามกำหนด', c.ontime, 'หน่วยรับ')}
        ${kpi('late', 'รับแล้ว · ล่าช้า', c.late, 'หน่วยรับ')}
        ${kpi('pending', 'ยังไม่รับ · ยังไม่ถึงกำหนด', c.pending, 'หน่วยรับ')}
        ${kpi('overdue', 'ยังไม่รับ · เกินกำหนด', c.overdue, 'หน่วยรับ')}
      </div>
      <div class="card">
        <div class="row" style="margin-bottom:8px"><b>ยืนยันรับแล้ว ${n(bOk + bLate)} จาก ${n(bAll)} เล่ม</b>
          <span class="muted">(${pct(bOk + bLate).toFixed(1)}%)</span></div>
        <div class="progress" role="img" aria-label="สัดส่วนจำนวนเล่มที่ยืนยันรับแล้ว">
          <i class="p-ok" style="width:${pct(bOk)}%"></i><i class="p-late" style="width:${pct(bLate)}%"></i></div>
        <div class="legend"><span><i style="background:var(--ok)"></i>ตามกำหนด ${n(bOk)} เล่ม</span>
          <span><i style="background:#e59a2f"></i>ล่าช้า ${n(bLate)} เล่ม</span>
          <span><i style="background:#e9ecf3"></i>ยังไม่ยืนยัน ${n(bAll - bOk - bLate)} เล่ม</span></div>
      </div>
      <div class="row filters" style="margin-bottom:12px">
        <input type="search" id="q" placeholder="ค้นหาชื่อเขตพื้นที่ / หน่วยรับ / จังหวัด" value="${esc(state.q)}" aria-label="ค้นหา">
        <select id="type" aria-label="ประเภท"><option value="">ทุกประเภท</option>
          ${types.map(t => `<option ${state.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <select id="status" aria-label="สถานะ"><option value="">ทุกสถานะ</option>
          ${Object.keys(STATUS).map(k => `<option value="${k}" ${state.status === k ? 'selected' : ''}>${STATUS[k].label}</option>`).join('')}</select>
        <span class="spacer"></span>
        <button class="btn gold" id="export-summary">⬇ ส่งออกรายงาน PDF</button>
      </div>
      <div id="list"></div>`;

    $app.querySelectorAll('.kpi').forEach(b => b.onclick = () => { state.status = b.dataset.st; renderDashboard(); });
    const q = $app.querySelector('#q');
    q.oninput = () => { state.q = q.value; renderList(); };
    $app.querySelector('#type').onchange = e => { state.type = e.target.value; renderList(); };
    $app.querySelector('#status').onchange = e => { state.status = e.target.value; renderDashboard(); };
    $app.querySelector('#export-summary').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'กำลังสร้าง PDF…';
      try {
        const parts = [state.type, state.status && STATUS[state.status].label, state.q && `ค้นหา "${state.q}"`].filter(Boolean);
        await Pdf.summaryDoc({ areas: filtered(), today, filterLabel: parts.join(' · ') });
      } catch (err) { toast(err.message); }
      btn.disabled = false; btn.textContent = '⬇ ส่งออกรายงาน PDF';
    };
    renderList();
  }

  function renderList() {
    const { today } = state.init;
    const rows = filtered();
    const el = document.getElementById('list');
    el.innerHTML = `
      <div class="table-wrap"><table class="data">
        <thead><tr><th>ที่</th><th>หน่วยรับ</th><th>ประเภท</th><th class="num">โรงเรียน</th><th class="num">จำนวนเล่ม</th>
          <th>กำหนดส่ง</th><th>วันที่รับ</th><th>ผู้ตรวจรับ</th><th>สถานะ</th></tr></thead>
        <tbody>${rows.map((a, i) => {
          const st = statusOf(a, today), r = a.receipt;
          return `<tr class="click" data-id="${esc(a.area_id)}" tabindex="0">
            <td>${i + 1}</td>
            <td><a href="#/area/${encodeURIComponent(a.area_id)}">${esc(a.name)}</a></td>
            <td>${esc(a.type)}</td>
            <td class="num">${n(a.school_count)}</td>
            <td class="num">${n(sum(a.b))}</td>
            <td>${thShort(a.due_date)}</td>
            <td>${r ? thShort(r.receive_date) : '–'}</td>
            <td>${r ? esc(r.receiver_name) + `<span class="sub">${esc(r.position)}</span>` : '<span class="muted">–</span>'}</td>
            <td>${badge(st)}<span class="sub">${statusDetail(a, today)}</span></td></tr>`;
        }).join('') || `<tr><td colspan="9" class="muted" style="text-align:center;padding:30px">ไม่พบรายการ</td></tr>`}</tbody>
      </table></div>
      <div class="count-note">แสดง ${n(rows.length)} หน่วยรับ · ${n(sum(rows.map(a => a.school_count)))} โรงเรียน · ${n(sum(rows.map(a => sum(a.b))))} เล่ม</div>`;
    el.querySelectorAll('tr.click').forEach(tr => {
      const go = () => { location.hash = '#/area/' + encodeURIComponent(tr.dataset.id); };
      tr.onclick = e => { if (e.target.tagName !== 'A') go(); };
      tr.onkeydown = e => { if (e.key === 'Enter') go(); };
    });
  }

  /* ============================ AREA PAGE ============================ */
  async function renderArea(id) {
    $app.innerHTML = '<div class="loading">กำลังโหลดข้อมูลหน่วยรับ…</div>';
    const d = await Api.area(id);
    const view = { d, editing: !d.receipt, filter: '' };
    drawArea(view);
  }

  function drawArea(view) {
    const { d } = view;
    const { area, schools, receipt, today, settings, history } = d;
    const a = Object.assign({}, area, { receipt });
    const st = statusOf(a, today);
    const totS = GRADES.map((_, i) => sum(schools.map(s => s.s[i])));
    const totB = GRADES.map((_, i) => sum(schools.map(s => s.b[i])));
    const missing = new Set(receipt ? receipt.missing_codes : []);

    $app.innerHTML = `
      <a href="#/" class="back">← กลับหน้ารวม</a>
      <div class="area-head"><div>
        <h1>${esc(area.name)}</h1>
        <div class="muted">${esc(area.type)} · ${esc(area.address || '')}${area.phone ? ' · โทร. ' + esc(area.phone) : ''}</div></div>
        <div class="row" style="margin-top:28px"><button class="btn gold" id="pdf">⬇ ${receipt ? 'ดาวน์โหลดใบตรวจรับ PDF' : 'ดาวน์โหลดใบรายการ PDF'}</button></div>
      </div>

      <div class="card" style="margin-top:16px">
        <div class="row">${badge(st)}<span class="muted">${statusDetail(a, today)}</span></div>
        <div class="facts">
          <div><span>กำหนดส่งมอบภายใน</span><b>${thDate(area.due_date)}</b></div>
          <div><span>จำนวนโรงเรียน</span><b>${n(schools.length)}</b></div>
          <div><span>จำนวนนักเรียน</span><b>${n(sum(totS))} คน</b></div>
          <div><span>จำนวนสมุดใบงาน</span><b>${n(sum(totB))} เล่ม</b></div>
        </div>
        <div class="table-wrap" style="margin-top:16px"><table class="data grade-table">
          <thead><tr><th>รายการ</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวม</th></tr></thead>
          <tbody><tr><td>นักเรียน (คน)</td>${totS.map(v => `<td class="num">${n(v)}</td>`).join('')}<td class="num"><b>${n(sum(totS))}</b></td></tr>
          <tr><td>สมุดใบงาน (เล่ม)</td>${totB.map(v => `<td class="num">${n(v)}</td>`).join('')}<td class="num"><b>${n(sum(totB))}</b></td></tr></tbody>
        </table></div>
      </div>

      ${receipt && !view.editing ? `
      <div class="card receipt-box ${receipt.timing === 'ล่าช้า' ? 'late' : ''}">
        <div class="row"><h2 style="margin:0">ผลการตรวจรับ</h2><span class="spacer"></span>
          <button class="btn ghost" id="edit">แก้ไข / บันทึกใหม่</button></div>
        <dl class="kv" style="margin-top:12px">
          <dt>วันที่รับ</dt><dd>${thDate(receipt.receive_date)}</dd>
          <dt>การส่งมอบ</dt><dd>${esc(receipt.timing)}${receipt.timing === 'ล่าช้า' ? ` (ช้ากว่ากำหนด ${daysBetween(receipt.due_date || area.due_date, receipt.receive_date)} วัน)` : ''}</dd>
          <dt>ผู้ตรวจรับ</dt><dd>${esc(receipt.receiver_name)}</dd>
          <dt>ตำแหน่ง</dt><dd>${esc(receipt.position)}</dd>
          <dt>โทรศัพท์</dt><dd>${esc(receipt.phone)}</dd>
          <dt>ผลการตรวจนับ</dt><dd>${esc(receipt.complete)}${receipt.missing_codes.length ? ` — ไม่ครบ ${receipt.missing_codes.length} โรงเรียน (แถบสีแดงในตาราง)` : ''}</dd>
          <dt>หมายเหตุ</dt><dd>${esc(receipt.note || '–')}</dd>
          <dt>บันทึกในระบบ</dt><dd class="muted" style="font-weight:400">${thDateTime(receipt.submitted_at)} · เลขอ้างอิง ${esc(receipt.receipt_id)}</dd>
        </dl>
      </div>` : ''}

      ${view.editing ? formHtml(d) : ''}

      <div class="card">
        <div class="row" style="margin-bottom:10px"><h2 style="margin:0">โรงเรียนในสังกัดที่ได้รับสมุดใบงาน</h2><span class="spacer"></span>
          <input type="search" id="sq" class="filters" placeholder="ค้นหาโรงเรียน / อำเภอ" value="${esc(view.filter)}"
            style="font:inherit;padding:7px 10px;border:1px solid #cdd3df;border-radius:8px" aria-label="ค้นหาโรงเรียน"></div>
        ${view.editing ? '<p class="muted small" style="margin:0 0 10px">ติ๊ก ✓ โรงเรียนที่ตรวจนับแล้วได้รับครบ — เอาเครื่องหมายออกสำหรับโรงเรียนที่ได้รับไม่ครบ</p>' : ''}
        <div class="table-wrap"><table class="data" id="schools">
          <thead><tr>${view.editing ? '<th><input type="checkbox" class="chk" id="chk-all" checked aria-label="เลือกทั้งหมด"></th>' : ''}
            <th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ / จังหวัด</th>${GRADES.map(g => `<th class="num">${g}</th>`).join('')}<th class="num">รวมเล่ม</th>
            ${!view.editing && receipt ? '<th>ตรวจรับ</th>' : ''}</tr></thead>
          <tbody>${schools.map((s, i) => `
            <tr data-code="${esc(s.code)}" data-q="${esc((s.name + ' ' + s.amphoe + ' ' + s.province + ' ' + s.code).toLowerCase())}" class="${!view.editing && missing.has(s.code) ? 'missing' : ''}">
              ${view.editing ? `<td><input type="checkbox" class="chk sc" value="${esc(s.code)}" ${missing.has(s.code) ? '' : 'checked'} aria-label="ตรวจรับครบ ${esc(s.name)}"></td>` : ''}
              <td>${i + 1}</td><td>${esc(s.code)}</td><td>${esc(s.name)}<span class="sub">${esc(s.group || '')}</span></td>
              <td>${esc(s.amphoe)}<span class="sub">${esc(s.province)}</span></td>
              ${s.b.map((v, k) => `<td class="num">${n(v)}<span class="sub">${n(s.s[k])} คน</span></td>`).join('')}
              <td class="num"><b>${n(sum(s.b))}</b><span class="sub">${n(sum(s.s))} คน</span></td>
              ${!view.editing && receipt ? `<td>${missing.has(s.code) ? '<span class="badge st-overdue">ไม่ครบ</span>' : '<span class="badge st-ontime">ครบ</span>'}</td>` : ''}
            </tr>`).join('')}</tbody>
          <tfoot><tr>${view.editing ? '<td></td>' : ''}<td colspan="4">รวม ${n(schools.length)} โรงเรียน</td>
            ${totB.map(v => `<td class="num">${n(v)}</td>`).join('')}<td class="num">${n(sum(totB))}</td>${!view.editing && receipt ? '<td></td>' : ''}</tr></tfoot>
        </table></div>
      </div>

      ${history.length ? `<div class="card"><h2>ประวัติการบันทึก</h2><ul class="history">
        ${history.map(h => `<li>${thDateTime(h.submitted_at)} — ${esc(h.receiver_name)} (${esc(h.position)}) รับวันที่ ${thDate(h.receive_date)} · ${esc(h.timing)} · ${esc(h.complete)}
          ${h.active ? '<span class="badge st-ontime">ใช้งานอยู่</span>' : '<span class="badge st-pending">ถูกแทนที่/ยกเลิก</span>'}</li>`).join('')}
        </ul>${receipt ? `<details style="margin-top:8px"><summary class="muted small" style="cursor:pointer">ยกเลิกการบันทึกรับ (สำหรับผู้ดูแลระบบ)</summary>
          <div class="row" style="margin-top:8px">${Api.isDemo ? '' : '<input type="password" id="admin-key" placeholder="รหัสผู้ดูแล" style="font:inherit;padding:7px 10px;border:1px solid #cdd3df;border-radius:8px">'}
          <button class="btn danger" id="cancel-rec">ยกเลิกการบันทึกรับ</button></div></details>` : ''}</div>` : ''}`;

    // events
    $app.querySelector('#pdf').onclick = async e => {
      const btn = e.currentTarget, label = btn.textContent;
      btn.disabled = true; btn.textContent = 'กำลังสร้าง PDF…';
      try { await Pdf.receiptDoc(d); } catch (err) { toast(err.message); }
      btn.disabled = false; btn.textContent = label;
    };
    const edit = $app.querySelector('#edit');
    if (edit) edit.onclick = () => { view.editing = true; drawArea(view); document.getElementById('receive-form').scrollIntoView({ behavior: 'smooth' }); };
    const sq = $app.querySelector('#sq');
    const applyFilter = () => {
      const q = sq.value.trim().toLowerCase();
      view.filter = sq.value;
      $app.querySelectorAll('#schools tbody tr').forEach(tr => { tr.hidden = q && !tr.dataset.q.includes(q); });
    };
    sq.oninput = applyFilter;
    if (view.filter) applyFilter();
    const cancelBtn = $app.querySelector('#cancel-rec');
    if (cancelBtn) cancelBtn.onclick = async () => {
      cancelBtn.disabled = true;
      try {
        const k = $app.querySelector('#admin-key');
        await Api.cancel({ areaId: area.area_id, adminKey: k ? k.value : '' });
        state.init = null;
        toast('ยกเลิกการบันทึกรับแล้ว');
        renderArea(area.area_id);
      } catch (err) { toast(err.message); cancelBtn.disabled = false; }
    };
    if (view.editing) bindForm(view);
  }

  function formHtml(d) {
    const { receipt, today, settings } = d;
    const r = receipt || {};
    return `
      <form class="card" id="receive-form" novalidate>
        <h2>บันทึกการตรวจรับสมุดใบงาน</h2>
        <p class="muted small" style="margin-top:-6px">สำหรับเจ้าหน้าที่สำนักงานเขตพื้นที่การศึกษา / หน่วยรับ — ตรวจนับรายโรงเรียนในตารางด้านล่าง แล้วกรอกข้อมูลผู้ตรวจรับ</p>
        <div class="form-grid">
          <div class="field"><label for="f-date">วันที่รับ *</label>
            <input type="date" id="f-date" required max="${today}" value="${esc(r.receive_date || today)}"></div>
          <div class="field"><label for="f-phone">เบอร์โทรศัพท์ *</label>
            <input type="tel" id="f-phone" required inputmode="tel" placeholder="0xx-xxx-xxxx" value="${esc(r.phone || '')}"></div>
          <div class="field"><label for="f-name">ชื่อ–นามสกุล ผู้ตรวจรับ *</label>
            <input type="text" id="f-name" required autocomplete="name" value="${esc(r.receiver_name || '')}"></div>
          <div class="field"><label for="f-pos">ตำแหน่ง *</label>
            <input type="text" id="f-pos" required placeholder="เช่น ศึกษานิเทศก์ / นักวิชาการพัสดุ" value="${esc(r.position || '')}"></div>
          ${settings.requirePin ? `<div class="field"><label for="f-pin">รหัสยืนยันของหน่วยงาน *</label>
            <input type="password" id="f-pin" required inputmode="numeric" autocomplete="off">
            <span class="hint">รหัส 6 หลักที่มูลนิธิฯ แจ้งให้แต่ละเขต</span></div>` : ''}
          <div class="field ${settings.requirePin ? '' : 'full'}"><label for="f-note">หมายเหตุ</label>
            <input type="text" id="f-note" maxlength="500" placeholder="เช่น กล่องชำรุด 2 กล่อง / ป.4 ขาด 6 เล่ม" value="${esc(r.note || '')}"></div>
        </div>
        <div class="preview" id="preview"></div>
        <div class="error" id="form-err" hidden></div>
        <div class="row" style="margin-top:16px">
          <button class="btn" type="submit" id="submit">ยืนยันการตรวจรับ</button>
          ${receipt ? '<button class="btn ghost" type="button" id="cancel-edit">ยกเลิกการแก้ไข</button>' : ''}
        </div>
      </form>`;
  }

  function bindForm(view) {
    const { d } = view;
    const f = document.getElementById('receive-form');
    const boxes = () => [...$app.querySelectorAll('input.sc')];
    const all = document.getElementById('chk-all');
    const preview = () => {
      const date = f.querySelector('#f-date').value;
      const miss = boxes().filter(b => !b.checked).length;
      const due = d.area.due_date;
      let timing = '–';
      if (date) timing = date <= due
        ? '<b style="color:var(--ok)">ตามกำหนด</b>'
        : `<b style="color:var(--late)">ล่าช้า</b> (ช้ากว่ากำหนด ${daysBetween(due, date)} วัน)`;
      document.getElementById('preview').innerHTML =
        `ระบบจะบันทึกว่า: การส่งมอบ ${timing} · กำหนด ${thDate(due)}<br>ผลการตรวจนับ: ` +
        (miss ? `<b style="color:var(--over)">ไม่ครบ ${miss} โรงเรียน</b>` : `<b style="color:var(--ok)">ครบทุกโรงเรียน (${boxes().length})</b>`);
      all.checked = miss === 0;
      all.indeterminate = miss > 0 && miss < boxes().length;
      boxes().forEach(b => b.closest('tr').classList.toggle('missing', !b.checked));
    };
    all.onchange = () => { boxes().forEach(b => { b.checked = all.checked; }); preview(); };
    boxes().forEach(b => { b.onchange = preview; });
    f.querySelector('#f-date').oninput = preview;
    preview();
    const ce = document.getElementById('cancel-edit');
    if (ce) ce.onclick = () => { view.editing = false; drawArea(view); };

    f.onsubmit = async e => {
      e.preventDefault();
      const err = document.getElementById('form-err');
      const v = id => (f.querySelector(id) || {}).value || '';
      const payload = {
        areaId: d.area.area_id,
        receiveDate: v('#f-date'),
        receiverName: v('#f-name').trim(),
        position: v('#f-pos').trim(),
        phone: v('#f-phone').trim(),
        pin: v('#f-pin').trim(),
        note: v('#f-note').trim(),
        missingCodes: boxes().filter(b => !b.checked).map(b => b.value)
      };
      const problems = [];
      if (!payload.receiveDate) problems.push('วันที่รับ');
      else if (payload.receiveDate > d.today) problems.push('วันที่รับต้องไม่เกินวันนี้');
      if (!payload.receiverName) problems.push('ชื่อ–นามสกุล');
      if (!payload.position) problems.push('ตำแหน่ง');
      if (!/^0\d{8,9}$/.test(payload.phone.replace(/[\s-]/g, ''))) problems.push('เบอร์โทรศัพท์ (ขึ้นต้นด้วย 0 จำนวน 9–10 หลัก)');
      if (d.settings.requirePin && !payload.pin) problems.push('รหัสยืนยันของหน่วยงาน');
      if (problems.length) { err.hidden = false; err.textContent = 'กรุณาตรวจสอบ: ' + problems.join(', '); return; }
      err.hidden = true;
      const btn = document.getElementById('submit');
      btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
      try {
        await Api.receive(payload);
        state.init = null;
        toast('บันทึกการตรวจรับเรียบร้อยแล้ว');
        await renderArea(d.area.area_id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (ex) {
        err.hidden = false; err.textContent = ex.message;
        btn.disabled = false; btn.textContent = 'ยืนยันการตรวจรับ';
      }
    };
  }

  /* ============================ ROUTER ============================ */
  async function route() {
    document.getElementById('demo-banner').hidden = !Api.isDemo;
    const m = location.hash.match(/^#\/area\/(.+)$/);
    try {
      if (m) {
        await renderArea(decodeURIComponent(m[1]));
      } else {
        $app.innerHTML = '<div class="loading">กำลังโหลดข้อมูล…</div>';
        await loadInit(false);
        renderDashboard();
      }
    } catch (err) { fail(err); }
  }
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  route();
})();
