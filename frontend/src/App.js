import React, { useState } from "react";
import axios from "axios";
import Dashboard from "./Dashboard";

const SOURCE_OPTIONS = [
  {
    id: "zip",
    label: "Project ZIP",
    eyebrow: "Batch review",
    description: "Upload a zipped codebase and get a full gate decision.",
  },
  {
    id: "file",
    label: "Single file",
    eyebrow: "Quick triage",
    description: "Check one file to understand local issues before a larger scan.",
  },
  {
    id: "github",
    label: "GitHub repo",
    eyebrow: "Live source",
    description: "Point Gatekeeper at a repository URL for a fast release-readiness pass.",
  },
];

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || "http://localhost:8000";

function App() {
  const [mode, setMode] = useState("zip");
  const [file, setFile] = useState(null);
  const [githubUrl, setGithubUrl] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const resetRun = () => {
    setResult(null);
    setError("");
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setFile(null);
    setGithubUrl("");
    setGithubToken("");
    resetRun();
  };

  const handleUpload = async () => {
    setUploading(true);
    setError("");
    setResult(null);

    try {
      if (mode === "github") {
        if (!githubUrl.trim()) {
          throw new Error("A GitHub repository URL is required.");
        }

        const formData = new FormData();
        formData.append("url", githubUrl.trim());
        if (githubToken.trim()) {
          formData.append("token", githubToken.trim());
        }

        const response = await axios.post(`${API_BASE_URL}/upload-github`, formData);
        setResult(response.data);
        return;
      }

      if (!file) {
        throw new Error("Choose a file before starting analysis.");
      }

      const formData = new FormData();
      formData.append("file", file);
      const endpoint = mode === "zip" ? "/upload" : "/upload-file";
      const response = await axios.post(`${API_BASE_URL}${endpoint}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setResult(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || "Analysis failed.");
    } finally {
      setUploading(false);
    }
  };

  const currentMode = SOURCE_OPTIONS.find((option) => option.id === mode);

  return (
    <div className="app-shell">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">AI Gatekeeper</div>
          <h1>Ship faster with a release gate that reads the code before leadership has to.</h1>
          <p className="hero-text">
            Upload a code snapshot, inspect governance signals across security, reliability,
            architecture, and operations, and walk away with a clear release decision.
          </p>
          <div className="hero-metrics">
            <div className="metric-card">
              <span className="metric-value">4</span>
              <span className="metric-label">Risk domains checked</span>
            </div>
            <div className="metric-card">
              <span className="metric-value">12</span>
              <span className="metric-label">Prioritized findings surfaced</span>
            </div>
            <div className="metric-card">
              <span className="metric-value">1</span>
              <span className="metric-label">Clear gate decision</span>
            </div>
          </div>
        </div>

        <div className="panel upload-panel">
          <div className="panel-header">
            <div>
              <div className="eyebrow">Start analysis</div>
              <h2>Choose your source</h2>
            </div>
            <div className="source-pill">{currentMode.eyebrow}</div>
          </div>

          <div className="mode-grid">
            {SOURCE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`mode-card ${mode === option.id ? "selected" : ""}`}
                onClick={() => handleModeChange(option.id)}
              >
                <span className="mode-title">{option.label}</span>
                <span className="mode-description">{option.description}</span>
              </button>
            ))}
          </div>

          <div className="input-stack">
            {mode === "github" ? (
              <>
                <label className="field-label" htmlFor="github-url">
                  Repository URL
                </label>
                <input
                  id="github-url"
                  className="text-input"
                  type="text"
                  placeholder="https://github.com/org/repo"
                  value={githubUrl}
                  onChange={(event) => setGithubUrl(event.target.value)}
                />

                <label className="field-label" htmlFor="github-token">
                  Personal access token
                </label>
                <input
                  id="github-token"
                  className="text-input"
                  type="password"
                  placeholder="Optional, for private repositories"
                  value={githubToken}
                  onChange={(event) => setGithubToken(event.target.value)}
                />
              </>
            ) : (
              <>
                <label className="field-label" htmlFor="file-upload">
                  {mode === "zip" ? "Code archive" : "Source file"}
                </label>
                <label className="file-drop" htmlFor="file-upload">
                  <span className="file-drop-title">
                    {file ? file.name : mode === "zip" ? "Drop a ZIP file here" : "Choose a file to inspect"}
                  </span>
                  <span className="file-drop-copy">
                    {mode === "zip"
                      ? "We will unpack it and evaluate release readiness."
                      : "We will scan the file and generate a local risk profile."}
                  </span>
                </label>
                <input
                  id="file-upload"
                  className="visually-hidden"
                  type="file"
                  accept={mode === "zip" ? ".zip" : undefined}
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                />
              </>
            )}
          </div>

          <div className="action-row">
            <button
              type="button"
              className="primary-button"
              disabled={uploading}
              onClick={handleUpload}
            >
              {uploading ? "Analyzing..." : "Run gate review"}
            </button>
            <span className="helper-copy">
              {mode === "github"
                ? "Best for public repos or a token-backed private clone."
                : "Great for a fast pre-deploy review."}
            </span>
          </div>

          {error ? <div className="status-banner error">{error}</div> : null}
          {uploading ? <div className="status-banner">AI Gatekeeper is reviewing the submission now.</div> : null}
        </div>
      </section>

      <section className="highlights">
        <div className="panel insight-card">
          <div className="eyebrow">What the gate checks</div>
          <h3>Signals leadership can act on without reading every diff.</h3>
          <p>
            The review blends code smells, operational heuristics, and architecture risk signals
            into one deployment recommendation and a short action list.
          </p>
        </div>
        <div className="panel checklist-card">
          <div className="check-item">Secrets and risky execution paths</div>
          <div className="check-item">Timeouts, exception handling, and loop safety</div>
          <div className="check-item">Repository complexity and oversized modules</div>
          <div className="check-item">Operational signals like logging and release hygiene</div>
        </div>
      </section>

      {result ? <Dashboard result={result} /> : null}
    </div>
  );
}

export default App;
