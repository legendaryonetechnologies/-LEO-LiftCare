// LEO LiftCare — Strong TypeScript Domain Entities & Policy Model
// Frontend-only commercial demonstration. No production auth or physical equipment control.

export type RoleKey =
  | 'super_admin'
  | 'business_admin'
  | 'owner'
  | 'service_manager'
  | 'site_coordinator'
  | 'technician'
  | 'accounts'
  | 'employee';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'review'
  | 'archive'
  | 'export'
  | 'configure';

export type ModuleKey =
  | 'dashboard'
  | 'assets'
  | 'projects'
  | 'amc'
  | 'visits'
  | 'tickets'
  | 'billing'
  | 'communications'
  | 'reports'
  | 'assistant'
  | 'settings';

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  description: string;
  badgeColor: string;
  permissions: Record<ModuleKey, PermissionAction[]>;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phonePlaceholder: string;
  managerName: string;
  active: boolean;
}

export interface TechnicianProfile {
  id: string;
  code: string;
  name: string;
  branchId: string;
  zone: string;
  dailyCapacityVisits: number;
  phonePlaceholder: string;
  specialtyLabel: string;
  active: boolean;
}

export interface Customer {
  id: string;
  refCode: string;
  branchId: string;
  name: string;
  customerType: 'Commercial' | 'Residential' | 'Hospital' | 'Industrial' | 'Retail';
  contactAlias: string;
  phonePlaceholder: string;
  emailPlaceholder: string;
  gstinPlaceholder: string;
  billingAddress: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Site {
  id: string;
  refCode: string;
  customerId: string;
  branchId: string;
  name: string;
  locationLabel: string;
  siteCoordinator: string;
  accessNotes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LiftStatus =
  | 'Active'
  | 'Under Installation'
  | 'Handover Pending'
  | 'On Hold'
  | 'Decommissioned';

export interface AssetDocumentMeta {
  id: string;
  title: string;
  category: 'Handover Record' | 'Quote Snapshot' | 'AMC Copy' | 'Site Layout Note' | 'Other';
  referenceCode: string;
  uploadedAt: string;
  note: string;
}

export interface LiftAsset {
  id: string;
  refCode: string;
  assetId: string; // human-readable unique asset code e.g. LIFT-CHN-001
  branchId: string;
  customerId: string;
  siteId: string;
  liftTypeLabel: 'Passenger' | 'Freight / Goods' | 'Hospital Bed' | 'Home / Villa' | 'Dumbwaiter' | 'Panorama';
  model: string;
  serialPlaceholder: string;
  floorCount: number;
  installationDate: string; // ISO YYYY-MM-DD
  warrantyEnd: string; // ISO YYYY-MM-DD
  status: LiftStatus;
  siteNotes: string;
  documents: AssetDocumentMeta[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStage =
  | 'Quoted'
  | 'Approved'
  | 'In Progress'
  | 'Handover Pending'
  | 'Handed Over'
  | 'On Hold'
  | 'Cancelled';

export interface ProjectMilestone {
  id: string;
  title: string;
  plannedDate: string;
  completedDate?: string;
  done: boolean;
  note?: string;
}

export interface HandoverChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  note?: string;
}

export interface InstallationProject {
  id: string;
  refCode: string;
  branchId: string;
  customerId: string;
  siteId: string;
  assetId: string; // linked LiftAsset.id
  approvedQuoteRef: string;
  quoteAmount: number;
  coordinator: string;
  plannedStartDate: string;
  plannedEndDate: string;
  stage: ProjectStage;
  reviewStatus: 'Pending Review' | 'Approved' | 'Changes Requested' | 'Handover Accepted' | 'Rejected';
  documentedCompletionPct: number;
  milestones: ProjectMilestone[];
  handoverChecklist: HandoverChecklistItem[];
  handoverDate?: string;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AmcStatus =
  | 'Draft'
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Renewed'
  | 'Cancelled';

export type ContractType =
  | 'Comprehensive'
  | 'Non-Comprehensive'
  | 'Preventive Only'
  | 'Warranty Period';

export interface AmcContractVersion {
  version: number;
  changedAt: string;
  changedByRole: RoleKey;
  note: string;
  fee: number;
  startDate: string;
  endDate: string;
  includedVisits: number;
}

export interface AmcContract {
  id: string;
  refCode: string;
  branchId: string;
  customerId: string;
  siteId: string;
  assetId: string; // LiftAsset.id
  contractType: ContractType;
  startDate: string;
  endDate: string;
  includedVisits: number;
  visitIntervalDays: number;
  fee: number; // INR
  coverageNote: string;
  renewalDate: string;
  status: AmcStatus;
  version: number;
  previousContractId?: string;
  versionHistory: AmcContractVersion[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VisitStatus =
  | 'Scheduled'
  | 'In Progress'
  | 'Awaiting Review'
  | 'Completed'
  | 'Overdue'
  | 'Cancelled';

export interface VisitChecklistItem {
  id: string;
  label: string;
  status: 'Pending' | 'Recorded' | 'Issue Noted' | 'N/A';
  note?: string;
}

export interface ServiceVisit {
  id: string;
  refCode: string;
  branchId: string;
  customerId: string;
  siteId: string;
  assetId: string;
  contractId: string; // AmcContract.id
  technicianId: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledSlot: string; // e.g. "09:30 - 11:30"
  checklistTemplate: string;
  checklist: VisitChecklistItem[];
  visitObservations: string;
  followUpDate?: string;
  status: VisitStatus;
  supervisorReview: 'Pending' | 'Approved' | 'Flagged';
  supervisorNote?: string;
  completedAt?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TicketStatus =
  | 'Open'
  | 'Assigned'
  | 'In Progress'
  | 'Awaiting Review'
  | 'Closed'
  | 'Reopened'
  | 'Cancelled';

export type TicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent Label';

export interface TicketPartIssueRef {
  id: string;
  movementId: string;
  partId: string;
  partSku: string;
  partName: string;
  qty: number;
  unitPrice: number;
}

export interface BreakdownTicket {
  id: string;
  refCode: string;
  branchId: string;
  customerId: string;
  siteId: string;
  assetId: string;
  reportedIssue: string;
  reportedTime: string; // ISO datetime
  assignedTechnicianId?: string;
  priorityLabel: TicketPriority;
  appointmentSlot?: string;
  status: TicketStatus;
  observation: string;
  partsIssued: TicketPartIssueRef[];
  resolutionNote: string;
  supervisorApproval: 'Pending' | 'Approved' | 'Rejected';
  supervisorNote?: string;
  closedAt?: string;
  reopenedReason?: string;
  responseTimeMinutes?: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SparePart {
  id: string;
  sku: string;
  name: string;
  category: 'Door System' | 'Controller' | 'Electrical' | 'Mechanical' | 'Cabin' | 'Fasteners';
  branchId: string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitRate: number; // INR
  locationBin: string;
  active: boolean;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  refCode: string;
  branchId: string;
  partId: string;
  partSku: string;
  partName: string;
  movementType: 'Issue' | 'Return' | 'Stock In' | 'Adjustment';
  qty: number; // positive number; direction inferred from movementType
  unitRate: number;
  linkedJobType?: 'Ticket' | 'Visit' | 'Project';
  linkedJobId?: string;
  linkedJobRef?: string;
  date: string; // YYYY-MM-DD
  note: string;
  createdByRole: RoleKey;
  createdAt: string;
}

export type InvoiceStatus =
  | 'Draft'
  | 'Posted'
  | 'Partially Paid'
  | 'Paid'
  | 'Void';

export interface InvoiceLineItem {
  id: string;
  description: string;
  sourceType: 'AMC' | 'Visit Charge' | 'Parts' | 'Installation' | 'Other';
  qty: number;
  unit: string;
  rate: number;
  discountPct: number;
  taxPct: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

export interface Invoice {
  id: string;
  refCode: string;
  branchId: string;
  customerId: string;
  siteId?: string;
  assetId?: string;
  linkedEntityType?: 'AMC' | 'Ticket' | 'Visit' | 'Project';
  linkedEntityId?: string;
  linkedEntityRef?: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string;
  lineItems: InvoiceLineItem[];
  depositApplied: number;
  extraCharges: number;
  subtotal: number;
  discountTotal: number;
  taxLabel: string; // e.g. "GST (Demo)"
  cgstAmount: number;
  sgstAmount: number;
  taxTotal: number;
  grandTotal: number;
  paidAmount: number;
  balanceAmount: number;
  status: InvoiceStatus;
  notes: string;
  gstinSnapshot: string;
  voidReason?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntry {
  id: string;
  refCode: string;
  branchId: string;
  invoiceId: string;
  invoiceRef: string;
  customerId: string;
  amount: number;
  date: string;
  method: 'Bank Transfer (Demo)' | 'UPI (Demo)' | 'Cheque (Demo)' | 'Cash (Demo)';
  referenceNote: string;
  isDeposit: boolean;
  reversed: boolean;
  reverseReason?: string;
  createdByRole: RoleKey;
  createdAt: string;
}

export interface CommunicationDraft {
  id: string;
  refCode: string;
  branchId: string;
  channel: 'WhatsApp Demo' | 'Email Draft Demo' | 'SMS Draft Demo';
  eventType: 'AMC Renewal' | 'Service Visit' | 'Ticket Update' | 'Invoice Issued' | 'Handover Notice' | 'Custom';
  recipientAlias: string;
  recipientContactPlaceholder: string;
  subject: string;
  messageBody: string;
  linkedEntityType?: string;
  linkedEntityRef?: string;
  status: 'Draft' | 'Reviewed' | 'Simulated Sent';
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  branchId: string;
  role: RoleKey;
  module: ModuleKey;
  action: string;
  entityRef: string;
  summary: string;
}

export interface AppSettings {
  companyName: string;
  productName: string;
  tagline: string;
  websiteUrl: string;
  logoUrl: string;
  gstinPlaceholder: string;
  address: string;
  phonePlaceholder: string;
  emailPlaceholder: string;
  currencySymbol: string;
  currencyCode: string;
  defaultTaxRatePct: number;
  taxLabel: string;
  invoiceTerms: string;
  workingHoursLabel: string;
  amcExpiryWarningDays: number;
  defaultVisitsPerYear: number;
  refPrefixes: {
    asset: string;
    project: string;
    amc: string;
    visit: string;
    ticket: string;
    invoice: string;
    payment: string;
  };
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  theme: 'light' | 'dark';
  checklistTemplates: string[];
  liftModels: string[];
}

export interface AppDatabase {
  schemaVersion: number;
  lastSavedAt: string;
  settings: AppSettings;
  branches: Branch[];
  technicians: TechnicianProfile[];
  customers: Customer[];
  sites: Site[];
  assets: LiftAsset[];
  projects: InstallationProject[];
  amcs: AmcContract[];
  visits: ServiceVisit[];
  tickets: BreakdownTicket[];
  parts: SparePart[];
  stockMovements: StockMovement[];
  invoices: Invoice[];
  payments: PaymentEntry[];
  communications: CommunicationDraft[];
  auditLog: AuditLogEntry[];
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}
