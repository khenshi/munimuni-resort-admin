import { Button, Table, Badge, Card } from "@/components/ui";
import { extrasList } from "../data";
import { statusTone } from "../status";

export function ExtrasSection() {
  return (
    <>
      <div className="flex justify-end mb-4">
        <Button>+ Create Extra</Button>
      </div>
      <Card title="Extras List">
        <Table
          headers={["Name", "Price", "Quantity Type", "Inclusion", "Actions"]}
          rows={extrasList.map((e) => [
            <span className="font-medium">{e.name}</span>,
            e.price,
            e.qty,
            <Badge
              tone={statusTone(
                e.type === "Mandatory" ? "Occupied" : "Available",
              )}
            >
              {e.type === "Mandatory" ? "Occupied" : "Available"}
            </Badge>,

            <div className="flex gap-2.5">
              <Button variant="link">Edit</Button>
              <Button variant="link" className="text-destructive">
                Delete
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
