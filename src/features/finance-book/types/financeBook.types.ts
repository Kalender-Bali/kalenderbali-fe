import type { FinanceActivityType } from '@/features/kelola-pura/types/kelolaPura.types';

export type FinanceScope = 'pura' | 'community';
export type { FinanceActivityType };
export type FinancePeriodStatus = 'OPEN' | 'CLOSED';

export interface FinanceLedger {
  pura_id: number;
  start_period: string; // YYYY-MM
  initial_balance: number;
  confirmed: boolean;
  can_edit_initial_balance: boolean;
  revision: number;
  exists: boolean;
}

export interface UpdateFinanceLedgerPayload {
  start_period: string;
  initial_balance: number;
  revision: number;
}

export interface FinancePeriod {
  period: string; // YYYY-MM
  status: FinancePeriodStatus;
  available: boolean;
  opening_balance: number | null;
  total_income: number;
  total_expense: number;
  closing_balance: number | null;
  provisional: boolean;
  closed_at?: string | null;
}

export interface FinanceClosePreview {
  ledger: FinanceLedger;
  period: FinancePeriod;
  can_close: boolean;
  reason?: string;
  early: boolean;
}

export interface FinanceAnnualSummary {
  year: number;
  as_of: string;
  months: FinancePeriod[];
  opening_balance: number | null;
  total_income: number;
  total_expense: number;
  closing_balance: number | null;
}

export interface FinanceSubcategory {
  id: number;
  category_id: number;
  pura_id?: number | null;
  name: string;
  activity_type: FinanceActivityType;
  scope: string;
  active: boolean;
  code?: string | null;
}

export interface FinanceSubcategoryInput {
  category_id: number;
  name: string;
  activity_type: Exclude<FinanceActivityType, 'unclassified'>;
  active?: boolean;
}

export interface FinanceBudgetLine {
  subcategory_id: number;
  month: number; // 1..12
  amount: number;
}

export interface FinanceBudget {
  year: number;
  revision: number;
  lines: FinanceBudgetLine[];
}

export interface SaveFinanceBudgetPayload {
  revision: number;
  lines: FinanceBudgetLine[];
}

export interface FinanceBudgetCopyInput {
  source_year: number;
  source_month?: number;
  target_month?: number;
}

export interface FinanceBudgetCopyPreview {
  lines: FinanceBudgetLine[];
  skipped_closed_months: number[];
  skipped_unavailable_months: number[];
  skipped_inactive: string[];
  source_provisional: boolean;
}

export interface FinanceBudgetReportItem {
  subcategory_id: number | null;
  name: string;
  activity_type: FinanceActivityType;
  target: number;
  actual: number;
  remaining: number;
  absorption: number | null;
  active: boolean;
}

export interface FinanceTrendPoint {
  period: string;
  available: boolean;
  partial: boolean;
  as_of: string;
  income: number;
  expense: number;
  previous_income: number | null;
  previous_expense: number | null;
  income_difference: number | null;
  expense_difference: number | null;
  income_percent: number | null;
  expense_percent: number | null;
  yoy_expense_difference?: number | null;
  yoy_expense_percent?: number | null;
  yoy_income_difference?: number | null;
  yoy_income_percent?: number | null;
}

export interface FinanceTrendParams {
  interval: 'month' | 'year';
  year?: number;
  from_year?: number;
  to_year?: number;
  activity_type?: string;
  subcategory_id?: number;
}
