import { prisma } from "@/lib/db";
import { ArmyClient } from "./ArmyClient";

export const dynamic = "force-dynamic";

export default async function ShadowArmyPage() {
  const artifacts = await prisma.artifact.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <ArmyClient
      artifacts={artifacts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        sourceType: a.sourceType,
        url: a.url,
        tags: JSON.parse(a.tags ?? "[]"),
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}
