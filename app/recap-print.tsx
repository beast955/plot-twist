import { Dices, Award } from "lucide-react";
import type { ReactNode } from "react";

export function RecapPrint({
  title,
  caption = "Group recap",
  children,
  art = "photo",
  photo,
}: {
  title: string;
  caption?: string;
  children?: ReactNode;
  photo?: string;
  art?: "photo" | "award" | "dice";
}) {
  const Icon = art === "award" ? Award : Dices;
  return (
    <figure className={"recap-print print-" + art}>
      {art === "photo" ? (
        <img
          src={photo || "/friendship-print.jpg"}
          alt={
            photo ? "Your group photo" : "Eight friends overlooking the water."
          }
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
