import {
  AmcContract,
  AppDatabase,
  Invoice,
  InvoiceLineItem,
  ServiceVisit,
} from '../types/domain';
import { daysUntil, round2, todayIso } from './format';

export function computeLineItem(item: {
  id: string;
  description: string;
  sourceType: InvoiceLineItem['sourceType'];
  qty: number;
  unit: string;
  rate: number;
  discountPct: number;
  taxPct: number;
}): InvoiceLineItem {
  const qty = Math.max(0, Number(item.qty) || 0);
  const rate = Math.max(0, Number(item.rate) || 0);
  const discountPct = Math.min(100, Math.max(0, Number(item.discountPct) || 0));
  const taxPct = Math.min(50, Math.max(0, Number(item.taxPct) || 0));

  const gross = round2(qty * rate);
  const discount = round2((gross * discountPct) / 100);
  const taxable = round2(gross - discount);
  const tax = round2((taxable * taxPct) / 100);
  const total = round2(taxable + tax);

  return {
    ...item,
    qty,
    rate,
    discountPct,
    taxPct,
    lineSubtotal: taxable,
    lineTax: tax,
    lineTotal: total,
  };
}

export function computeInvoiceTotals(
  lineItems: InvoiceLineItem[],
  depositApplied = 0,
  extraCharges = 0
): {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  cgstAmount: number;
  sgstAmount: number;
  grandTotal: number;
} {
  let grossTotal = 0;
  let taxableTotal = 0;
  let taxTotal = 0;

  for (const li of lineItems) {
    const gross = round2(li.qty * li.rate);
    grossTotal += gross;
    taxableTotal += li.lineSubtotal;
    taxTotal += li.lineTax;
  }

  const discountTotal = round2(grossTotal - taxableTotal);
  const roundedTax = round2(taxTotal);
  const cgstAmount = round2(roundedTax / 2);
  const sgstAmount = round2(roundedTax - cgstAmount);
  const safeExtra = round2(Math.max(0, extraCharges));
  const safeDeposit = round2(Math.max(0, depositApplied));
  const grandTotal = round2(Math.max(0, taxableTotal + roundedTax + safeExtra - safeDeposit));

  return {
    subtotal: round2(taxableTotal),
    discountTotal,
    taxTotal: roundedTax,
    cgstAmount,
    sgstAmount,
    grandTotal,
  };
}

export function deriveAmcStatus(
  contract: AmcContract,
  warningDays = 45
): AmcContract['status'] {
  if (contract.status === 'Cancelled' || contract.status === 'Renewed' || contract.status === 'Draft') {
    return contract.status;
  }
  const d = daysUntil(contract.endDate);
  if (d === null) return contract.status;
  if (d < 0) return 'Expired';
  if (d <= warningDays) return 'Expiring Soon';
  return 'Active';
}

export function checkTechnicianCapacity(
  visits: ServiceVisit[],
  technicianId: string,
  date: string,
  slot: string,
  maxDailyVisits: number,
  excludeVisitId?: string
): { conflictSlot: boolean; dailyCount: number; exceedsCapacity: boolean } {
  const sameDay = visits.filter(
    (v) =>
      !v.archived &&
      v.status !== 'Cancelled' &&
      v.id !== excludeVisitId &&
      v.technicianId === technicianId &&
      v.scheduledDate === date
  );
  const conflictSlot = sameDay.some((v) => v.scheduledSlot === slot);
  const dailyCount = sameDay.length;
  return {
    conflictSlot,
    dailyCount,
    exceedsCapacity: dailyCount >= maxDailyVisits,
  };
}

export interface DashboardMetrics {
  activeLifts: number;
  installationsDue: number;
  amcRenewalsDue: number;
  openBreakdownTickets: number;
  overdueVisits: number;
  collectionsTotal: number;
  outstandingReceivables: number;
  avgTicketResponseMinutes: number | null;
  amcPipelineValue: number;
  lowStockParts: number;
  pendingReviews: number;
}

export function computeDashboardMetrics(
  db: AppDatabase,
  branchId: string | 'ALL',
  dateFrom?: string,
  dateTo?: string
): DashboardMetrics {
  const inBranch = (bId: string) => branchId === 'ALL' || bId === branchId;
  const inDate = (d?: string) => {
    if (!d) return true;
    const iso = d.slice(0, 10);
    if (dateFrom && iso < dateFrom) return false;
    if (dateTo && iso > dateTo) return false;
    return true;
  };
  const today = todayIso();

  const activeLifts = db.assets.filter(
    (a) => !a.archived && inBranch(a.branchId) && a.status === 'Active'
  ).length;

  const installationsDue = db.projects.filter(
    (p) =>
      !p.archived &&
      inBranch(p.branchId) &&
      (p.stage === 'Approved' || p.stage === 'In Progress' || p.stage === 'Handover Pending')
  ).length;

  const amcRenewalsDue = db.amcs.filter((c) => {
    if (c.archived || !inBranch(c.branchId)) return false;
    const s = deriveAmcStatus(c, db.settings.amcExpiryWarningDays);
    return s === 'Expiring Soon' || s === 'Expired';
  }).length;

  const amcPipelineValue = round2(
    db.amcs
      .filter((c) => {
        if (c.archived || !inBranch(c.branchId)) return false;
        const s = deriveAmcStatus(c, db.settings.amcExpiryWarningDays);
        return s === 'Expiring Soon' || s === 'Expired';
      })
      .reduce((acc, c) => acc + c.fee, 0)
  );

  const openTickets = db.tickets.filter(
    (t) =>
      !t.archived &&
      inBranch(t.branchId) &&
      (t.status === 'Open' ||
        t.status === 'Assigned' ||
        t.status === 'In Progress' ||
        t.status === 'Awaiting Review' ||
        t.status === 'Reopened')
  );

  const overdueVisits = db.visits.filter(
    (v) =>
      !v.archived &&
      inBranch(v.branchId) &&
      (v.status === 'Overdue' ||
        ((v.status === 'Scheduled' || v.status === 'In Progress') && v.scheduledDate < today))
  ).length;

  const collectionsTotal = round2(
    db.payments
      .filter((p) => !p.reversed && inBranch(p.branchId) && inDate(p.date))
      .reduce((acc, p) => acc + p.amount, 0)
  );

  const outstandingReceivables = round2(
    db.invoices
      .filter(
        (inv) =>
          !inv.archived &&
          inBranch(inv.branchId) &&
          (inv.status === 'Posted' || inv.status === 'Partially Paid')
      )
      .reduce((acc, inv) => acc + inv.balanceAmount, 0)
  );

  const respondedTickets = db.tickets.filter(
    (t) =>
      !t.archived &&
      inBranch(t.branchId) &&
      typeof t.responseTimeMinutes === 'number' &&
      inDate(t.reportedTime)
  );
  const avgTicketResponseMinutes =
    respondedTickets.length > 0
      ? Math.round(
          respondedTickets.reduce((a, b) => a + (b.responseTimeMinutes ?? 0), 0) /
            respondedTickets.length
        )
      : null;

  const lowStockParts = db.parts.filter(
    (p) => p.active && inBranch(p.branchId) && p.stockQty <= p.reorderLevel
  ).length;

  const pendingReviews =
    db.projects.filter(
      (p) => !p.archived && inBranch(p.branchId) && p.reviewStatus === 'Pending Review'
    ).length +
    db.visits.filter(
      (v) => !v.archived && inBranch(v.branchId) && v.status === 'Awaiting Review'
    ).length +
    db.tickets.filter(
      (t) => !t.archived && inBranch(t.branchId) && t.status === 'Awaiting Review'
    ).length;

  return {
    activeLifts,
    installationsDue,
    amcRenewalsDue,
    openBreakdownTickets: openTickets.length,
    overdueVisits,
    collectionsTotal,
    outstandingReceivables,
    avgTicketResponseMinutes,
    amcPipelineValue,
    lowStockParts,
    pendingReviews,
  };
}

export function recalcInvoicePaymentState(
  invoice: Invoice,
  totalPaid: number
): Pick<Invoice, 'paidAmount' | 'balanceAmount' | 'status'> {
  if (invoice.status === 'Void') {
    return { paidAmount: round2(totalPaid), balanceAmount: 0, status: 'Void' };
  }
  const paid = round2(Math.max(0, totalPaid));
  const balance = round2(Math.max(0, invoice.grandTotal - paid));
  let status: Invoice['status'] = invoice.status;
  if (invoice.status !== 'Draft') {
    if (balance <= 0.01) status = 'Paid';
    else if (paid > 0) status = 'Partially Paid';
    else status = 'Posted';
  }
  return { paidAmount: paid, balanceAmount: balance, status };
}
