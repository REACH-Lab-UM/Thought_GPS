import Image from "next/image";

import type { SummaryItem as SummaryItemType } from "@/lib/types";

// One read-only accomplishment step inside the progress summary panel.
export function SummaryItem({
  item,
}: {
  item: SummaryItemType;
}) {
  return (
    <article className="summary-item">
      <div className="summary-step-marker" aria-hidden="true">
        <Image alt="" height={36} src={item.planet} width={36} />
      </div>
      <div className="summary-item-copy">
        <span>{item.stage}</span>
        <h4>
          <strong>{item.title}</strong>
          {item.therapyTerm && <span> - {item.therapyTerm}</span>}
        </h4>
        <p>{item.description}</p>
      </div>
    </article>
  );
}
