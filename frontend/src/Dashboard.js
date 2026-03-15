import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const DECISION_STYLES = {
  APPROVE: { label: "Approve", accent: "#157f58" },
  REVIEW: { label: "Review", accent: "#b76b15" },
  BLOCK: { label: "Block", accent: "#b42318" },
};

const SEVERITY_COLORS = {
  CRITICAL: "#b42318",
  HIGH: "#d96d1f",
  MEDIUM: "#c1a126",
  LOW: "#2f855a",
  INFO: "#5b6b7f",
};

function Dashboard({ result }) {
  const {
    governance_score: governanceScore,
    deployment_decision: deploymentDecision,
    executive_summary: executiveSummary,
    domain_scores: domainScores,
    findings,
    languages,
    summary,
    release_recommendation: releaseRecommendation,
    project_profile: projectProfile,
    submission,
  } = result;

  const decision = DECISION_STYLES[deploymentDecision] || DECISION_STYLES.REVIEW;
  const domainData = Object.entries(domainScores).map(([domain, details]) => ({
    domain,
    score: details.score,
    level: details.level,
  }));

  const severityData = Object.entries(summary.by_severity || {}).map(([severity, count]) => ({
    name: severity,
    value: count,
  }));

  return (
    <section className="results-shell">
      <div className="results-header">
        <div>
          <div className="eyebrow">Gate decision</div>
          <h2>Release-readiness report</h2>
          <p>{executiveSummary}</p>
        </div>
        <div className="decision-chip" style={{ borderColor: decision.accent, color: decision.accent }}>
          {decision.label}
        </div>
      </div>

      <div className="results-grid">
        <div className="panel score-card">
          <span className="mini-label">Governance score</span>
          <div className="score-value" style={{ color: decision.accent }}>
            {governanceScore}
          </div>
          <p>{releaseRecommendation.rationale}</p>
        </div>

        <div className="panel profile-card">
          <span className="mini-label">Submission</span>
          <h3>{submission.label}</h3>
          <div className="stat-list">
            <div>
              <span>Source type</span>
              <strong>{submission.source_type}</strong>
            </div>
            <div>
              <span>Files scanned</span>
              <strong>{projectProfile.file_count}</strong>
            </div>
            <div>
              <span>Lines inspected</span>
              <strong>{projectProfile.total_lines}</strong>
            </div>
            <div>
              <span>Languages</span>
              <strong>{projectProfile.language_count}</strong>
            </div>
          </div>
        </div>

        <div className="panel action-card">
          <span className="mini-label">Next actions</span>
          <h3>{releaseRecommendation.status}</h3>
          <div className="action-list">
            {releaseRecommendation.next_actions.map((action) => (
              <div key={action} className="action-item">
                {action}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="analytics-grid">
        <div className="panel chart-card">
          <div className="panel-title-row">
            <h3>Domain health</h3>
            <span className="chart-note">Score out of 100</span>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={domainData}>
                <XAxis dataKey="domain" tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                  {domainData.map((entry) => (
                    <Cell
                      key={entry.domain}
                      fill={
                        entry.score >= 85 ? "#157f58" : entry.score >= 65 ? "#b76b15" : "#b42318"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="domain-badges">
            {domainData.map((entry) => (
              <div key={entry.domain} className="domain-badge">
                <span>{entry.domain}</span>
                <strong>{entry.level}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="panel chart-card">
          <div className="panel-title-row">
            <h3>Severity mix</h3>
            <span className="chart-note">Prioritized findings</span>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={severityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={92}
                  paddingAngle={3}
                >
                  {severityData.map((entry) => (
                    <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || "#5b6b7f"} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="severity-legend">
            {severityData.length === 0 ? (
              <div className="empty-state">No findings surfaced in this scan.</div>
            ) : (
              severityData.map((entry) => (
                <div key={entry.name} className="severity-item">
                  <span
                    className="swatch"
                    style={{ backgroundColor: SEVERITY_COLORS[entry.name] || "#5b6b7f" }}
                  />
                  <span>{entry.name}</span>
                  <strong>{entry.value}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="panel category-panel">
        <div className="panel-title-row">
          <h3>Top issue categories</h3>
          <span className="chart-note">Where the gate found the most friction</span>
        </div>
        <div className="category-grid">
          {summary.top_categories.map((item) => (
            <div key={item.category} className="category-card">
              <span>{item.category}</span>
              <strong>{item.count}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="panel findings-panel">
        <div className="panel-title-row">
          <h3>Prioritized findings</h3>
          <span className="chart-note">
            {releaseRecommendation.critical_findings} critical / {releaseRecommendation.high_findings} high
          </span>
        </div>
        <div className="findings-table">
          <div className="findings-head">
            <span>Issue</span>
            <span>Severity</span>
            <span>Location</span>
            <span>Why it matters</span>
            <span>Suggested fix</span>
          </div>
          {findings.map((finding) => (
            <div className="finding-row" key={`${finding.file}-${finding.line}-${finding.title}`}>
              <div>
                <strong>{finding.title}</strong>
                <div className="finding-meta">
                  {finding.domain} / {finding.category}
                </div>
              </div>
              <div>
                <span
                  className="severity-pill"
                  style={{ backgroundColor: `${SEVERITY_COLORS[finding.severity] || "#5b6b7f"}22`, color: SEVERITY_COLORS[finding.severity] || "#5b6b7f" }}
                >
                  {finding.severity}
                </span>
              </div>
              <div className="finding-location">
                {finding.file || "Repository-wide"}
                {finding.line ? `:${finding.line}` : ""}
                {finding.snippet ? <code>{finding.snippet}</code> : null}
              </div>
              <div>{finding.why}</div>
              <div>{finding.fix}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel language-panel">
        <div className="panel-title-row">
          <h3>Detected stack</h3>
          <span className="chart-note">Language hints from the scanned submission</span>
        </div>
        <div className="language-cloud">
          {Object.keys(languages).length === 0 ? (
            <div className="empty-state">No language signals were detected.</div>
          ) : (
            Object.entries(languages).map(([language, count]) => (
              <div key={language} className="language-pill">
                <span>{language}</span>
                <strong>{count}</strong>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

export default Dashboard;
