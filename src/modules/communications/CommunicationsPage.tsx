import React, { useState } from 'react';
import { Copy, CheckCircle2, Plus, MessageSquareText } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CommunicationDraft } from '../../types/domain';
import {
  Button,
  Card,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export const CommunicationsPage: React.FC = () => {
  const { db, branchId, inBranch, addCommunication, updateCommunication, notify } = useAppStore();
  const [createOpen, setCreateOpen] = useState(false);

  const defaultBranch = branchId === 'ALL' ? db.branches[0]?.id ?? 'br_chn' : branchId;
  const [form, setForm] = useState({
    channel: 'WhatsApp Demo' as CommunicationDraft['channel'],
    eventType: 'AMC Renewal' as CommunicationDraft['eventType'],
    recipientAlias: 'Mr. Ramesh Subramanian (Demo Alias)',
    recipientContactPlaceholder: '+91 98400 00001 (DEMO)',
    subject: 'AMC Renewal Reminder',
    messageBody:
      'Hello, this is a simulated reminder from LEO LiftCare (Powered by Legendary One). Please review your upcoming renewal schedule. (Demo draft only — no external message sent.)',
    linkedEntityRef: '',
  });

  const drafts = db.communications.filter((c) => inBranch(c.branchId));

  const copyBody = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => notify('success', 'Draft copied to clipboard'),
      () => notify('info', 'Copy manually from text box')
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Communications Demo"
        subtitle="WhatsApp notification demo drafts for local review only. No external messages are ever sent."
        badge={
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            Simulated Local Only
          </span>
        }
        actions={
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> New Draft
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {drafts.map((d) => (
          <Card key={d.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                  <MessageSquareText className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{d.subject}</div>
                  <div className="text-[11px] text-slate-500">
                    {d.refCode} • {d.channel} • {d.eventType}
                  </div>
                </div>
              </div>
              <StatusBadge status={d.status} />
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400">
              <strong>Recipient Alias:</strong> {d.recipientAlias} ({d.recipientContactPlaceholder})
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {d.messageBody}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] text-slate-400 tabular-nums">
                Updated {formatDateTime(d.updatedAt)}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => copyBody(d.messageBody)}>
                  <Copy className="w-3 h-3" /> Copy
                </Button>
                {d.status !== 'Simulated Sent' && (
                  <Button
                    size="sm"
                    variant="amber"
                    onClick={() => updateCommunication(d.id, { status: 'Simulated Sent' })}
                  >
                    <CheckCircle2 className="w-3 h-3" /> Mark Simulated Sent
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Notification Draft (Demo)">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addCommunication({
              branchId: defaultBranch,
              ...form,
              status: 'Draft',
            });
            setCreateOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Channel (Simulated)">
              <Select value={form.channel} onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value as typeof f.channel }))}>
                <option value="WhatsApp Demo">WhatsApp Demo</option>
                <option value="Email Draft Demo">Email Draft Demo</option>
                <option value="SMS Draft Demo">SMS Draft Demo</option>
              </Select>
            </FormField>
            <FormField label="Event Type">
              <Select value={form.eventType} onChange={(e) => setForm((f) => ({ ...f, eventType: e.target.value as typeof f.eventType }))}>
                {['AMC Renewal', 'Service Visit', 'Ticket Update', 'Invoice Issued', 'Handover Notice', 'Custom'].map((ev) => (
                  <option key={ev} value={ev}>{ev}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Recipient Alias">
              <Input value={form.recipientAlias} onChange={(e) => setForm((f) => ({ ...f, recipientAlias: e.target.value }))} />
            </FormField>
            <FormField label="Placeholder Contact">
              <Input value={form.recipientContactPlaceholder} onChange={(e) => setForm((f) => ({ ...f, recipientContactPlaceholder: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Subject">
            <Input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
          </FormField>
          <FormField label="Message Draft">
            <Textarea rows={4} value={form.messageBody} onChange={(e) => setForm((f) => ({ ...f, messageBody: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Draft</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
