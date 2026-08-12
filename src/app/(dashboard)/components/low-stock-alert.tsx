import { Button, Table, Badge, Card } from "@/components/ui";
import { lowStockItems } from "../dashboard-data";
import { statusTone } from "../status";

interface LowStockAlertProps {
  go: (page: string) => void;
}

export function LowStockAlert({ go }: LowStockAlertProps) {
  return (
    <Card
      title="Low stock alert"
      action={
        <Button size="sm" variant="ghost" onClick={() => go("inventory")}>
          View inventory →
        </Button>
      }
    >
      <Table
        headers={[
          "Category",
          "Item",
          "Remaining",
          "Min. qty",
          "Status",
          "Action",
        ]}
        rows={lowStockItems.map((r) => [
          r[0],
          r[1],
          <span
            key={r[1]}
            className="whitespace-nowrap font-mono text-xs font-semibold text-destructive"
          >
            {r[2]}
          </span>,
          r[3],
          <Badge key={`${r[1]}-s`} tone={statusTone(r[4])}>
            {r[4]}
          </Badge>,
          <Button key={`${r[1]}-b`} size="sm" variant="secondary">
            Restock
          </Button>,
        ])}
      />
    </Card>
  );
}
