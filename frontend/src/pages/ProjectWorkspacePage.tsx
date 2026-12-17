import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ComparePanel, ComparisonHistory } from "@/components/project/ComparePanel";
import { PairColumn } from "@/components/project/PairColumn";
import { UploadDropzone } from "@/components/project/UploadDropzone";
import { VideoPanel } from "@/components/project/VideoPanel";
import {
  Button,
  ConfirmDialog,
  ErrorBanner,
  Input,
  Label,
  Modal,
  cn,
  Spinner,
  Textarea,
} from "@/components/ui";
import { VideoPair, type PairSide } from "@/components/video/VideoPair";
import { useDeleteProject, useProject, useUpdateProject } from "@/hooks/queries";
import { useLatestAnalyses } from "@/hooks/useLatestAnalyses";
import type { PoseAnalysis, ProjectDetail, Video } from "@/types/api";

function EditProjectModal({ project, onClose, onDelete }: { project: ProjectDetail; onClose: () => void; onDelete: () => void }) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const update = useUpdateProject(project.id);
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit project"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={update.isPending}
            disabled={!name.trim()}
            onClick={() => update.mutate({ name: name.trim(), description }, { onSuccess: onClose })}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="edit-name">Name</Label>
          <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="edit-desc">Description</Label>
          <Textarea id="edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {update.isError && <ErrorBanner error={update.error} />}
        <div className="border-t border-border pt-3">
          <Button variant="ghost" size="sm" icon={<Trash2 className="size-4" />} onClick={onDelete}>
            Delete project
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const byCreated = (a: Video, b: Video) => a.created_at.localeCompare(b.created_at);
const aspect = (v: Video | undefined) => (v?.width && v.height ? v.width / v.height : null);

/** Pick the shown video: the requested one if it exists, else the default. */
function pick(list: Video[], requested: string | null, fallback: () => Video | undefined): Video | undefined {
  return list.find((v) => v.id === requested) ?? fallback();
}

/** One side of the practice pair: the editor when ready, else its status row, else an upload area. */
function PairSlot({
  side,
  video,
  alternatives,
  onChoose,
  project,
  analysis,
  expanded,
  onToggleExpand,
  active,
  onActivate,
}: {
  side: PairSide;
  video: Video | undefined;
  alternatives: Video[];
  onChoose: (id: string) => void;
  project: ProjectDetail;
  analysis: PoseAnalysis | null | undefined;
  expanded: boolean;
  onToggleExpand: () => void;
  active: boolean;
  onActivate: () => void;
}) {
  if (video?.status === "ready") {
    return (
      <PairColumn
        key={video.id}
        video={video}
        alternatives={alternatives}
        onChoose={onChoose}
        analysis={analysis}
        expanded={expanded}
        onToggleExpand={onToggleExpand}
        active={active}
        onActivate={onActivate}
      />
    );
  }
  if (video) {
    return (
      <div data-testid={`pair-placeholder-${side}`}>
        <VideoPanel video={video} projectId={project.id} />
      </div>
    );
  }
  const reference = side === "reference";
  return (
    <UploadDropzone
      projectId={project.id}
      role={side}
      title={reference ? "Reference video" : "Your take"}
      description={reference ? "The choreography you’re learning" : "Your recording of the same routine"}
    />
  );
}

export default function ProjectWorkspacePage() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const { data: project, isLoading, error, refetch } = useProject(projectId);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [expanded, setExpanded] = useState<PairSide | null>(null);
  const [active, setActive] = useState<PairSide>("reference");
  const del = useDeleteProject();
  const pair = useRef<HTMLElement>(null);
  const section = search.get("view");
  const view = section === "videos" || section === "comparisons" ? section : "setup";
  useEffect(() => {
    if (view === "setup") return;
    setExpanded(null);
    pair.current?.querySelectorAll("video").forEach((video) => video.pause());
  }, [view]);

  const viewLink = (target: string) => {
    const params = new URLSearchParams(search);
    if (target === "setup") params.delete("view");
    else params.set("view", target);
    return { search: params.toString() };
  };

  const videos = useMemo(() => project?.videos ?? [], [project?.videos]);
  const references = useMemo(() => videos.filter((v) => v.role === "reference").sort(byCreated), [videos]);
  const performances = useMemo(() => videos.filter((v) => v.role === "performance").sort(byCreated), [videos]);
  const latestAnalyses = useLatestAnalyses(videos.filter((v) => v.status === "ready").map((v) => v.id));

  // The pair: ?ref= / ?perf= when given, else the first ready reference and the newest ready take.
  const pairRef = pick(references, search.get("ref"), () => references.find((v) => v.status === "ready") ?? references[0]);
  const pairPerf = pick(performances, search.get("perf"), () => [...performances].reverse().find((v) => v.status === "ready") ?? performances.at(-1));
  const choose = useCallback(
    (side: PairSide, id: string) => {
      setSearch(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("view");
          next.set(side === "reference" ? "ref" : "perf", id);
          return next;
        },
        { replace: true },
      );
    },
    [setSearch],
  );

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  if (isLoading) {
    return (
      <div className="px-4 py-5 md:px-8 md:py-8">
        <Spinner />
      </div>
    );
  }
  if (error || !project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5 md:px-8 md:py-8">
        <ErrorBanner error={error ?? new Error("Project not found")} title="Could not open this project" onRetry={() => void refetch()} />
        <Link to="/projects" className="mt-4 inline-block text-sm text-accent hover:underline">
          Back to projects
        </Link>
      </div>
    );
  }

  const views = [
    ["setup", "Setup", null],
    ["videos", "Video library", videos.length],
    ["comparisons", "Comparisons", project.comparisons.length],
  ] as const;
  const showInPair = (side: PairSide, id: string) => {
    setExpanded(null);
    choose(side, id);
    requestAnimationFrame(() => {
      pair.current?.focus({ preventScroll: true });
      pair.current?.scrollIntoView({ block: "nearest" });
    });
  };
  const toggle = (side: PairSide) => setExpanded((e) => (e === side ? null : side));

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-5 md:px-8 md:py-6">
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-medium tracking-[-.04em] break-words sm:text-3xl">{project.name}</h1>
          {project.description && <p className="mt-1 text-sm break-words text-muted">{project.description}</p>}
        </div>
        <button type="button" className="min-h-10 shrink-0 text-sm font-medium text-muted underline-offset-4 hover:text-text hover:underline" onClick={() => setEditing(true)}>
          Edit project
        </button>
      </header>
      <nav aria-label="Project" className="mt-3 mb-5 flex items-center gap-4 border-b border-border text-sm sm:gap-7 sm:text-base">
        {views.map(([key, label, count]) => (
          <Link key={key} to={viewLink(key)} replace aria-current={view === key ? "page" : undefined}
            className={cn("-mb-px flex min-h-11 items-center gap-1.5 border-b-2 font-medium",
              view === key ? "border-accent text-accent" : "border-transparent text-muted hover:text-text")}>
            {key === "videos" ? <span>Video<span className="hidden sm:inline"> library</span><span className="sm:hidden">s</span></span> : label}
            {count !== null && <span className="tabular text-sm font-normal text-muted max-[359px]:hidden">{count}</span>}
          </Link>
        ))}
      </nav>
      {/* Keep both editors mounted so a library visit preserves drafts and playheads. */}
      <section ref={pair} hidden={view !== "setup"} tabIndex={-1} aria-label="Practice pair" className="scroll-mt-4" data-testid="practice-pair">
        <ComparePanel projectId={project.id} reference={pairRef} performance={pairPerf} />
        <VideoPair
          aspects={[aspect(pairRef), aspect(pairPerf)]}
          expanded={expanded}
          reference={
            <PairSlot
              side="reference"
              video={pairRef}
              alternatives={references.filter((v) => v.status === "ready")}
              onChoose={(id) => choose("reference", id)}
              project={project}
              analysis={pairRef ? latestAnalyses[pairRef.id] : null}
              expanded={expanded === "reference"}
              onToggleExpand={() => toggle("reference")}
              active={view === "setup" && active === "reference"}
              onActivate={() => setActive("reference")}
            />
          }
          performance={
            <PairSlot
              side="performance"
              video={pairPerf}
              alternatives={performances.filter((v) => v.status === "ready")}
              onChoose={(id) => choose("performance", id)}
              project={project}
              analysis={pairPerf ? latestAnalyses[pairPerf.id] : null}
              expanded={expanded === "performance"}
              onToggleExpand={() => toggle("performance")}
              active={view === "setup" && active === "performance"}
              onActivate={() => setActive("performance")}
            />
          }
        />
      </section>

      <section hidden={view !== "videos"} aria-label="Video library" data-testid="takes">
        <div className="mx-auto max-w-4xl space-y-4">
          {performances.length > 0 ? (
            <UploadDropzone
              projectId={project.id}
              role="performance"
              compact
              title="Upload another take"
              onUploaded={(v) => showInPair("performance", v.id)}
            />
          ) : (
            <Link to={viewLink("setup")} replace className="inline-block py-2 text-accent underline-offset-4 hover:underline">
              {references.length ? "Add your take in Setup" : "Add your videos in Setup"}
            </Link>
          )}
          {view === "videos" && [...references, ...performances].map((v) => (
            <VideoPanel
              key={v.id}
              video={v}
              projectId={project.id}
              inPair={v.id === pairRef?.id || v.id === pairPerf?.id}
              onShowInPair={() => showInPair(v.role === "reference" ? "reference" : "performance", v.id)}
            />
          ))}
        </div>
      </section>

      <section hidden={view !== "comparisons"} className="mx-auto max-w-4xl" aria-label="Comparisons">
        {project.comparisons.length ? (
          <ComparisonHistory project={project} />
        ) : (
          <div className="py-12 text-center">
            <h2 className="text-xl font-medium tracking-tight">No comparisons yet</h2>
            <p className="mt-2 text-sm text-muted">Compare a take with your reference to save the results here.</p>
            <Link to={viewLink("setup")} replace className="mt-4 inline-block text-accent hover:underline">Set up your videos</Link>
          </div>
        )}
      </section>

      {editing && (
        <EditProjectModal
          project={project}
          onClose={() => setEditing(false)}
          onDelete={() => { setEditing(false); setDeleting(true); }}
        />
      )}
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete "${project.name}"?`}
        description="All videos, analyses and comparisons in this project are permanently deleted from this computer."
        confirmLabel="Delete project"
        danger
        loading={del.isPending}
        onConfirm={() => del.mutate(project.id, { onSuccess: () => navigate("/projects") })}
      />
    </div>
  );
}
