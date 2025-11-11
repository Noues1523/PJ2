from fastapi import FastAPI, UploadFile, File
from fastapi.responses import JSONResponse
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import SentenceTransformerEmbeddings
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.document_loaders import PyPDFLoader, TextLoader, Docx2txtLoader
import tempfile, os

app = FastAPI(title="RAG Server")
EMB_MODEL = SentenceTransformerEmbeddings(model_name="all-MiniLM-L6-v2")
CHROMA_PATH = "./chroma_db"
os.makedirs(CHROMA_PATH, exist_ok=True)

# ---------- 🔹 ตัวช่วยโหลดไฟล์ ----------
def load_document(file_path):
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf":
        loader = PyPDFLoader(file_path)
    elif ext in [".docx", ".doc"]:
        loader = Docx2txtLoader(file_path)
    else:
        loader = TextLoader(file_path, encoding="utf-8")
    return loader.load()

# ---------- 🔹 เพิ่มเอกสารเข้า VectorDB ----------
@app.post("/ingest")
async def ingest(files: list[UploadFile] = File(...)):
    tmpdir = tempfile.mkdtemp()
    docs = []
    for f in files:
        path = os.path.join(tmpdir, f.filename)
        with open(path, "wb") as out:
            out.write(await f.read())
        docs += load_document(path)

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
    chunks = splitter.split_documents(docs)
    db = Chroma(persist_directory=CHROMA_PATH, embedding_function=EMB_MODEL)
    db.add_documents(chunks)
    db.persist()
    return {"ok": True, "added": len(chunks)}

# ---------- 🔹 ดึงรายการเอกสาร ----------
@app.get("/api/docs")
def list_docs():
    db = Chroma(persist_directory=CHROMA_PATH, embedding_function=EMB_MODEL)
    count = db._collection.count()
    return {"ok": True, "count": count}

# ---------- 🔹 RAG Query ----------
@app.get("/ask")
def ask(q: str):
    db = Chroma(persist_directory=CHROMA_PATH, embedding_function=EMB_MODEL)
    retriever = db.as_retriever(search_kwargs={"k": 4})
    docs = retriever.get_relevant_documents(q)
    context = "\n\n".join([d.page_content for d in docs])
    return {"context": context}
