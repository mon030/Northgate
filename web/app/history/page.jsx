import Link from "next/link";
import { data } from "../../lib/data";
export const dynamic = "force-dynamic";
export default async function History({ searchParams }) {
  const p = await searchParams;
  const queue = await data("review-queue", { view: p.view, q: p.q, page: p.page });
  const url = (page) => "/history?" + new URLSearchParams({ view: queue.view, q: queue.q, page });
  return (
    <>
      <header>
        <div>
          <p className="kicker">Analyst workspace</p>
          <h1>Review history</h1>
        </div>
      </header>
      <form action="/history" className="panel filters">
        <label>Alert or run number<input name="q" className="input" type="search" defaultValue={queue.q} placeholder="AL000029 or #7" /></label>
        <label>Review queue<select name="view" className="select" defaultValue={queue.view}>
          {queue.views.map(view => <option key={view}>{view}</option>)}
        </select></label>
        <button className="btn btn-primary">Find runs</button>
        <Link className="textlink" href="/history">Reset</Link>
      </form>
      <section className="panel">
        <div className="section-head">
          <h2>{queue.total} matching {queue.total === 1 ? "run" : "runs"}</h2>
          <small>Page {queue.page} of {queue.pages}</small>
        </div>
        <div className="scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Run</th>
                <th>Alert</th>
                <th>Created (UTC)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {queue.items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link className="textlink" href={"/cases?run=" + r.id}>
                      Open #{r.id}
                    </Link>
                  </td>
                  <td>{r.alert}</td>
                  <td>{r.created}</td>
                  <td>{r.status}{r.child_id && <> · <Link className="textlink" href={"/cases?run=" + r.child_id}>Revision #{r.child_id}</Link></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!queue.total && <p>No matching runs. Choose another queue or reset the search.</p>}
        </div>
        <div className="controls">
          {queue.page > 1 && <Link className="btn" href={url(queue.page - 1)}>Previous page</Link>}
          {queue.page < queue.pages && <Link className="btn" href={url(queue.page + 1)}>Next page</Link>}
        </div>
      </section>
    </>
  );
}
