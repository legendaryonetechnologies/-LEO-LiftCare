import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, ArrowRight } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { computeDashboardMetrics, deriveAmcStatus } from '../../utils/calculations';
import { formatCurrency } from '../../utils/format';
import { Button, Card, Input, PageHeader } from '../../components/ui';

interface AssistantReply {
  id: string;
  prompt: string;
  summary: string;
  filterExplanation: string;
  links: { label: string; meta: string; to: string }[];
}

const SUGGESTED = [
  'Which AMC contracts are expiring soon or expired?',
  'Show open breakdown tickets',
  'List overdue service visits',
  'Which installation projects are pending handover?',
  'Which spare parts are low on stock?',
  'Summarize collections and outstanding receivables',
];

export const AssistantPage: React.FC = () => {
  const { db, branchId, inBranch, getAsset, getCustomer } = useAppStore();
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<AssistantReply[]>([]);

  const runQuery = (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;
    const scopeLabel =
      branchId === 'ALL' ? 'All Branches' : db.branches.find((b) => b.id === branchId)?.name ?? branchId;
    const metrics = computeDashboardMetrics(db, branchId);

    let summary = '';
    let filterExplanation = `Scope: ${scopeLabel} • Deterministic local selector query.`;
    let links: AssistantReply['links'] = [];

    if (q.includes('amc') || q.includes('renew') || q.includes('expir')) {
      const items = db.amcs
        .filter((c) => !c.archived && inBranch(c.branchId))
        .map((c) => ({ ...c, computed: deriveAmcStatus(c, db.settings.amcExpiryWarningDays) }))
        .filter((c) => c.computed === 'Expiring Soon' || c.computed === 'Expired');
      summary = `Found ${items.length} AMC contract(s) expiring within ${db.settings.amcExpiryWarningDays} days or already expired. Combined renewal pipeline value: ${formatCurrency(metrics.amcPipelineValue, db.settings.currencySymbol)}.`;
      filterExplanation = `Scope: ${scopeLabel} • status in [Expiring Soon, Expired] • warningDays = ${db.settings.amcExpiryWarningDays}.`;
      links = items.map((c) => ({
        label: `${c.refCode} — ${getAsset(c.assetId)?.assetId ?? ''}`,
        meta: `${c.computed} • Ends ${c.endDate} • ${formatCurrency(c.fee, db.settings.currencySymbol)}`,
        to: '/amc',
      }));
    } else if (q.includes('ticket') || q.includes('breakdown') || q.includes('open')) {
      const items = db.tickets.filter(
        (t) =>
          !t.archived &&
          inBranch(t.branchId) &&
          ['Open', 'Assigned', 'In Progress', 'Awaiting Review', 'Reopened'].includes(t.status)
      );
      summary = `There are ${items.length} open breakdown/service ticket(s) currently requiring attention.`;
      filterExplanation = `Scope: ${scopeLabel} • status not in [Closed, Cancelled].`;
      links = items.map((t) => ({
        label: `${t.refCode} — ${t.reportedIssue}`,
        meta: `${t.status} • ${t.priorityLabel} • ${getAsset(t.assetId)?.assetId ?? ''}`,
        to: '/tickets',
      }));
    } else if (q.includes('overdue') || q.includes('visit')) {
      const today = new Date().toISOString().slice(0, 10);
      const items = db.visits.filter(
        (v) =>
          !v.archived &&
          inBranch(v.branchId) &&
          (v.status === 'Overdue' || (v.status === 'Scheduled' && v.scheduledDate < today))
      );
      summary = `Found ${items.length} overdue service visit(s) across ${scopeLabel}.`;
      filterExplanation = `Scope: ${scopeLabel} • status = Overdue OR (Scheduled & date < ${today}).`;
      links = items.map((v) => ({
        label: `${v.refCode} — ${getAsset(v.assetId)?.assetId ?? ''}`,
        meta: `Due ${v.scheduledDate} • ${v.scheduledSlot}`,
        to: '/visits',
      }));
    } else if (q.includes('project') || q.includes('handover') || q.includes('install')) {
      const items = db.projects.filter(
        (p) =>
          !p.archived &&
          inBranch(p.branchId) &&
          ['Approved', 'In Progress', 'Handover Pending'].includes(p.stage)
      );
      summary = `Found ${items.length} active installation project(s) due or pending handover.`;
      filterExplanation = `Scope: ${scopeLabel} • stage in [Approved, In Progress, Handover Pending].`;
      links = items.map((p) => ({
        label: `${p.refCode} — ${getCustomer(p.customerId)?.name ?? ''}`,
        meta: `${p.stage} • ${p.documentedCompletionPct}% complete`,
        to: '/projects',
      }));
    } else if (q.includes('stock') || q.includes('part') || q.includes('low')) {
      const items = db.parts.filter(
        (p) => p.active && inBranch(p.branchId) && p.stockQty <= p.reorderLevel
      );
      summary = `Found ${items.length} spare part SKU(s) at or below configured reorder level.`;
      filterExplanation = `Scope: ${scopeLabel} • stockQty <= reorderLevel.`;
      links = items.map((p) => ({
        label: `${p.sku} — ${p.name}`,
        meta: `Stock: ${p.stockQty} ${p.unit} (Reorder ≤ ${p.reorderLevel})`,
        to: '/billing',
      }));
    } else if (q.includes('collect') || q.includes('invoice') || q.includes('billing') || q.includes('receivable') || q.includes('payment')) {
      summary = `Collections recorded: ${formatCurrency(metrics.collectionsTotal, db.settings.currencySymbol)}. Outstanding receivables on posted/partially paid invoices: ${formatCurrency(metrics.outstandingReceivables, db.settings.currencySymbol)}.`;
      filterExplanation = `Scope: ${scopeLabel} • Sum of non-reversed payments & open invoice balances.`;
      links = db.invoices
        .filter((i) => !i.archived && inBranch(i.branchId) && i.balanceAmount > 0)
        .map((i) => ({
          label: `${i.refCode} — ${getCustomer(i.customerId)?.name ?? ''}`,
          meta: `Balance ${formatCurrency(i.balanceAmount, db.settings.currencySymbol)} • ${i.status}`,
          to: '/billing',
        }));
    } else {
      summary =
        'I am a simulated local assistant using rule-based queries on stored demo records. Try asking about AMC renewals, open breakdown tickets, overdue visits, installation projects, low stock parts, or collections.';
      filterExplanation = 'No matching rule-based filter triggered. No answer was fabricated.';
    }

    setHistory((prev) => [
      { id: String(Date.now()), prompt: raw, summary, filterExplanation, links },
      ...prev,
    ]);
    setQuestion('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Local Assistant Demo"
        subtitle="Simulated local assistant — no external AI, no predictions, and no automatic mutations."
        badge={
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            Simulated Local Assistant — No External AI
          </span>
        }
      />

      <Card className="p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runQuery(question);
          }}
          className="flex gap-2"
        >
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about stored AMCs, tickets, visits, projects, parts, or collections..."
          />
          <Button type="submit" variant="primary">
            <Send className="w-3.5 h-3.5" /> Query
          </Button>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              onClick={() => runQuery(s)}
              className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 hover:text-amber-800 transition-colors cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {history.length === 0 ? (
          <Card className="p-8 text-center">
            <Bot className="w-8 h-8 text-amber-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Select a suggested question above to inspect live demo records
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Returns verified counts and linked record shortcuts from central selectors only.
            </p>
          </Card>
        ) : (
          history.map((item) => (
            <Card key={item.id} className="p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-500">Q: {item.prompt}</div>
              <div className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed">
                {item.summary}
              </div>
              <div className="text-[11px] text-slate-400 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1.5 rounded-lg">
                Applied rule: {item.filterExplanation}
              </div>
              {item.links.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.links.map((l, idx) => (
                    <button
                      key={idx}
                      onClick={() => navigate(l.to)}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-amber-500 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1628] dark:text-amber-400 truncate">
                          {l.label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{l.meta}</div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                    </button>
                  ))}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
