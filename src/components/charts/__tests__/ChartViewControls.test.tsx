// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it } from "vitest";
import { ChartViewControls, useChartView } from "../ChartViewControls";

function View({ expanded }: { expanded: boolean }) {
  const view = useChartView(expanded ? "6M" : "1D", expanded ? "candlestick" : "area");
  return (
    <>
      <ChartViewControls view={view} />
      <button onClick={() => view.rendererProps.onChartTypeChange("line")}>Select line</button>
      <button onClick={() => view.rendererProps.onToggleIndicator("vwap")}>Toggle VWAP</button>
      <p>{view.rendererProps.chartType} / {[...view.rendererProps.activeIndicators].join(", ")}</p>
      <Link to={`${expanded ? "/stocks/CPHI" : "/chart/CPHI"}?${view.settings}`}>
        {expanded ? "Exit" : "Expand"}
      </Link>
    </>
  );
}

it("preserves a stock chart's settings when expanding and returning", () => {
  render(
    <MemoryRouter initialEntries={["/stocks/CPHI"]}>
      <Routes>
        <Route path="/stocks/:ticker" element={<View expanded={false} />} />
        <Route path="/chart/:ticker" element={<View expanded />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Interval"), { target: { value: "15" } });
  fireEvent.change(screen.getByLabelText("Session"), { target: { value: "regular" } });
  fireEvent.click(screen.getByText("Select line"));
  fireEvent.click(screen.getByText("Toggle VWAP"));
  fireEvent.click(screen.getByText("Expand"));
  expect(screen.getByText("line / volume, vwap")).toBeTruthy();
  expect((screen.getByLabelText("Interval") as HTMLSelectElement).value).toBe("15");
  expect((screen.getByLabelText("Session") as HTMLSelectElement).value).toBe("regular");
  fireEvent.click(screen.getByRole("button", { name: "5D" }));
  fireEvent.click(screen.getByText("Exit"));
  expect(screen.getByRole("button", { name: "5D" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("line / volume, vwap")).toBeTruthy();
});
