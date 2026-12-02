"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRightCircle, FileSearch, ShieldCheck } from "lucide-react";
import CaseEvidence from "./case-evidence";
const requests = [
  "Prepare a case summary",
  "Review account activity",
  "Check linked disputes",
];
function reviewText(run) {
  if (!run) return "";
  if (run.status === "Approved") return run.decision.final_text;
  return run.returned?.returned_text ?? run.draft;
}
export default function Workspace({ initial, initialAlert, hosted }) {
  const [run, setRun] = useState(initial),
    [alert, setAlert] = useState(initial?.alert || initialAlert),
    [intent, setIntent] = useState(initial?.request || requests[0]),
    [mode, setMode] = useState(hosted ? "Rules only" : "Local model");
  const [body, setBody] = useState(
      reviewText(initial),
    ),
    [note, setNote] = useState(""),
    [who, setWho] = useState(""),
    [secret, setSecret] = useState(""),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function action(op, payload) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/" + op, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const value = await res.json();
      if (!res.ok) throw new Error(value.error || "Request failed");
      setRun(value);
      setBody(reviewText(value));
      if (op === "prepare" || op === "revise") {
        window.history.replaceState(null, "", "/cases?run=" + value.id);
        setNote("");
        setWho("");
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const pending = run?.status === "Pending";
  const selectedAlert = alert.trim().toUpperCase();
  const nextStep = /^Proposed next step:?[ \t]*\r?\n([\s\S]+)/im.exec(body)?.[1].trim();
  return (
    <div className="case-layout">
      <div className="case-editor">
      <section className="panel">
        <h2>Gather evidence</h2>
        <form
          className="controls"
          onSubmit={(e) => {
            e.preventDefault();
            setRun(null);
            action("prepare", {
              alert,
              request: intent,
              mode,
              apiKey: mode === "Gemini API" ? secret : undefined,
              cloudConsent: consent,
            });
          }}
        >
          <label>
            Alert ID
            <input
              className="input"
              value={alert}
              disabled={busy}
              onChange={(e) => setAlert(e.target.value)}
              required
              pattern="[aA][lL][0-9]{6}"
            />
          </label>
          <label>
            Analyst request
            <select
              className="select"
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
            >
              {requests.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Drafting engine
            <select
              className="select"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              {(hosted ? ["Gemini API", "Rules only"] : ["Local model", "Gemini API", "Rules only"]).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {mode === "Gemini API" && (
            <div className="cloud">
              {!hosted && <label>
                Free-tier API key (or configured environment key)
                <input
                  type="password"
                  className="input"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  autoComplete="off"
                />
              </label>}
              <label>
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />{" "}
                Send the permitted review sentences, which can disclose a
                missing note or channel conflict, to the Google Gemini API for
                this draft. The prompt excludes source notes and identifiers.
              </label>
            </div>
          )}
          <button disabled={busy} className="btn btn-primary">
            {busy ? "Working…" : "Prepare draft"}
          </button>
        </form>
        <a className="case-mobile-link" href="#case-details">View case details</a>
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {run && run.alert === selectedAlert ? (
        <section className="panel">
          <div className="section-head">
            <div>
              <p className="kicker">
                {run.alert} · Run {run.id}
              </p>
              <h2>Case note</h2>
            </div>
            <span className="pill">{run.status}</span>
          </div>
          {run.previous && (
            <section className="case-notice attention" aria-label="Requested changes">
              <strong>Requested changes from {run.previous.reviewer}</strong>
              <p className="whitespace-pre-wrap wrap-anywhere">{run.previous.comment}</p>
              <Link className="textlink" href={"/cases?run=" + run.previous.parent_id}>View prior review #{run.previous.parent_id}</Link>
              {run.previous.parent_id !== run.previous.source_id && <> · <Link className="textlink" href={"/cases?run=" + run.previous.source_id}>Original evidence trace</Link></>}
            </section>
          )}
          {nextStep && (
            <section className="next-step" aria-labelledby="next-step-title">
              <ArrowRightCircle aria-hidden="true" size={21} />
              <div>
                <h3 id="next-step-title">Proposed next step</h3>
                <p>{nextStep}</p>
              </div>
            </section>
          )}
          <label className="sr-only" htmlFor="draft">
            Case note for review
          </label>
          <textarea
            id="draft"
            className="textarea draft"
            value={body}
            readOnly={!pending}
            onChange={(e) => setBody(e.target.value)}
          />
          <details>
            <summary>Tool trace and token usage</summary>
            <ol>
              {run.trace.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ol>
            {run.previous ? <p>Human revision · 0 model tokens</p> : <p>
              {run.usage.model || run.usage.provider} ·{" "}
              {run.usage.input ?? "Unknown"} input /{" "}
              {run.usage.output ?? "unknown"} output tokens ·{" "}
              {run.elapsed.toFixed(2)} seconds
            </p>}
          </details>
          {run.decision && body !== run.draft && (
            <details>
              <summary>Compare with the draft as submitted</summary>
              <p className="whitespace-pre-wrap">{run.draft}</p>
            </details>
          )}
          {pending && (
            <form
              className="controls"
              onSubmit={(e) => {
                e.preventDefault();
                const decision = e.nativeEvent.submitter?.value;
                action("review", {
                  id: run.id,
                  decision,
                  reviewer: who,
                  comment: note,
                  text: body,
                });
              }}
            >
              <div className="grid w-full min-w-0 gap-1">
                <label htmlFor="review-comment">Review comment</label>
                <textarea
                  id="review-comment"
                  className="textarea w-full min-h-32 resize-y"
                  rows={5}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  aria-describedby={run.needs_conflict_comment ? "conflict-instructions" : undefined}
                />
                {run.needs_conflict_comment && <small id="conflict-instructions">For approval, explain how you handled the note and transaction conflict.</small>}
              </div>
              <label>
                Reviewer initials
                <input
                  className="input"
                  required
                  maxLength={40}
                  value={who}
                  onChange={(e) => setWho(e.target.value)}
                />
              </label>
              <button
                disabled={busy}
                className="btn btn-primary"
                value="Approved"
              >
                Approve note
              </button>
              <button
                disabled={busy}
                className="btn"
                value="Revision requested"
              >
                Request revision
              </button>
            </form>
          )}
          {run.decision && (
            <div className={run.status === "Revision requested" ? "case-notice attention" : "case-notice"}>
              <strong>{run.decision.decision} by {run.decision.reviewer}</strong>
              {run.decision.comment && <p className="whitespace-pre-wrap wrap-anywhere">{run.decision.comment}</p>}
              {run.status === "Revision requested" && (run.returned?.child_id
                ? <Link className="btn btn-sm mt-2" href={"/cases?run=" + run.returned.child_id}>Open revised draft #{run.returned.child_id}</Link>
                : <button className="btn btn-sm mt-2" disabled={busy} onClick={() => action("revise", { id: run.id })}>Start revised draft</button>)}
            </div>
          )}
          {run.status === "Approved" && !run.timing && (
            <details>
              <summary>Record paired pilot timings</summary>
              <form
                className="controls"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  action("timing", {
                    id: run.id,
                    manual: f.get("manual"),
                    assisted: f.get("assisted"),
                  });
                }}
              >
                {[
                  ["manual", "Manual minutes on this alert"],
                  ["assisted", "Assisted minutes including review"],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      className="input"
                      name={key}
                      type="number"
                      min=".001"
                      step="any"
                      required
                    />
                  </label>
                ))}
                <button disabled={busy} className="btn">
                  Save timings
                </button>
              </form>
            </details>
          )}
          {run.timing && (
            <p>
              Paired timing saved · {run.timing.manual} manual minutes /{" "}
              {run.timing.assisted} assisted minutes
            </p>
          )}
        </section>
      ) : (
        <section className="panel empty">
          <FileSearch size={35} />
          <h2>Evidence and draft</h2>
          <p>
            Check the case details, then prepare a draft for review.
          </p>
          <span className="subline">
            <ShieldCheck size={16} /> Analyst approval required
          </span>
        </section>
      )}
      </div>
      <CaseEvidence key={selectedAlert} alertId={selectedAlert} />
    </div>
  );
}
