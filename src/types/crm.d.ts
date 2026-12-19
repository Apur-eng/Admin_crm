export type UserRole = "admin" | "telecaller";

export interface AuthSession {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  loginAt: number;
  token: string;
}

export interface LeadStatusConfig {
  id: string;
  label: string;
  color: string;
  terminal: boolean;
  system: boolean;
  active: boolean;
}

export interface FollowUp {
  id: string;
  at: number;
  scheduled: number;
  remarks: string;
  done?: number;
  by?: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  alt: string;
  email: string;
  address: string;
  source: string;
  notes?: string;
  extra: Record<string, string>;
  campaign: string;
  file: string;
  batchId?: string;
  created: number;
  updated: number;
  status: string;
  follow: FollowUp[];
  owner: string;
  last: number | null;
  remarks?: string;
}

export interface Telecaller {
  id: string;
  name: string;
  phone: string;
  email: string;
  active: boolean;
  role: "telecaller";
  createdAt?: number;
  lastLoginAt?: number | null;
  passwordResetRequestedAt?: number | null;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "admin";
  title?: string;
}

export interface Campaign {
  id: string;
  name: string;
  sourceType?: string;
  created: number;
  active: boolean;
}

export interface ImportBatch {
  id: string;
  batchName: string;
  sourceLabel: string;
  campaignId?: string;
  file: string;
  time: number;
  user: string;
  total: number;
  success: number;
  failed: number;
  invalid: number;
  duplicates: number;
  excluded: number;
  pdf?: boolean;
  assignedMode?: "unassigned" | "single" | "equal" | "round-robin";
}

export interface ActivityEvent {
  time: number;
  user: string;
  actorRole?: UserRole;
  type: string;
  lead?: string;
  employee?: string;
  previousOwner?: string;
  detail?: string;
  outcome?: string;
  response?: string;
  remarks?: string;
  previous?: string;
  status?: string;
}

export interface CrmSettings {
  companyName: string;
  defaultCountryCode: string;
  duplicateHandling: "skip" | "flag";
  statuses: LeadStatusConfig[];
  leadSources: string[];
}

export interface CrmDatabase {
  admin: AdminUser;
  leads: Lead[];
  campaigns: Campaign[];
  staff: Telecaller[];
  imports: ImportBatch[];
  events: ActivityEvent[];
  settings: CrmSettings;
  version: number;
}

export interface LeadQueryParams {
  q?: string;
  status?: string;
  owner?: string;
  assigned?: "assigned" | "unassigned" | "";
  campaign?: string;
  source?: string;
  contacted?: boolean | string;
  first?: boolean | string;
  pending?: boolean | string;
  followState?: "overdue" | "today" | "upcoming" | "due" | "none" | "";
  batchId?: string;
  from?: string;
  to?: string;
  updatedFrom?: string;
  updatedTo?: string;
  sortBy?: string;
  sortDir?: 1 | -1;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ImportValidationEntry {
  id: number;
  raw: Record<string, string>;
  row: {
    name: string;
    phone: string;
    alt: string;
    email: string;
    address: string;
    source: string;
    notes: string;
    extra: Record<string, string>;
  };
  missing: boolean;
  invalidPhone: boolean;
  invalidEmail: boolean;
  duplicate: boolean;
  excluded: boolean;
  reason:
    | "Ready"
    | "Missing required fields"
    | "Invalid phone"
    | "Invalid email"
    | "Duplicate"
    | "Excluded";
}
