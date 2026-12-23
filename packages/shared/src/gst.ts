/**
 * Computes GST included inside an inclusive INR price (in paise).
 * Formula: tax = round(gross * rateBps / (10000 + rateBps)).
 */
export function calculateIncludedGstPaise(
  grossPaise: number,
  gstRateBps: number,
): number {
  if (grossPaise <= 0 || gstRateBps <= 0) return 0;
  return Math.round((grossPaise * gstRateBps) / (10000 + gstRateBps));
}

export function splitGstComponentsPaise(params: {
  grossPaise: number;
  gstRateBps: number;
  isInterState: boolean;
}): {
  taxablePaise: number;
  taxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
} {
  const taxPaise = calculateIncludedGstPaise(
    params.grossPaise,
    params.gstRateBps,
  );
  const taxablePaise = Math.max(0, params.grossPaise - taxPaise);
  if (params.isInterState) {
    return {
      taxablePaise,
      taxPaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: taxPaise,
    };
  }
  const cgstPaise = Math.floor(taxPaise / 2);
  const sgstPaise = taxPaise - cgstPaise;
  return {
    taxablePaise,
    taxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise: 0,
  };
}
