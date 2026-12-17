import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { StudioNavigation, type StudioTab } from "./StudioNavigation";

function Tools() {
  const [tab, setTab] = useState<StudioTab>("coaching");
  return <StudioNavigation tab={tab} onOpen={setTab} findings={3} confirmMusic />;
}

describe("Studio navigation", () => {
  it("switches tools with the keyboard without sending arrow keys to playback", () => {
    const seek = vi.fn();
    render(<div onKeyDown={seek}><Tools /></div>);
    const coaching = screen.getByRole("tab", { name: "Coaching" });
    const music = screen.getByRole("tab", { name: "Music sync" });
    const precision = screen.getByRole("tab", { name: "Precision 3D" });
    expect(coaching).toHaveAttribute("aria-selected", "true");
    expect(music).toHaveAccessibleDescription("Confirm music sync");
    fireEvent.keyDown(coaching, { key: "ArrowRight" });
    expect(music).toHaveFocus();
    expect(music).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(music, { key: "End" });
    expect(precision).toHaveFocus();
    expect(precision).toHaveAttribute("aria-controls", "studio-panel-precision");
    fireEvent.keyDown(precision, { key: "ArrowRight" });
    expect(coaching).toHaveFocus();
    expect(seek).not.toHaveBeenCalled();
  });

  it("jumps to the players or counts without changing the active tool", () => {
    render(
      <>
        <Tools />
        <section id="studio-playback" tabIndex={-1} aria-label="Videos" />
        <section id="studio-timeline" tabIndex={-1} aria-label="Counts" />
      </>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Tracking" }));
    for (const [button, name] of [[/Playback/, "Videos"], [/8-counts/, "Counts"]] as const) {
      const section = screen.getByRole("region", { name });
      section.scrollIntoView = vi.fn();
      fireEvent.click(screen.getByRole("button", { name: button }));
      expect(section).toHaveFocus();
      expect(section.scrollIntoView).toHaveBeenCalledWith({ block: "start" });
    }
    expect(screen.getByRole("tab", { name: "Tracking" })).toHaveAttribute("aria-selected", "true");
  });
});
