import { Btn, Table, StatusBadge, Card, DataText } from "@/components/ui";
import { lowStockItems } from "../dashboard-data";

interface LowStockAlertProps {
  go: (page: string) => void;
}

export function LowStockAlert({ go }: LowStockAlertProps) {
  return (
    <Card
      title="Low stock alert"
      action={
        <Btn size="sm" variant="ghost" onClick={() => go("inventory")}>
          View inventory →
        </Btn>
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
          <DataText key={r[1]} style={{ color: "#b91c1c", fontWeight: 600 }}>
            {r[2]}
          </DataText>,
          r[3],
          <StatusBadge key={`${r[1]}-s`} status={r[4]} />,
          <Btn key={`${r[1]}-b`} size="sm" variant="secondary">
            Restock
          </Btn>,
        ])}
      />
    </Card>
  );
}
