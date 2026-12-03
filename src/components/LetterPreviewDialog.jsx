// Creates a printable/downloadable text preview for an employee's four-month STD milestone.
// The generated content is a draft only; this component does not send email or create a PDF.
import { useEffect } from "react";
import { Download, X } from "lucide-react";
import { Button } from "./Primitives.jsx";

function formatDate(value) {
  if (!value) return "To be confirmed";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(date);
}

export default function LetterPreviewDialog({ employee, record, onClose }) {
  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  const letter = `Cressona · PEOPLE OPERATIONS

${formatDate(new Date().toISOString().slice(0, 10))}

${employee.name}
${employee.email}

RE: Short-term disability milestone

Dear ${employee.name.split(" ")[0]},

This draft is to support a check-in regarding your current leave, which began on ${formatDate(record.leaveStart)}. Your four-month review milestone is ${formatDate(record.fourMonthDate)}.

Your expected return-to-work date currently on file is ${formatDate(record.expectedReturn)}. Please contact Human Resources if this information needs to be updated.

Sincerely,
People Operations
Cressona`;

  function downloadDraft() {
    const url = URL.createObjectURL(new Blob([letter], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${record.id.toLowerCase()}-four-month-letter-draft.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal letter-modal" role="dialog" aria-modal="true" aria-labelledby="letter-title">
        <div className="modal-heading">
          <div><span className="eyebrow">LETTER DRAFT · HR REVIEW REQUIRED</span><h2 id="letter-title">4-month milestone letter</h2></div>
          <button className="icon-button close-modal" type="button" aria-label="Close preview" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="letter-preview"><pre>{letter}</pre></div>
        <p className="field-hint">Preview only. Confirm all employee details and policy language before sending. No email is sent from this prototype.</p>
        <div className="modal-footer"><Button onClick={onClose}>Close</Button><Button variant="primary" icon={Download} onClick={downloadDraft}>Download draft</Button></div>
      </section>
    </div>
  );
}
