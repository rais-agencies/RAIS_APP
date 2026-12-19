export interface ShippingRuleInput {
  baseChargePaise: number;
  perExtra500gPaise: number;
  freeAbovePaise: number | null;
}

/**
 * Computes packaging courier shipping charge from database-configured rule slabs.
 * Base slab covers the first 1000g; every additional 500g (rounded up) adds perExtra500gPaise.
 */
export function calculatePackagingShippingPaise(params: {
  totalWeightGrams: number;
  subtotalPaise: number;
  rule: ShippingRuleInput;
}): number {
  if (params.totalWeightGrams <= 0) return 0;

  if (
    params.rule.freeAbovePaise !== null &&
    params.subtotalPaise >= params.rule.freeAbovePaise
  ) {
    return 0;
  }

  if (params.totalWeightGrams <= 1000) {
    return params.rule.baseChargePaise;
  }

  const extraGrams = params.totalWeightGrams - 1000;
  const extraUnits = Math.ceil(extraGrams / 500);
  return params.rule.baseChargePaise + extraUnits * params.rule.perExtra500gPaise;
}

export function calculateFrozenDeliveryPaise(params: {
  subtotalPaise: number;
  baseChargePaise: number;
  freeAbovePaise: number | null;
}): number {
  if (params.subtotalPaise <= 0) return 0;
  if (
    params.freeAbovePaise !== null &&
    params.subtotalPaise >= params.freeAbovePaise
  ) {
    return 0;
  }
  return params.baseChargePaise;
}
