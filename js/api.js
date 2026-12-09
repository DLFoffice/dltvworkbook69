/* ชั้นติดต่อข้อมูล: เรียก Google Apps Script หรือจำลองด้วย demo.json */
(function () {
  const cfg = window.APP_CONFIG || {};
  const API = (cfg.API_URL || '').trim();
  const DEMO = !API;

  function todayYmd() {
    const d = new Date(Date.now() + 7 * 3600 * 1000); // เวลาไทย
    return d.toISOString().slice(0, 10);
  }

  /* ---------------- GAS ---------------- */
  async function gasGet(params) {
    const url = API + '?' + new URLSearchParams(params).toString();
    const res = await fetch(url, { redirect: 'follow' });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
    return data;
  }
  async function gasPost(body) {
    // ใช้ text/plain เพื่อไม่ให้เกิด CORS preflight กับ Apps Script
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
    return data;
  }

  /* ---------------- DEMO ---------------- */
  let demoData = null;
  const LS_KEY = 'dltv-demo-receipts-v1';
  async function demoLoad() {
    if (!demoData) {
      const res = await fetch('data/demo.json');
      demoData = await res.json();
    }
    return demoData;
  }
  function demoReceipts() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (_) { return []; }
  }
  function demoSave(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (_) {}
  }
  const demoSettings = () => ({
    title: 'ระบบติดตามการส่งมอบสมุดใบงาน DLTV ภาคเรียนที่ 2 ปีการศึกษา 2569',
    dueDate: cfg.DEMO_DUE_DATE || '2026-11-30',
    requirePin: false
  });
  function demoArea(a) {
    return Object.assign({}, a, { due_date: demoSettings().dueDate });
  }

  const Demo = {
    async init() {
      const d = await demoLoad();
      const rs = demoReceipts().filter(r => r.active);
      return {
        settings: demoSettings(),
        today: todayYmd(),
        areas: d.areas.map(a => Object.assign(demoArea(a), {
          receipt: rs.find(r => r.area_id === a.area_id) || null
        }))
      };
    },
    async area(id) {
      const d = await demoLoad();
      const a = d.areas.find(x => x.area_id === id);
      if (!a) throw new Error('ไม่พบหน่วยรับรหัส ' + id);
      const history = demoReceipts().filter(r => r.area_id === id)
        .sort((x, y) => y.submitted_at.localeCompare(x.submitted_at));
      return {
        settings: demoSettings(),
        today: todayYmd(),
        area: demoArea(a),
        schools: d.schools.filter(s => s.area_id === id),
        receipt: history.find(h => h.active) || null,
        history
      };
    },
    async receive(b) {
      const d = await demoLoad();
      const a = demoArea(d.areas.find(x => x.area_id === b.areaId));
      if (b.receiveDate > todayYmd()) throw new Error('วันที่รับต้องไม่เกินวันนี้');
      const list = demoReceipts();
      list.forEach(r => { if (r.area_id === a.area_id) r.active = false; });
      const rec = {
        receipt_id: Math.random().toString(16).slice(2, 10).toUpperCase(),
        area_id: a.area_id,
        area_name: a.name,
        submitted_at: new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 19),
        receive_date: b.receiveDate,
        receiver_name: b.receiverName.trim(),
        position: b.position.trim(),
        phone: b.phone.trim(),
        complete: b.missingCodes.length ? 'ไม่ครบ' : 'ครบ',
        missing_codes: b.missingCodes,
        note: (b.note || '').trim(),
        due_date: a.due_date,
        timing: b.receiveDate <= a.due_date ? 'ตามกำหนด' : 'ล่าช้า',
        active: true
      };
      list.push(rec);
      demoSave(list);
      return { receipt: rec };
    },
    async cancel(b) {
      const list = demoReceipts();
      list.forEach(r => { if (r.area_id === b.areaId) r.active = false; });
      demoSave(list);
      return {};
    }
  };

  const Live = {
    init: () => gasGet({ action: 'init' }),
    area: id => gasGet({ action: 'area', id }),
    receive: body => gasPost(Object.assign({ action: 'receive' }, body)),
    cancel: body => gasPost(Object.assign({ action: 'cancel' }, body))
  };

  window.Api = Object.assign({ isDemo: DEMO }, DEMO ? Demo : Live);
})();
