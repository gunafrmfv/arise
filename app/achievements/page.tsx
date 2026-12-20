import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AchievementsPage() {
  const achievements = await prisma.achievement.findMany({ orderBy: { id: "asc" } });
  const unlocked = achievements.filter((a) => a.unlockedAt);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="sys-label text-xl text-bright tracking-widest">[ ACHIEVEMENTS ]</h1>
        <p className="text-mid text-sm tabular-nums">
          {unlocked.length} / {achievements.length} unlocked
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {achievements.map((a) => {
          const isUnlocked = !!a.unlockedAt;
          return (
            <div
              key={a.id}
              className={`panel p-4 ${isUnlocked ? "panel-active" : "opacity-60"}`}
              style={isUnlocked ? { borderColor: "var(--sys-blue)" } : undefined}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-system font-semibold text-hi">
                  {isUnlocked ? a.name : "▨▨▨▨▨▨"}
                </div>
                <span className="text-low text-xs tabular-nums shrink-0">+{a.xp}</span>
              </div>
              <p className="text-mid text-sm mt-1">{isUnlocked ? a.description : a.hint}</p>
              {isUnlocked && (
                <div className="text-sys text-xs mt-2 tabular-nums">
                  {new Date(a.unlockedAt!).toLocaleDateString()}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
