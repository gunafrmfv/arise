"use client";

import { useMemo, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { createCodexEntry, updateCodexEntry, deleteCodexEntry } from "@/lib/actions";

interface Entry {
  id: number;
  title: string;
  bodyMd: string;
  tags: string[];
  updatedAt: string;
}

export function CodexClient({ entries }: { entries: Entry[] }) {
  const [selected, setSelected] = useState<Entry | null>(null);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [filter, setFilter] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(
    () =>
      entries.filter(
        (e) =>
          !filter ||
          e.title.toLowerCase().includes(filter.toLowerCase()) ||
          e.tags.some((t) => t.toLowerCase().includes(filter.toLowerCase()))
      ),
    [entries, filter]
  );

  function beginCreate() {
    setCreating(true);
    setEditing(false);
    setSelected(null);
    setTitle("");
    setBody("");
    setTags("");
  }

  function beginEdit(e: Entry) {
    setSelected(e);
    setEditing(true);
    setCreating(false);
    setTitle(e.title);
    setBody(e.bodyMd);
    setTags(e.tags.join(", "));
  }

  function save() {
    const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
    startTransition(async () => {
      if (creating) await createCodexEntry(title, body, tagList);
      else if (selected) await updateCodexEntry(selected.id, title, body, tagList);
      setCreating(false);
      setEditing(false);
      setSelected(null);
    });
  }

  const showForm = creating || editing;

  return (
    <div className="grid md:grid-cols-[280px_1fr] gap-4">
      <aside className="space-y-2">
        <div className="flex gap-2">
          <input
            placeholder="Search title or tag…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="text-sm"
          />
          <button className="btn-sys text-xs whitespace-nowrap" onClick={beginCreate}>
            + New
          </button>
        </div>
        <div className="space-y-1 max-h-[70vh] overflow-y-auto pr-1">
          {filtered.map((e) => (
            <button
              key={e.id}
              className={`w-full text-left p-2 border transition-colors ${
                selected?.id === e.id
                  ? "border-[var(--sys-blue)] bg-panel"
                  : "border-edge bg-abyss hover:bg-panel"
              }`}
              onClick={() => {
                setSelected(e);
                setEditing(false);
                setCreating(false);
              }}
            >
              <div className="text-hi text-sm truncate">{e.title}</div>
              <div className="text-low text-xs">
                {e.tags.slice(0, 3).join(" · ")} · {new Date(e.updatedAt).toLocaleDateString()}
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="text-low text-sm p-2">The Codex is empty. Write what you learn.</p>
          )}
        </div>
      </aside>

      <section className="panel p-4 min-h-[60vh]">
        <h2 className="sys-label text-xs text-sys mb-3">[ CODEX ]</h2>
        {showForm ? (
          <div className="space-y-3">
            <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input
              placeholder="Tags, comma-separated"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="text-sm"
            />
            <textarea
              rows={14}
              placeholder="Markdown…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="font-mono text-sm"
            />
            <div className="flex gap-2">
              <button className="btn-sys" disabled={pending || !title.trim()} onClick={save}>
                Save
              </button>
              <button
                className="btn-sys"
                style={{ borderColor: "var(--text-low)", color: "var(--text-low)" }}
                onClick={() => {
                  setCreating(false);
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : selected ? (
          <div>
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-system font-semibold text-xl text-hi">{selected.title}</h3>
              <div className="flex gap-2">
                <button className="btn-sys text-xs" onClick={() => beginEdit(selected)}>
                  Edit
                </button>
                <button
                  className="btn-sys btn-sys-danger text-xs"
                  onClick={() =>
                    startTransition(async () => {
                      await deleteCodexEntry(selected.id);
                      setSelected(null);
                    })
                  }
                >
                  Delete
                </button>
              </div>
            </div>
            <div className="text-low text-xs mt-1">{selected.tags.join(" · ")}</div>
            <div className="markdown-body mt-4">
              <ReactMarkdown>{selected.bodyMd}</ReactMarkdown>
            </div>
          </div>
        ) : (
          <p className="text-mid">Select an entry, or create one.</p>
        )}
      </section>
    </div>
  );
}
