import * as React from "react";

import { cn } from "@/lib/utils";

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white/90 text-slate-950 shadow-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Card };
