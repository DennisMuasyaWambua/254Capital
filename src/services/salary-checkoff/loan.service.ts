/**
 * Loan Service for Salary Check-Off System
 */

import { apiRequest, API_ENDPOINTS, tokenManager } from './api';

/** Supporting documents submitted together with a loan application. */
export interface LoanDocumentFiles {
  national_id_front?: File;
  national_id_back?: File;
  payslips?: File[];
}

export interface LoanApplication {
  id: string;
  application_number: string;
  employee: {
    id: string;
    first_name: string;
    last_name: string;
    full_name?: string;
    phone_number: string;
    national_id?: string;
    email?: string;
    employee_profile?: {
      employee_id?: string;
      department?: string;
      employment_type?: string;
      employment_start_date?: string | null;
      contract_end_date?: string | null;
      monthly_gross_salary?: string;
      bank_name?: string;
      bank_account_number?: string;
      mpesa_number?: string;
    };
  };
  employer: {
    id: string;
    name: string;
  };
  // List endpoints serialize employee/employer as UUID strings and provide
  // the display names in these separate fields.
  employee_name?: string;
  employer_name?: string;
  principal_amount: string;
  interest_rate: string;
  repayment_months: number;
  purpose: string;
  total_repayment: string;
  monthly_deduction: string;
  status: string;
  status_display?: string;
  terms_accepted: boolean;
  terms_accepted_at?: string;
  disbursement_method?: 'bank' | 'mpesa';
  disbursement_reference?: string;
  created_at: string;
  updated_at: string;
  disbursement_date?: string;
  first_deduction_date?: string;
  bank_name?: string;
  bank_branch?: string;
  account_number?: string;
  bank_account_number?: string;  // From list serializer
  mpesa_number?: string;
}

export interface LoanApplicationDetail extends LoanApplication {
  status_history: Array<{
    id: string;
    status: string;
    actor: string;
    comment: string;
    created_at: string;
  }>;
  repayment_schedule: Array<{
    id: string;
    installment_number: number;
    due_date: string;
    amount: string;
    paid: boolean;
    payment_date?: string;
  }>;
}

export interface CreateLoanRequest {
  principal_amount: number;
  repayment_months: number;
  purpose: string;
  terms_accepted: boolean;
}

export interface LoanCalculatorRequest {
  principal: number;
  months: number;
  calculation_type: 'flat' | 'reducing_balance' | 'amortized';
  annual_rate?: number;
  // When supplied, the backend resolves the employer's configured interest
  // method and rate, overriding calculation_type/annual_rate.
  employer_id?: string;
}

export interface LoanCalculatorResponse {
  calculation_type: string;
  principal_amount: string;
  interest_rate: string;
  repayment_months: number;
  total_repayment: string;
  monthly_deduction: string;
  interest_amount: string;
  first_deduction_date: string;
  schedule: Array<{
    installment_number: number;
    due_date: string;
    amount: string;
    running_balance: string;
    is_first_deduction: boolean;
      // Only returned for reducing_balance, where each installment splits
    // differently between principal and interest.
    principal_portion?: string;
    interest_portion?: string;
  }>;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  // Provided by the backend's StandardPagination alongside next/previous.
  page?: number;
  total_pages?: number;
  results: T[];
}

export interface HRReviewRequest {
  action: 'approve' | 'decline';
  comment: string;
}

export interface BatchApprovalRequest {
  application_ids: string[];
  action: 'approve' | 'decline';
  comment: string;
}

export interface AdminAssessmentRequest {
  action: 'approve' | 'decline';
  comment: string;
  credit_score_notes?: string;
}

export interface AdminDisbursementRequest {
  disbursement_date: string;
  disbursement_method: string;
  disbursement_reference: string;
}

// Fields the backend accepts. Total repayment and monthly deduction are
// recalculated server-side, and a disbursed loan's schedule is regenerated.
export interface UpdateLoanRequest {
  principal_amount?: number;
  interest_rate?: number; // monthly rate as a fraction, e.g. 0.05 = 5%
  repayment_months?: number;
  disbursement_date?: string;
  disbursement_method?: 'mpesa' | 'bank';
}

export interface DeleteLoanCheckResponse {
  can_delete: boolean;
  loan: {
    id: string;
    application_number: string;
    employee_name: string;
    principal_amount: string;
    status: string;
    outstanding_balance: string;
  };
  associated_data: {
    total_repayments: number;
    paid_repayments: number;
    pending_repayments: number;
  };
  warning: string;
}

export interface DeleteLoanRequest {
  confirm: boolean;
  reason: string;
}

export interface Repayment {
  id: string;
  installment_number: number;
  due_date: string;
  amount: string;
  paid: boolean;
  payment_date?: string;
  payment_method?: string;
  reference?: string;
}

export interface LoanRepaymentsResponse {
  loan_id: string;
  loan_details: {
    application_number: string;
    employee_name: string;
    total_repayment: string;
    monthly_deduction: string;
  };
  repayments: Repayment[];
  summary: {
    total_installments: number;
    paid_installments: number;
    pending_installments: number;
    total_paid: string;
    outstanding_balance: string;
  };
}

export interface HRDashboardStats {
  statistics: {
    pending_applications: number;
    approved_this_month: number;
    active_loans: number;
    monthly_remittance: number;
  };
  deduction_breakdown: {
    this_month: {
      count: number;
      total_amount: number;
    };
    next_month: {
      count: number;
      total_amount: number;
    };
  };
  remittance_summary: {
    recent_submissions: Array<{
      id: string;
      period_month: number;
      period_year: number;
      period_display: string;
      total_amount: number;
      status: string;
      submitted_at: string;
    }>;
    pending_count: number;
    confirmed_count: number;
  };
}

// Largest page the API serves (StandardPagination.max_page_size).
const MAX_PAGE_SIZE = 100;

/**
 * Fetch one page of a list endpoint, or, when no page is requested, every
 * page merged into a single response.
 *
 * The queue, dashboards and disbursement history filter, count and total
 * loans in the browser, so they need the whole list. They used to read only
 * the first response, which the API caps at 20 rows, so every application
 * after the 20th was silently missing.
 */
async function fetchListPages<T extends { id: string }>(
  baseUrl: string,
  params: URLSearchParams,
  page?: number
): Promise<PaginatedResponse<T>> {
  if (page) {
    params.set('page', page.toString());
    return apiRequest<PaginatedResponse<T>>(`${baseUrl}?${params.toString()}`, {
      method: 'GET',
    });
  }

  const pageUrl = (n: number) => {
    const query = new URLSearchParams(params);
    query.set('page_size', MAX_PAGE_SIZE.toString());
    query.set('page', n.toString());
    return `${baseUrl}?${query.toString()}`;
  };

  const first = await apiRequest<PaginatedResponse<T>>(pageUrl(1), { method: 'GET' });
  const totalPages = first.total_pages ?? Math.ceil(first.count / MAX_PAGE_SIZE);
  const rest = await Promise.all(
    Array.from({ length: Math.max(totalPages - 1, 0) }, (_, i) =>
      apiRequest<PaginatedResponse<T>>(pageUrl(i + 2), { method: 'GET' })
    )
  );

  // A loan created between page requests shifts later rows down a page,
  // so the same row can come back twice.
  const seen = new Set<string>();
  const results = [first, ...rest]
    .flatMap((p) => p.results)
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });

  return { ...first, next: null, previous: null, page: 1, total_pages: 1, results };
}

export const loanService = {
  /**
   * Search for loans by query (employee name, ID, loan number, etc.)
   */
  searchLoans: async (query: string, filters?: {
    employer_id?: string;
  }): Promise<PaginatedResponse<LoanApplication>> => {
    const params = new URLSearchParams();
    if (query) params.append('search', query);
    if (filters?.employer_id) params.append('employer', filters.employer_id);

    const url = `${API_ENDPOINTS.LOANS.SEARCH}?${params.toString()}`;

    return apiRequest<PaginatedResponse<LoanApplication>>(url, {
      method: 'GET',
    });
  },

  /**
   * List employee's loan applications
   */
  listApplications: async (
    filters?: {
      status?: string;
      from_date?: string;
      to_date?: string;
      page?: number;
    }
  ): Promise<PaginatedResponse<LoanApplication>> => {
    const params = new URLSearchParams();

    if (filters?.status) params.append('status', filters.status);
    if (filters?.from_date) params.append('from_date', filters.from_date);
    if (filters?.to_date) params.append('to_date', filters.to_date);
    if (filters?.page) params.append('page', filters.page.toString());

    const url = `${API_ENDPOINTS.LOANS.APPLICATIONS}?${params.toString()}`;

    return apiRequest<PaginatedResponse<LoanApplication>>(url, {
      method: 'GET',
    });
  },

  /**
   * Get application detail
   */
  getApplication: async (id: string): Promise<LoanApplicationDetail> => {
    return apiRequest<LoanApplicationDetail>(
      API_ENDPOINTS.LOANS.APPLICATION_DETAIL(id),
      {
        method: 'GET',
      }
    );
  },

  /**
   * Create new loan application
   */
  createApplication: async (
    data: CreateLoanRequest,
    files: LoanDocumentFiles
  ): Promise<LoanApplicationDetail> => {
    // The application and its required documents are submitted together as one
    // multipart request. The backend creates them atomically — if a document is
    // missing or fails, the application is not created.
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, String(value));
      }
    });
    if (files.national_id_front) {
      formData.append('national_id_front', files.national_id_front);
    }
    if (files.national_id_back) {
      formData.append('national_id_back', files.national_id_back);
    }
    (files.payslips || []).slice(0, 3).forEach((file, index) => {
      formData.append(`payslip_${index + 1}`, file);
    });

    const token = tokenManager.getAccessToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(API_ENDPOINTS.LOANS.APPLICATIONS, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw {
        message: errorData.detail || errorData.message || 'Failed to submit application',
        status: response.status,
        data: errorData,
      };
    }

    return await response.json();
  },

  /**
   * Update loan application (submitted status only)
   */
  updateApplication: async (
    id: string,
    data: Partial<CreateLoanRequest>
  ): Promise<LoanApplicationDetail> => {
    return apiRequest<LoanApplicationDetail>(
      API_ENDPOINTS.LOANS.APPLICATION_DETAIL(id),
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  },

  /**
   * Calculate loan repayment
   */
  calculateLoan: async (
    data: LoanCalculatorRequest
  ): Promise<LoanCalculatorResponse> => {
    return apiRequest<LoanCalculatorResponse>(API_ENDPOINTS.LOANS.CALCULATOR, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // ===== HR ENDPOINTS =====

  /**
   * List pending applications for HR. Returns every page unless `page` is given.
   */
  hrListPending: async (
    search?: string,
    page?: number
  ): Promise<PaginatedResponse<LoanApplication>> => {
    const params = new URLSearchParams();

    if (search) params.append('search', search);

    return fetchListPages<LoanApplication>(API_ENDPOINTS.LOANS.HR_PENDING, params, page);
  },

  /**
   * List all applications for HR. Returns every page unless `page` is given.
   */
  hrListAll: async (filters?: {
    status?: string;
    from_date?: string;
    to_date?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<LoanApplication>> => {
    const params = new URLSearchParams();

    if (filters?.status) params.append('status', filters.status);
    if (filters?.from_date) params.append('from_date', filters.from_date);
    if (filters?.to_date) params.append('to_date', filters.to_date);
    if (filters?.search) params.append('search', filters.search);

    return fetchListPages<LoanApplication>(API_ENDPOINTS.LOANS.HR_ALL, params, filters?.page);
  },

  /**
   * HR review application
   */
  hrReview: async (
    id: string,
    data: HRReviewRequest
  ): Promise<{ detail: string; application: LoanApplicationDetail }> => {
    return apiRequest<{ detail: string; application: LoanApplicationDetail }>(
      API_ENDPOINTS.LOANS.HR_REVIEW(id),
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },

  /**
   * HR batch approval
   */
  hrBatchApproval: async (data: BatchApprovalRequest): Promise<{
    detail: string;
    processed_count: number;
    failed_count: number;
    processed: string[];
    failed: Array<{ id: string; error: string }>;
  }> => {
    return apiRequest(API_ENDPOINTS.LOANS.HR_BATCH_APPROVAL, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Get HR dashboard statistics
   */
  hrGetDashboardStats: async (): Promise<HRDashboardStats> => {
    return apiRequest<HRDashboardStats>(
      API_ENDPOINTS.LOANS.HR_DASHBOARD_STATS,
      {
        method: 'GET',
      }
    );
  },

  // ===== ADMIN ENDPOINTS =====

  /**
   * List applications in the admin assessment queue (all employers).
   * Returns every page unless `page` is given.
   */
  adminListQueue: async (filters?: {
    employer?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<LoanApplication>> => {
    const params = new URLSearchParams();

    if (filters?.employer) params.append('employer', filters.employer);
    if (filters?.search) params.append('search', filters.search);

    return fetchListPages<LoanApplication>(API_ENDPOINTS.LOANS.ADMIN_QUEUE, params, filters?.page);
  },

  /**
   * Admin credit assessment
   */
  adminAssess: async (
    id: string,
    data: AdminAssessmentRequest
  ): Promise<{ detail: string; application: LoanApplicationDetail }> => {
    return apiRequest<{ detail: string; application: LoanApplicationDetail }>(
      API_ENDPOINTS.LOANS.ADMIN_ASSESS(id),
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },

  /**
   * Admin record disbursement
   */
  adminDisburse: async (
    id: string,
    data: AdminDisbursementRequest
  ): Promise<{ detail: string; application: LoanApplicationDetail }> => {
    return apiRequest<{ detail: string; application: LoanApplicationDetail }>(
      API_ENDPOINTS.LOANS.ADMIN_DISBURSE(id),
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },

  /**
   * Update loan details (Admin only)
   */
  adminUpdateLoan: async (
    id: string,
    data: UpdateLoanRequest
  ): Promise<{
    detail: string;
    loan: LoanApplication;
    repayment_schedule_updated: boolean;
    modification_logged: boolean;
  }> => {
    return apiRequest(API_ENDPOINTS.LOANS.ADMIN_UPDATE(id), {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  /**
   * Check if loan can be deleted (Admin only)
   */
  adminDeleteCheck: async (id: string): Promise<DeleteLoanCheckResponse> => {
    return apiRequest<DeleteLoanCheckResponse>(
      API_ENDPOINTS.LOANS.ADMIN_DELETE_CHECK(id),
      {
        method: 'GET',
      }
    );
  },

  /**
   * Delete loan record (Admin only)
   */
  adminDeleteLoan: async (
    id: string,
    data: DeleteLoanRequest
  ): Promise<{
    detail: string;
    deleted: {
      loan_id: string;
      application_number: string;
      repayments_deleted: number;
    };
    archived: boolean;
    archived_at: string;
  }> => {
    return apiRequest(API_ENDPOINTS.LOANS.ADMIN_DELETE(id), {
      method: 'DELETE',
      body: JSON.stringify(data),
    });
  },

  /**
   * Get loan repayments (Admin/HR)
   */
  getLoanRepayments: async (loanId: string): Promise<LoanRepaymentsResponse> => {
    return apiRequest<LoanRepaymentsResponse>(
      API_ENDPOINTS.LOANS.REPAYMENTS(loanId),
      {
        method: 'GET',
      }
    );
  },

  /**
   * Manually post repayment (Admin only)
   */
  manualRepayment: async (
    loanId: string,
    data: {
      installment_number: number;
      amount: number;
      payment_date: string;
      payment_method: string;
      reference: string;
      notes?: string;
    }
  ): Promise<{
    detail: string;
    repayment: Repayment;
    loan_updated: {
      amount_paid: string;
      outstanding_balance: string;
    };
  }> => {
    return apiRequest(API_ENDPOINTS.LOANS.MANUAL_REPAYMENT(loanId), {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
