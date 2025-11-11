// ✅ Quiz Manager Script (inline editor version)
document.addEventListener("DOMContentLoaded", () => {
  console.log("✅ quiz.js active (inline editor)");

  // =============================
  // 🔹 Elements
  // =============================
  const list = document.getElementById("q-list");
  const btnCreate = document.getElementById("q-create");
  const editorPanel = document.getElementById("q-editor"); // inline form
  const btnSave = document.getElementById("qe-save");
  const btnCancel = document.getElementById("qe-cancel");
  const btnDelete = document.getElementById("qe-delete");
  const titleInput = document.getElementById("qe-title");
  const slugInput = document.getElementById("qe-slug");
  const descInput = document.getElementById("qe-desc");
  const statusSelect = document.getElementById("qe-status");

  // Question builder
  const qList = document.getElementById("qb-list");
  const btnAddMCQ = document.getElementById("qb-add-mcq");
  const btnAddTF = document.getElementById("qb-add-tf");
  const btnAddText = document.getElementById("qb-add-text");

  let currentQuizId = null;
  let questions = [];

  // =============================
  // 🧩 Show/Hide Editor
  // =============================
  function showEditor() {
    const editor = document.getElementById("q-editor");
    if (editor) {
      editor.style.display = "block";
      editor.scrollIntoView({ behavior: "smooth", block: "start" });
      console.log("🟢 Quiz editor visible");
    } else {
      console.warn("⚠️ q-editor not found in DOM!");
    }
  }

  function hideEditor() {
    const editor = document.getElementById("q-editor");
    if (editor) {
      editor.style.display = "none";
      console.log("🔵 Quiz editor hidden");
    }
  }



  // =============================
  // 🧩 Load Quiz List
  // =============================
  async function loadQuizList() {
    try {
      const res = await fetch("/admin/quizzes");
      const data = await res.json();
      list.innerHTML = "";
      (data.items || []).forEach((q) => {
        const div = document.createElement("div");
        div.className = "list-item";
        div.innerHTML = `
          <div class="list-title">${q.title}</div>
          <div class="list-meta muted">${q.status}</div>
        `;
        div.addEventListener("click", async () => {
          const res = await fetch(`/admin/quizzes/${q.id}`);
          const quiz = await res.json();
          if (!quiz) return;
          currentQuizId = quiz.id;
          titleInput.value = quiz.title || "";
          slugInput.value = quiz.slug || "";
          descInput.value = quiz.description || "";
          statusSelect.value = quiz.status || "draft";
          questions = Array.isArray(quiz.questions) ? quiz.questions : [];
          renderQuestions();
          showEditor();
        });
        list.appendChild(div);
      });
    } catch (err) {
      console.error("❌ loadQuizList error:", err);
    }
  }

  // =============================
  // 🧩 Question Renderer
  // =============================
  function renderQuestions() {
    qList.innerHTML = "";
    if (!questions.length) {
      qList.innerHTML = `<div class="muted">ยังไม่มีคำถาม</div>`;
      return;
    }

    questions.forEach((q, idx) => {
      const item = document.createElement("div");
      item.className = "qb-item";
      item.innerHTML = `
        <div class="qb-head">
          <strong>Q${idx + 1}. ${q.qtype.toUpperCase()}</strong>
          <button class="ghost-btn qb-del" data-i="${idx}">ลบ</button>
        </div>
        <textarea class="qb-text" data-i="${idx}" placeholder="พิมพ์คำถาม...">${q.question || ""}</textarea>
        <div class="qb-extra" id="qb-extra-${idx}"></div>
      `;
      qList.appendChild(item);

      const extra = item.querySelector(`#qb-extra-${idx}`);

      // --- MCQ ---
      if (q.qtype === "mcq") {
        const addChoiceBtn = document.createElement("button");
        addChoiceBtn.textContent = "+ เพิ่มตัวเลือก";
        addChoiceBtn.className = "secondary-btn";
        extra.appendChild(addChoiceBtn);

        const ul = document.createElement("div");
        ul.className = "choice-list";
        (q.choices || []).forEach((choice, ci) => {
          const row = document.createElement("div");
          row.className = "choice-row";
          const checked = (q.answer_key || []).includes(ci) ? "checked" : "";
          row.innerHTML = `
            <input type="checkbox" class="chk-correct" data-i="${idx}" data-ci="${ci}" ${checked}>
            <input type="text" class="choice-text" data-i="${idx}" data-ci="${ci}" value="${choice}">
            <button class="ghost-btn del-choice" data-i="${idx}" data-ci="${ci}">🗑</button>
          `;
          ul.appendChild(row);
        });
        extra.appendChild(ul);

        addChoiceBtn.addEventListener("click", () => {
          q.choices.push("ตัวเลือกใหม่");
          renderQuestions();
        });
      }

      // --- TRUE/FALSE ---
      if (q.qtype === "truefalse") {
        extra.innerHTML = `
          <label><input type="radio" name="tf-${idx}" value="true" ${
          (q.answer_key || [])[0] === 0 ? "checked" : ""
        }> ถูก</label>
          <label><input type="radio" name="tf-${idx}" value="false" ${
          (q.answer_key || [])[0] === 1 ? "checked" : ""
        }> ผิด</label>
        `;
      }

      // --- TEXT ---
      if (q.qtype === "text") {
        extra.innerHTML = `
          <label>คำตอบที่ถูกต้อง (ไม่บังคับ)</label>
          <input type="text" class="input txt-answer" data-i="${idx}" value="${q.answer_key || ""}" placeholder="ใส่คำตอบที่ถูกต้อง...">
        `;
      }
    });

    // --- Bind Events ---
    qList.querySelectorAll(".qb-del").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const i = parseInt(e.target.dataset.i);
        questions.splice(i, 1);
        renderQuestions();
      });
    });

    qList.querySelectorAll(".qb-text").forEach((ta) => {
      ta.addEventListener("input", (e) => {
        const i = parseInt(e.target.dataset.i);
        questions[i].question = e.target.value;
      });
    });

    qList.querySelectorAll(".choice-text").forEach((input) => {
      input.addEventListener("input", (e) => {
        const i = parseInt(e.target.dataset.i);
        const ci = parseInt(e.target.dataset.ci);
        questions[i].choices[ci] = e.target.value;
      });
    });

    qList.querySelectorAll(".del-choice").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const i = parseInt(e.target.dataset.i);
        const ci = parseInt(e.target.dataset.ci);
        questions[i].choices.splice(ci, 1);
        renderQuestions();
      });
    });

    qList.querySelectorAll(".chk-correct").forEach((chk) => {
      chk.addEventListener("change", (e) => {
        const i = parseInt(e.target.dataset.i);
        const ci = parseInt(e.target.dataset.ci);
        const isChecked = e.target.checked;
        const arr = questions[i].answer_key || [];
        if (isChecked) {
          if (!arr.includes(ci)) arr.push(ci);
        } else {
          questions[i].answer_key = arr.filter((x) => x !== ci);
        }
      });
    });

    qList.querySelectorAll("input[type='radio']").forEach((r) => {
      r.addEventListener("change", (e) => {
        const i = parseInt(e.target.name.split("-")[1]);
        questions[i].answer_key = [e.target.value === "true" ? 0 : 1];
      });
    });

    qList.querySelectorAll(".txt-answer").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const i = parseInt(e.target.dataset.i);
        questions[i].answer_key = e.target.value;
      });
    });
  }

  // =============================
  // 🧩 Add Question Buttons
  // =============================
  btnAddMCQ?.addEventListener("click", () => {
    questions.push({
      qtype: "mcq",
      question: "",
      choices: ["ตัวเลือกที่ 1", "ตัวเลือกที่ 2"],
      answer_key: [0],
      points: 1,
    });
    renderQuestions();
  });

  btnAddTF?.addEventListener("click", () => {
    questions.push({
      qtype: "truefalse",
      question: "",
      choices: ["ถูก", "ผิด"],
      answer_key: [0],
      points: 1,
    });
    renderQuestions();
  });

  btnAddText?.addEventListener("click", () => {
    questions.push({
      qtype: "text",
      question: "",
      choices: [],
      answer_key: "",
      points: 1,
    });
    renderQuestions();
  });

  // =============================
  // 🧩 Buttons (Save/Delete/Cancel)
  // =============================
  btnCreate?.addEventListener("click", () => {
    currentQuizId = null;
    titleInput.value = "";
    slugInput.value = "";
    descInput.value = "";
    statusSelect.value = "draft";
    questions = [];
    renderQuestions();
    showEditor();  // ✅ show inline editor now
  });


  btnCancel?.addEventListener("click", hideEditor);

  btnSave?.addEventListener("click", async () => {
    const payload = {
      title: titleInput.value.trim(),
      slug: slugInput.value.trim(),
      description: descInput.value.trim(),
      status: statusSelect.value,
      questions: questions,
    };

    const method = currentQuizId ? "PUT" : "POST";
    const url = currentQuizId
      ? `/admin/quizzes/${currentQuizId}`
      : "/admin/quizzes";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.ok !== false) {
        alert("✅ บันทึกสำเร็จ");
        hideEditor();
        loadQuizList();
      } else {
        alert("❌ บันทึกไม่สำเร็จ");
        console.log(data);
      }
    } catch (err) {
      console.error("❌ Save quiz error:", err);
    }
  });

  btnDelete?.addEventListener("click", async () => {
    if (!currentQuizId) {
      alert("ยังไม่ได้เลือกแบบทดสอบ");
      return;
    }
    if (!confirm("ต้องการลบแบบทดสอบนี้หรือไม่?")) return;

    try {
      await fetch(`/admin/quizzes/${currentQuizId}`, { method: "DELETE" });
      alert("🗑️ ลบแบบทดสอบสำเร็จ");
      hideEditor();
      loadQuizList();
    } catch (err) {
      console.error("❌ Delete quiz error:", err);
    }
  });

  // =============================
  // 🧩 Init
  // =============================
  hideEditor();
  loadQuizList();
});
