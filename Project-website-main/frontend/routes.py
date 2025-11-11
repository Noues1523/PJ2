import sqlite3
from flask import Blueprint, render_template, current_app, jsonify, request
import json

front_bp = Blueprint(
    "frontend",
    __name__,
    template_folder="templates",
    static_folder="public"
)

# ===============================
# หน้าแรก: แสดง "หมวดใหญ่" (lessons ที่เป็นหมวด)
# ===============================
@front_bp.route("/")
def index():
    db_path = current_app.config["ADMIN_DB_PATH"]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    lessons = conn.execute("""
        SELECT id, title, slug, summary, cover_image
        FROM lessons
        WHERE status='published'
        ORDER BY id DESC
    """).fetchall()

    conn.close()
    return render_template("maincontent.html", lessons=lessons)


# ===============================
# mainmenu/<slug>: แสดง "บทเรียนย่อย" ของหมวดนั้น
# ===============================
@front_bp.route("/mainmenu/<slug>")
def mainmenu(slug):
    db_path = current_app.config["ADMIN_DB_PATH"]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    # ✅ ดึงหัวข้อหลัก
    parent = conn.execute("""
        SELECT id, title, slug, summary, cover_image
        FROM lessons
        WHERE slug=? AND status='published'
        LIMIT 1
    """, (slug,)).fetchone()

    if not parent:
        conn.close()
        return render_template("404.html"), 404

    # ✅ ดึง sublesson พร้อม quiz ที่ผูกไว้ (ถ้ามี)
    sub_lessons = conn.execute("""
        SELECT s.id, s.title, s.description AS summary, s.image_url AS cover_image,
               (SELECT slug FROM quizzes q WHERE q.sub_lesson_id = s.id AND q.status='published' LIMIT 1) AS quiz_slug
        FROM sub_lessons s
        WHERE s.parent_slug=? AND s.status='published'
        ORDER BY s.id DESC
    """, (slug,)).fetchall()

    conn.close()
    return render_template("mainmenu.html", parent=parent, lessons=sub_lessons)


# ===============================
# lesson/<sub_id>: แสดงเนื้อหาย่อย (พร้อมเช็ค quiz)
# ===============================
@front_bp.route("/lesson/<int:sub_id>")
def lesson(sub_id):
    db_path = current_app.config["ADMIN_DB_PATH"]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    item = conn.execute("""
        SELECT s.id, s.title, s.content, s.description, s.image_url,
               l.title AS parent_title, l.slug AS parent_slug,
               (SELECT slug FROM quizzes q WHERE q.sub_lesson_id = s.id AND q.status='published' LIMIT 1) AS quiz_slug
        FROM sub_lessons s
        LEFT JOIN lessons l ON s.parent_slug = l.slug
        WHERE s.id=? AND s.status='published'
        LIMIT 1
    """, (sub_id,)).fetchone()

    conn.close()

    if not item:
        return render_template("404.html"), 404

    return render_template("lesson.html", lesson=item)


# ===============================
# Public Quiz page & APIs
# ===============================
@front_bp.route("/quiz/<slug>")
def quiz_page(slug):
    """แสดงหน้า quiz"""
    db_path = current_app.config["ADMIN_DB_PATH"]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    quiz = cur.execute("""
        SELECT id, title, slug, description
        FROM quizzes
        WHERE slug=? AND status='published'
        LIMIT 1
    """, (slug,)).fetchone()

    conn.close()

    if not quiz:
        return render_template("404.html"), 404

    return render_template("quiz.html", quiz=dict(quiz))


@front_bp.route("/api/public/quiz/<slug>", methods=["GET"])
def public_quiz(slug):
    """โหลดคำถาม quiz ตาม slug"""
    db_path = current_app.config["ADMIN_DB_PATH"]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    quiz = cur.execute("""
        SELECT id, title, slug, description
        FROM quizzes
        WHERE slug=? AND status='published'
        LIMIT 1
    """, (slug,)).fetchone()

    if not quiz:
        conn.close()
        return jsonify({"ok": False, "error": "not_found"}), 404

    qs = cur.execute("""
        SELECT id, qtype, question, choices, points, order_no
        FROM quiz_questions
        WHERE quiz_id=?
        ORDER BY order_no ASC, id ASC
    """, (quiz["id"],)).fetchall()

    conn.close()

    out = dict(quiz)
    out["settings"] = {}
    out["questions"] = []
    for r in qs:
        item = dict(r)
        if item.get("choices"):
            try:
                item["choices"] = json.loads(item["choices"])
            except Exception:
                pass
        out["questions"].append(item)

    return jsonify(out)


@front_bp.route("/api/public/quiz/<slug>/submit", methods=["POST"])
def public_quiz_submit(slug):
    """ตรวจคะแนน quiz — ไม่บันทึกลงฐานข้อมูล"""
    data = request.get_json(silent=True) or {}
    answers = data.get("answers") or {}

    db_path = current_app.config["ADMIN_DB_PATH"]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    quiz = cur.execute("SELECT id FROM quizzes WHERE slug=? AND status='published' LIMIT 1", (slug,)).fetchone()
    if not quiz:
        conn.close()
        return jsonify({"ok": False, "error": "not_found"}), 404

    qs = cur.execute("""
        SELECT id, qtype, choices, answer_key, points
        FROM quiz_questions
        WHERE quiz_id=? ORDER BY order_no ASC
    """, (quiz["id"],)).fetchall()

    total = 0.0
    max_total = 0.0

    for r in qs:
        max_total += float(r["points"] or 1)
        qid = str(r["id"])
        user = answers.get(qid)

        # 🧩 ดึงคำตอบจากผู้ใช้
        if isinstance(user, dict):
            user_val = user.get("selected") or user.get("text")
        else:
            user_val = user

        # 🧩 แปลงคำตอบที่ถูกจากฐานข้อมูล
        try:
            correct = json.loads(r["answer_key"]) if r["answer_key"] else None
        except Exception:
            correct = r["answer_key"]

        print(f"[DEBUG] QID={qid} | user_val={user_val} | correct={correct}")

        # ✅ ตรวจสอบ MCQ / TrueFalse
        if r["qtype"] in ("mcq", "truefalse"):
            try:
                user_val_int = int(user_val)
            except Exception:
                user_val_int = str(user_val).strip().lower()

            # 🔹 ถ้าคำตอบถูกเป็น list เช่น [0]
            if isinstance(correct, list):
                # แปลงค่าถูกให้เป็น int ทั้งหมด (หรือ string ถ้าไม่ใช่ตัวเลข)
                correct_normalized = [int(c) if str(c).isdigit() else str(c).strip().lower() for c in correct]
                if user_val_int in correct_normalized:
                    total += float(r["points"] or 1)

            # 🔹 ถ้าคำตอบถูกเป็นค่าเดียว เช่น "1"
            else:
                correct_str = str(correct).strip().lower()
                if str(user_val_int).strip().lower() == correct_str:
                    total += float(r["points"] or 1)

        # ✅ ตรวจแบบ text
        elif r["qtype"] == "text":
            if r["answer_key"] and str(user_val).strip().lower() == str(r["answer_key"]).strip().lower():
                total += float(r["points"] or 1)

    conn.close()

    return jsonify({"ok": True, "score": total, "max_score": max_total})
