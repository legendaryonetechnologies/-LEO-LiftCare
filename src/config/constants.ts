import { AppSettings, ModuleKey, PermissionAction, RoleDefinition, RoleKey } from '../types/domain';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'leo_liftcare_db_v1';
export const SESSION_ROLE_KEY = 'leo_liftcare_role_v1';
export const SESSION_BRANCH_KEY = 'leo_liftcare_branch_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  companyName: 'Legendary One',
  productName: 'LEO LiftCare',
  tagline: 'Where Innovation Meets Excellence',
  websiteUrl: 'https://www.legendaryone.in',
  logoUrl: '/logo.png',
  gstinPlaceholder: '33AAACL0000A1Z5 (DEMO)',
  address: '42 Industrial Estate Road, Guindy, Chennai 600032, Tamil Nadu',
  phonePlaceholder: '+91 44 0000 0151',
  emailPlaceholder: 'desk@liftcare-demo.example',
  currencySymbol: '₹',
  currencyCode: 'INR',
  defaultTaxRatePct: 18,
  taxLabel: 'GST (Demo)',
  invoiceTerms: 'Demo invoice for administrative simulation only. Not a valid tax invoice. Payment due within 15 days of issue date.',
  workingHoursLabel: 'Mon–Sat, 08:30 – 18:30 IST',
  amcExpiryWarningDays: 45,
  defaultVisitsPerYear: 12,
  refPrefixes: {
    asset: 'LIFT',
    project: 'PRJ',
    amc: 'AMC',
    visit: 'VST',
    ticket: 'TKT',
    invoice: 'INV',
    payment: 'PAY',
  },
  dateFormat: 'dd MMM yyyy',
  theme: 'light',
  checklistTemplates: [
    'Monthly Routine Administrative Log',
    'Quarterly Door & Cabin Log',
    'Half-Yearly Comprehensive Record',
    'Annual Renewal Inspection Log',
    'Post-Handover First Visit Record',
  ],
  liftModels: [
    'LO-MRL-6P (630 kg)',
    'LO-MRL-8P (884 kg)',
    'LO-MRL-13P (1000 kg)',
    'LO-BED-20P (1360 kg)',
    'LO-FRT-2000 (2000 kg)',
    'LO-VILLA-4P (320 kg)',
    'LO-PANO-10P (800 kg)',
    'LO-DUMB-100 (100 kg)',
  ],
};

const ALL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'approve',
  'review',
  'archive',
  'export',
  'configure',
];

const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'assets',
  'projects',
  'amc',
  'visits',
  'tickets',
  'billing',
  'communications',
  'reports',
  'assistant',
  'settings',
];

function fullAccess(): Record<ModuleKey, PermissionAction[]> {
  return Object.fromEntries(ALL_MODULES.map((m) => [m, [...ALL_ACTIONS]])) as Record<
    ModuleKey,
    PermissionAction[]
  >;
}

export const ROLE_DEFINITIONS: Record<RoleKey, RoleDefinition> = {
  super_admin: {
    key: 'super_admin',
    label: 'Super Admin',
    description: 'Full access across all branches, approvals, exports, and system settings.',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    permissions: fullAccess(),
  },
  business_admin: {
    key: 'business_admin',
    label: 'Business Admin',
    description: 'Manages operations, branches, approvals, billing, and configuration.',
    badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    permissions: fullAccess(),
  },
  owner: {
    key: 'owner',
    label: 'Elevator Company Owner',
    description: 'Executive oversight of all projects, AMC renewals, revenue, and approvals.',
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    permissions: fullAccess(),
  },
  service_manager: {
    key: 'service_manager',
    label: 'Service Manager',
    description: 'Oversees AMC contracts, visit scheduling, breakdown tickets, and supervisor reviews.',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    permissions: {
      dashboard: ['view', 'export'],
      assets: ['view', 'create', 'edit', 'export'],
      projects: ['view', 'review', 'export'],
      amc: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      visits: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
      tickets: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
      billing: ['view', 'create', 'export'],
      communications: ['view', 'create', 'edit', 'review'],
      reports: ['view', 'export'],
      assistant: ['view'],
      settings: ['view'],
    },
  },
  site_coordinator: {
    key: 'site_coordinator',
    label: 'Site Coordinator',
    description: 'Coordinates installation milestones, handover records, sites, and customer updates.',
    badgeColor: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
    permissions: {
      dashboard: ['view'],
      assets: ['view', 'create', 'edit'],
      projects: ['view', 'create', 'edit', 'review', 'export'],
      amc: ['view'],
      visits: ['view', 'create', 'edit'],
      tickets: ['view', 'create', 'edit'],
      billing: ['view'],
      communications: ['view', 'create', 'edit'],
      reports: ['view'],
      assistant: ['view'],
      settings: [],
    },
  },
  technician: {
    key: 'technician',
    label: 'Technician Demo',
    description: 'Logs visit observations, checklist entries, and ticket updates (demo view).',
    badgeColor: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
    permissions: {
      dashboard: ['view'],
      assets: ['view'],
      projects: ['view'],
      amc: ['view'],
      visits: ['view', 'edit'],
      tickets: ['view', 'edit'],
      billing: [],
      communications: ['view'],
      reports: [],
      assistant: ['view'],
      settings: [],
    },
  },
  accounts: {
    key: 'accounts',
    label: 'Accounts',
    description: 'Manages invoices, receipts, payment ledger, part reconciliation, and financial reports.',
    badgeColor: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300',
    permissions: {
      dashboard: ['view', 'export'],
      assets: ['view', 'export'],
      projects: ['view'],
      amc: ['view', 'export'],
      visits: ['view'],
      tickets: ['view'],
      billing: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      communications: ['view', 'create', 'edit'],
      reports: ['view', 'export'],
      assistant: ['view'],
      settings: ['view'],
    },
  },
  employee: {
    key: 'employee',
    label: 'Employee Demo',
    description: 'Standard read-mostly workspace access for viewing schedules and logging tickets.',
    badgeColor: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200',
    permissions: {
      dashboard: ['view'],
      assets: ['view'],
      projects: ['view'],
      amc: ['view'],
      visits: ['view'],
      tickets: ['view', 'create'],
      billing: [],
      communications: ['view'],
      reports: [],
      assistant: ['view'],
      settings: [],
    },
  },
};

export function hasPermission(
  role: RoleKey,
  module: ModuleKey,
  action: PermissionAction = 'view'
): boolean {
  const def = ROLE_DEFINITIONS[role];
  if (!def) return false;
  return def.permissions[module]?.includes(action) ?? false;
}

export const ROLE_ORDER: RoleKey[] = [
  'super_admin',
  'business_admin',
  'owner',
  'service_manager',
  'site_coordinator',
  'technician',
  'accounts',
  'employee',
];

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: 'Dashboard',
  assets: 'Customers & Lift Assets',
  projects: 'Installation Projects',
  amc: 'AMC & Warranty',
  visits: 'Service Visit Planner',
  tickets: 'Breakdown Tickets',
  billing: 'Parts, Billing & Ledger',
  communications: 'Communications Demo',
  reports: 'Report Centre',
  assistant: 'Local Assistant Demo',
  settings: 'Settings & Admin',
};

export const STATUS_COLORS: Record<string, string> = {
  // Assets
  Active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'Under Installation': 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  'Handover Pending': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'On Hold': 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  Decommissioned: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  // Projects
  Quoted: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  Approved: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  'In Progress': 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  'Handed Over': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  // AMC
  Draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'Expiring Soon': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Expired: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  Renewed: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  // Visits
  Scheduled: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  'Awaiting Review': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Overdue: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  // Tickets
  Open: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  Assigned: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  Closed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Reopened: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  // Priority
  Low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  Normal: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  High: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'Urgent Label': 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  // Invoices
  Posted: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  'Partially Paid': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Void: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-300 dark:border-slate-700',
  // Approvals
  Pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'Pending Review': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'Handover Accepted': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'Changes Requested': 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  Rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  Flagged: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  // Comms
  Reviewed: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  'Simulated Sent': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
};
