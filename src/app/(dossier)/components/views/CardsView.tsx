import type { CardsViewProps } from "../../types";
import { Card } from "../Card";

export function CardsView({ items, extensionById }: CardsViewProps) {
  return (
    <div className="flex flex-col gap-4">
      {items.map((item) => (
        <Card
          key={item.id}
          item={item}
          extension={
            item.extension ? extensionById?.[item.extension] : undefined
          }
        />
      ))}
    </div>
  );
}
