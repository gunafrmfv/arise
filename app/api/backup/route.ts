import fs from "fs";
import path from "path";

export async function GET() {
  const dbPath = path.join(process.cwd(), "data", "arise.db");
  if (!fs.existsSync(dbPath)) {
    return new Response("Database not found", { status: 404 });
  }
  const file = fs.readFileSync(dbPath);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="arise-${stamp}.db"`,
    },
  });
}
