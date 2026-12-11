import { Dices, Award } from "lucide-react";
import type { ReactNode } from "react";

export function RecapPrint({
  title,
  caption = "Group recap",
  children,
  art = "photo",
}: {
  title: string;
  caption?: string;
  children?: ReactNode;
  art?: "photo" | "award" | "dice";
}) {
  const Icon = art === "award" ? Award : Dices;
  return (
    <figure className={"recap-print print-" + art}>
      {art === "photo" ? (
        <img
          src="/friendship-print.jpg"
          alt="Eight friends with their arms around one another, looking out over the water."
          width="1500"
          height="844"
        />
      ) : (
        <div className="print-engraving" aria-hidden="true">
          <Icon strokeWidth={1.1} />
        </div>
      )}
      <div className="print-title" aria-hidden="true">
        <span>{caption}</span>
        <strong>{title}</strong>
      </div>
      {children}
      <figcaption>
        <span>Plot Twist</span>
        <span>2026</span>
      </figcaption>
    </figure>
  );
}
