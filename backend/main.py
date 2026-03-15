import os
import shutil
import subprocess
import tempfile
import zipfile

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from scan import build_report, detect_languages, scan_file, scan_project


app = FastAPI(title="AI Gatekeeper API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def error_response(message, status_code=400):
    return JSONResponse({"error": message}, status_code=status_code)


def analyze_directory(root, submission):
    languages = detect_languages(root)
    scan_result = scan_project(root)
    report = build_report(scan_result, languages)
    report["submission"] = submission
    return JSONResponse(report)


@app.get("/")
def root():
    return {"message": "AI Gatekeeper backend is running"}


@app.post("/upload-github")
def upload_github(url: str = Form(...), token: str = Form(None)):
    with tempfile.TemporaryDirectory() as tmpdir:
        repo_dir = os.path.join(tmpdir, "repo")
        clone_url = url

        if token and url.startswith("https://"):
            clone_url = url.replace("https://", f"https://{token}@")

        try:
            subprocess.run(
                ["git", "clone", "--depth", "1", clone_url, repo_dir],
                check=True,
                capture_output=True,
                text=True,
            )
        except subprocess.CalledProcessError as exc:
            message = exc.stderr.strip() or exc.stdout.strip() or "git clone failed"
            return error_response(f"Git clone failed: {message}")

        return analyze_directory(
            repo_dir,
            {"mode": "github", "label": url, "source_type": "repository"},
        )


@app.post("/upload-file")
def upload_file(file: UploadFile = File(...)):
    with tempfile.TemporaryDirectory() as tmpdir:
        file_path = os.path.join(tmpdir, file.filename)
        with open(file_path, "wb") as handle:
            shutil.copyfileobj(file.file, handle)

        languages = detect_languages(tmpdir)
        findings = scan_file(file_path, tmpdir)
        report = build_report(
            {
                "findings": findings,
                "stats": {
                    "file_count": 1,
                    "text_file_count": 1,
                    "total_lines": sum(1 for _ in open(file_path, encoding="utf-8", errors="ignore")),
                    "large_file_count": 1 if os.path.getsize(file_path) > 500 * 1024 else 0,
                    "dependency_manifest_count": 1
                    if file.filename in {"requirements.txt", "package-lock.json", "poetry.lock", "Pipfile.lock"}
                    else 0,
                },
            },
            languages,
        )
        report["submission"] = {"mode": "file", "label": file.filename, "source_type": "single file"}
        return JSONResponse(report)


@app.post("/upload")
def upload_zip(file: UploadFile = File(...)):
    if not file.filename.endswith(".zip"):
        return error_response("Only ZIP files are supported.")

    with tempfile.TemporaryDirectory() as tmpdir:
        zip_path = os.path.join(tmpdir, file.filename)
        extract_dir = os.path.join(tmpdir, "project")

        with open(zip_path, "wb") as handle:
            shutil.copyfileobj(file.file, handle)

        try:
            with zipfile.ZipFile(zip_path, "r") as archive:
                archive.extractall(extract_dir)
        except zipfile.BadZipFile:
            return error_response("Invalid ZIP file.")

        return analyze_directory(
            extract_dir,
            {"mode": "zip", "label": file.filename, "source_type": "archive"},
        )
