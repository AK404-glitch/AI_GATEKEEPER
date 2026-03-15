import React from "react";

function Upload({ handleFileChange, handleUpload, uploading, file }) {
  return (
    <div>
      <input type="file" onChange={handleFileChange} />
      <button onClick={handleUpload} disabled={uploading || !file} style={{ marginLeft: 10 }}>
        Start Analysis
      </button>
    </div>
  );
}

export default Upload;
