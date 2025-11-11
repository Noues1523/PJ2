from fastapi import FastAPI, Query
from fastapi.responses import JSONResponse
import requests, json

app = FastAPI(title="Ollama + RAG")
OLLAMA_MODEL = "gemma:4b"
RAG_SERVER = "http://localhost:8000"

@app.get("/chat")
def chat(msg: str = Query(...)):
    # 🔹 ดึง context จาก RAG
    rag = requests.get(f"{RAG_SERVER}/ask", params={"q": msg}).json()
    context = rag.get("context", "")
    prompt = f"คุณเป็นแชตบอทความปลอดภัยไซเบอร์:\nบริบท:\n{context}\n\nคำถาม: {msg}\nคำตอบ:"

    # 🔹 เรียก Ollama
    res = requests.post("http://localhost:11434/api/generate",
                        json={"model": OLLAMA_MODEL, "prompt": prompt})
    out = ""
    for line in res.iter_lines():
        if line:
            j = json.loads(line)
            out += j.get("response", "")
    return JSONResponse({"answer": out})
