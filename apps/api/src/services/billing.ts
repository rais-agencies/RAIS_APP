import {
  DEFAULT_BILL_SETTINGS,
  formatInrPaiseInWords,
  type BillCrossSellItem,
  type BillSettingsConfig,
  type CustomerLedgerEntry,
  type CustomerLedgerSummary,
} from "@rais/shared";
import { generateId } from "../lib/crypto";

export function deriveFallbackCustomerCode(userId: string): string {
  const digits = userId.replace(/[^0-9]/g, "");
  if (digits.length >= 4) {
    return `CUST-${digits.slice(-4)}`;
  }
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) % 9000;
  }
  return `CUST-${String(1000 + hash).slice(-4)}`;
}

export async function getBillSettings(db: D1Database): Promise<BillSettingsConfig> {
  try {
    const row = await db
      .prepare(`SELECT * FROM bill_settings WHERE id = 1 LIMIT 1`)
      .first<any>();

    if (!row) {
      return { ...DEFAULT_BILL_SETTINGS };
    }

    return {
      headerSubtitle: row.header_subtitle ?? DEFAULT_BILL_SETTINGS.headerSubtitle,
      secondaryPhone: row.secondary_phone ?? DEFAULT_BILL_SETTINGS.secondaryPhone,
      contactEmail: row.contact_email ?? DEFAULT_BILL_SETTINGS.contactEmail,
      websiteUrl: row.website_url ?? DEFAULT_BILL_SETTINGS.websiteUrl,
      gstNumber: row.gst_number ?? DEFAULT_BILL_SETTINGS.gstNumber,
      upiId: row.upi_id ?? DEFAULT_BILL_SETTINGS.upiId,
      upiPayeeName: row.upi_payee_name ?? DEFAULT_BILL_SETTINGS.upiPayeeName,
      defaultTermsText:
        row.default_terms_text ?? DEFAULT_BILL_SETTINGS.defaultTermsText,
      dispatchScheduleText:
        row.dispatch_schedule_text ?? DEFAULT_BILL_SETTINGS.dispatchScheduleText,
      damagePolicyText:
        row.damage_policy_text ?? DEFAULT_BILL_SETTINGS.damagePolicyText,
      signatoryLabel: row.signatory_label ?? DEFAULT_BILL_SETTINGS.signatoryLabel,
      thankYouTemplate:
        row.thank_you_template ?? DEFAULT_BILL_SETTINGS.thankYouTemplate,
      crossSellTitle:
        row.cross_sell_title ?? DEFAULT_BILL_SETTINGS.crossSellTitle,
      scanBannerTitle:
        row.scan_banner_title ?? DEFAULT_BILL_SETTINGS.scanBannerTitle,
      scanBannerTelugu:
        row.scan_banner_telugu ?? DEFAULT_BILL_SETTINGS.scanBannerTelugu,
      scanTargetUrl: row.scan_target_url ?? DEFAULT_BILL_SETTINGS.scanTargetUrl,
      whatsappNumber: row.whatsapp_number ?? DEFAULT_BILL_SETTINGS.whatsappNumber,
      googleReviewUrl: row.google_review_url ?? "",
      instagramUrl: row.instagram_url ?? "",
      youtubeUrl: row.youtube_url ?? "",
      facebookUrl: row.facebook_url ?? "",
      showGstColumns: row.show_gst_columns === 1,
      showCrossSell: row.show_cross_sell !== 0,
      showKhataPreviousDue: row.show_khata_previous_due !== 0,
      showUpiBox: row.show_upi_box !== 0,
      showQrSocialBanner: row.show_qr_social_banner !== 0,
      showReceiverSignoff: row.show_receiver_signoff !== 0,
      updatedAt: row.updated_at,
    };
  } catch {
    return { ...DEFAULT_BILL_SETTINGS };
  }
}

export async function updateBillSettings(
  db: D1Database,
  input: BillSettingsConfig,
): Promise<BillSettingsConfig> {
  await db
    .prepare(
      `INSERT INTO bill_settings (
         id, header_subtitle, secondary_phone, contact_email, website_url, gst_number,
         upi_id, upi_payee_name, default_terms_text, dispatch_schedule_text,
         damage_policy_text, signatory_label, thank_you_template, cross_sell_title,
         scan_banner_title, scan_banner_telugu, scan_target_url, whatsapp_number,
         google_review_url, instagram_url, youtube_url, facebook_url,
         show_gst_columns, show_cross_sell, show_khata_previous_due, show_upi_box,
         show_qr_social_banner, show_receiver_signoff, updated_at
       ) VALUES (
         1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
         ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       )
       ON CONFLICT(id) DO UPDATE SET
         header_subtitle = excluded.header_subtitle,
         secondary_phone = excluded.secondary_phone,
         contact_email = excluded.contact_email,
         website_url = excluded.website_url,
         gst_number = excluded.gst_number,
         upi_id = excluded.upi_id,
         upi_payee_name = excluded.upi_payee_name,
         default_terms_text = excluded.default_terms_text,
         dispatch_schedule_text = excluded.dispatch_schedule_text,
         damage_policy_text = excluded.damage_policy_text,
         signatory_label = excluded.signatory_label,
         thank_you_template = excluded.thank_you_template,
         cross_sell_title = excluded.cross_sell_title,
         scan_banner_title = excluded.scan_banner_title,
         scan_banner_telugu = excluded.scan_banner_telugu,
         scan_target_url = excluded.scan_target_url,
         whatsapp_number = excluded.whatsapp_number,
         google_review_url = excluded.google_review_url,
         instagram_url = excluded.instagram_url,
         youtube_url = excluded.youtube_url,
         facebook_url = excluded.facebook_url,
         show_gst_columns = excluded.show_gst_columns,
         show_cross_sell = excluded.show_cross_sell,
         show_khata_previous_due = excluded.show_khata_previous_due,
         show_upi_box = excluded.show_upi_box,
         show_qr_social_banner = excluded.show_qr_social_banner,
         show_receiver_signoff = excluded.show_receiver_signoff,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    )
    .bind(
      input.headerSubtitle,
      input.secondaryPhone,
      input.contactEmail,
      input.websiteUrl,
      input.gstNumber,
      input.upiId,
      input.upiPayeeName,
      input.defaultTermsText,
      input.dispatchScheduleText,
      input.damagePolicyText,
      input.signatoryLabel,
      input.thankYouTemplate,
      input.crossSellTitle,
      input.scanBannerTitle,
      input.scanBannerTelugu,
      input.scanTargetUrl,
      input.whatsappNumber,
      input.googleReviewUrl,
      input.instagramUrl,
      input.youtubeUrl,
      input.facebookUrl,
      input.showGstColumns ? 1 : 0,
      input.showCrossSell ? 1 : 0,
      input.showKhataPreviousDue ? 1 : 0,
      input.showUpiBox ? 1 : 0,
      input.showQrSocialBanner ? 1 : 0,
      input.showReceiverSignoff ? 1 : 0,
    )
    .run();

  return getBillSettings(db);
}

export async function getCustomerLedgerSummary(
  db: D1Database,
  userId: string,
): Promise<CustomerLedgerSummary | null> {
  const userRow = await db
    .prepare(
      `SELECT u.id, u.phone, u.customer_code, cp.full_name
       FROM users u
       LEFT JOIN customer_profiles cp ON cp.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
    )
    .bind(userId)
    .first<{
      id: string;
      phone: string | null;
      customer_code: string | null;
      full_name: string | null;
    }>();

  if (!userRow) return null;

  const [unpaidRes, entriesRes] = await Promise.all([
    db
      .prepare(
        `SELECT COALESCE(SUM(total_paise), 0) AS unpaid_paise
         FROM orders
         WHERE user_id = ?
           AND status NOT IN ('CANCELLED', 'REFUNDED')
           AND payment_status IN ('PENDING', 'AWAITING_CONFIRMATION', 'FAILED')`,
      )
      .bind(userId)
      .first<{ unpaid_paise: number }>(),
    db
      .prepare(
        `SELECT id, user_id, order_id, entry_type, amount_paise, note, recorded_by, created_at
         FROM customer_ledger_entries
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 50`,
      )
      .bind(userId)
      .all<{
        id: string;
        user_id: string;
        order_id: string | null;
        entry_type: "OPENING_BALANCE" | "CREDIT_ADJUSTMENT" | "PAYMENT_RECEIVED";
        amount_paise: number;
        note: string;
        recorded_by: string | null;
        created_at: string;
      }>()
      .catch(() => ({ results: [] as any[] })),
  ]);

  const entries: CustomerLedgerEntry[] = entriesRes.results.map((r) => ({
    id: r.id,
    userId: r.user_id,
    orderId: r.order_id,
    entryType: r.entry_type,
    amountPaise: Number(r.amount_paise),
    note: r.note,
    recordedBy: r.recorded_by,
    createdAt: r.created_at,
  }));

  const unpaidOrdersPaise = Number(unpaidRes?.unpaid_paise ?? 0);
  const ledgerNetPaise = entries.reduce((sum, e) => sum + e.amountPaise, 0);

  // Use SQL sum for accurate lifetime ledger net even past 50 entries
  let fullLedgerNet = ledgerNetPaise;
  try {
    const netRow = await db
      .prepare(
        `SELECT COALESCE(SUM(amount_paise), 0) AS net_paise
         FROM customer_ledger_entries
         WHERE user_id = ?`,
      )
      .bind(userId)
      .first<{ net_paise: number }>();
    if (netRow) fullLedgerNet = Number(netRow.net_paise ?? 0);
  } catch {
    // ignore if table unavailable in legacy mock
  }

  return {
    userId: userRow.id,
    fullName: userRow.full_name ?? userRow.phone ?? "Customer",
    customerCode: userRow.customer_code ?? deriveFallbackCustomerCode(userRow.id),
    phone: userRow.phone,
    unpaidOrdersPaise,
    ledgerNetPaise: fullLedgerNet,
    totalOutstandingPaise: Math.max(0, unpaidOrdersPaise + fullLedgerNet),
    entries,
  };
}

export async function recordCustomerLedgerEntry(
  db: D1Database,
  params: {
    userId: string;
    entryType: "OPENING_BALANCE" | "CREDIT_ADJUSTMENT" | "PAYMENT_RECEIVED";
    amountInr: number;
    note: string;
    orderId?: string | null;
    recordedBy: string;
  },
): Promise<{ entryId: string; signedAmountPaise: number }> {
  const absPaise = Math.round(Math.abs(params.amountInr) * 100);
  const signedAmountPaise =
    params.entryType === "PAYMENT_RECEIVED" ? -absPaise : absPaise;
  const entryId = generateId("kht");

  await db
    .prepare(
      `INSERT INTO customer_ledger_entries (
         id, user_id, order_id, entry_type, amount_paise, note, recorded_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      entryId,
      params.userId,
      params.orderId ?? null,
      params.entryType,
      signedAmountPaise,
      params.note,
      params.recordedBy,
    )
    .run();

  return { entryId, signedAmountPaise };
}

export async function computeOrderBillLedger(
  db: D1Database,
  params: {
    userId: string;
    orderId: string;
    orderCreatedAt: string;
    orderTotalPaise: number;
    orderStatus: string;
    paymentStatus: string;
    enableKhata: boolean;
  },
): Promise<{
  billTotalPaise: number;
  previousDuePaise: number;
  currentBalanceDuePaise: number;
  totalDueInWords: string;
}> {
  const isSettled =
    params.paymentStatus === "PAID" ||
    params.orderStatus === "CANCELLED" ||
    params.orderStatus === "REFUNDED";
  const currentBillDuePaise = isSettled ? 0 : params.orderTotalPaise;

  if (!params.enableKhata) {
    return {
      billTotalPaise: params.orderTotalPaise,
      previousDuePaise: 0,
      currentBalanceDuePaise: currentBillDuePaise,
      totalDueInWords: formatInrPaiseInWords(currentBillDuePaise),
    };
  }

  let priorUnpaidPaise = 0;
  let ledgerNetPaise = 0;

  try {
    const [priorRow, ledgerRow] = await Promise.all([
      db
        .prepare(
          `SELECT COALESCE(SUM(total_paise), 0) AS prior_paise
           FROM orders
           WHERE user_id = ?
             AND id != ?
             AND (created_at < ? OR (created_at = ? AND id < ?))
             AND status NOT IN ('CANCELLED', 'REFUNDED')
             AND payment_status IN ('PENDING', 'AWAITING_CONFIRMATION', 'FAILED')`,
        )
        .bind(
          params.userId,
          params.orderId,
          params.orderCreatedAt,
          params.orderCreatedAt,
          params.orderId,
        )
        .first<{ prior_paise: number }>(),
      db
        .prepare(
          `SELECT COALESCE(SUM(amount_paise), 0) AS net_paise
           FROM customer_ledger_entries
           WHERE user_id = ?`,
        )
        .bind(params.userId)
        .first<{ net_paise: number }>(),
    ]);

    priorUnpaidPaise = Number(priorRow?.prior_paise ?? 0);
    ledgerNetPaise = Number(ledgerRow?.net_paise ?? 0);
  } catch {
    priorUnpaidPaise = 0;
    ledgerNetPaise = 0;
  }

  const combinedPrior = priorUnpaidPaise + ledgerNetPaise;
  const previousDuePaise = Math.max(0, combinedPrior);
  const creditOffset = combinedPrior < 0 ? Math.abs(combinedPrior) : 0;
  const currentBalanceDuePaise = Math.max(
    0,
    currentBillDuePaise + previousDuePaise - creditOffset,
  );

  return {
    billTotalPaise: params.orderTotalPaise,
    previousDuePaise,
    currentBalanceDuePaise,
    totalDueInWords: formatInrPaiseInWords(currentBalanceDuePaise),
  };
}

export async function queryBillCrossSellItems(
  db: D1Database,
  excludeProductIds: string[],
): Promise<BillCrossSellItem[]> {
  try {
    const excludeSet = new Set(excludeProductIds);
    const { results } = await db
      .prepare(
        `SELECT p.id, p.slug, p.name, p.pack_size,
                (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image_url,
                pp.retail_price_paise, pp.promo_price_paise
         FROM products p
         INNER JOIN product_prices pp ON pp.product_id = p.id AND pp.is_active = 1 AND pp.min_qty = 1 AND pp.price_group_id IS NULL
         LEFT JOIN inventory inv ON inv.product_id = p.id
         WHERE p.is_active = 1
           AND p.is_sample_placeholder = 0
           AND COALESCE(p.is_temporarily_unavailable, 0) = 0
           AND COALESCE(inv.stock_qty - COALESCE(inv.reserved_qty, 0), 0) > 0
           AND pp.retail_price_paise > 0
         ORDER BY p.is_best_seller DESC, p.is_featured DESC, CASE WHEN image_url IS NOT NULL AND image_url NOT LIKE '%placeholder%' THEN 0 ELSE 1 END ASC
         LIMIT 10`,
      )
      .all<any>();

    return results
      .filter((r) => !excludeSet.has(r.id))
      .slice(0, 3)
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        packSize: r.pack_size,
        imageUrl: r.image_url ?? null,
        inStock: true,
        retailPricePaise:
          r.promo_price_paise ?? (r.retail_price_paise !== null ? Number(r.retail_price_paise) : null),
        whatsappText: `Hi RAIS Agencies, please share trade quote & dispatch availability for ${r.name} (${r.pack_size}).`,
      }));
  } catch {
    return [];
  }
}
