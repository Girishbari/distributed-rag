"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { apiRequest, ApiError, type LibraryDocument } from "./api-client";
import { PlusMark } from "./crosshair";

const MAX_FILE_BYTES = 20 * 1024 * 1024;

type LibraryProps = {
  documents: LibraryDocument[];
  onChanged: () => void;
};

/**
 * The left margin: the user's documents as a keyed list, with each version's status set as a printed mark,
 * plus upload, new version and delete.
 */
export function Library({ documents, onChanged }: LibraryProps) {
  const drawerRef = useRef<HTMLDetailsElement>(null);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    if (window.matchMedia("(max-width: 1100px)").matches) drawerRef.current?.removeAttribute("open");
  }, []);

  async function upload(file: File, documentId?: string) {
    setUploadError("");
    if (file.type !== "application/pdf") return setUploadError("Only PDF files can be added.");
    if (file.size > MAX_FILE_BYTES) return setUploadError("That file is over 20 MB. Split it or compress it first.");

    try {
      await apiRequest(documentId ? `/documents/${documentId}/versions` : "/documents", {
        method: "POST",
        body: file,
        headers: { "Content-Type": "application/pdf", "X-File-Name": encodeURIComponent(file.name) },
      });
      onChanged();
    } catch (error) {
      setUploadError(error instanceof ApiError ? error.message : "The upload did not reach the server. Try again.");
    }
  }

  function handleFileChosen(event: ChangeEvent<HTMLInputElement>, documentId?: string) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) upload(file, documentId);
  }

  return (
    <aside className="library" aria-label="Your documents">
      <details className="library-drawer" open ref={drawerRef}>
        <summary className="apparatus">
          <span>Library</span>
          <span className="muted">{documents.length} of 10</span>
        </summary>
        <div className="library-drawer-body">
          <div className="library-heading">
            <h2 className="apparatus library-title">
              Library
            </h2>
            <span className="apparatus muted">{documents.length} of 10</span>
          </div>

          {documents.length === 0 ? (
            <p className="library-empty">No documents yet. Add a PDF and it will be read page by page.</p>
          ) : (
            <ol className="library-list">
              {documents.map((document, index) => (
                <LibraryItem
                  key={document.id}
                  document={document}
                  position={index + 1}
                  onNewVersion={(event) => handleFileChosen(event, document.id)}
                  onChanged={onChanged}
                />
              ))}
            </ol>
          )}

          <div className="library-footer">
            {uploadError && (
              <p className="margin-note" role="alert">
                {uploadError}
              </p>
            )}
            <label className="ruled-button apparatus upload-label">
              Add a document
              <PlusMark />
              <input type="file" accept="application/pdf" hidden onChange={(event) => handleFileChosen(event)} />
            </label>
            <p className="apparatus muted library-limits">
              PDF, up to 20 MB and 50 pages
            </p>
          </div>
        </div>
      </details>
    </aside>
  );
}

type LibraryItemProps = {
  document: LibraryDocument;
  position: number;
  onNewVersion: (event: ChangeEvent<HTMLInputElement>) => void;
  onChanged: () => void;
};

/**
 * One document row. Shows the newest version's status; while an older version still answers,
 * says so, because only the active version is ever searched.
 */
function LibraryItem({ document, position, onNewVersion, onChanged }: LibraryItemProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const newest = document.versions[0];
  const active = document.versions.find((version) => version.isActive);
  const status = isDeleting ? "deleting" : newest?.status ?? "processing";

  async function deleteDocument() {
    setIsDeleting(true);
    try {
      await apiRequest(`/documents/${document.id}`, { method: "DELETE" });
      onChanged();
    } catch (error) {
      setIsDeleting(false);
      setDeleteError(error instanceof ApiError ? error.message : "Could not delete it. Try again.");
    }
  }

  return (
    <li className="library-item" data-status={status}>
      <span className="library-index">{String(position).padStart(2, "0")}</span>
      <div>
        <p className="library-name">{document.name}</p>

        {newest?.status === "processing" && (
          <div
            className="progress-rule"
            role="progressbar"
            aria-label={`Reading ${document.name}`}
            aria-valuemin={0}
            aria-valuemax={newest.pageCount ?? 0}
            aria-valuenow={newest.pagesDone}
          >
            <span style={{ transform: `scaleX(${newest.pageCount ? newest.pagesDone / newest.pageCount : 0})` }} />
          </div>
        )}

        <div className="library-meta apparatus">
          {newest && <span>v{newest.versionNumber}</span>}
          <span className={status === "failed" ? "rubric" : undefined}>{statusLabel(status, newest)}</span>
          {active && newest && !newest.isActive && <span>v{active.versionNumber} answers meanwhile</span>}
        </div>

        {newest?.status === "failed" && newest.errorMessage && <p className="library-error">{newest.errorMessage}</p>}
        {deleteError && <p className="library-error">{deleteError}</p>}

        {isConfirmingDelete ? (
          <div className="library-confirm apparatus">
            Delete it and every answer that quotes it?{" "}
            <button className="text-button apparatus rubric" type="button" onClick={deleteDocument} disabled={isDeleting}>
              Delete permanently
            </button>{" "}
            <button className="text-button apparatus" type="button" onClick={() => setIsConfirmingDelete(false)}>
              Keep
            </button>
          </div>
        ) : (
          <div className="library-actions apparatus">
            <label className="text-button">
              New version
              <input type="file" accept="application/pdf" hidden onChange={onNewVersion} />
            </label>
            <button className="text-button apparatus" type="button" onClick={() => setIsConfirmingDelete(true)}>
              Delete
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function statusLabel(status: string, version?: { pagesDone: number; pageCount: number | null }) {
  if (status === "processing") {
    return version?.pageCount ? `Reading pp. ${version.pagesDone} / ${version.pageCount}` : "Queued";
  }
  if (status === "failed") return "Failed";
  if (status === "deleting") return "Deleting";
  return "Ready";
}
