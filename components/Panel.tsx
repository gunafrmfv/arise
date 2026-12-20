import { ReactNode } from "react";

export function Panel({
  title,
  children,
  active = false,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  active?: boolean;
  className?: string;
}) {
  return (
    <section className={`panel ${active ? "panel-active" : ""} p-4 ${className}`}>
      {title && (
        <h2 className="sys-label text-xs text-sys mb-3 tracking-widest">[ {title} ]</h2>
      )}
      {children}
    </section>
  );
}
