document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("quizModal");
  const content = document.getElementById("quizContent");
  const title = document.getElementById("quizTitle");
  const closeBtn = document.getElementById("closeQuiz");
  const submitBtn = document.getElementById("submitQuiz");

  let currentSlug = null; // เก็บ slug ปัจจุบัน

  // ✅ เปิด popup เมื่อกดปุ่ม “เริ่มทำแบบทดสอบ”
  document.querySelectorAll(".start-quiz, .quiz-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const slug = btn.dataset.quizSlug || btn.dataset.quiz;
      currentSlug = slug;

      modal.style.display = "flex";
      title.textContent = "⏳ กำลังโหลดแบบทดสอบ...";
      content.innerHTML = "<p>Loading...</p>";

      const res = await fetch(`/api/public/quiz/${slug}`);
      const data = await res.json();

      if (!data.ok && data.error) {
        title.textContent = "❌ ไม่พบแบบทดสอบ";
        content.innerHTML = "";
        return;
      }

      title.textContent = data.title || "แบบทดสอบ";
      content.innerHTML = "";

      // ✅ แสดงคำถาม
      data.questions.forEach((q, i) => {
        const div = document.createElement("div");
        div.className = "quiz-question";
        div.dataset.qid = q.id;
        div.innerHTML = `<h4>${i + 1}. ${q.question}</h4>`;

        // 🔹 Multiple Choice (ใช้ index เป็น value)
        if (q.qtype === "mcq" && q.choices) {
          div.innerHTML += q.choices
            .map(
              (c, index) => `
                <label>
                  <input type="radio" name="q${q.id}" value="${index}">
                  ${c}
                </label><br>
              `
            )
            .join("");
        }
        // 🔹 True/False: ใช้ค่า 0 = ถูก, 1 = ผิด
        else if (q.qtype === "truefalse") {
          div.innerHTML += `
            <label><input type="radio" name="q${q.id}" value="0"> ถูก</label><br>
            <label><input type="radio" name="q${q.id}" value="1"> ผิด</label><br>
          `;
        }
        // 🔹 Text (คำตอบอิสระ)
        else {
          div.innerHTML += `<textarea name="q${q.id}" rows="2" placeholder="คำตอบของคุณ..."></textarea>`;
        }

        content.appendChild(div);
      });
    });
  });

  // ✅ ปิด popup
  closeBtn.addEventListener("click", () => (modal.style.display = "none"));

  // ✅ เมื่อคลิก “ส่งคำตอบ”
  submitBtn.addEventListener("click", async () => {
    if (!currentSlug) return;

    const answers = {};
    content.querySelectorAll(".quiz-question").forEach(div => {
      const qid = div.dataset.qid;
      const selected = div.querySelector("input[type='radio']:checked");
      const textarea = div.querySelector("textarea");

      if (selected) {
        answers[qid] = { selected: parseInt(selected.value, 10) }; // ✅ ส่ง index เป็นตัวเลข
      } else if (textarea && textarea.value.trim() !== "") {
        answers[qid] = { text: textarea.value.trim() };
      }
    });

    // ✅ ส่งคำตอบไป backend
    const res = await fetch(`/api/public/quiz/${currentSlug}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers })
    });

    const result = await res.json();
    if (!result.ok) {
      content.innerHTML = `<p>❌ เกิดข้อผิดพลาดในการตรวจคำตอบ</p>`;
      return;
    }

    const score = result.score ?? 0;
    const max = result.max_score ?? 0;

    // ✅ แสดงผลคะแนน
    content.innerHTML = `
      <div class="quiz-result">
        <h3>🎯 คุณได้คะแนน ${score} / ${max}</h3>
        <button id="closeAfterSubmit" class="success-btn">ปิด</button>
      </div>
    `;
    document.getElementById("closeAfterSubmit").onclick = () => {
      modal.style.display = "none";
    };
  });
});
