from flask import Blueprint, render_template, request, jsonify
import requests, os

rag_bp = Blueprint("rag_bp", __name__, url_prefix="/admin/rag")

RAG_SERVER = os.getenv("RAG_SERVER", "http://localhost:8000")  # FastAPI RAG server

@rag_bp.route("/upload", methods=["POST"])
def upload_to_rag():
    files = request.files.getlist("files")
    if not files:
        return jsonify({"ok": False, "error": "no_files"}), 400
    payload = [("files", (f.filename, f.stream, f.mimetype)) for f in files]
    r = requests.post(f"{RAG_SERVER}/ingest", files=payload)
    return jsonify(r.json()), r.status_code

@rag_bp.route("/list", methods=["GET"])
def list_docs():
    try:
        r = requests.get(f"{RAG_SERVER}/api/docs")
        return jsonify(r.json())
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)})
