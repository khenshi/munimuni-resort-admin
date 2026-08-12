import { Btn, Table, StatusBadge, Card, ActionBtn } from "@/components/ui";
import { extrasList } from "../data";

export function ExtrasSection() {
  return (
    <>
      <div className="flex justify-end [margin-bottom:16px]">
        <Btn>+ Create Extra</Btn>
      </div>
      <Card title="Extras List">
        <Table
          headers={["Name", "Price", "Quantity Type", "Inclusion", "Actions"]}
          rows={extrasList.map((e) => [
            <span className="font-medium">{e.name}</span>,
            e.price,
            e.qty,
            <StatusBadge
              status={e.type === "Mandatory" ? "Occupied" : "Available"}
            />,

            <div className="flex [gap:10px]">
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
