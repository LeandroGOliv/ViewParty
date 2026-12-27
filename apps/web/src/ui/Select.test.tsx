import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Select } from "./Select.tsx";

afterEach(cleanup);

it("is named by its label only, and tells the choice", () => {
  const onChange = vi.fn();
  render(
    <Select
      label="Câmera"
      value="a"
      options={[
        ["a", "Integrada"],
        ["b", "USB"],
      ]}
      onChange={onChange}
    />,
  );
  const select = screen.getByRole<HTMLSelectElement>("combobox", {
    name: "Câmera",
  });

  expect(select.value).toBe("a");
  fireEvent.change(select, { target: { value: "b" } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith("b");
});
