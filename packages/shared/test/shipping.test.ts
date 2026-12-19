import { describe, expect, it } from "vitest";
import {
  calculateFrozenDeliveryPaise,
  calculatePackagingShippingPaise,
} from "../src/index";

describe("Stage 4 shipping and local delivery calculation", () => {
  const rule = {
    baseChargePaise: 6000,
    perExtra500gPaise: 1800,
    freeAbovePaise: 250000,
  };

  it("applies base slab up to 1000g", () => {
    expect(
      calculatePackagingShippingPaise({
        totalWeightGrams: 850,
        subtotalPaise: 50000,
        rule,
      }),
    ).toBe(6000);
  });

  it("adds per-500g increments above 1000g", () => {
    // 1800g = base (1000g -> 6000) + 2 increments of 500g (3600) = 9600
    expect(
      calculatePackagingShippingPaise({
        totalWeightGrams: 1800,
        subtotalPaise: 50000,
        rule,
      }),
    ).toBe(9600);
  });

  it("waives shipping when subtotal reaches freeAbovePaise", () => {
    expect(
      calculatePackagingShippingPaise({
        totalWeightGrams: 4000,
        subtotalPaise: 250000,
        rule,
      }),
    ).toBe(0);
  });

  it("calculates local frozen delivery charge and free threshold", () => {
    expect(
      calculateFrozenDeliveryPaise({
        subtotalPaise: 50000,
        baseChargePaise: 4000,
        freeAbovePaise: 150000,
      }),
    ).toBe(4000);

    expect(
      calculateFrozenDeliveryPaise({
        subtotalPaise: 160000,
        baseChargePaise: 4000,
        freeAbovePaise: 150000,
      }),
    ).toBe(0);
  });
});
