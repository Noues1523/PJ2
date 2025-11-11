// static/js/rag-manager.js
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("rag-upload-form");
  const filesInput = document.getElementById("rag-files");
  const statusBox = document.getElementById("upload-status");
  const fileList = document.getElementById("rag-file-list");

  async function loadFiles() {
    try {
      const res = await fetch("/admin/rag/list");
      const data = await res.json();
      fileList.innerHTML = "";
      (data.items || []).forEach(f => {
        const li = document.createElement("li");
        li.textContent = f.source || f.filename || "(ไม่ระบุชื่อ)";
        fileList.appendChild(li);
      });
    } catch (err) {
      console.warn("❌ ไม่สามารถโหลดรายชื่อไฟล์:", err);
    }
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const files = filesInput.files;
    if (!files.length) {
      alert("กรุณาเลือกไฟล์ก่อนอัปโหลด");
      return;
    }

    const formData = new FormData();
    for (let f of files) formData.append("files", f);

    statusBox.textContent = "⏳ กำลังอัปโหลด...";
    try {
      const res = await fetch("/admin/rag/upload", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (data.ok !== false) {
        statusBox.textContent = `✅ อัปโหลดสำเร็จ (${data.added || 0} ไฟล์)`;
        loadFiles();
      } else {
        statusBox.textContent = `❌ ล้มเหลว: ${data.error || "ไม่ทราบสาเหตุ"}`;
      }
    } catch (err) {
      console.error(err);
      statusBox.textContent = "⚠️ ไม่สามารถเชื่อมต่อกับระบบ RAG";
    }
  });

  loadFiles();
});
