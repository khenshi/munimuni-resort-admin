// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DescriptionPreview } from "@/app/(dashboard)/accommodations/components/description-preview";

afterEach(cleanup);

describe("consistent accommodation description previews", () => {
  it.each([
    "Short description",
    "Wide letters WWW ".repeat(20).trim(),
    "Narrow letters iii ".repeat(20).trim(),
  ])(
    "uses the same single-line width regardless of text: %s",
    (description) => {
      render(<DescriptionPreview description={description} />);
      expect(screen.getByText(description)).toHaveClass("w-64", "truncate");
      expect(screen.getByText(description)).toHaveAttribute(
        "title",
        description,
      );
    },
  );

  it.each([null, "", "   "])(
    "shows a fallback for missing descriptions",
    (description) => {
      render(<DescriptionPreview description={description} />);
      expect(screen.getByText("No description")).toHaveClass(
        "w-64",
        "truncate",
      );
    },
  );
});
