import { describe, expect, it } from "vitest";

import { formatYen } from "./format";

describe("formatYen", () => {
  it("3桁ごとにカンマを入れる", () => {
    expect(formatYen(1234567)).toBe("1,234,567");
  });

  it("0 と小数を扱える", () => {
    expect(formatYen(0)).toBe("0");
    expect(formatYen(9999.5)).toBe("10,000");
  });
});
