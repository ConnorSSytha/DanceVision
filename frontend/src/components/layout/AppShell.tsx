import { Activity, CircleAlert, Loader2, Menu, Settings, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useMatch } from "react-router";
import { ErrorBanner, IconButton, Modal, ProgressBar, cn } from "@/components/ui";
import { useCancelJob, useSystemStatus } from "@/hooks/queries";
import { useActiveJobs, useJobConnection } from "@/hooks/useJobs";
import type { Job } from "@/types/api";
import { Brand } from "./Brand";

const JOB_LABEL: Record<Job["type"], string> = {
  ingest_video: "Preparing video",
  segmentation: "SAM 2 tracking",
  pose_analysis: "Pose analysis",
  comparison: "Comparing",
  validate_models: "Validating models",
  download_model: "Downloading model",
  beat_analysis: "Beat analysis",
  precision3d: "Precision 3D",
};

function ActivityMenu() {
  const [open, setOpen] = useState(false);
  const jobs = useActiveJobs();
  const cancel = useCancelJob();
  const connection = useJobConnection();
  const { data, isError } = useSystemStatus();
  const pose = data?.backends.find((b) => b.id === "mediapipe_pose");
  const status = connection !== "open" ? "Reconnecting…" : isError ? "System unavailable"
    : !data ? "Checking models…" : data.validation_in_progress ? "Validating models…"
    : !pose?.available ? "Pose model unavailable" : "Local processing";
  const issue = isError || connection !== "open" || (data && !data.validation_in_progress && !pose?.available);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glass-button inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs text-muted hover:text-text"
        aria-label={`Activity, ${status}, ${jobs.length} running`}
        aria-haspopup="dialog"
      >
        {jobs.length ? <Loader2 className="size-4 animate-spin text-accent" /> :
          issue ? <CircleAlert className="size-4 text-warn" /> : <span className="size-2 rounded-full bg-ok" />}
        {jobs.length ? `${jobs.length} running` : status}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Activity">
        {cancel.isError && <ErrorBanner error={cancel.error} />}
        {jobs.length === 0 && <p className="py-4 text-sm text-muted">No jobs running.</p>}
        <ul className="divide-y divide-border">
          {jobs.map((j) => (
            <li key={j.id} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-medium"><Activity className="size-4" />{JOB_LABEL[j.type] ?? j.type}</span>
                <IconButton label="Cancel job" icon={<X className="size-4" />} onClick={() => cancel.mutate(j.id)} />
              </div>
              <ProgressBar value={j.progress} indeterminate={j.status === "queued"} className="mt-1.5" />
              <p className="mt-2 text-xs text-muted">{j.status === "queued" ? j.message ?? "Queued" : j.stage ?? j.message}</p>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-border pt-4 text-sm text-muted">
          <p>{connection === "open" ? "Live updates connected" : "Reconnecting to the local server…"}</p>
          <p>{!data ? status : pose?.available ? "MediaPipe Pose is available." : "Pose model unavailable."}</p>
          <p>Videos and results stay on this computer.</p>
          <Link to="/settings" onClick={() => setOpen(false)} className="inline-block pt-2 font-medium text-accent hover:underline">System details</Link>
        </div>
      </Modal>
    </>
  );
}

function Navigation({ mobile = false, onChoose }: { mobile?: boolean; onChoose?: () => void }) {
  const match = useMatch("/projects/:projectId/compare/:comparisonId");
  const links = [
    ...(mobile ? [{ to: "/", label: "Home" }] : []),
    { to: "/projects", label: "Projects" },
    ...(mobile && match ? [{ to: `/projects/${match.params.projectId}`, label: "Current project" }] : []),
    { to: "/comparisons", label: "Recent comparisons" },
    { to: "/settings", label: "System" },
  ];
  return (
    <nav aria-label="Main" data-testid={mobile ? "sidebar" : undefined}
      className={mobile ? "flex flex-col" : "hidden h-full gap-7 md:flex"}>
      {links.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to !== "/projects"}
          onClick={onChoose}
          className={({ isActive }) => cn(
            "flex items-center text-sm font-medium transition-colors hover:text-text",
            mobile ? "min-h-12 border-b border-border last:border-none" : "border-b-2 pt-0.5",
            isActive ? "text-accent md:border-accent" : "text-muted md:border-transparent",
          )}
        >
          {to === "/settings" && <Settings aria-hidden className="mr-1.5 size-4" />}{label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    setNavOpen(false);
    if (main.current) main.current.scrollTop = 0;
  }, [pathname]);

  return (
    <div className="flex h-dvh flex-col">
      <header className="shrink-0 border-b border-border bg-bg" data-testid="mobile-topbar">
        <div className="mx-auto flex h-14 max-w-[1740px] items-center gap-4 px-4 md:h-16 md:gap-10 md:px-8">
          <Brand className="h-6 text-text transition-colors hover:text-accent md:h-7" />
          <Navigation />
          <div className="ml-auto"><ActivityMenu /></div>
          <IconButton label="Menu" className="md:hidden!" icon={<Menu className="size-5" />}
            onClick={() => setNavOpen(true)} data-testid="open-nav" />
        </div>
      </header>
      <Modal open={navOpen} onClose={() => setNavOpen(false)} size="sm" title="Menu">
        <Navigation mobile onChoose={() => setNavOpen(false)} />
      </Modal>
      <main ref={main} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
