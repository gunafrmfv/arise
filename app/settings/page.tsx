import { prisma } from "@/lib/db";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await prisma.setting.findMany();
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const player = await prisma.player.findFirst();

  return (
    <SettingsClient
      graceDays={parseInt(map.grace_days_per_month ?? "10", 10)}
      criticName={map.critic_name ?? "VEX"}
      criticModel={map.critic_model ?? "claude-sonnet-4-6"}
      playerName={player?.name ?? "Player"}
      hasAnthropicKey={!!process.env.ANTHROPIC_API_KEY}
      hasFigmaToken={!!process.env.FIGMA_TOKEN}
    />
  );
}
