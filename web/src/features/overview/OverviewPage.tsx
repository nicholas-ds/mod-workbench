import { OverviewRepo, useOverview } from "../../api/queries";

export function OverviewPage(): JSX.Element | null {
  const overview = useOverview();
  if (!overview.data) return null;
  return (
    <section className="clay overview">
      <h2 className="panel-title">all tasks</h2>
      {overview.data.warnings.map((warning, index) => (
        <span key={index} className="tag overview-warning">{warning}</span>
      ))}
      <div className="overview-grid">
        {overview.data.repos.map((repo) => <OverviewRepoCard key={repo.mod} repo={repo} />)}
      </div>
    </section>
  );
}

function OverviewRepoCard({ repo }: { readonly repo: OverviewRepo }): JSX.Element {
  const open = repo.items.filter((item) => !item.done);
  return (
    <article className="overview-repo">
      <h3>
        {repo.mod}
        <em className="count">{String(repo.open_count)}</em>
        {repo.warning && <span className="tag overview-warning">{repo.warning}</span>}
      </h3>
      {open.length === 0 && <p className="overview-empty">nothing open</p>}
      {open.map((item) => (
        <p key={item.text} className="overview-item">
          {item.waits_for_author && <span className="tag">you</span>}
          {item.text.replace(/\.?\s*waits: author/i, "")}
        </p>
      ))}
    </article>
  );
}
