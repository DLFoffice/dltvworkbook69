"""
สร้างไฟล์ SQL ข้อมูลตั้งต้นสำหรับ Supabase จาก seed/seed_data.xlsx
  supabase/02_seed_areas.sql
  supabase/03_seed_schools_NN.sql  (แบ่งไฟล์ละ 450 แถว (~100 KB) เพื่อวางใน SQL Editor ได้สะดวก)

ใช้งาน: python3 tools/build_supabase_seed.py
รันซ้ำได้: ข้อมูลเดิมจะถูกอัปเดต (ไม่ลบรหัสยืนยัน/การตรวจรับที่บันทึกไว้)
"""
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "supabase"
wb = openpyxl.load_workbook(ROOT / "seed" / "seed_data.xlsx", read_only=True)


def rows(name):
    it = wb[name].iter_rows(values_only=True)
    head = [str(h) for h in next(it)]
    return [dict(zip(head, r)) for r in it if r[0]]


def q(v):
    return "'" + ("" if v is None else str(v)).replace("'", "''") + "'"


def arr(r, prefix):
    return "'{" + ",".join(str(int(r[f"{prefix}ป.{i}"] or 0)) for i in range(1, 7)) + "}'"


G = "ป."
areas = rows("Areas")
lines = ["-- ข้อมูลหน่วยรับ (รันหลัง 01_schema.sql)",
         "insert into public.areas(area_id, sort_order, type, name, address, phone, school_count, s, b) values"]
vals = [f"({q(a['area_id'])}, {i + 1}, {q(a['type'])}, {q(a['name'])}, {q(a['address'])}, {q(a['phone'])}, "
        f"{int(a['school_count'])}, {arr(a, 'นร.')}, {arr(a, 'เล่ม ')})" for i, a in enumerate(areas)]
lines.append(",\n".join(vals))
lines.append("on conflict (area_id) do update set sort_order = excluded.sort_order, type = excluded.type, name = excluded.name,\n"
             "  address = excluded.address, phone = excluded.phone, school_count = excluded.school_count, s = excluded.s, b = excluded.b;")
(OUT / "02_seed_areas.sql").write_text("\n".join(lines) + "\n", "utf-8")

schools = rows("Schools")
order = {}
CH = 450
for part, start in enumerate(range(0, len(schools), CH), 1):
    chunk = schools[start:start + CH]
    vals = []
    for s in chunk:
        order[s["area_id"]] = order.get(s["area_id"], 0) + 1
        vals.append(f"({q(s['area_id'])}, {order[s['area_id']]}, {q(s['code'])}, {q(s['name'])}, {q(s['village'])}, "
                    f"{q(s['tambon'])}, {q(s['amphoe'])}, {q(s['province'])}, {q(s['group'])}, {arr(s, 'นร.')}, {arr(s, 'เล่ม ')})")
    sql = (f"-- ข้อมูลโรงเรียน ส่วนที่ {part} จาก {-(-len(schools) // CH)} (แถว {start + 1}–{start + len(chunk)})\n"
           "insert into public.schools(area_id, sort_order, code, name, village, tambon, amphoe, province, grp, s, b) values\n"
           + ",\n".join(vals) +
           "\non conflict (area_id, code) do update set sort_order = excluded.sort_order, name = excluded.name, village = excluded.village,\n"
           "  tambon = excluded.tambon, amphoe = excluded.amphoe, province = excluded.province, grp = excluded.grp, s = excluded.s, b = excluded.b;\n")
    (OUT / f"03_seed_schools_{part:02d}.sql").write_text(sql, "utf-8")
    print("part", part, len(chunk))
print("areas", len(areas), "schools", len(schools))
