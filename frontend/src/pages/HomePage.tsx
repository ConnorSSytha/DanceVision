import { Link, useSearchParams } from "react-router";
import { HeroPhoto } from "@/components/home/HeroPhoto";
import { StartProjectLettering, Wordmark } from "@/components/home/Wordmark";
import { Brand } from "@/components/layout/Brand";
import { NewProjectModal } from "@/components/project/NewProjectModal";
import { Modal } from "@/components/ui";
import "./HomePage.css";

const steps = [
  ["Choose two videos", "Add the choreography you’re learning and a recording of your take. Similar camera angles make poses easier to compare."],
  ["Line up the routine", "Trim to the same section and select your dancer in group shots. DanceVision matches moves and checks for shared music to compare timing."],
  ["Practice a section", "Watch both videos in sync, turn on pose overlays and loop an eight-count. Save another take to see what changed."],
];

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const creating = params.get("new") === "project";
  const closeDialog = () => setParams({}, { replace: true });
  const startProject = (
    <Link className="start-project-link" to="/?new=project" replace aria-haspopup="dialog">
      <StartProjectLettering />
    </Link>
  );

  return (
    <main className="home">
      <HeroPhoto />
      <header className="home-header">
        <Brand className="home-brand" />
        <nav className="flex items-center" aria-label="Main">
          <Link to="/?guide=how-it-works" replace aria-haspopup="dialog">How it works</Link>
          <Link to="/projects">My projects</Link>
        </nav>
      </header>
      <p className="home-description">
        Compare your take with a reference video and see where your poses and timing differ.
      </p>
      {startProject}
      <Wordmark />
      <Modal
        open={params.get("guide") === "how-it-works" && !creating}
        onClose={closeDialog}
        appearance="plain"
        title="How it works"
        footer={startProject}
      >
        <ol className="space-y-6">
          {steps.map(([title, info], index) => (
            <li key={title} className="flex items-baseline gap-4">
              <span className="font-mono text-xs">0{index + 1}</span>
              <div>
                <h3 className="text-lg font-medium tracking-tight">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed">{info}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-7 text-xs">Your videos and results stay on this computer.</p>
      </Modal>
      <NewProjectModal open={creating} onClose={closeDialog} />
    </main>
  );
}
