import type { ImportedEditorial } from "@/lib/content/model";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

/*
 * What every review page says about imported content (real-content integration): where it is shown,
 * that nobody has reviewed it yet, that its rights may not be cleared, and that hiding it in a page
 * is not security.
 */

export function ReviewNotice({ children }: { children?: ReactNode }) {
  return (
    <p className="note rv-notice">
      <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
      <span>
        <strong>Review copy on this computer only.</strong> Imported from the owner&rsquo;s files and shown only in
        local review mode, never in a normal or public build. A teacher has not reviewed it yet, and it may contain
        exam-board material whose rights are not confirmed. Hiding content in a page is not security: real access
        needs the server to check each student first. {children}
      </span>
    </p>
  );
}

export function ReviewTags({ editorial }: { editorial: ImportedEditorial }) {
  return (
    <>
      <span className="tag tag--amber">Review copy</span>
      <span className="tag">{editorial.review === "needs-educational-review" ? "Not reviewed yet" : editorial.review}</span>
      {editorial.thirdParty ? <span className="tag tag--navy">Rights to confirm</span> : null}
    </>
  );
}

/** Source file, checksum, rights and the problems found during import, folded away by default. */
export function SourcePanel({ editorial, children }: { editorial: ImportedEditorial; children?: ReactNode }) {
  return (
    <details className="rv-src">
      <summary>
        Source, rights and known problems
        {editorial.issues.length ? <span className="rv-src__n"> ({editorial.issues.length})</span> : null}
      </summary>
      <dl className="rv-src__facts">
        <div>
          <dt>Source file</dt>
          <dd>{editorial.source.file}</dd>
        </div>
        <div>
          <dt>Checksum (SHA-256)</dt>
          <dd>
            <code>{editorial.source.sha256.slice(0, 16)}…</code>
          </dd>
        </div>
        <div>
          <dt>Rights holder</dt>
          <dd>{editorial.owner}</dd>
        </div>
        <div>
          <dt>Third-party material</dt>
          <dd>{editorial.thirdParty ?? "None known"}</dd>
        </div>
        {children}
      </dl>
      {editorial.issues.length ? (
        <>
          <p className="rv-src__h">Known problems</p>
          <ul className="rv-list">
            {editorial.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </>
      ) : null}
    </details>
  );
}
