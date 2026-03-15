import React from "react";

function Progress({ uploading }) {
  if (!uploading) return null;
  return <div style={{ marginTop: 20 }}>Uploading and analyzing...</div>;
}

export default Progress;
