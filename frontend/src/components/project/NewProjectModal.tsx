import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, ErrorBanner, Input, Label, Modal, Textarea } from "@/components/ui";
import { useCreateProject } from "@/hooks/queries";

export function NewProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useCreateProject();
  const navigate = useNavigate();
  const submit = () => {
    if (create.isPending || !name.trim()) return;
    create.mutate(
      { name: name.trim(), description: description.trim() },
      {
        onSuccess: (p) => {
          onClose();
          setName("");
          setDescription("");
          navigate(`/projects/${p.id}`);
        },
      },
    );
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New project"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} loading={create.isPending} disabled={!name.trim()}>
            Create project
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <Label htmlFor="project-name">Project name</Label>
          <Input id="project-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chorus rehearsal" />
        </div>
        <div>
          <Label htmlFor="project-desc" hint="optional">
            Description
          </Label>
          <Textarea id="project-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Notes about the choreography or section" />
        </div>
        {create.isError && <ErrorBanner error={create.error} />}
      </form>
    </Modal>
  );
}
