import React, { useMemo, useState } from 'react';
import { addDays, format } from 'date-fns';
import {
  Plus,
  Printer,
  Download,
  IndianRupee,
  ArrowLeftRight,
  RotateCcw,
  Ban,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Invoice, PaymentEntry, StockMovement } from '../../types/domain';
import {
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  SlideOver,
  StatusBadge,
  Tabs,
} from '../../components/ui';
import { formatCurrency, formatDate, todayIso } from '../../utils/format';
import { exportToCsv, printCurrentView } from '../../utils/exporters';

export const BillingPage: React.FC = () => {
  const {
    db,
    can,
    branchId,
    inBranch,
    getCustomer,
    getBranch,
    createInvoice,
    postInvoice,
    voidInvoice,
    recordPayment,
    reversePayment,
    addPart,
    recordStockMovement,
    notify,
  } = useAppStore();

  const [tab, setTab] = useState('invoices');
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invDetail, setInvDetail] = useState<Invoice | null>(null);
  const [payModal, setPayModal] = useState<Invoice | null>(null);
  const [partModalOpen, setPartModalOpen] = useState(false);
  const [movModalOpen, setMovModalOpen] = useState(false);

  const defaultBranch = branchId === 'ALL' ? db.branches[0]?.id ?? 'br_chn' : branchId;

  const [invForm, setInvForm] = useState({
    customerId: db.customers[0]?.id ?? '',
    description: 'Scheduled Service Visit Charge',
    sourceType: 'Visit Charge' as const,
    qty: 1,
    rate: 2500,
    discountPct: 0,
    taxPct: db.settings.defaultTaxRatePct,
    depositApplied: 0,
    dueDate: format(addDays(new Date(), 15), 'yyyy-MM-dd'),
    notes: 'Demo invoice for administrative review only.',
  });

  const [payForm, setPayForm] = useState({
    amount: 0,
    date: todayIso(),
    method: 'Bank Transfer (Demo)' as PaymentEntry['method'],
    referenceNote: 'DEMO-REF-001',
  });

  const [partForm, setPartForm] = useState({
    sku: 'SKU-NEW-001',
    name: '',
    category: 'Mechanical' as const,
    branchId: defaultBranch,
    unit: 'Nos',
    stockQty: 10,
    reorderLevel: 3,
    unitRate: 1200,
    locationBin: 'A-01',
  });

  const [movForm, setMovForm] = useState({
    partId: db.parts[0]?.id ?? '',
    movementType: 'Stock In' as StockMovement['movementType'],
    qty: 5,
    note: '',
  });

  const invoices = useMemo(
    () => db.invoices.filter((i) => !i.archived && inBranch(i.branchId)),
    [db.invoices, inBranch]
  );
  const payments = useMemo(
    () => db.payments.filter((p) => inBranch(p.branchId)),
    [db.payments, inBranch]
  );
  const parts = useMemo(
    () => db.parts.filter((p) => p.active && inBranch(p.branchId)),
    [db.parts, inBranch]
  );
  const movements = useMemo(
    () => db.stockMovements.filter((m) => inBranch(m.branchId)),
    [db.stockMovements, inBranch]
  );

  const liveInvDetail = invDetail ? db.invoices.find((i) => i.id === invDetail.id) ?? invDetail : null;

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = getCustomer(invForm.customerId);
    if (!cust) return;
    createInvoice({
      branchId: cust.branchId,
      customerId: cust.id,
      issueDate: todayIso(),
      dueDate: invForm.dueDate,
      lineItems: [
        {
          id: `li_${Date.now()}`,
          description: invForm.description,
          sourceType: invForm.sourceType,
          qty: invForm.qty,
          unit: 'Unit',
          rate: invForm.rate,
          discountPct: invForm.discountPct,
          taxPct: invForm.taxPct,
        },
      ],
      depositApplied: invForm.depositApplied,
      notes: invForm.notes,
      postImmediately: true,
    });
    setInvModalOpen(false);
  };

  const handleExport = () => {
    if (tab === 'invoices') {
      exportToCsv(
        'leo-liftcare-invoices.csv',
        invoices.map((i) => ({
          RefCode: i.refCode,
          Customer: getCustomer(i.customerId)?.name ?? '',
          IssueDate: i.issueDate,
          DueDate: i.dueDate,
          Subtotal: i.subtotal,
          Tax: i.taxTotal,
          GrandTotal: i.grandTotal,
          Paid: i.paidAmount,
          Balance: i.balanceAmount,
          Status: i.status,
        }))
      );
    } else if (tab === 'payments') {
      exportToCsv(
        'leo-liftcare-payments.csv',
        payments.map((p) => ({
          RefCode: p.refCode,
          Invoice: p.invoiceRef,
          Customer: getCustomer(p.customerId)?.name ?? '',
          Amount: p.amount,
          Date: p.date,
          Method: p.method,
          Reversed: p.reversed ? 'Yes' : 'No',
        }))
      );
    } else {
      exportToCsv(
        'leo-liftcare-parts.csv',
        parts.map((p) => ({
          SKU: p.sku,
          Name: p.name,
          Category: p.category,
          StockQty: p.stockQty,
          ReorderLevel: p.reorderLevel,
          UnitRate: p.unitRate,
          Bin: p.locationBin,
        }))
      );
    }
    notify('success', 'CSV exported');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Parts, Billing & Ledger"
        subtitle="Stock issue reconciliation, demo GST-style invoices, payment ledger, and printable receipts."
        actions={
          <>
            {can('billing', 'export') && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can('billing', 'create') && tab === 'invoices' && (
              <Button variant="primary" size="sm" onClick={() => setInvModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> New Invoice
              </Button>
            )}
            {can('billing', 'create') && tab === 'parts' && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setMovModalOpen(true)}>
                  <ArrowLeftRight className="w-3.5 h-3.5" /> Stock Movement
                </Button>
                <Button variant="primary" size="sm" onClick={() => setPartModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5" /> Add Part SKU
                </Button>
              </>
            )}
          </>
        }
      />

      <Tabs
        tabs={[
          { id: 'invoices', label: 'Invoices & Receipts', count: invoices.length },
          { id: 'payments', label: 'Payment Ledger', count: payments.length },
          { id: 'parts', label: 'Parts & Stock Reconciliation', count: parts.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'invoices' && (
        <Card className="overflow-hidden">
          {invoices.length === 0 ? (
            <EmptyState title="No invoices yet" description="Create an invoice manually or directly from an AMC contract or ticket." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Invoice Ref</th>
                    <th className="py-3 px-4">Customer & Source</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <button
                          onClick={() => setInvDetail(inv)}
                          className="font-bold text-[#0B1628] dark:text-amber-400 hover:underline cursor-pointer"
                        >
                          {inv.refCode}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {getCustomer(inv.customerId)?.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {inv.linkedEntityRef || 'Manual Entry'} • {getBranch(inv.branchId)?.code}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        {formatDate(inv.issueDate, db.settings.dateFormat)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">
                        {formatCurrency(inv.grandTotal, db.settings.currencySymbol)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                        {formatCurrency(inv.balanceAmount, db.settings.currencySymbol)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {inv.status === 'Draft' && can('billing', 'approve') && (
                            <Button size="sm" variant="secondary" onClick={() => postInvoice(inv.id)}>
                              Post
                            </Button>
                          )}
                          {(inv.status === 'Posted' || inv.status === 'Partially Paid') && can('billing', 'create') && (
                            <Button
                              size="sm"
                              variant="amber"
                              onClick={() => {
                                setPayForm({
                                  amount: inv.balanceAmount,
                                  date: todayIso(),
                                  method: 'Bank Transfer (Demo)',
                                  referenceNote: `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
                                });
                                setPayModal(inv);
                              }}
                            >
                              <IndianRupee className="w-3 h-3" /> Pay
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => setInvDetail(inv)} title="View / Print">
                            <Printer className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="py-3 px-4">Payment Ref</th>
                  <th className="py-3 px-4">Invoice / Customer</th>
                  <th className="py-3 px-4">Date & Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {payments.map((p) => (
                  <tr key={p.id} className={p.reversed ? 'opacity-60' : ''}>
                    <td className="py-3 px-4 font-bold text-[#0B1628] dark:text-amber-400">{p.refCode}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium">{p.invoiceRef}</div>
                      <div className="text-xs text-slate-500">{getCustomer(p.customerId)?.name}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="tabular-nums">{formatDate(p.date, db.settings.dateFormat)}</div>
                      <div className="text-slate-500">{p.method} • {p.referenceNote}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums">
                      {formatCurrency(p.amount, db.settings.currencySymbol)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.reversed ? 'Void' : 'Paid'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!p.reversed && can('billing', 'approve') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => reversePayment(p.id, 'Administrative reversal (demo)')}
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-rose-500" /> Reverse
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'parts' && (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">SKU & Part Name</th>
                    <th className="py-3 px-4">Category / Bin</th>
                    <th className="py-3 px-4 text-right">Unit Rate</th>
                    <th className="py-3 px-4 text-right">Stock Qty</th>
                    <th className="py-3 px-4">Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {parts.map((p) => {
                    const low = p.stockQty <= p.reorderLevel;
                    return (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#0B1628] dark:text-amber-400">{p.sku}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-300">{p.name}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {p.category} • Bin {p.locationBin}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatCurrency(p.unitRate, db.settings.currencySymbol)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold tabular-nums">
                          {p.stockQty} {p.unit}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={low ? 'Open' : 'Active'} />
                          <span className="text-[10px] text-slate-400 ml-1.5">
                            {low ? `Reorder ≤ ${p.reorderLevel}` : 'Healthy'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Stock Issue / Return Journal ({movements.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3">Ref</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3 text-right">Qty</th>
                    <th className="py-2 pr-3">Linked Job</th>
                    <th className="py-2 pr-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-3 font-semibold">{m.refCode}</td>
                      <td className="py-2 pr-3">{m.movementType}</td>
                      <td className="py-2 pr-3">{m.partSku}</td>
                      <td className="py-2 pr-3 text-right font-bold tabular-nums">{m.qty}</td>
                      <td className="py-2 pr-3 text-slate-500">{m.linkedJobRef || '—'}</td>
                      <td className="py-2 pr-3 tabular-nums text-slate-500">{formatDate(m.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Printable Invoice SlideOver */}
      <SlideOver
        open={!!liveInvDetail}
        onClose={() => setInvDetail(null)}
        title={liveInvDetail?.refCode ?? ''}
        subtitle="Demo Document — Not a valid GST tax invoice"
        headerActions={
          <Button size="sm" variant="primary" onClick={printCurrentView}>
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </Button>
        }
      >
        {liveInvDetail && (
          <div className="print-sheet space-y-5 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
              <div>
                <img src={db.settings.logoUrl} alt="Legendary One" className="h-8 mb-1.5" />
                <div className="font-bold text-sm text-slate-900 dark:text-white">
                  {db.settings.productName}
                </div>
                <div className="text-slate-500">Powered by {db.settings.companyName}</div>
                <div className="text-slate-400 mt-0.5">{db.settings.address}</div>
                <div className="text-slate-400">GSTIN: {liveInvDetail.gstinSnapshot}</div>
              </div>
              <div className="text-right space-y-1">
                <div className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px] uppercase">
                  DEMO INVOICE
                </div>
                <div className="font-bold text-sm tabular-nums">{liveInvDetail.refCode}</div>
                <div className="text-slate-500 tabular-nums">Issued: {formatDate(liveInvDetail.issueDate)}</div>
                <div className="text-slate-500 tabular-nums">Due: {formatDate(liveInvDetail.dueDate)}</div>
                <StatusBadge status={liveInvDetail.status} />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Bill To</div>
              <div className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                {getCustomer(liveInvDetail.customerId)?.name}
              </div>
              <div className="text-slate-500">{getCustomer(liveInvDetail.customerId)?.billingAddress}</div>
            </div>

            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500 text-left">
                  <th className="py-2">Description</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Tax %</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {liveInvDetail.lineItems.map((li) => (
                  <tr key={li.id}>
                    <td className="py-2 pr-2 font-medium">{li.description}</td>
                    <td className="py-2 text-right tabular-nums">{li.qty}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(li.rate, db.settings.currencySymbol)}</td>
                    <td className="py-2 text-right tabular-nums">{li.taxPct}%</td>
                    <td className="py-2 text-right font-semibold tabular-nums">
                      {formatCurrency(li.lineTotal, db.settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-1.5 max-w-xs ml-auto tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Taxable Subtotal</span>
                <span>{formatCurrency(liveInvDetail.subtotal, db.settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">CGST (Demo 50%)</span>
                <span>{formatCurrency(liveInvDetail.cgstAmount, db.settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">SGST (Demo 50%)</span>
                <span>{formatCurrency(liveInvDetail.sgstAmount, db.settings.currencySymbol)}</span>
              </div>
              {liveInvDetail.depositApplied > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Deposit Applied</span>
                  <span>-{formatCurrency(liveInvDetail.depositApplied, db.settings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm border-t border-slate-200 dark:border-slate-700 pt-1.5">
                <span>Grand Total</span>
                <span>{formatCurrency(liveInvDetail.grandTotal, db.settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-emerald-600">
                <span>Paid</span>
                <span>{formatCurrency(liveInvDetail.paidAmount, db.settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between font-bold text-rose-600">
                <span>Balance Due</span>
                <span>{formatCurrency(liveInvDetail.balanceAmount, db.settings.currencySymbol)}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
              {db.settings.invoiceTerms}
            </div>

            {can('billing', 'approve') && liveInvDetail.status !== 'Void' && liveInvDetail.paidAmount === 0 && (
              <div className="no-print pt-2">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => voidInvoice(liveInvDetail.id, 'Administrative cancellation (demo)')}
                >
                  <Ban className="w-3.5 h-3.5" /> Void Invoice
                </Button>
              </div>
            )}
          </div>
        )}
      </SlideOver>

      {/* Create Invoice Modal */}
      <Modal open={invModalOpen} onClose={() => setInvModalOpen(false)} title="Create Demo Invoice">
        <form onSubmit={handleCreateInvoice} className="space-y-3.5">
          <FormField label="Customer" required>
            <Select value={invForm.customerId} onChange={(e) => setInvForm((f) => ({ ...f, customerId: e.target.value }))}>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Line Item Description" required>
            <Input value={invForm.description} onChange={(e) => setInvForm((f) => ({ ...f, description: e.target.value }))} />
          </FormField>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FormField label="Qty">
              <Input type="number" min={1} value={invForm.qty} onChange={(e) => setInvForm((f) => ({ ...f, qty: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Rate (INR)">
              <Input type="number" min={0} value={invForm.rate} onChange={(e) => setInvForm((f) => ({ ...f, rate: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Discount %">
              <Input type="number" min={0} max={100} value={invForm.discountPct} onChange={(e) => setInvForm((f) => ({ ...f, discountPct: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Tax % (Demo)">
              <Input type="number" min={0} max={50} value={invForm.taxPct} onChange={(e) => setInvForm((f) => ({ ...f, taxPct: Number(e.target.value) }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Deposit Applied (INR)">
              <Input type="number" min={0} value={invForm.depositApplied} onChange={(e) => setInvForm((f) => ({ ...f, depositApplied: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Due Date">
              <Input type="date" value={invForm.dueDate} onChange={(e) => setInvForm((f) => ({ ...f, dueDate: e.target.value }))} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setInvModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create & Post Invoice</Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={!!payModal}
        onClose={() => setPayModal(null)}
        title={`Record Payment — ${payModal?.refCode ?? ''}`}
      >
        {payModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (recordPayment({ invoiceId: payModal.id, ...payForm })) {
                setPayModal(null);
              }
            }}
            className="space-y-3.5"
          >
            <FormField label="Amount (INR)" required hint={`Max balance: ${formatCurrency(payModal.balanceAmount, db.settings.currencySymbol)}`}>
              <Input type="number" min={1} max={payModal.balanceAmount} step="0.01" value={payForm.amount} onChange={(e) => setPayForm((f) => ({ ...f, amount: Number(e.target.value) }))} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Payment Date">
                <Input type="date" value={payForm.date} onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))} />
              </FormField>
              <FormField label="Method (Demo)">
                <Select value={payForm.method} onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value as PaymentEntry['method'] }))}>
                  {['Bank Transfer (Demo)', 'UPI (Demo)', 'Cheque (Demo)', 'Cash (Demo)'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </Select>
              </FormField>
            </div>
            <FormField label="Reference Note">
              <Input value={payForm.referenceNote} onChange={(e) => setPayForm((f) => ({ ...f, referenceNote: e.target.value }))} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPayModal(null)}>Cancel</Button>
              <Button type="submit" variant="amber">Record Payment</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Part Modal */}
      <Modal open={partModalOpen} onClose={() => setPartModalOpen(false)} title="Add Spare Part SKU">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!partForm.name.trim()) return notify('error', 'Part name required');
            addPart(partForm);
            setPartModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="SKU" required>
              <Input value={partForm.sku} onChange={(e) => setPartForm((f) => ({ ...f, sku: e.target.value }))} />
            </FormField>
            <FormField label="Category">
              <Select value={partForm.category} onChange={(e) => setPartForm((f) => ({ ...f, category: e.target.value as typeof f.category }))}>
                {['Door System', 'Controller', 'Electrical', 'Mechanical', 'Cabin', 'Fasteners'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Part Name" required>
            <Input value={partForm.name} onChange={(e) => setPartForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Door Latch Bracket (Demo)" />
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Stock Qty">
              <Input type="number" min={0} value={partForm.stockQty} onChange={(e) => setPartForm((f) => ({ ...f, stockQty: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Reorder Level">
              <Input type="number" min={0} value={partForm.reorderLevel} onChange={(e) => setPartForm((f) => ({ ...f, reorderLevel: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Unit Rate (INR)">
              <Input type="number" min={0} value={partForm.unitRate} onChange={(e) => setPartForm((f) => ({ ...f, unitRate: Number(e.target.value) }))} />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPartModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save SKU</Button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal open={movModalOpen} onClose={() => setMovModalOpen(false)} title="Record Stock Issue / Return / In">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (recordStockMovement(movForm)) setMovModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <FormField label="Spare Part" required>
            <Select value={movForm.partId} onChange={(e) => setMovForm((f) => ({ ...f, partId: e.target.value }))}>
              {db.parts.map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name} (Stock: {p.stockQty})</option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Movement Type">
              <Select value={movForm.movementType} onChange={(e) => setMovForm((f) => ({ ...f, movementType: e.target.value as StockMovement['movementType'] }))}>
                {['Stock In', 'Return', 'Issue', 'Adjustment'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Quantity">
              <Input type="number" min={1} value={movForm.qty} onChange={(e) => setMovForm((f) => ({ ...f, qty: Number(e.target.value) }))} />
            </FormField>
          </div>
          <FormField label="Note">
            <Input value={movForm.note} onChange={(e) => setMovForm((f) => ({ ...f, note: e.target.value }))} placeholder="Reason or reference" />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setMovModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Record Movement</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
