import { Button, Table, Badge, Card } from "@/components/ui";
import { inventoryList } from "../data";
import { statusTone } from "../status";

export function AlertsSection() {
  return (
    <>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Low Stock Alerts
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Card>
        <Table
          headers={[
            "Item Name",
            "Current Qty",
            "Minimum Qty",
            "Status",
            "Action",
          ]}
          rows={inventoryList
            .filter(
              (i) => i.status === "Low Stock" || i.status === "Out of Stock",
            )
            .map((i) => [
              <span className="font-medium">{i.name}</span>,
              <span className="font-mono text-destructive font-bold">
                {i.qty}
              </span>,
              i.minStock.toString(),
              <Badge tone={statusTone(i.status)}>{i.status}</Badge>,
              <Button size="sm">Restock</Button>,
            ])}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Out of Stock Items
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Card>
        <Table
          headers={["Item Name", "Last Available Date", "Action"]}
          rows={inventoryList
            .filter((i) => i.status === "Out of Stock")
            .map((i) => [
              <span className="font-medium">{i.name}</span>,
              "Jul 31, 2024",
              <Button size="sm">Create Purchase Order</Button>,
            ])}
        />
      </Card>
    </>
  );
}
