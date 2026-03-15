import React from "react";

function ExecutiveSummary({ summary }) {
  if (!summary) return null;
  return (
    <div style={{ marginTop: 20 }}>
      <strong>Executive Summary:</strong>
      <div>{summary}</div>
    </div>
  );
}

export default ExecutiveSummary;
