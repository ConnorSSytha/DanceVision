import { Film, FolderOpen, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { NewProjectModal } from "@/components/project/NewProjectModal";
import { Button, Callout, ConfirmDialog, EmptyState, ErrorBanner, IconButton, Select, Spinner, StatusPill } from "@/components/ui";
import { useDashboard, useDeleteProject, useSystemStatus } from "@/hooks/queries";
import { formatDegrees, relativeTime } from "@/lib/format";
import type { DashboardData, Project } from "@/types/api";

type Session = DashboardData["recent_sessions"][number];

function ProjectCard({ project, latest, onDelete }: { project: Project; latest?: Session; onDelete: () => void }) {
  const s = project.stats;
  return (
    <article className="group relative flex min-w-0 flex-col border-b border-border pb-4" data-testid="project-card">
      <Link to={`/projects/${project.id}`} className="block flex-1 rounded-lg">
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-surface-3">
          {project.thumbnail_url ? (
            <img loading="lazy" src={project.thumbnail_url} alt="" className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
          ) : (
            <span className="flex items-center gap-2 text-sm text-muted"><Film className="size-5" /> No videos yet</span>
          )}
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-4">
          <h2 className="line-clamp-2 text-xl leading-tight font-medium tracking-tight break-words group-hover:text-accent" title={project.name}>{project.name}</h2>
          <span className="shrink-0 text-xs text-faint">{relativeTime(s.last_activity_at ?? project.updated_at)}</span>
        </div>
        {project.description && <p className="mt-1 line-clamp-2 text-sm break-words text-muted">{project.description}</p>}
        <p className="mt-2 text-sm text-muted">
          {s.reference_count} reference{s.reference_count === 1 ? "" : "s"} · {s.performance_count} take{s.performance_count === 1 ? "" : "s"} · {s.comparison_count} comparison{s.comparison_count === 1 ? "" : "s"}
        </p>
        {s.latest_pose_difference_deg !== null && (
          <p className="mt-1 text-sm text-muted">
            Latest pose difference {formatDegrees(s.latest_pose_difference_deg, 1)}
            {s.best_pose_difference_deg !== null && ` · Best ${formatDegrees(s.best_pose_difference_deg, 1)}`}
          </p>
        )}
      </Link>
      <div className="mt-3 flex items-center justify-between">
        <Link to={latest ? `/projects/${project.id}/compare/${latest.comparison_id}` : `/projects/${project.id}`}
          className="inline-flex min-h-9 items-center text-sm font-medium text-accent underline-offset-4 hover:underline">
          {latest ? "Latest comparison" : "Open project"}
        </Link>
        <IconButton label={`Delete project ${project.name}`} icon={<Trash2 className="size-4" />} onClick={onDelete} />
      </div>
    </article>
  );
}

function ProjectLibrary({ data }: { data: DashboardData }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const [toDelete, setToDelete] = useState<Project | null>(null);
  const del = useDeleteProject();
  const query = search.trim().toLowerCase();
  const projects = data.projects.filter((p) => [p.name, p.description].some((value) => value.toLowerCase().includes(query)));
  if (sort === "name") projects.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <div className="flex min-h-10 min-w-0 flex-[1_1_12rem] items-center max-sm:basis-full gap-2 rounded-lg border border-border bg-surface px-3 text-sm focus-within:border-accent sm:max-w-sm">
          <Search className="size-4 shrink-0 text-muted" />
          <input type="search" className="min-w-0 flex-1 bg-transparent outline-none! placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" placeholder="Search projects" aria-label="Search projects"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          {search && <IconButton label="Clear search" icon={<X className="size-4" />} onClick={() => setSearch("")} />}
        </div>
        <span aria-live="polite" className="mr-auto text-sm text-muted sm:mr-0 sm:ml-auto">{projects.length} project{projects.length === 1 ? "" : "s"}</span>
        <Select className="w-auto! bg-transparent!" aria-label="Sort projects" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">Recent activity</option>
          <option value="name">Name A–Z</option>
        </Select>
      </div>
      {projects.length === 0 ? (
        <EmptyState title="No matching projects" description="Try a different name or description."
          action={<Button onClick={() => setSearch("")}>Clear search</Button>} />
      ) : (
        <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} latest={data.recent_sessions.find((s) => s.project_id === project.id)}
              onDelete={() => { del.reset(); setToDelete(project); }} />
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={`Delete “${toDelete?.name}”?`}
        description={<>All videos, analyses and comparisons in this project will be permanently deleted from this computer.
          {del.isError && <ErrorBanner className="mt-3" error={del.error} />}</>}
        confirmLabel="Delete project"
        danger
        loading={del.isPending}
        onConfirm={() => toDelete && del.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
    </>
  );
}

const pageStyle = "mx-auto max-w-[1512px] px-5 py-7 md:px-[5%] md:py-12";
const titleStyle = "text-[clamp(2.5rem,4vw,4.5rem)] leading-none font-medium tracking-[-.055em]";

export default function DashboardPage() {
  const { data, isLoading, error, refetch } = useDashboard();
  const [creating, setCreating] = useState(false);
  const { data: system } = useSystemStatus();
  const pose = system?.backends.find((b) => b.id === "mediapipe_pose");
  const empty = data?.projects.length === 0;
  const create = (
    <Button variant="primary" size="lg" onClick={() => setCreating(true)}>
      New project
    </Button>
  );
  return (
    <div className={pageStyle}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className={titleStyle}>Projects</h1>
        {!empty && create}
      </div>
      {error && <ErrorBanner error={error} title="Could not load projects" onRetry={() => void refetch()} className="mb-6" />}
      {isLoading && <Spinner />}
      {system && !system.validation_in_progress && !pose?.available && (
        <Callout className="mb-6" tone="warn" title="Pose analysis is unavailable">
          {pose?.unavailable_reason ?? "Install a pose model to compare videos."}{" "}
          <Link to="/settings?section=files" className="text-accent underline">Check model files</Link>
        </Callout>
      )}
      {empty ? (
        <section className="grid items-center gap-8 border-t border-border py-8 md:grid-cols-[.85fr_1.35fr] md:gap-[7%] md:py-16">
          <div>
            <h2 className="text-3xl leading-tight font-medium tracking-[-.04em] lg:text-4xl">Start with a routine</h2>
            <p className="mt-3 mb-6 max-w-[38ch] text-base leading-relaxed text-muted">
              Create a project for the choreography you’re learning. Add a reference video and your take, then compare them side by side.
            </p>
            {create}
          </div>
          <img src="/dance-study.webp" width="1774" height="887" alt="" className="w-full rounded-xl" />
        </section>
      ) : data && <ProjectLibrary data={data} />}
      <NewProjectModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

export function RecentComparisonsPage() {
  const { data, isLoading, error, refetch } = useDashboard();
  return (
    <div className={pageStyle}>
      <h1 className={titleStyle}>Recent comparisons</h1>
      <p className="mt-3 mb-8 text-muted">Your last 10 comparisons across projects. Open a project for its full history.</p>
      {error && <ErrorBanner error={error} title="Could not load comparisons" onRetry={() => void refetch()} />}
      {isLoading && <Spinner />}
      {data?.recent_sessions.length === 0 && (
        <EmptyState className="border-t border-border" icon={<FolderOpen className="size-6" />} title="No comparisons yet"
          description="Open a project, add two videos and choose Analyze & compare."
          action={<Link to="/projects" className="text-sm font-medium text-accent hover:underline">Go to projects</Link>} />
      )}
      <ul className="divide-y divide-border border-y border-border">
        {data?.recent_sessions.map((s) => (
          <li key={s.comparison_id}>
            <Link to={`/projects/${s.project_id}/compare/${s.comparison_id}`}
              className="group flex items-center gap-3 py-5 transition-colors hover:text-accent sm:gap-6">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-medium tracking-tight">{s.project_name}</h2>
                {s.label && <p className="truncate text-sm text-muted" title={s.label}>{s.label}</p>}
                <p className="mt-1 text-sm text-muted">
                  {relativeTime(s.created_at)}
                  {s.overall_pose_difference_deg !== null && ` · ${formatDegrees(s.overall_pose_difference_deg, 1)} average pose difference`}
                </p>
              </div>
              {s.status === "completed" && <span className="hidden text-sm text-muted sm:inline">{s.n_findings} finding{s.n_findings === 1 ? "" : "s"}</span>}
              <StatusPill status={s.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
