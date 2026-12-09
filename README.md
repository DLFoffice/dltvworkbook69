# ระบบติดตามการส่งมอบสมุดใบงาน DLTV (ภาคเรียนที่ 2/2569)

- **Frontend**: เว็บไฟล์ล้วน (HTML/CSS/JS) วางบน GitHub Pages
- **Backend**: เลือกได้ 2 แบบ
  - **Supabase (แนะนำ เร็วกว่ามาก)**: ฐานข้อมูล Postgres เรียกผ่านฟังก์ชัน RPC → ดูหัวข้อ "ติดตั้งแบบ Supabase"
  - Google Apps Script + Google Sheets → ดูหัวข้อ "ติดตั้งแบบ Google Apps Script"
  สลับระหว่างสองแบบได้ใน `js/config.js`

ข้อมูลตั้งต้นมาจากไฟล์ `01_รวมข้อมูลการจัดสรรใบงาน_2-69_แก้ไขตรวจสอบ_Final_v.3.xlsx`
มีหน่วยรับ 197 หน่วย ได้แก่ สพป. 180 เขต, กก.ตชด. 16 กองกำกับการ และ รร.วังไกลกังวลฯ
รวม 7,609 โรงเรียน และ 1,566,219 เล่ม ซึ่งตรงกับยอดในแผ่น "01 สรุปการจัดสรร"

## ความสามารถ
**หน้าตรวจรับ (สำหรับเขต / หน่วยรับ)**: `#/`
- ค้นหาหน่วยงานจากชื่อเขตหรือจังหวัด แล้วเข้าหน้าของหน่วยตน (ลิงก์ตรง `#/area/OBEC001`)
- ตรวจรับ 3 ขั้นตอน
  1. **ตรวจนับจำนวนชุดที่ได้รับจริงรายชั้น** ตามแบบฟอร์มกระดาษ: ระดับชั้น · ได้รับจัดสรร/ชุด · ได้รับจริง/ชุด · ขาด/ชุด
     (1 ชุด = นักเรียน 1 คน โดย ป.1–3 ชุดละ 5 เล่ม และ ป.4–6 ชุดละ 6 เล่ม)
  2. ระบุโรงเรียนที่ได้รับไม่ครบ (ไม่บังคับ)
  3. กรอกชื่อ ตำแหน่ง เบอร์โทร วันที่รับ (และรหัสยืนยัน 6 หลัก ถ้าเปิดใช้)
- แถบสรุปด้านล่างแสดงผลก่อนยืนยันว่า **ตามกำหนด / ล่าช้า (กี่วัน)** และ **ครบ / ขาดกี่ชุด**
- ดาวน์โหลด **ใบตรวจรับ PDF** ที่มีตารางรายชั้นแบบเดียวกับแบบฟอร์มกระดาษ รายชื่อโรงเรียน และช่องลงชื่อ

**หน้าผู้ดูแลระบบ (PM)**: `#/admin` รหัสผ่านเริ่มต้น `ADmin`
- ตัวเลขสรุป 5 สถานะ (คลิกการ์ดเพื่อกรองตาราง)
- วงแหวนความคืบหน้า และแถบความคืบหน้าแยกตาม 6 ภูมิภาค
- ยอดชุดรายชั้น เทียบยอดจัดสรรกับยอดที่นับได้จริง
- รายการ **ต้องติดตาม**: หน่วยที่ยังไม่รับและเกินกำหนด และหน่วยที่รับแล้วแต่ไม่ครบ พร้อมปุ่มโทรหาสำนักงาน
- ตารางทุกหน่วยรับ ค้นหาและกรองได้ตามประเภท ภูมิภาค และสถานะ เรียงลำดับได้ และแสดงรหัสยืนยันของแต่ละหน่วยได้
- ส่งออก **รายงาน PDF** และ **CSV** (เปิดด้วย Excel ได้) ตามตัวกรองที่เลือก และยกเลิกการบันทึกรับรายหน่วยได้

ข้อมูลผู้ตรวจรับ (ชื่อและเบอร์โทร) ทั้งหมดจะส่งไปยังหน้า Admin เท่านั้น ส่วนหน้าค้นหาสาธารณะแสดงแค่สถานะ
รหัสผ่าน Admin ตรวจที่ฝั่ง Apps Script ไม่ได้ฝังไว้ในหน้าเว็บ

## โครงสร้างไฟล์
```
index.html            หน้าเว็บหลัก
css/style.css
js/config.js          ← ใส่ URL ของ Apps Script ที่นี่
js/api.js  js/app.js (หน้าตรวจรับ)  js/admin.js (หน้า Admin)  js/pdf.js  js/util.js  js/router.js
assets/               โลโก้, ฟอนต์ Sarabun, html2pdf
data/demo.json        ข้อมูลสำหรับโหมดทดลอง (เมื่อยังไม่ใส่ API_URL)
supabase/*.sql        โครงสร้างฐานข้อมูลและข้อมูลตั้งต้นสำหรับ Supabase
gas/Code.gs           โค้ด Backend สำหรับ Apps Script
seed/seed_data.xlsx   ข้อมูลตั้งต้น (แผ่น Areas, Schools) สำหรับ Google Sheets
tools/build_seed.py   สคริปต์สร้าง seed จากไฟล์ Excel ต้นฉบับ
tools/build_supabase_seed.py  สร้างไฟล์ SQL ข้อมูลตั้งต้นจาก seed_data.xlsx
```

## ติดตั้งแบบ Supabase (แนะนำ)

### 1) สร้างฐานข้อมูล
1. สมัครหรือเข้าสู่ระบบ https://supabase.com แล้วกด **New project** (เลือก Region: Singapore จะใกล้ไทยที่สุด)
2. เมนู **SQL Editor** → New query แล้วรันไฟล์ในโฟลเดอร์ `supabase/` ตามลำดับ
   (เปิดไฟล์ คัดลอกทั้งหมด วาง แล้วกด **Run** ทีละไฟล์)
   1. `01_schema.sql` สร้างตาราง ความปลอดภัย และฟังก์ชัน
   2. `02_seed_areas.sql` นำเข้าหน่วยรับ 197 หน่วย
   3. `03_seed_schools_01.sql` ถึง `03_seed_schools_17.sql` นำเข้าโรงเรียน 7,609 แห่ง
      (แบ่งเป็นไฟล์ละประมาณ 100 KB เพราะ SQL Editor บันทึก query ขนาดใหญ่ไม่ได้ และจะขึ้นข้อความ
      "request entity too large") แนะนำให้เปิด New query ใหม่ทุกไฟล์
   ทุกไฟล์รันซ้ำได้ ข้อมูลไม่ซ้ำ และไม่ลบการตรวจรับที่บันทึกไว้
3. ตรวจสอบโดยรันคำสั่งนี้ ต้องได้ `197 | 7609`
   ```sql
   select (select count(*) from areas), (select count(*) from schools);
   ```

### 2) ตั้งค่า
แก้ค่าในตาราง `settings` ได้จาก **Table Editor** หรือใช้ SQL
```sql
update settings set value = '2026-11-30' where key = 'DUE_DATE';     -- วันครบกำหนดส่งมอบ (ค.ศ.)
update settings set value = 'ADmin'      where key = 'ADMIN_KEY';    -- รหัสผ่านหน้า Admin
update settings set value = 'TRUE'       where key = 'REQUIRE_PIN';  -- TRUE/FALSE
update areas set due_date = '2026-12-10' where area_id = 'OBEC050'; -- (ถ้ามี) กำหนดส่งเฉพาะหน่วย
```
ดูรหัสยืนยัน 6 หลักของแต่ละหน่วย (ระบบสุ่มให้ตอนนำเข้า) ได้ที่หน้า Admin → ติ๊ก "แสดงรหัสยืนยัน" หรือใช้ SQL
`select area_id, name, pin from areas order by sort_order;`

### 3) เชื่อมหน้าเว็บ
1. Supabase Dashboard → **Project Settings → API Keys** แล้วคัดลอก
   - **Project URL** (เช่น `https://abcd1234.supabase.co`)
   - **Publishable key** (`sb_publishable_...`) หรือ anon key แบบเดิม (`eyJ...`) ก็ได้
2. แก้ `js/config.js`
   ```js
   SUPABASE_URL: 'https://abcd1234.supabase.co',
   SUPABASE_KEY: 'sb_publishable_xxxxxxxx',
   ```
3. อัปโหลดขึ้น GitHub Pages ตามหัวข้อ "Frontend — GitHub Pages" ด้านล่าง

**อย่าใส่ secret key หรือ service_role key ในหน้าเว็บเด็ดขาด** ใช้เฉพาะ publishable key หรือ anon key

### ความปลอดภัยของแบบ Supabase
- ทุกตารางเปิด Row Level Security และไม่มีสิทธิ์ให้ผู้ใช้ทั่วไป ใครถือ publishable key ก็อ่านหรือแก้ตารางตรงๆ ไม่ได้
- หน้าเว็บเรียกได้เฉพาะ 5 ฟังก์ชัน: `get_init`, `get_area`, `submit_receipt`, `admin_overview`, `admin_cancel`
  รหัสยืนยันและรหัสผ่าน Admin ตรวจในฐานข้อมูล และถ้ารหัสผิดระบบจะหน่วงเวลาตอบกลับเพื่อชะลอการเดารหัส
- รหัสยืนยัน (pin) ไม่ได้อยู่ในไฟล์ใดใน repository เพราะระบบสุ่มขึ้นในฐานข้อมูล

### ข้อควรรู้เรื่องแพ็กเกจฟรี
- โปรเจกต์ฟรีจะถูกพัก (pause) ถ้าแทบไม่มีการใช้งานเป็นเวลา 1 สัปดาห์ แต่ข้อมูลไม่หาย กด **Resume project** ใน Dashboard ได้
- ช่วงที่เขตเข้ามาตรวจรับมีการใช้งานทุกวัน จึงไม่น่าถูกพัก ถ้าต้องการให้เปิดตลอดให้ใช้แพ็กเกจ Pro

### คำสั่ง SQL ที่ใช้บ่อย
```sql
-- หน่วยที่ยังไม่รับ
select a.area_id, a.name, a.phone from areas a
where not exists (select 1 from receipts r where r.area_id = a.area_id and r.active) order by a.sort_order;
-- ใบรับที่ใช้งานอยู่ทั้งหมด
select * from receipts where active order by submitted_at desc;
```

---

## ติดตั้งแบบ Google Apps Script

### 1) Backend — Google Sheets + Apps Script
1. อัปโหลด `seed/seed_data.xlsx` ขึ้น Google Drive แล้วเปิดด้วย Google Sheets
   (ไฟล์ → บันทึกเป็น Google ชีต) ต้องมีแผ่นงาน `Areas` และ `Schools`
2. ไปที่ ส่วนขยาย → Apps Script ลบโค้ดเดิมออก แล้ววางเนื้อหาของ `gas/Code.gs`
3. เลือกฟังก์ชัน `setup` แล้วกด **Run** (ครั้งแรกระบบจะขออนุญาต) ฟังก์ชันนี้จะ
   - สร้างแผ่นงาน `Settings` และ `Receipts`
   - เพิ่มคอลัมน์ `pin` ใน `Areas` พร้อมสุ่มรหัส 6 หลักให้ทุกหน่วย
   - ตั้งรหัสผ่าน Admin (`ADMIN_KEY`) เป็น `ADmin`
4. ตั้งค่าในแผ่น **Settings**
   - `DUE_DATE` = วันครบกำหนดส่งมอบ ในรูปแบบ ค.ศ. `yyyy-mm-dd` (ค่าเริ่มต้น `2026-11-30` เป็นค่าตัวอย่าง **โปรดแก้ให้ถูกต้อง**)
   - ถ้าบางหน่วยมีกำหนดต่างจากหน่วยอื่น ให้กรอกคอลัมน์ `due_date` ในแผ่น Areas เฉพาะหน่วยนั้น
   - `REQUIRE_PIN` = `TRUE` หรือ `FALSE`
   - `ADMIN_KEY` = รหัสผ่านหน้า Admin (ค่าเริ่มต้น `ADmin` ควรเปลี่ยนให้คาดเดายากขึ้นเมื่อใช้งานจริง)
5. กด Deploy → New deployment → ประเภท **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   แล้วคัดลอก URL ที่ลงท้ายด้วย `/exec`
6. (ถ้าใช้ PIN) รันฟังก์ชัน `exportPinList` จะได้แผ่นงาน `PinList` ไว้ส่งรหัสให้แต่ละเขต

> หลังแก้ `Code.gs` ทุกครั้ง ต้อง Deploy → Manage deployments → Edit → Version: **New version**
> URL เดิมจึงจะใช้โค้ดใหม่

### 2) Frontend — GitHub Pages
1. สร้าง repository แล้วอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้
2. แก้ `js/config.js` ใส่ URL ที่ได้จากขั้นตอน 1.5
   ```js
   API_URL: 'https://script.google.com/macros/s/XXXX/exec',
   ```
3. ไปที่ Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`
4. เปิด `https://<user>.github.io/<repo>/` ได้เลย
   ลิงก์รายเขตใช้รูปแบบ `.../#/area/OBEC001` ส่งให้แต่ละเขตได้โดยตรง

ถ้ายังไม่ใส่ `API_URL` เว็บจะทำงานใน **โหมดทดลอง** ด้วย `data/demo.json` และเก็บการบันทึกไว้ในเบราว์เซอร์เท่านั้น
เมื่อใช้งานจริงแล้วจะลบ `data/demo.json` ออกก็ได้

## อัปเดตโค้ด GAS (ทุกครั้งที่ได้ Code.gs ใหม่)
1. วาง `gas/Code.gs` ใหม่ทับของเดิม แล้วกด **บันทึก**
2. เลือกฟังก์ชัน `setup` แล้วกด **Run** ระบบจะทำสิ่งต่อไปนี้ให้เอง โดยไม่ลบข้อมูล
   - ตั้ง timezone ของไฟล์ชีตเป็น Asia/Bangkok
   - จัดแผ่น **Receipts** ใหม่ให้เหลือ **1 แถวต่อ 1 หน่วยรับ** (ข้อมูลล่าสุด)
   - ย้ายทุกแถวเดิมไปเก็บไว้ในแผ่น **ReceiptLog** เพื่อใช้ดูประวัติ
   - แก้ข้อมูลเดิมที่เวลาเพี้ยน และเติม 0 หน้าเบอร์โทรที่หายไป
3. Deploy → Manage deployments → Edit (ไอคอนดินสอ) → Version: **New version** → Deploy
4. อัปโหลดไฟล์หน้าเว็บชุดใหม่ขึ้น GitHub โดยคงค่า `API_URL` เดิมใน `js/config.js` ไว้
5. แนะนำเพิ่มเติม: Apps Script → ⚙ Project Settings → Time zone เลือก **(GMT+07:00) Bangkok**

## ข้อมูลที่บันทึก
- **Receipts**: ผลการตรวจรับล่าสุด หน่วยละ 1 แถว ถ้าเขตกดแก้ไขแล้วบันทึกใหม่ ระบบจะเขียนทับแถวเดิม ไม่เพิ่มแถวใหม่
  คอลัมน์: `receipt_id, area_id, area_name, submitted_at, receive_date, receiver_name, position, phone, complete,
  missing_codes, note, due_date, timing, recv_p1…recv_p6, short_total, first_submitted_at, edit_count`
  ทุกช่องเก็บเป็นข้อความ เวลาจึงเป็นเวลาไทยที่ถูกต้อง และเบอร์โทรมี 0 ข้างหน้าครบ
- **ReceiptLog**: ประวัติทุกครั้งที่มีการบันทึก แก้ไข หรือยกเลิก (คอลัมน์ `logged_at`, `action` + ข้อมูลทั้งหมด) ไว้ตรวจย้อนหลัง

## รหัสหน่วยรับ
- `OBEC001`–`OBEC180` = สพป. ตามลำดับในแผ่น "01 สรุปรายเขต สพฐ"
- `BPP11`–`BPP44` = กก.ตชด.11–44
- `WKK001` = รร.วังไกลกังวลฯ

## สร้างข้อมูลตั้งต้นใหม่ (เมื่อไฟล์ Excel เปลี่ยน)
```bash
pip install openpyxl
python3 tools/build_seed.py "ไฟล์ต้นฉบับ.xlsx"
python3 tools/build_supabase_seed.py      # ถ้าใช้ Supabase
```

## หมายเหตุ
- PDF สร้างในเบราว์เซอร์ด้วย html2pdf (ภาพความละเอียดสูง) ฟอนต์ Sarabun จึงแสดงภาษาไทยได้ถูกต้องทุกเครื่อง
- ถ้า repository เป็นแบบ public ข้อมูลใน `data/demo.json` (รายชื่อโรงเรียนและจำนวนนักเรียน) จะเปิดดูได้สาธารณะ
  ถ้าไม่ต้องการ ให้ลบไฟล์นี้ทิ้งหลังเชื่อมต่อ Apps Script แล้ว
- สำหรับ รร.วังไกลกังวลฯ ตัวเลข "นักเรียน" คือจำนวนผู้ใช้ใบงาน (นักเรียน + ครู) ตามคอลัมน์ในไฟล์ต้นฉบับ
