/* สร้างเอกสาร PDF (A4) ด้วย html2pdf: ประกอบหน้าทีละหน้า แล้วแปลงเป็น PDF */
(function () {
  const { esc, n, sum, fmtPhone, thDate, thDateTime, GRADES, GRADE_FULL, STATUS, statusOf, daysBetween, allocSets, shortage } = window.U;
  const dmy = v => thDate(v, { day: 'numeric', month: 'short', year: '2-digit' });
  const SUBTITLE = 'สมุดใบงาน ระดับประถมศึกษาปีที่ 1–6 ภาคเรียนที่ 2 ปีการศึกษา 2569';
  const COLORS = {
    ontime: 'background:#e4f5ea;color:#157f3b', late: 'background:#fdf0dc;color:#b45309',
    pending: 'background:#eef1f5;color:#475569', overdue: 'background:#fde8e6;color:#b42318'
  };
  const SHORT = { ontime: 'รับแล้ว ตามกำหนด', late: 'รับแล้ว ล่าช้า', pending: 'ยังไม่รับ', overdue: 'ยังไม่รับ เกินกำหนด' };
  const pill = (st, short) => `<span class="pdf-status" style="${COLORS[st]}">${short ? SHORT[st] : STATUS[st].label}</span>`;

  function bigHead(title, sub) {
    return `<div class="pdf-head">
      <img class="l1" src="assets/logo-dlf.png" alt=""><img class="l2" src="assets/logo-dltv.png" alt="">
      <div class="t"><b>${esc(title)}</b><span>${esc(sub)}</span></div></div>`;
  }
  const miniHead = (l, r) => `<div class="pdf-mini"><span>${esc(l)}</span><span>${esc(r)}</span></div>`;

  /** จัดหน้า: เติมแถวตารางลงหน้าจนเต็ม แล้วขึ้นหน้าใหม่ (หัวตารางซ้ำทุกหน้า) */
  function paginate(spec) {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    const pages = [];
    const newPage = (head, withTable) => {
      const p = document.createElement('div');
      p.className = 'pdf-page' + (spec.landscape ? ' landscape' : '');
      p.innerHTML = `<div class="pdf-content">${head}${withTable ? `<table class="pdf-t pdf-main" style="table-layout:fixed">${spec.colgroup || ''}<thead>${spec.thead}</thead><tbody></tbody></table>` : ''}</div>
        <div class="pdf-foot"><span>${esc(spec.footLeft || '')}</span><span class="pg"></span></div>`;
      stage.appendChild(p);
      pages.push(p);
      return p;
    };
    const over = p => { const c = p.querySelector('.pdf-content'); return c.scrollHeight > c.clientHeight + 1; };

    let p = newPage(spec.first, true);
    spec.rows.forEach(row => {
      let tb = p.querySelector('.pdf-main tbody');
      tb.insertAdjacentHTML('beforeend', row);
      if (over(p) && tb.rows.length > 1) {
        tb.lastElementChild.remove();
        p = newPage(spec.next, true);
        p.querySelector('.pdf-main tbody').insertAdjacentHTML('beforeend', row);
      }
    });
    if (spec.tail) {
      const box = document.createElement('div');
      box.innerHTML = spec.tail;
      p.querySelector('.pdf-content').appendChild(box);
      if (over(p)) {
        box.remove();
        p = newPage(spec.next, false);
        p.querySelector('.pdf-content').appendChild(box);
      }
    }
    pages.forEach((pg, i) => { pg.querySelector('.pg').textContent = `หน้า ${i + 1} / ${pages.length}`; });
    return pages;
  }

  async function waitAssets() {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const imgs = [...document.querySelectorAll('#pdf-stage img')];
    await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  }

  /** ลิงก์ในหน้า PDF: องค์ประกอบที่มี data-href จะกลายเป็นลิงก์กดได้ */
  function addLinks(pdf, page, pageNo, landscape) {
    const els = page.querySelectorAll('[data-href]');
    if (!els.length) return;
    const pr = page.getBoundingClientRect();
    const k = (landscape ? 297 : 210) / pr.width;
    pdf.setPage(pageNo);
    els.forEach(el => {
      const r = el.getBoundingClientRect();
      pdf.link((r.left - pr.left) * k, (r.top - pr.top) * k, r.width * k, r.height * k, { url: el.dataset.href });
    });
  }

  /**
   * สร้าง PDF จากเอกสารหลายชุด (เช่น ใบตรวจรับหลายหน่วย) รวมเป็นไฟล์เดียว
   * ประกอบและแปลงทีละชุด เพื่อไม่ให้หน่วยความจำของเบราว์เซอร์เต็ม
   */
  async function renderMany(specs, filename, opts) {
    if (!window.html2pdf) throw new Error('ไลบรารีสร้าง PDF ยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง');
    opts = opts || {};
    const landscape = !!specs[0].landscape;
    const opt = {
      margin: 0, filename, enableLinks: false,
      image: { type: 'jpeg', quality: opts.quality || 0.94 },
      html2canvas: { scale: opts.scale || 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: landscape ? 'landscape' : 'portrait', compress: true }
    };
    let w = null, pageNo = 0;
    try {
      for (let si = 0; si < specs.length; si++) {
        const pages = paginate(specs[si]);
        await waitAssets();
        pages.forEach(pg => {
          w = !w ? window.html2pdf().set(opt).from(pg).toPdf()
            : w.get('pdf').then(pdf => { pdf.addPage(); }).from(pg).toContainer().toCanvas().toPdf();
          const no = ++pageNo;
          w = w.get('pdf').then(pdf => addLinks(pdf, pg, no, landscape));
        });
        await w;
        if (opts.onProgress) opts.onProgress(si + 1, specs.length, pageNo);
      }
      await w.save();
    } finally {
      document.getElementById('pdf-stage').innerHTML = '';
    }
    return pageNo;
  }
  const render = (spec, filename, opts) => renderMany([spec], filename, opts);
  const areaUrl = id => location.href.split('#')[0] + '#/area/' + encodeURIComponent(id);

  const printedAt = () => 'พิมพ์จากระบบเมื่อ ' + thDateTime(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19));
  const safeName = s => String(s).replace(/[^฀-๿a-zA-Z0-9 ._-]+/g, '').replace(/\s+/g, '_');

  /* ---------------- ใบตรวจรับรายหน่วย ---------------- */
  async function receiptDoc(d) {
    await render(receiptSpec(d), `ใบตรวจรับ_${safeName(d.area.name)}.pdf`);
  }

  /** ใบตรวจรับหลายหน่วยรวมไฟล์เดียว (list = ผลจาก Api.area ของแต่ละหน่วย) */
  async function receiptsBundle(list, filename, onProgress) {
    const big = list.length > 20;
    return renderMany(list.map(receiptSpec), filename, { onProgress, scale: big ? 1.6 : 2, quality: big ? 0.85 : 0.92 });
  }

  function receiptSpec(d) {
    const { area, schools, receipt, today } = d;
    const st = statusOf(Object.assign({}, area, { receipt }), today);
    const missing = new Set(receipt ? receipt.missing_codes : []);
    const totS = GRADES.map((_, i) => sum(schools.map(s => s.s[i])));
    const totB = GRADES.map((_, i) => sum(schools.map(s => s.b[i])));
    const alloc = allocSets(area);
    const recv = receipt && receipt.received;
    const sh = recv ? shortage(alloc, recv) : null;
    const shortT = sh ? sum(sh.map(v => Math.max(v, 0))) : 0;

    const first = bigHead('ใบตรวจรับสมุดใบงาน DLTV', SUBTITLE) + `
      <div class="pdf-info">
        <div><span>หน่วยรับ:</span> <b class="lnk" data-href="${esc(areaUrl(area.area_id))}">${esc(area.name)}</b></div>
        <div><span>ประเภท:</span> ${esc(area.type)}</div>
        <div class="full"><span>ที่อยู่:</span> ${esc(area.address || '–')}${area.phone ? ` &nbsp; <span style="white-space:nowrap"><span>โทร.</span> ${esc(fmtPhone(area.phone))}</span>` : ''}</div>
        <div><span>จำนวนโรงเรียน:</span> <b>${n(schools.length)}</b> โรงเรียน</div>
        <div><span>กำหนดส่งมอบภายใน:</span> <b>${thDate(area.due_date)}</b></div>
        <div class="full"><span>สถานะ:</span> ${pill(st)}</div>
      </div>
      <div class="pdf-h">ผลการตรวจนับจำนวนชุดรายชั้น</div>
      <table class="pdf-t pdf-grade pdf-sets" style="table-layout:fixed"><colgroup><col style="width:13mm"><col><col style="width:31mm"><col style="width:24mm"><col style="width:31mm"><col style="width:27mm"></colgroup>
        <thead><tr><th>ลำดับ</th><th>ระดับชั้น</th><th>ได้รับจัดสรร / ชุด</th><th>จำนวนเล่ม</th><th>ได้รับจริง / ชุด</th><th>ขาด / ชุด</th></tr></thead>
        <tbody>${GRADES.map((g, i) => `<tr><td class="c">${i + 1}</td><td>${GRADE_FULL[i]}</td><td class="n">${n(alloc[i])} ชุด</td><td class="n">${n(totB[i])}</td>
          <td class="n">${recv ? n(recv[i]) + ' ชุด' : ''}</td><td class="c ${sh && sh[i] > 0 ? 'red' : ''}">${!sh ? '' : sh[i] > 0 ? n(sh[i]) + ' ชุด' : sh[i] < 0 ? 'เกิน ' + n(-sh[i]) : '–'}</td></tr>`).join('')}
          <tr class="tot"><td></td><td class="c">รวม</td><td class="n">${n(sum(alloc))} ชุด</td><td class="n">${n(sum(totB))}</td><td class="n">${recv ? n(sum(recv)) + ' ชุด' : ''}</td>
          <td class="c ${shortT ? 'red' : ''}">${!sh ? '' : shortT ? n(shortT) + ' ชุด' : '–'}</td></tr>
        </tbody></table>
      <div class="pdf-h">รายชื่อโรงเรียนและจำนวนชุดที่ได้รับจัดสรร</div>`;

    const colgroup = `<colgroup><col style="width:7.5mm"><col style="width:20.5mm"><col><col style="width:29mm">${GRADES.map(() => '<col style="width:10mm">').join('')}<col style="width:13mm"><col style="width:12.5mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>รหัส</th><th>โรงเรียน</th><th>อำเภอ / จังหวัด</th>${GRADES.map(g => `<th>${g}</th>`).join('')}<th>รวมชุด</th><th>ตรวจรับ</th></tr>`;
    const rows = schools.map((s, i) => {
      const miss = missing.has(s.code);
      const chk = receipt ? (miss ? 'ไม่ครบ' : 'ครบ') : '';
      return `<tr class="${miss ? 'miss' : ''}"><td class="c">${i + 1}</td><td class="c">${esc(s.code)}</td><td>${esc(s.name)}</td>
        <td>${esc(s.amphoe)} / ${esc(s.province)}</td>${s.s.map(v => `<td class="n">${n(v)}</td>`).join('')}
        <td class="n"><b>${n(sum(s.s))}</b></td><td class="c">${chk}</td></tr>`;
    });
    rows.push(`<tr class="tot"><td colspan="4" class="c">รวม ${n(schools.length)} โรงเรียน</td>${totS.map(v => `<td class="n">${n(v)}</td>`).join('')}<td class="n">${n(sum(totS))}</td><td></td></tr>`);

    const dots = '.......................................................';
    let tail;
    if (receipt) {
      const lateDays = receipt.timing === 'ล่าช้า' ? ` (ช้ากว่ากำหนด ${daysBetween(receipt.due_date || area.due_date, receipt.receive_date)} วัน)` : '';
      tail = `<div class="pdf-sign">
        <div class="box"><h4>บันทึกการตรวจรับ</h4>
          <div><span style="color:#555">วันที่รับ:</span> <b>${thDate(receipt.receive_date)}</b></div>
          <div><span style="color:#555">การส่งมอบ:</span> <b>${esc(receipt.timing)}</b>${lateDays}</div>
          <div><span style="color:#555">ผลการตรวจนับ:</span> <b>${esc(receipt.complete)}</b>${shortT ? ` · ขาด ${n(shortT)} ชุด` : ''}${receipt.missing_codes.length ? ` · ${receipt.missing_codes.length} โรงเรียนไม่ครบ` : ''}</div>
          <div><span style="color:#555">หมายเหตุ:</span> ${esc(receipt.note || '–')}</div>
          <div style="margin-top:2mm;font-size:9pt;color:#555">เลขอ้างอิง ${esc(receipt.receipt_id)} · ${receipt.edit_count ? 'แก้ไขล่าสุด' : 'บันทึกในระบบ'} ${thDateTime(receipt.submitted_at)}</div>
        </div>
        <div class="box"><h4>ผู้ตรวจรับ</h4>
          <div class="sig">ลงชื่อ ${dots}<br>( ${esc(receipt.receiver_name)} )<br>ตำแหน่ง ${esc(receipt.position)}<br>โทร. ${esc(fmtPhone(receipt.phone))}</div>
        </div></div>`;
    } else {
      tail = `<div class="pdf-sign">
        <div class="box"><h4>บันทึกการตรวจรับ</h4>
          <div style="line-height:2.1">วันที่รับ ${dots}<br>ผลการตรวจนับ &nbsp;☐ ครบ &nbsp; ☐ ไม่ครบ<br>หมายเหตุ ${dots}</div></div>
        <div class="box"><h4>ผู้ตรวจรับ</h4>
          <div class="sig">ลงชื่อ ${dots}<br>( ${dots} )<br>ตำแหน่ง ${dots}<br>โทร. ${dots}</div></div></div>`;
    }

    return {
      first, colgroup, thead, rows, tail,
      next: miniHead('ใบตรวจรับสมุดใบงาน DLTV · ' + area.name, '(ต่อ)'),
      footLeft: printedAt() + ' · ' + area.name
    };
  }

  /* ---------------- รายงานสรุปทุกหน่วย ---------------- */
  async function summaryDoc(d) {
    const { areas, today, filterLabel } = d;
    const title = d.title || 'รายงานสรุปสถานะการส่งมอบสมุดใบงาน DLTV';
    const c = { ontime: 0, late: 0, pending: 0, overdue: 0 };
    areas.forEach(a => c[statusOf(a, today)]++);
    const sets = sum(areas.map(a => sum(a.s)));
    const first = bigHead(title, SUBTITLE + (filterLabel ? ' · ' + filterLabel : '')) + `
      <div class="pdf-kpis">
        <div><span>หน่วยรับทั้งหมด</span><b>${n(areas.length)}</b> <span style="display:inline">· ${n(sets)} ชุด</span></div>
        <div><span>รับแล้ว ตามกำหนด</span><b style="color:#157f3b">${n(c.ontime)}</b></div>
        <div><span>รับแล้ว ล่าช้า</span><b style="color:#b45309">${n(c.late)}</b></div>
        <div><span>ยังไม่รับ (ยังไม่ถึงกำหนด)</span><b>${n(c.pending)}</b></div>
        <div><span>ยังไม่รับ (เกินกำหนด)</span><b style="color:#b42318">${n(c.overdue)}</b></div>
      </div>
      <div style="font-size:9.5pt;margin-bottom:2mm;color:#333">ข้อมูล ณ วันที่ ${thDate(today)} · คลิกชื่อหน่วยรับเพื่อเปิดดูรายละเอียดในระบบ</div>`;
    const colgroup = `<colgroup><col style="width:9mm"><col style="width:50mm"><col style="width:11mm"><col style="width:18mm"><col style="width:19mm"><col style="width:19mm"><col><col style="width:24mm"><col style="width:17mm"><col style="width:14mm"><col style="width:33mm"></colgroup>`;
    const thead = `<tr><th>ที่</th><th>หน่วยรับ</th><th>รร.</th><th>จัดสรร (ชุด)</th><th>กำหนดส่ง</th><th>วันที่รับ</th><th>ผู้ตรวจรับ / ตำแหน่ง</th><th>โทรศัพท์</th><th>ได้รับจริง</th><th>ขาด</th><th>สถานะ</th></tr>`;
    const rows = areas.map((a, i) => {
      const st = statusOf(a, today), r = a.receipt;
      const al = allocSets(a);
      const sh = r && r.received ? shortage(al, r.received) : null;
      const shortT = sh ? sum(sh.map(v => Math.max(v, 0))) : (r && r.short_total) || 0;
      return `<tr><td class="c">${i + 1}</td><td><span class="lnk" data-href="${esc(areaUrl(a.area_id))}">${esc(a.name)}</span></td><td class="n">${n(a.school_count)}</td><td class="n">${n(sum(al))}</td>
        <td class="c">${dmy(a.due_date)}</td><td class="c">${r ? dmy(r.receive_date) : '–'}</td>
        <td>${r && r.receiver_name ? esc(r.receiver_name) + ' / ' + esc(r.position) : ''}</td><td class="c">${r && r.phone ? esc(fmtPhone(r.phone)) : ''}</td>
        <td class="n">${r && r.received ? n(sum(r.received)) : ''}</td><td class="c ${shortT ? 'red' : ''}">${r ? (shortT ? n(shortT) : '–') : ''}</td><td class="c">${pill(st, true)}</td></tr>`;
    });
    await render({
      landscape: true, first, colgroup, thead, rows,
      next: miniHead(title, '(ต่อ)'),
      footLeft: printedAt()
    }, d.filename || `รายงานสรุปการส่งมอบใบงาน_${today}.pdf`);
  }

  window.Pdf = { receiptDoc, receiptsBundle, summaryDoc };
})();
