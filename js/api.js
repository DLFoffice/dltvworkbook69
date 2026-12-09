/* ชั้นติดต่อข้อมูล: เรียก Google Apps Script หรือจำลองด้วย demo.json */
(function () {
  const cfg = window.APP_CONFIG || {};
  const API = (cfg.API_URL || '').trim();
  const DEMO = !API;
  const { todayYmd, nowIso, allocSets, shortage, sum } = window.U;

  /* ---------------- GAS ---------------- */
  async function gasGet(params) {
    const res = await fetch(API + '?' + new URLSearchParams(params).toString(), { redirect: 'follow' });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
    return data;
  }
  async function gasPost(body) {
    // text/plain เพื่อไม่ให้เกิด CORS preflight กับ Apps Script
    const res = await fetch(API, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body), redirect: 'follow'
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'ดำเนินการไม่สำเร็จ');
    return data;
  }

  /* ---------------- DEMO ---------------- */
  let demoData = null;
  const LS_KEY = 'dltv-demo-receipts-v2';
  const DEMO_ADMIN = 'ADmin';
  async function demoLoad() {
    if (!demoData) demoData = await (await fetch('data/demo.json')).json();
    return demoData;
  }
  const demoReceipts = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (_) { return []; } };
  const demoSave = list => { try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (_) {} };
  const demoSettings = () => ({
    title: 'ระบบติดตามการส่งมอบสมุดใบงาน DLTV',
    term: 'ภาคเรียนที่ 2 ปีการศึกษา 2569',
    dueDate: cfg.DEMO_DUE_DATE || '2026-11-30',
    requirePin: false
  });
  const demoArea = a => Object.assign({}, a, { due_date: demoSettings().dueDate });
  const publicReceipt = r => r && {
    receive_date: r.receive_date, timing: r.timing, complete: r.complete,
    short_total: r.short_total, submitted_at: r.submitted_at, due_date: r.due_date
  };

  const Demo = {
    async init() {
      const d = await demoLoad();
      const rs = demoReceipts().filter(r => r.active);
      return {
        settings: demoSettings(), today: todayYmd(),
        areas: d.areas.map(a => Object.assign(demoArea(a), { receipt: publicReceipt(rs.find(r => r.area_id === a.area_id)) || null }))
      };
    },
    async area(id) {
      const d = await demoLoad();
      const a = d.areas.find(x => x.area_id === id);
      if (!a) throw new Error('ไม่พบหน่วยรับรหัส ' + id);
      const history = demoReceipts().filter(r => r.area_id === id).sort((x, y) => y.submitted_at.localeCompare(x.submitted_at));
      return {
        settings: demoSettings(), today: todayYmd(), area: demoArea(a),
        schools: d.schools.filter(s => s.area_id === id),
        receipt: history.find(h => h.active) || null, history
      };
    },
    async receive(b) {
      const d = await demoLoad();
      const a = demoArea(d.areas.find(x => x.area_id === b.areaId));
      if (b.receiveDate > todayYmd()) throw new Error('วันที่รับต้องไม่เกินวันนี้');
      const sh = shortage(allocSets(a), b.received);
      const shortTotal = sh ? sum(sh.map(v => Math.max(v, 0))) : 0;
      const list = demoReceipts();
      list.forEach(r => { if (r.area_id === a.area_id) r.active = false; });
      const rec = {
        receipt_id: Math.random().toString(16).slice(2, 10).toUpperCase(),
        area_id: a.area_id, area_name: a.name, submitted_at: nowIso(),
        receive_date: b.receiveDate, receiver_name: b.receiverName, position: b.position, phone: b.phone,
        received: b.received.map(Number), short_total: shortTotal,
        complete: shortTotal > 0 || b.missingCodes.length ? 'ไม่ครบ' : 'ครบ',
        missing_codes: b.missingCodes, note: b.note || '',
        due_date: a.due_date, timing: b.receiveDate <= a.due_date ? 'ตามกำหนด' : 'ล่าช้า', active: true
      };
      list.push(rec);
      demoSave(list);
      return { receipt: rec };
    },
    async admin(key) {
      if (key !== DEMO_ADMIN) throw new Error('รหัสผ่านผู้ดูแลไม่ถูกต้อง');
      const d = await demoLoad();
      const rs = demoReceipts().filter(r => r.active);
      return {
        settings: demoSettings(), today: todayYmd(),
        areas: d.areas.map(a => Object.assign(demoArea(a), { pin: '', receipt: rs.find(r => r.area_id === a.area_id) || null }))
      };
    },
    async cancel(b) {
      if (b.adminKey !== DEMO_ADMIN) throw new Error('รหัสผ่านผู้ดูแลไม่ถูกต้อง');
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
    admin: key => gasPost({ action: 'admin', adminKey: key }),
    cancel: body => gasPost(Object.assign({ action: 'cancel' }, body))
  };

  window.Api = Object.assign({ isDemo: DEMO }, DEMO ? Demo : Live);
})();
