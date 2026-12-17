import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Video } from "@/types/api";
import { ComparePanel } from "./ComparePanel";

const create = vi.fn();
vi.mock("@/hooks/queries", () => ({
  useCreateComparison: () => ({ mutate: create }),
  useSystemStatus: () => ({ data: undefined }),
}));

const reference = { id: "ref", label: "Reference", status: "ready" } as Video;
const take = { id: "first", label: "Take one", status: "ready" } as Video;
function pair(performance?: Video) {
  return (
    <MemoryRouter>
      <ComparePanel projectId="project" reference={reference} performance={performance} />
    </MemoryRouter>
  );
}

describe("Workspace comparison controls", () => {
  beforeEach(() => { create.mockClear(); });

  it("waits for the displayed take, even when the previous take was ready", () => {
    const { rerender } = render(pair(take));
    const run = screen.getByRole("button", { name: "Analyze & compare" });
    expect(run).toBeEnabled();
    rerender(pair({ ...take, id: "next", status: "processing" }));
    expect(run).toBeDisabled();
    rerender(pair({ ...take, id: "next", status: "failed" }));
    expect(run).toBeDisabled();
    rerender(pair());
    expect(run).toBeDisabled();
    expect(create).not.toHaveBeenCalled();
    rerender(pair({ ...take, id: "next" }));
    fireEvent.click(run);
    expect(create.mock.calls[0][0]).toMatchObject({
      reference_video_id: "ref",
      performance_video_id: "next",
      analysis: { mode: "standard" },
    });
  });

  it("reveals the tracker options only for Thorough and keeps unavailable SAM 3 disabled", () => {
    render(pair(take));
    expect(screen.queryByRole("group", { name: "Dancer tracker" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Thorough analysis" }));
    expect(screen.getByRole("radio", { name: /SAM 2.1/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /SAM 3/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Analyze & compare" }));
    expect(create.mock.calls[0][0].analysis).toEqual({ backend: "mediapipe", mode: "thorough" });
  });
});
