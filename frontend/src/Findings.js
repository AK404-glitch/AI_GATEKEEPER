import React from "react";

function Findings({ findings }) {
  if (!findings || findings.length === 0) return <div>No findings detected.</div>;
  return (
    <div style={{ marginTop: 20 }}>
      <strong>Top Findings:</strong>
      <ul>
        {findings.map((f, idx) => (
          <li key={idx}>
            <strong>{f.title}</strong> [{f.severity}]<br />
            <em>{f.file}</em><br />
            Why: {f.why}<br />
            Fix: {f.fix}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Findings;
