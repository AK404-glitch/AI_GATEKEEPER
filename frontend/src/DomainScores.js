import React from "react";

function DomainScores({ domain_scores }) {
  return (
    <div>
      <strong>Domain Scores:</strong>
      <ul>
        {Object.entries(domain_scores).map(([domain, { score, level }]) => (
          <li key={domain}>{domain}: {score} ({level})</li>
        ))}
      </ul>
    </div>
  );
}

export default DomainScores;
