import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

// Small annotation control used by the progress signal detail panel.
export function RatingButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon?: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      className={active ? "active" : ""}
      onClick={onClick}
      type="button"
      variant="outline"
    >
      {icon}
      {label}
    </Button>
  );
}
