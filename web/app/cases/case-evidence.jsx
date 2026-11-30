"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FileText, ReceiptText, Scale } from "lucide-react";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const directions = {
  spend: "Card spend", in: "Money in", out: "Money out",
  unverified: "P2P direction unverified", none: "No monetary movement",
};

export default function CaseEvidence({ alertId }) {
  const [evidence, setEvidence] = useState(null);
  const [error, setError] = useState("");
  const valid = /^AL[0-9]{6}$/.test(alertId);

  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/case-evidence?alert=" + alertId, {
          signal: controller.signal, cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load evidence.");
        setEvidence(result);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      }
    }
    load();
    return () => controller.abort();
  }, [alertId, valid]);

  if (!evidence) return (
    <section id="case-details" tabIndex={-1} className="panel case-placeholder" role="status">
      <h2>Case details</h2>
      <p>{error || (valid ? "Loading source records…" : "Enter an alert ID such as AL000002.")}</p>
    </section>
  );

  const { facts, rule, notes, disputes } = evidence;
  const conflict = notes.some(note => note.evidence_status === "channel conflict");
  const scale = Math.max(facts.minutes_spent, rule.mean_minutes, 1);
  return (
    <div id="case-details" tabIndex={-1} className="case-facts">
      <section className="panel case-summary">
        <div className="section-head">
          <h2><ReceiptText size={18} aria-hidden="true" /> Case details</h2>
          <span className="case-id">{facts.alert_id}</span>
        </div>
        <div className="case-amount">{usd.format(Math.abs(facts.amount))}</div>
        <p className="case-money-type">{directions[facts.amount_direction]}</p>
        <dl className="case-values">
          <dt>Source label</dt><dd>{facts.merchant_raw || "None supplied"}</dd>
          <dt>Channel</dt><dd>{facts.channel}</dd>
          <dt>Account</dt><dd>{facts.acct_type} ···· {facts.account_ending}</dd>
          <dt>Transaction</dt><dd>{facts.txn_id}</dd>
          <dt>Transaction time</dt><dd>{facts.ts_convention === "UTC"
            ? facts.txn_ts_raw.replace("T", " ").replace("Z", " UTC")
            : facts.txn_ts_raw + " (local)"}</dd>
          <dt>Alert date</dt><dd>{facts.alert_dt}</dd>
          <dt>Historical disposition</dt><dd>{facts.disposition}</dd>
        </dl>
        <Link className="case-dashboard-link" href={"/history?q=" + facts.alert_id} target="_blank" rel="noopener noreferrer">
          View reviews for this alert <span className="sr-only">(opens in a new tab)</span><ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2><FileText size={18} aria-hidden="true" /> Evidence to review</h2>
        </div>
        <p className={conflict || !notes.length ? "case-notice attention" : "case-notice"}>
          {conflict ? `Channel conflict: the note describes a wire. The transaction channel is ${facts.channel}.`
            : notes.length ? "Analyst note supplied." : "No analyst note supplied."}
        </p>
        {facts.ts_convention === "LOCAL" && <p className="case-notice attention">Local time has no confirmed timezone. The agent withholds its seven-day activity comparison.</p>}
        {notes.length > 0 && <details>
          <summary>Read source notes ({notes.length})</summary>
          {notes.map(note => <blockquote key={note.line_no}>
            <p>{note.text}</p>
            <cite>analyst_notes.jsonl · line {note.line_no}</cite>
          </blockquote>)}
        </details>}
        {disputes.length > 0 ? <details>
          <summary>Linked disputes ({disputes.length})</summary>
          {disputes.map(item => <p key={item.dispute_id} className="case-dispute"><b>{item.dispute_id}</b> · {item.status}<br />{item.reason}</p>)}
        </details> : <p className="case-subtle">No linked disputes for this transaction.</p>}
      </section>

      <section className="panel">
        <div className="section-head">
          <h2><Scale size={18} aria-hidden="true" /> Rule context</h2>
          <span className="badge badge-outline">{facts.rule_id}</span>
        </div>
        <p className="case-subtle">{rule.description || "The source records the rule code but gives no trigger definition."}</p>
        <dl className="case-values">
          <dt>Recorded alert score</dt><dd>{facts.score}</dd>
        </dl>
        <h3>Historical review time</h3>
        {[[ "This alert", facts.minutes_spent ], [ `${facts.rule_id} average`, rule.mean_minutes ]].map(([label, minutes]) => (
          <div className="case-comparison" key={label}>
            <div><span>{label}</span><strong>{minutes} min</strong></div>
            <div className="case-bar" aria-hidden="true"><span style={{ width: (100 * minutes / scale) + "%" }} /></div>
          </div>
        ))}
        <p className="case-subtle">{rule.alerts.toLocaleString("en-US")} alerts in the rule average · Jan–Jun 2026</p>
        <Link className="case-dashboard-link" href={"/dashboard?rule=" + facts.rule_id} target="_blank" rel="noopener noreferrer">
          View {facts.rule_id} workload <span className="sr-only">(opens in a new tab)</span><ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
