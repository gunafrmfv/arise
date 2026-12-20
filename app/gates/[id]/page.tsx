import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { GateDetail } from "./GateDetail";

export const dynamic = "force-dynamic";

export default async function GatePage({ params }: { params: { id: string } }) {
  const gate = await prisma.gate.findUnique({
    where: { id: parseInt(params.id, 10) },
    include: { objectives: { orderBy: { id: "asc" } } },
  });
  if (!gate) notFound();

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Link href="/gates" className="text-low text-xs sys-label hover:text-mid">
        ← Gates
      </Link>
      <GateDetail
        gate={{
          id: gate.id,
          name: gate.name,
          client: gate.client,
          rank: gate.rank,
          description: gate.description,
          status: gate.status,
          summaryMd: gate.summaryMd,
          deadline: gate.deadline?.toISOString() ?? null,
          objectives: gate.objectives.map((o) => ({
            id: o.id,
            name: o.name,
            status: o.status,
            estMinutes: o.estMinutes,
          })),
        }}
      />
    </div>
  );
}
