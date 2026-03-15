import React from "react";

function Error({ error }) {
  if (!error) return null;
  return <div style={{ color: "red", marginTop: 20 }}>{error}</div>;
}

export default Error;
