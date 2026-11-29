const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function display(value, suffix = "") {
  return value == null ? "—" : number.format(value) + suffix;
}

export default function SourceCheck({ dashboard }) {
  const { counts, expected } = dashboard.source_check;
  const { totals, month, rule } = dashboard;
  const alerts = display(counts.alerts);
  const minutes = display(counts.historical_minutes);
  const checks = [
    ["Alerts", "alert_count", `${alerts} alert records`, ""],
    ["Analyst hours", "total_analyst_hours", `${minutes} min ÷ 60`, " h"],
    ["Minutes per alert", "minutes_per_alert", `${minutes} min ÷ ${alerts} alerts`, " min"],
    ["False positive", "false_positive_pct", `${display(counts.false_positives)} marked false positive ÷ ${alerts} alerts × 100`, "%"],
    ["Note coverage", "note_coverage_pct", `${display(counts.alerts_with_notes)} alerts with a note ÷ ${alerts} alerts × 100`, "%"],
  ];
  return (
    <details className="collapse collapse-arrow panel">
      <summary className="collapse-title">Verify these figures against the source files</summary>
      <div className="collapse-content">
        <p className="caption">
          {month === "All" ? "All months" : month} · {rule === "All" ? "All rules" : rule}.
          {" "}Calculations use alerts.csv and count each alert with a matching entry in analyst_notes.jsonl once.
        </p>
        <div className="scroll">
          <table className="table">
            <thead><tr>{["Measure", "Calculation", "Source result", "Dashboard", "Check"].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
            <tbody>
              {checks.map(([label, key, calculation, suffix]) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  <td>{calculation}</td>
                  <td>{display(expected[key], suffix)}</td>
                  <td>{display(totals[key], suffix)}</td>
                  <td>{expected[key] === totals[key] ? "Match" : "Investigate"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="caption">
          Pilot time saved uses the average of manual minutes minus assisted minutes, including human review,
          across approved runs with a timing pair. {totals.pilot_pairs === 0
            ? "No timing pairs match these filters yet."
            : `${totals.pilot_pairs} paired observations give ${display(totals.observed_minutes_saved, " min")} saved per case.`}
        </p>
      </div>
    </details>
  );
}
