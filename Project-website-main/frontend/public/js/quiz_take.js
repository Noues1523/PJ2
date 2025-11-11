(async () => {
  const root = document.getElementById('quiz-root');
  const btnSubmit = document.getElementById('btn-submit');
  const slug = window.__QUIZ__?.slug;

  // ✅ ตรวจสอบ slug
  if (!slug) {
    root.innerHTML = `<div class="quiz-card error">❌ ไม่พบข้อมูลแบบทดสอบ</div>`;
    return;
  }

  // ✅ โหลดข้อมูลแบบทดสอบ
  root.innerHTML = `<div class="quiz-card">⏳ กำลังโหลดแบบทดสอบ...</div>`;
  let res;
  try {
    res = await fetch(`/api/public/quiz/${slug}`);
  } catch (err) {
    root.innerHTML = `<div class="quiz-card error">เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์</div>`;
    return;
  }

  if (!res.ok) {
    root.innerHTML = `<div class="quiz-card error">❌ ไม่พบแบบทดสอบ</div>`;
    return;
  }

  const quiz = await res.json();
  const answers = {}; // {question_id: {selected:[index], text:""}}

  // ✅ ฟังก์ชันสร้าง UI
  function render() {
    root.innerHTML = '';
    if (!quiz.questions || quiz.questions.length === 0) {
      root.innerHTML = `<div class="quiz-card">ไม่มีคำถามในแบบทดสอบนี้</div>`;
      return;
    }

    quiz.questions.forEach((q, i) => {
      const card = document.createElement('div');
      card.className = 'quiz-card';
      card.innerHTML = `
        <div class="quiz-head">
          <strong>คำถามที่ ${q.order_no || i + 1}</strong>
          <span class="muted">${(q.qtype || 'unknown').toUpperCase()} • ${q.points || 1} คะแนน</span>
        </div>
        <div class="q-text">${q.question || '(ไม่มีคำถาม)'}</div>
        <div class="q-area"></div>
      `;

      const area = card.querySelector('.q-area');

      // ✅ Multiple Choice (ใช้ index เป็นค่าคำตอบ)
      if (q.qtype === 'mcq') {
        const choices = Array.isArray(q.choices) ? q.choices : [];
        choices.forEach((ch, idx) => {
          const id = `q${q.id}_${idx}`;
          const row = document.createElement('label');
          row.className = 'choice';
          row.innerHTML = `
            <input type="radio" name="q${q.id}" id="${id}" value="${idx}">
            <span>${ch}</span>
          `;
          const input = row.querySelector('input');

          input.addEventListener('change', () => {
            answers[q.id] = { selected: [parseInt(idx, 10)] }; // ✅ ส่ง index เป็นตัวเลข
          });

          area.appendChild(row);
        });
      }

      // ✅ True/False (0 = ถูก, 1 = ผิด)
      else if (q.qtype === 'truefalse') {
        ['ถูก', 'ผิด'].forEach((ch, idx) => {
          const id = `q${q.id}_${idx}`;
          const row = document.createElement('label');
          row.className = 'choice';
          row.innerHTML = `
            <input type="radio" name="q${q.id}" id="${id}" value="${idx}">
            <span>${ch}</span>
          `;
          const input = row.querySelector('input');
          input.addEventListener('change', () => {
            answers[q.id] = { selected: [idx] }; // ✅ index ตรงกับ [0] หรือ [1]
          });
          area.appendChild(row);
        });
      }

      // ✅ คำถามปลายเปิด (text)
      else if (q.qtype === 'text') {
        const ta = document.createElement('textarea');
        ta.rows = 3;
        ta.placeholder = 'พิมพ์คำตอบของคุณที่นี่...';
        ta.addEventListener('input', () => {
          answers[q.id] = { text: ta.value.trim() };
        });
        area.appendChild(ta);
      }

      // ⚠️ กรณีประเภทไม่รู้จัก
      else {
        area.innerHTML = `<div class="muted">⚠️ ไม่รู้จักประเภทคำถาม: ${q.qtype}</div>`;
      }

      root.appendChild(card);
    });
  }

  render();

  // ✅ ฟังก์ชันส่งคำตอบ
  btnSubmit.addEventListener('click', async () => {
    btnSubmit.disabled = true;
    btnSubmit.textContent = '⏳ กำลังส่ง...';

    try {
      const r = await fetch(`/api/public/quiz/${slug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers })
      });

      const out = await r.json().catch(() => ({}));

      if (!r.ok || !out.ok) {
        alert('❌ ส่งคำตอบไม่สำเร็จ');
      } else {
        alert(`🎯 คุณได้คะแนน: ${out.score} / ${out.max_score}`);
      }

    } catch (err) {
      alert('⚠️ ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    }

    btnSubmit.disabled = false;
    btnSubmit.textContent = 'ส่งคำตอบ';
  });
})();
