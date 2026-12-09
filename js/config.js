/**
 * ตั้งค่าการเชื่อมต่อ (เลือกใช้อย่างใดอย่างหนึ่ง)
 *
 * 1) Supabase (แนะนำ): ใส่ SUPABASE_URL และ SUPABASE_KEY
 *    ดูได้ที่ Supabase Dashboard > Project Settings > API Keys
 *    SUPABASE_KEY ใช้ "Publishable key" (sb_publishable_...) หรือ anon key แบบเดิม
 *    คีย์นี้เปิดเผยในหน้าเว็บได้ เพราะตารางถูกปิดด้วย Row Level Security
 *
 * 2) Google Apps Script: ใส่ API_URL (ลงท้ายด้วย /exec) และเว้น SUPABASE_* ว่าง
 *
 * ถ้าเว้นว่างทั้งหมด หน้าเว็บจะทำงานในโหมดทดลองด้วย data/demo.json
 */
window.APP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_KEY: '',
  API_URL: 'https://script.google.com/macros/s/AKfycbxcyG1cc_AKLZXtZUBWhlnLa2jp0M6-axoRTl4xxzAIHkJODW0fD23-dO2wO1PscHsD/exec',
  DEMO_DUE_DATE: '2026-11-30'
};
