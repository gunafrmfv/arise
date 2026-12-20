import { prisma } from "@/lib/db";
import { CodexClient } from "./CodexClient";

export const dynamic = "force-dynamic";

export default async function CodexPage() {
  const entries = await prisma.codexEntry.findMany({ orderBy: { updatedAt: "desc" } });
  return (
    <CodexClient
      entries={entries.map((e) => ({
        id: e.id,
        title: e.title,
        bodyMd: e.bodyMd,
        tags: JSON.parse(e.tags ?? "[]"),
        updatedAt: e.updatedAt.toISOString(),
      }))}
    />
  );
}
