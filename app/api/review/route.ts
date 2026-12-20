// Submission intake + Critic review endpoint (§5.2, §5.3).
// Accepts multipart form: questId, rationaleMd, figmaUrl, files[] (png/jpg/webp/pdf).

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { runReview, applyVerdict } from "@/lib/critic/review";
import { fetchFigmaRenders } from "@/lib/critic/figma";

export const maxDuration = 300;

const SUBMISSIONS_DIR = path.join(process.cwd(), "data", "submissions");

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const questId = parseInt(String(form.get("questId") ?? ""), 10);
    const rationaleMd = String(form.get("rationaleMd") ?? "");
    const figmaUrl = String(form.get("figmaUrl") ?? "").trim();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);

    if (!questId) {
      return NextResponse.json({ error: "Missing questId" }, { status: 400 });
    }
    const quest = await prisma.quest.findUnique({ where: { id: questId } });
    if (!quest) return NextResponse.json({ error: "Quest not found" }, { status: 404 });
    if (quest.status === "CLEARED") {
      return NextResponse.json({ error: "Quest already cleared" }, { status: 400 });
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY is not set. Add it to .env.local and restart." },
        { status: 500 }
      );
    }

    const attempt = (await prisma.submission.count({ where: { questId } })) + 1;

    // Store uploads locally
    fs.mkdirSync(SUBMISSIONS_DIR, { recursive: true });
    const storedPaths: string[] = [];
    const images: { mediaType: string; data: Buffer }[] = [];
    const pdfs: Buffer[] = [];

    for (const file of files.slice(0, 8)) {
      const buf = Buffer.from(await file.arrayBuffer());
      const safeName = `${Date.now()}-${file.name.replace(/[^\w.\-]/g, "_")}`;
      const dest = path.join(SUBMISSIONS_DIR, safeName);
      fs.writeFileSync(dest, buf);
      storedPaths.push(path.join("data", "submissions", safeName));
      if (file.type === "application/pdf") pdfs.push(buf);
      else images.push({ mediaType: file.type, data: buf });
    }

    // Figma renders
    if (figmaUrl) {
      const renders = await fetchFigmaRenders(figmaUrl);
      for (const r of renders) {
        const safeName = `${Date.now()}-figma-${r.nodeId.replace(/[^\w]/g, "_")}.png`;
        const dest = path.join(SUBMISSIONS_DIR, safeName);
        fs.writeFileSync(dest, r.data);
        storedPaths.push(path.join("data", "submissions", safeName));
        images.push({ mediaType: "image/png", data: r.data });
      }
    }

    if (images.length === 0 && pdfs.length === 0 && !rationaleMd.trim()) {
      return NextResponse.json(
        { error: "Nothing to review — attach images, a Figma link, or rationale." },
        { status: 400 }
      );
    }

    const submission = await prisma.submission.create({
      data: {
        questId,
        attempt,
        rationaleMd,
        figmaUrl,
        files: JSON.stringify(storedPaths),
      },
    });

    await prisma.quest.updateMany({
      where: { id: questId, status: { in: ["AVAILABLE", "IN_PROGRESS"] } },
      data: { status: "SUBMITTED" },
    });

    const { verdict, tokensUsed } = await runReview({
      questId,
      attempt,
      rationaleMd,
      figmaUrl,
      images,
      pdfs,
    });

    await applyVerdict(submission.id, questId, attempt, verdict, tokensUsed);

    return NextResponse.json({ verdict: verdict.verdict, overallScore: verdict.overall_score, tokensUsed });
  } catch (e) {
    console.error("Review error:", e);
    const message = e instanceof Error ? e.message : "Review failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
