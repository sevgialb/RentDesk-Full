export type UserRole = "admin" | "user";
export type ApartmentStatus = "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
export type PaymentStatus = "PAID" | "PENDING" | "OVERDUE";

export interface AuthUser {
  userId: number;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface Owner {
  ownerId: number;
  fullName: string;
  email: string;
  phone: string;
}

export interface Apartment {
  apartmentId: number;
  ownerId: number;
  buildingName: string;
  unitCode: string;
  district: string;
  floor: number;
  rooms: number;
  areaSqm: number;
  monthlyRent: number;
  status: ApartmentStatus;
}

export interface Tenant {
  tenantId: number;
  fullName: string;
  email: string;
  phone: string;
  nationalIdMask: string;
}

export interface Lease {
  leaseId: number;
  leaseCode: string; // AUTO via PostgreSQL SEQUENCE seq_lease_code
  apartmentId: number;
  tenantId: number;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  depositAmount: number;
  isActive: boolean;
}

export interface Payment {
  paymentId: number;
  leaseId: number;
  dueDate: string;
  paidDate: string | null;
  amount: number;
  status: PaymentStatus;
}

export interface PaymentAlert {
  alertId: number;
  paymentId: number;
  leaseCode: string;
  alertMessage: string;
  createdAt: string;
}

export interface TriggerNotice {
  id: string;
  triggerName: string;
  severity: "info" | "success" | "warning" | "error";
  message: string;
  timestamp: string;
}

export interface ApiResponse<T> {
  data: T;
  notices: TriggerNotice[];
  meta?: {
    sqlRef: string;
    scanMode?: string;
  };
}

export interface ActiveLeaseViewRow {
  leaseCode: string;
  unitCode: string;
  district: string;
  tenantName: string;
  monthlyRent: number;
  endDate: string;
  overdueCount: number;
}

export interface DistrictHavingRow {
  district: string;
  unitCount: number;
  avgRent: number;
  totalPotentialRent: number;
}

export interface OverdueSummaryRow {
  tenantName: string;
  unitCode: string;
  overduePayments: number;
  totalOwed: number;
  lateFee: number;
}

export interface TenantScoreResult {
  tenantName: string;
  paidCount: number;
  overdueCount: number;
  score: number;
  tier: "EXCELLENT" | "GOOD" | "WATCH";
}