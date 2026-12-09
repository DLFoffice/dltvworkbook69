"""
แปลงไฟล์ Excel การจัดสรรใบงาน -> ข้อมูลตั้งต้นของระบบ
  - seed/seed_data.xlsx : แผ่นงาน Areas และ Schools สำหรับนำเข้า Google Sheets
  - data/demo.json      : ข้อมูลชุดเดียวกันสำหรับโหมดทดลองของหน้าเว็บ

ใช้งาน:  python3 tools/build_seed.py <ไฟล์ excel ต้นฉบับ>
"""
import json
import sys
from collections import OrderedDict
from pathlib import Path

import openpyxl
from openpyxl.styles import Font, PatternFill

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])

wb = openpyxl.load_workbook(SRC, read_only=True, data_only=True)


def phone(v):
    if v is None:
        return ""
    s = str(v).strip()
    if isinstance(v, (int, float)):
        s = str(int(v))
        if not s.startswith("0"):
            s = "0" + s
    return "" if s in ("-", "0") else s


def num(v):
    try:
        return int(v or 0)
    except (TypeError, ValueError):
        return 0


def txt(v):
    return "" if v is None else " ".join(str(v).split())


areas = OrderedDict()   # name -> dict
schools = []

# ---------------- สพฐ. ----------------
ws = wb["01 สรุปรายเขต สพฐ"]
for r in list(ws.iter_rows(values_only=True))[3:]:
    if isinstance(r[0], int) and r[3]:
        name = txt(r[3])
        areas[name] = {
            "area_id": f"OBEC{r[0]:03d}",
            "type": "สพฐ.",
            "name": name,
            "address": txt(r[1]),
            "phone": phone(r[2]),
            "ref_books": num(r[18]),
        }

ws = wb["01 รวมสพฐ<"]
for r in list(ws.iter_rows(values_only=True))[1:]:
    if not isinstance(r[0], int) or not r[1]:
        continue
    a = areas[txt(r[9])]
    schools.append({
        "area_id": a["area_id"],
        "code": str(r[1]),
        "name": txt(r[2]),
        "village": txt(r[3]),
        "tambon": txt(r[4]),
        "amphoe": txt(r[5]),
        "province": txt(r[6]),
        "group": txt(r[26]),
        "s": [num(r[10 + 2 * i]) for i in range(6)],
        "b": [num(r[11 + 2 * i]) for i in range(6)],
    })

# ---------------- ตชด. ----------------
ws = wb["02 สรุป ตชด."]
for r in list(ws.iter_rows(values_only=True))[3:]:
    if isinstance(r[0], int) and r[2]:
        name = txt(r[2])
        areas[name] = {
            "area_id": "BPP" + name.split(".")[-1],
            "type": "ตชด.",
            "name": name,
            "address": txt(r[1]),
            "phone": "",
            "ref_books": num(r[17]),
        }

ws = wb["02 ตชด"]
for r in list(ws.iter_rows(values_only=True))[2:]:
    if not isinstance(r[0], int) or not r[1]:
        continue
    a = areas[txt(r[7])]
    schools.append({
        "area_id": a["area_id"],
        "code": str(r[1]),
        "name": txt(r[2]),
        "village": txt(r[3]),
        "tambon": txt(r[4]),
        "amphoe": txt(r[5]),
        "province": txt(r[6]),
        "group": "รร.ตชด.",
        "s": [num(r[12 + 2 * i]) for i in range(6)],
        "b": [num(r[13 + 2 * i]) for i in range(6)],
    })

# ---------------- รร.วังไกลกังวลฯ ----------------
ws = wb["03 รร.วังฯ"]
rows = list(ws.iter_rows(values_only=True))
grade_rows = [r for r in rows if isinstance(r[0], str) and r[0].startswith("ป.")][:6]
areas["รร.วังไกลกังวลฯ"] = {
    "area_id": "WKK001",
    "type": "รร.วังไกลกังวลฯ",
    "name": "โรงเรียนวังไกลกังวล ในพระบรมราชูปถัมภ์",
    "address": "อ.หัวหิน จ.ประจวบคีรีขันธ์",
    "phone": "",
    "ref_books": 3956,
}
schools.append({
    "area_id": "WKK001",
    "code": "WKK001",
    "name": "วังไกลกังวล ในพระบรมราชูปถัมภ์ (ฝ่ายประถมศึกษา)",
    "village": "", "tambon": "หัวหิน", "amphoe": "หัวหิน", "province": "ประจวบคีรีขันธ์",
    "group": "รร.วังไกลกังวลฯ",
    # จำนวนผู้ใช้ใบงาน (นักเรียน + ครู) ตามคอลัมน์ "รวมครู 3 ชั้น" ของต้นฉบับ
    "s": [num(r[5]) for r in grade_rows],
    "b": [num(r[6]) for r in grade_rows],
})

# ---------------- รวมยอดรายหน่วย + ตรวจสอบกับยอดสรุปต้นฉบับ ----------------
by_id = {a["area_id"]: a for a in areas.values()}
for a in by_id.values():
    a.update(school_count=0, s=[0] * 6, b=[0] * 6)
for s in schools:
    a = by_id[s["area_id"]]
    a["school_count"] += 1
    a["s"] = [x + y for x, y in zip(a["s"], s["s"])]
    a["b"] = [x + y for x, y in zip(a["b"], s["b"])]

mismatch = [a["name"] for a in by_id.values() if sum(a["b"]) != a["ref_books"]]
tot_s = sum(sum(a["s"]) for a in by_id.values())
tot_b = sum(sum(a["b"]) for a in by_id.values())
print(f"หน่วยรับ {len(by_id)} | โรงเรียน {len(schools)} | นักเรียน {tot_s:,} | เล่ม {tot_b:,}")
print("ยอดเล่มไม่ตรงกับแผ่นสรุป:", mismatch or "ไม่มี")
assert len(schools) == 7609 and tot_b == 1566219, "ยอดรวมไม่ตรงกับแผ่น 01 สรุปการจัดสรร"

# ---------------- seed_data.xlsx ----------------
G = ["ป.1", "ป.2", "ป.3", "ป.4", "ป.5", "ป.6"]
out = openpyxl.Workbook()
hdr_font = Font(bold=True, color="FFFFFF")
hdr_fill = PatternFill("solid", fgColor="2B3A8C")

wa = out.active
wa.title = "Areas"
wa.append(["area_id", "type", "name", "address", "phone", "school_count"]
          + [f"นร.{g}" for g in G] + [f"เล่ม {g}" for g in G]
          + ["total_students", "total_books", "due_date"])
for a in by_id.values():
    wa.append([a["area_id"], a["type"], a["name"], a["address"], a["phone"], a["school_count"]]
              + a["s"] + a["b"] + [sum(a["s"]), sum(a["b"]), ""])

wsx = out.create_sheet("Schools")
wsx.append(["area_id", "code", "name", "village", "tambon", "amphoe", "province", "group"]
           + [f"นร.{g}" for g in G] + [f"เล่ม {g}" for g in G] + ["total_students", "total_books"])
for s in schools:
    wsx.append([s["area_id"], s["code"], s["name"], s["village"], s["tambon"], s["amphoe"],
                s["province"], s["group"]] + s["s"] + s["b"] + [sum(s["s"]), sum(s["b"])])

for sh in (wa, wsx):
    for c in sh[1]:
        c.font, c.fill = hdr_font, hdr_fill
    sh.freeze_panes = "A2"
    for col in ("A", "B", "C", "D", "E"):
        sh.column_dimensions[col].width = 14
    sh.column_dimensions["C"].width = 32
    # รหัสต้องเป็นข้อความ เพื่อไม่ให้ Google Sheets แปลงเป็นตัวเลข
    for row in sh.iter_rows(min_row=2, max_col=2):
        for c in row:
            c.number_format = "@"
wa.column_dimensions["D"].width = 50

(ROOT / "seed").mkdir(exist_ok=True)
out.save(ROOT / "seed" / "seed_data.xlsx")

# ---------------- demo.json (รูปแบบเดียวกับที่ GAS ส่งออก) ----------------
demo = {
    "areas": [{k: a[k] for k in ("area_id", "type", "name", "address", "phone", "school_count", "s", "b")}
              for a in by_id.values()],
    "schools": [{k: s[k] for k in ("area_id", "code", "name", "tambon", "amphoe", "province", "group", "s", "b")}
                for s in schools],
}
(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "data" / "demo.json").write_text(json.dumps(demo, ensure_ascii=False, separators=(",", ":")), "utf-8")
print("เขียนไฟล์ seed/seed_data.xlsx และ data/demo.json แล้ว")
