// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TruncatedText,
} from "@/components/ui";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("keeps native table semantics, explicit columns, numeric formatting and pinned actions", () => {
  render(
    <Table
      label="Reservations"
      minWidth={800}
      columns={[{}, { width: 120 }, { width: 104 }]}
    >
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead numeric>Amount</TableHead>
          <TableHead sticky>Details</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>
            <TruncatedText>Family cottage</TruncatedText>
          </TableCell>
          <TableCell numeric>₱2,500.00</TableCell>
          <TableCell sticky>
            <button>View</button>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
  expect(
    screen.getByRole("region", { name: "Reservations table" }),
  ).toHaveAttribute("tabindex", "0");
  expect(screen.getByRole("table")).toHaveStyle({ minWidth: "800px" });
  expect(screen.getByRole("columnheader", { name: "Details" })).toHaveAttribute(
    "scope",
    "col",
  );
  expect(screen.getByRole("columnheader", { name: "Details" })).toHaveClass(
    "sticky",
    "right-0",
  );
  expect(screen.getByRole("cell", { name: "₱2,500.00" })).toHaveClass(
    "text-left",
    "tabular-nums",
    "whitespace-nowrap",
  );
  expect(
    screen.getByRole("button", { name: "View" }).closest("td"),
  ).toHaveClass("sticky", "right-0");
  expect(
    screen.getByRole("columnheader", { name: "Details" }).className,
  ).not.toContain("shadow");
  expect(
    screen.queryByRole("button", { name: "Family cottage" }),
  ).not.toBeInTheDocument();
});
it("fills the container by sharing extra space equally while keeping actions fixed", () => {
  let width = 1000;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    () => width,
  );
  vi.stubGlobal("innerWidth", 1200);
  const { container } = render(
    <Table
      label="Materials"
      columns={[
        { width: 200 },
        { width: 100 },
        { width: 100, mobileWidth: 80, fixed: true },
      ]}
    >
      <TableBody>
        <TableRow>
          <TableCell>Material</TableCell>
          <TableCell>Status</TableCell>
          <TableCell sticky>View</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
  const columns = container.querySelectorAll("col");
  expect(screen.getByRole("table")).toHaveClass("w-full");
  expect(columns[0]).toHaveStyle({ width: "500px" });
  expect(columns[1]).toHaveStyle({ width: "400px" });
  expect(columns[2]).toHaveStyle({ width: "100px" });
  width = 320;
  vi.stubGlobal("innerWidth", 390);
  fireEvent(window, new Event("resize"));
  expect(columns[0]).toHaveStyle({ width: "200px" });
  expect(columns[1]).toHaveStyle({ width: "100px" });
  expect(columns[2]).toHaveStyle({ width: "80px" });
  expect(screen.getByRole("table")).toHaveStyle({ minWidth: "380px" });
});
it("reveals full clipped text by focus or tap and dismisses with Escape, outside interaction and scrolling", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(300);
  const full = "A very long cottage name that must remain available in full";
  render(<TruncatedText>{full}</TruncatedText>);
  const trigger = await screen.findByRole("button", { name: full });
  fireEvent.focus(trigger);
  expect(screen.getByRole("tooltip")).toHaveTextContent(full);
  expect(trigger).toHaveAttribute(
    "aria-describedby",
    screen.getByRole("tooltip").id,
  );
  fireEvent.keyDown(trigger, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  expect(screen.getByRole("tooltip")).toHaveTextContent(full);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.pointerEnter(trigger);
  expect(screen.getByRole("tooltip")).toHaveTextContent(full);
  fireEvent.scroll(window);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});
it("removes the disclosure control when a resize makes the complete value fit", async () => {
  let width = 80;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    () => width,
  );
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(200);
  render(<TruncatedText>Seaside Family Cottage</TruncatedText>);
  await screen.findByRole("button", { name: "Seaside Family Cottage" });
  width = 300;
  fireEvent(window, new Event("resize"));
  await waitFor(() =>
    expect(screen.queryByRole("button")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Seaside Family Cottage")).toBeInTheDocument();
});
