import React from "react";
import ExecutiveSummary from "./ExecutiveSummary";
import Findings from "./Findings";
import DomainScores from "./DomainScores";

function Results({ result }) {
  if (!result) return null;
  const { governance_score, domain_scores, deployment_decision, findings, executive_summary, languages } = result;
  const color = deployment_decision === "SAFE" ? "#4caf50" : deployment_decision === "CAUTION" ? "#ff9800" : "#f44336";

  return (
    <div style={{ marginTop: 30 }}>
      <h2>Governance Score: <span style={{ color }}>{governance_score}</span></h2>
      <DomainScores domain_scores={domain_scores} />
      <div>
        <strong>Deployment Decision:</strong> <span style={{ color, fontWeight: "bold" }}>{deployment_decision}</span>
      </div>
      <div>
        <strong>Languages Detected:</strong> {Object.keys(languages).join(", ") || "None"}
      </div>
      <Findings findings={findings} />
      <ExecutiveSummary summary={executive_summary} />
    </div>
  );
}

export default Results;
