
import { useEffect, useState } from "react";
import { API_BASE } from "../config/constants";


export default function AttachmentItem({
  attachment,
  accessToken,
  onAudioPlay,
}) {
  const [fileUrl, setFileUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    async function loadAttachment() {
      try {
        setLoading(true);
        setError("");
        setFileUrl("");

        const response = await fetch(
          `${API_BASE}/api/chat/attachments/${attachment.id}/download/`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));

          throw new Error(
            data.detail || `Download failed: HTTP ${response.status}`
          );
        }

        const blob = await response.blob();

        if (!blob.size) {
          throw new Error("Downloaded attachment is empty.");
        }

        objectUrl = URL.createObjectURL(blob);

        if (active) {
          setFileUrl(objectUrl);
          setLoading(false);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Could not load attachment.");
          setLoading(false);
        }
      }
    }

    loadAttachment();

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [attachment.id, accessToken]);

  function formatSize(bytes) {
    if (!bytes) return "0 KB";

    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return (
    <div>
      {loading && (
        <div className="small text-muted mt-2">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading {attachment.original_name}...
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 mt-2 small">
          {attachment.original_name}: {error}
        </div>
      )}

      {!loading && !error && fileUrl && (
        <div className="border rounded p-3 mt-2 bg-white">

          {/* AUDIO */}
          {attachment.file_type === "audio" && (
            <>
              <div className="d-flex align-items-center mb-2">
                <span className="fs-4 me-2">ðŸŽ¤</span>

                <div>
                  <div className="fw-semibold">
                    Voice Message
                  </div>

                  <small className="text-muted">
                    {attachment.original_name} Â·{" "}
                    {formatSize(attachment.file_size)}
                  </small>
                </div>
              </div>

              <audio
                controls
                src={fileUrl}
                className="w-100"
                onPlay={onAudioPlay}
              >
                Your browser does not support audio playback.
              </audio>
            </>
          )}

          {/* IMAGE */}
          {attachment.file_type === "image" && (
            <>
              <div className="small fw-semibold mb-2">
                ðŸ–¼ï¸ {attachment.original_name}
              </div>

              <img
                src={fileUrl}
                alt={attachment.original_name}
                className="img-fluid rounded"
                style={{
                  maxHeight: "300px",
                  objectFit: "contain",
                }}
              />

              <div className="small text-muted mt-2">
                {formatSize(attachment.file_size)}
              </div>
            </>
          )}

          {/* VIDEO */}
          {attachment.file_type === "video" && (
            <>
              <div className="small fw-semibold mb-2">
                ðŸŽ¬ {attachment.original_name}
              </div>

              <video
                controls
                preload="metadata"
                src={fileUrl}
                className="w-100 rounded"
                style={{
                  maxHeight: "350px",
                  backgroundColor: "#000",
                }}
              >
                Your browser does not support video playback.
              </video>

              <div className="small text-muted mt-2">
                {formatSize(attachment.file_size)}
              </div>
            </>
          )}

          {/* PDF */}
          {attachment.file_type === "pdf" && (
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
              <div>
                <div className="fw-semibold">
                  ðŸ“„ {attachment.original_name}
                </div>

                <small className="text-muted">
                  PDF Â· {formatSize(attachment.file_size)}
                </small>
              </div>

              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-primary btn-sm"
              >
                Open PDF
              </a>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
