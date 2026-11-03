import React, { useState, useEffect } from 'react';
import { Card } from '@/components/salary-checkoff/ui/Card';
import { Button } from '@/components/salary-checkoff/ui/Button';
import { Badge } from '@/components/salary-checkoff/ui/Badge';
import { Table } from '@/components/salary-checkoff/ui/Table';
import { Modal } from '@/components/salary-checkoff/ui/Modal';
import { Input } from '@/components/salary-checkoff/ui/Input';
import { Checkbox } from '@/components/salary-checkoff/ui/Checkbox';
import { MoneyInput } from '@/components/salary-checkoff/ui/MoneyInput';
import { loanService, LoanApplication, LoanApplicationDetail, UpdateLoanRequest } from '@/services/salary-checkoff/loan.service';
import {
  documentService,
  Document,
  isImageDocument,
  isPdfDocument,
  isViewableDocument,
} from '@/services/salary-checkoff/document.service';
import { hrNotificationService } from '@/services/salary-checkoff/hrNotification.service';
import { exportService } from '@/services/salary-checkoff/export.service';
import { getEmployerName, getEmployerId, getEmployeeName, getEmployeePhone, getLoanStatusLabel, getLoanStatusVariant } from '@/utils/salary-checkoff/loanDisplay';
import {
  ArrowLeft,
  Check,
  X,
  FileText,
  Download,
  Loader2,
  AlertCircle,
  DollarSign,
  Calendar,
  CheckSquare,
  Eye,
  Image,
  Edit2,
} from 'lucide-react';

interface AdminLoanQueueProps {
  onBack: () => void;
}

export function AdminLoanQueue({ onBack }: AdminLoanQueueProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [applications, setApplications] = useState<LoanApplication[]>([]);
  const [selectedApplication, setSelectedApplication] = useState<LoanApplicationDetail | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isDeclineModalOpen, setIsDeclineModalOpen] = useState(false);
  const [isDisbursementModalOpen, setIsDisbursementModalOpen] = useState(false);
  const [isMassDisbursementModalOpen, setIsMassDisbursementModalOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [creditScoreNotes, setCreditScoreNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Selection state
  const [selectedApplications, setSelectedApplications] = useState<Set<string>>(new Set());
  const [showHistoricalApprovals, setShowHistoricalApprovals] = useState(false);

  // Document state for viewing uploaded documents
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [downloadingDoc, setDownloadingDoc] = useState<string | null>(null);
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Export of the open application (with the T&C the employee accepted)
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'excel' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Disbursement fields
  const [disbursementDate, setDisbursementDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [disbursementReference, setDisbursementReference] = useState('');

  // Edit loan fields (interest rate is edited as a monthly percentage)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editPrincipal, setEditPrincipal] = useState('');
  const [editRatePercent, setEditRatePercent] = useState('');
  const [editMonths, setEditMonths] = useState('');
  const [editSuccess, setEditSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadApplications();
  }, []);

  const loadApplications = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await loanService.adminListQueue({});
      setApplications(response.results);
    } catch (err: any) {
      console.error('Error loading applications:', err);
      setError(err.message || 'Failed to load applications');
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewApplication = async (application: LoanApplication) => {
    try {
      setIsLoading(true);
      setDocuments([]);
      const detail = await loanService.getApplication(application.id);
      setSelectedApplication(detail);
      setIsViewModalOpen(true);

      // Load documents for this application
      loadApplicationDocuments(application.id);
    } catch (err: any) {
      console.error('Error loading application detail:', err);
      setError(err.message || 'Failed to load application details');
    } finally {
      setIsLoading(false);
    }
  };

  const loadApplicationDocuments = async (applicationId: string) => {
    try {
      setLoadingDocuments(true);
      const docs = await documentService.listApplicationDocuments(applicationId);
      setDocuments(Array.isArray(docs) ? docs : []);
    } catch (err: any) {
      console.error('Error loading documents:', err);
      // Don't show error to user, just log it - documents are optional
      setDocuments([]);
    } finally {
      setLoadingDocuments(false);
    }
  };

  const handleDownloadDocument = async (docId: string, filename: string) => {
    try {
      setDownloadingDoc(docId);
      const blob = await documentService.downloadDocument(docId);

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Error downloading document:', err);
      setError('Failed to download document');
      setTimeout(() => setError(null), 3000);
    } finally {
      setDownloadingDoc(null);
    }
  };

  const handleExportApplication = async (format: 'pdf' | 'excel') => {
    if (!selectedApplication) return;
    try {
      setExportingFormat(format);
      setExportError(null);
      const blob = await exportService.exportLoanApplication(selectedApplication.id, format);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Loan_Application_${selectedApplication.application_number}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Error exporting application:', err);
      setExportError(err.message || 'Failed to export application');
    } finally {
      setExportingFormat(null);
    }
  };

  const handlePreviewDocument = async (doc: Document) => {
    // Non-previewable types fall back to a download.
    if (!isViewableDocument(doc)) {
      handleDownloadDocument(doc.id, doc.original_filename);
      return;
    }

    setPreviewDocument(doc);
    setPreviewError(null);
    setPreviewLoading(true);
    setPreviewUrl(null);

    try {
      // Fetch the file through the authenticated path and render it as a blob
      // object URL, so preview works regardless of storage backend (local/S3).
      const objectUrl = await documentService.getDocumentObjectUrl(doc.id);
      setPreviewUrl(objectUrl);
    } catch (err) {
      console.error('Error loading document preview:', err);
      setPreviewError('Unable to load preview. Try downloading the file instead.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleClosePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPreviewDocument(null);
    setPreviewError(null);
  };

  const getDocumentTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      'national_id_front': 'National ID (Front)',
      'national_id_back': 'National ID (Back)',
      'payslip_1': 'Payslip 1',
      'payslip_2': 'Payslip 2',
      'payslip_3': 'Payslip 3',
      'check_off_agreement': 'Check-off Agreement',
      'disbursement_receipt': 'Disbursement Receipt',
      'remittance_proof': 'Remittance Proof',
      'other': 'Other Document',
    };
    return labels[type] || type.replace(/_/g, ' ').toUpperCase();
  };

  const handleOpenEdit = () => {
    if (!selectedApplication) return;

    setEditPrincipal(String(parseFloat(selectedApplication.principal_amount)));
    // Backend stores the monthly rate as a fraction (0.05 = 5%)
    setEditRatePercent(String(parseFloat((parseFloat(selectedApplication.interest_rate) * 100).toFixed(4))));
    setEditMonths(String(selectedApplication.repayment_months));
    setError(null);
    setEditSuccess(null);
    setIsViewModalOpen(false);
    setIsEditModalOpen(true);
  };

  const handleUpdateLoan = async () => {
    if (!selectedApplication) return;

    const principal = parseFloat(editPrincipal);
    const ratePercent = parseFloat(editRatePercent);
    const months = Number(editMonths);

    if (!principal || principal <= 0) {
      setError('Enter a valid loan amount');
      return;
    }
    if (isNaN(ratePercent) || ratePercent < 0) {
      setError('Enter a valid interest rate');
      return;
    }
    if (!Number.isInteger(months) || months < 1) {
      setError('Repayment period must be a whole number of months (at least 1)');
      return;
    }

    // Only send fields that actually changed, so the audit log reflects the edit
    const rate = parseFloat((ratePercent / 100).toFixed(4));
    const changes: UpdateLoanRequest = {};
    if (principal !== parseFloat(selectedApplication.principal_amount)) changes.principal_amount = principal;
    if (rate !== parseFloat(selectedApplication.interest_rate)) changes.interest_rate = rate;
    if (months !== selectedApplication.repayment_months) changes.repayment_months = months;

    if (Object.keys(changes).length === 0) {
      setError('No changes to save');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const response = await loanService.adminUpdateLoan(selectedApplication.id, changes);
      const detail = await loanService.getApplication(selectedApplication.id);
      setSelectedApplication(detail);

      setEditSuccess(
        response.repayment_schedule_updated
          ? 'Loan updated and repayment schedule regenerated.'
          : 'Loan updated successfully.'
      );
      setIsEditModalOpen(false);
      setIsViewModalOpen(true);
      await loadApplications();
    } catch (err: any) {
      console.error('Error updating loan:', err);
      setError(err.data?.error || err.data?.detail || err.message || 'Failed to update loan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedApplication) return;

    try {
      setIsSubmitting(true);
      setError(null);

      await loanService.adminAssess(selectedApplication.id, {
        action: 'approve',
        comment: comment || 'Application approved by admin',
        credit_score_notes: creditScoreNotes,
      });

      setIsApproveModalOpen(false);
      setIsViewModalOpen(false);
      setComment('');
      setCreditScoreNotes('');
      await loadApplications();
    } catch (err: any) {
      console.error('Error approving application:', err);
      setError(err.data?.comment || err.data?.detail || err.message || 'Failed to approve application');
      setIsSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (!selectedApplication) return;

    if (!comment.trim()) {
      setError('Please provide a reason for declining');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      await loanService.adminAssess(selectedApplication.id, {
        action: 'decline',
        comment: comment,
        credit_score_notes: creditScoreNotes,
      });

      setIsDeclineModalOpen(false);
      setIsViewModalOpen(false);
      setComment('');
      setCreditScoreNotes('');
      await loadApplications();
    } catch (err: any) {
      console.error('Error declining application:', err);
      setError(err.message || 'Failed to decline application');
      setIsSubmitting(false);
    }
  };

  const handleDisburse = async () => {
    if (!selectedApplication) return;

    if (!disbursementReference.trim()) {
      setError('Please provide a disbursement reference');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const disbursementMethod = selectedApplication.disbursement_method || 'mpesa';

      await loanService.adminDisburse(selectedApplication.id, {
        disbursement_date: disbursementDate,
        disbursement_method: disbursementMethod,
        disbursement_reference: disbursementReference,
      });

      // Send HR notification about disbursement
      try {
        await hrNotificationService.sendDisbursementNotificationToHR({
          employeeFullName: `${selectedApplication.employee.first_name} ${selectedApplication.employee.last_name}`,
          loanAmount: parseFloat(selectedApplication.principal_amount),
          disbursementDate: disbursementDate,
          monthlyInstallment: parseFloat(selectedApplication.monthly_deduction),
          loanTenure: selectedApplication.repayment_months,
          applicationNumber: selectedApplication.application_number,
          employerId: selectedApplication.employer.id,
        });
      } catch (notificationError) {
        console.warn('Failed to send HR notification (non-critical):', notificationError);
      }

      setIsDisbursementModalOpen(false);
      setIsViewModalOpen(false);
      setDisbursementReference('');
      await loadApplications();
    } catch (err: any) {
      console.error('Error recording disbursement:', err);
      setError(err.message || 'Failed to record disbursement');
      setIsSubmitting(false);
    }
  };

  const handleApproveAndDisburse = async () => {
    if (!selectedApplication) return;

    if (!disbursementReference.trim()) {
      setError('Please provide a disbursement reference');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      // Step 1: Approve if not yet approved
      if (selectedApplication.status === 'submitted') {
        await loanService.adminAssess(selectedApplication.id, {
          action: 'approve',
          comment: comment || 'Application approved by admin',
          credit_score_notes: creditScoreNotes,
        });
      } else if (selectedApplication.status !== 'approved') {
        // Validate status before disbursement
        throw new Error(`Invalid status: ${selectedApplication.status}. Application must be in 'submitted' or 'approved' status before disbursement.`);
      }

      // Step 2: Disburse (only after approval is confirmed)
      const disbursementMethod = selectedApplication.disbursement_method || 'mpesa';
      await loanService.adminDisburse(selectedApplication.id, {
        disbursement_date: disbursementDate,
        disbursement_method: disbursementMethod,
        disbursement_reference: disbursementReference,
      });

      // Send HR notification about disbursement
      try {
        await hrNotificationService.sendDisbursementNotificationToHR({
          employeeFullName: `${selectedApplication.employee.first_name} ${selectedApplication.employee.last_name}`,
          loanAmount: parseFloat(selectedApplication.principal_amount),
          disbursementDate: disbursementDate,
          monthlyInstallment: parseFloat(selectedApplication.monthly_deduction),
          loanTenure: selectedApplication.repayment_months,
          applicationNumber: selectedApplication.application_number,
          employerId: selectedApplication.employer.id,
        });
      } catch (notificationError) {
        console.warn('Failed to send HR notification (non-critical):', notificationError);
      }

      setIsDisbursementModalOpen(false);
      setIsViewModalOpen(false);
      setDisbursementReference('');
      setComment('');
      setCreditScoreNotes('');
      await loadApplications();
    } catch (err: any) {
      console.error('Error approving and disbursing:', err);
      setError(err.message || 'Failed to approve and disburse');
      setIsSubmitting(false);
    }
  };

  const handleSelectApplication = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedApplications);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedApplications(newSelected);
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const approvedIds = applications
        .filter(app => app.status === 'approved' || app.status === 'submitted')
        .map(app => app.id);
      setSelectedApplications(new Set(approvedIds));
    } else {
      setSelectedApplications(new Set());
    }
  };

  const handleMassDisbursement = async () => {
    if (selectedApplications.size === 0) return;

    if (!disbursementReference.trim()) {
      setError('Please provide a disbursement reference');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const selectedApps = applications.filter(app => selectedApplications.has(app.id));

      const successfulDisbursements: string[] = [];
      const failedDisbursements: Array<{ id: string; appNumber: string; error: string }> = [];

      // Process each disbursement
      for (const app of selectedApps) {
        try {
          // Step 1: Approve if needed
          if (app.status === 'submitted') {
            await loanService.adminAssess(app.id, {
              action: 'approve',
              comment: 'Batch approved by admin',
              credit_score_notes: '',
            });
          } else if (app.status !== 'approved') {
            // Skip applications that are not in submitted or approved status
            failedDisbursements.push({
              id: app.id,
              appNumber: app.application_number,
              error: `Invalid status: ${app.status}. Application must be approved before disbursement.`,
            });
            continue;
          }

          // Step 2: Disburse (only if approved or just approved)
          const disbursementMethod = app.disbursement_method || 'mpesa';
          await loanService.adminDisburse(app.id, {
            disbursement_date: disbursementDate,
            disbursement_method: disbursementMethod,
            disbursement_reference: `${disbursementReference}-${app.application_number}`,
          });

          // Send HR notification about disbursement (non-blocking)
          hrNotificationService.sendDisbursementNotificationToHR({
            employeeFullName: getEmployeeName(app),
            loanAmount: parseFloat(app.principal_amount),
            disbursementDate: disbursementDate,
            monthlyInstallment: parseFloat(app.monthly_deduction),
            loanTenure: app.repayment_months,
            applicationNumber: app.application_number,
            employerId: getEmployerId(app),
          }).catch(err => console.warn('Failed to send HR notification:', err));

          successfulDisbursements.push(app.application_number);
        } catch (err: any) {
          console.error(`Error processing application ${app.application_number}:`, err);
          failedDisbursements.push({
            id: app.id,
            appNumber: app.application_number,
            error: err.message || 'Unknown error',
          });
        }
      }

      // Set appropriate error message based on results
      if (successfulDisbursements.length > 0 && failedDisbursements.length > 0) {
        setError(`Processed ${successfulDisbursements.length} successfully. ${failedDisbursements.length} failed. Check console for details.`);
        console.error('Failed disbursements:', failedDisbursements);
      } else if (failedDisbursements.length > 0) {
        setError(`Failed to process all ${failedDisbursements.length} application(s). Check console for details.`);
        console.error('Failed disbursements:', failedDisbursements);
      }

      // Only close modal and reset if all succeeded
      if (failedDisbursements.length === 0) {
        setIsMassDisbursementModalOpen(false);
        setSelectedApplications(new Set());
        setDisbursementReference('');
      }

      await loadApplications();

      // Reset submitting state if there were no errors
      if (failedDisbursements.length === 0) {
        setIsSubmitting(false);
      }
    } catch (err: any) {
      console.error('Error processing mass disbursement:', err);
      setError(err.message || 'Failed to process mass disbursement');
      setIsSubmitting(false);
    }
  };

  const approvedApplications = applications.filter(
    app => app.status === 'approved' || app.status === 'submitted'
  );
  const allApprovedSelected = approvedApplications.length > 0 &&
    approvedApplications.every(app => selectedApplications.has(app.id));

  const columns = [
    {
      header: (
        <Checkbox
          checked={allApprovedSelected}
          onChange={handleSelectAll}
        />
      ),
      accessor: (item: LoanApplication) => {
        const canSelect = item.status === 'approved' || item.status === 'submitted';
        return canSelect ? (
          <Checkbox
            checked={selectedApplications.has(item.id)}
            onChange={(checked) => handleSelectApplication(item.id, checked)}
          />
        ) : null;
      },
    },
    {
      header: 'App #',
      accessor: 'application_number',
    },
    {
      header: 'Employer',
      accessor: (item: LoanApplication) => getEmployerName(item),
    },
    {
      header: 'Employee',
      accessor: (item: LoanApplication) => getEmployeeName(item),
    },
    {
      header: 'Amount',
      accessor: (item: LoanApplication) =>
        `KES ${parseFloat(item.principal_amount).toLocaleString()}`,
    },
    {
      header: 'Period',
      accessor: (item: LoanApplication) => `${item.repayment_months} months`,
    },
    {
      header: 'Status',
      accessor: (item: LoanApplication) => (
        <Badge variant={getLoanStatusVariant(item.status) as any}>
          {getLoanStatusLabel(item.status)}
        </Badge>
      ),
    },
    {
      header: 'Action',
      accessor: (item: LoanApplication) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleViewApplication(item)}
        >
          Review
        </Button>
      ),
    },
  ];

  if (isLoading && applications.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-[#008080]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            leftIcon={<ArrowLeft className="h-4 w-4" />}
          >
            Back
          </Button>
          <h1 className="text-2xl font-bold text-slate-900">
            Loan Application Queue
          </h1>
        </div>
        <div className="flex items-center space-x-3">
          {selectedApplications.size > 1 && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsMassDisbursementModalOpen(true)}
              leftIcon={<CheckSquare className="h-4 w-4" />}
            >
              Mass Disbursement ({selectedApplications.size})
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowHistoricalApprovals(!showHistoricalApprovals)}
          >
            {showHistoricalApprovals ? 'Hide' : 'Show'} History
          </Button>
        </div>
      </div>

      {error && !isViewModalOpen && !isEditModalOpen && (
        <div className="flex items-start space-x-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-red-800">Error</p>
            <p className="text-xs text-red-700 mt-1">{error}</p>
          </div>
        </div>
      )}

      <Card title="Application Queue">
        {applications.filter(app => app.status !== 'disbursed').length > 0 ? (
          <Table
            data={applications.filter(app => app.status !== 'disbursed')}
            columns={columns}
            keyExtractor={(item) => item.id}
          />
        ) : (
          <div className="p-12 text-center">
            <AlertCircle className="h-12 w-12 text-slate-400 mx-auto mb-4" />
            <p className="text-slate-600">No applications in queue</p>
          </div>
        )}
      </Card>

      {/* Historical Approvals */}
      {showHistoricalApprovals && (
        <Card title="Historical Approvals & Disbursements">
          {applications.filter(app => app.status === 'disbursed').length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Date Disbursed
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      App #
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Employer
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Employee
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Method
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Reference
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {applications
                    .filter(app => app.status === 'disbursed')
                    .map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm text-slate-900">
                          {app.disbursement_date
                            ? new Date(app.disbursement_date).toLocaleDateString('en-KE', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-900">
                          {app.application_number}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-900">
                          {getEmployerName(app)}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-900">
                          {getEmployeeName(app)}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-900">
                          KES {parseFloat(app.principal_amount).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <Badge
                            variant={app.disbursement_method === 'bank' ? 'pending' : 'approved'}
                          >
                            {app.disbursement_method === 'bank' ? 'Bank' : 'M-Pesa'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-sm font-mono text-slate-600">
                          {app.disbursement_reference || 'N/A'}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewApplication(app)}
                          >
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center">
              <AlertCircle className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <p className="text-slate-600">No historical disbursements found</p>
            </div>
          )}
        </Card>
      )}

      {/* View Application Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={() => {
          setIsViewModalOpen(false);
          setSelectedApplication(null);
          setError(null);
          setEditSuccess(null);
          setExportError(null);
        }}
        title={`Application #${selectedApplication?.application_number}`}
        size="xl"
      >
        {selectedApplication && (
          <div className="space-y-6">
            {editSuccess && (
              <div className="flex items-start space-x-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <Check className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-green-700">{editSuccess}</p>
              </div>
            )}

            {/* Application Status */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
              <div>
                <p className="text-sm text-slate-500">Status</p>
                <Badge variant={getLoanStatusVariant(selectedApplication.status) as any}>
                  {getLoanStatusLabel(selectedApplication.status)}
                </Badge>
              </div>
              <div className="flex space-x-3">
                {selectedApplication.status !== 'declined' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleOpenEdit}
                    leftIcon={<Edit2 className="h-4 w-4" />}
                  >
                    Edit Loan
                  </Button>
                )}
                {selectedApplication.status === 'submitted' && (
                  <>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setIsViewModalOpen(false);
                        setIsDeclineModalOpen(true);
                      }}
                      leftIcon={<X className="h-4 w-4" />}
                    >
                      Decline
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIsViewModalOpen(false);
                        setIsApproveModalOpen(true);
                      }}
                      leftIcon={<Check className="h-4 w-4" />}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setIsViewModalOpen(false);
                        setIsDisbursementModalOpen(true);
                      }}
                      leftIcon={<DollarSign className="h-4 w-4" />}
                    >
                      Approve & Disburse
                    </Button>
                  </>
                )}
                {selectedApplication.status === 'approved' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setIsViewModalOpen(false);
                      setIsDisbursementModalOpen(true);
                    }}
                    leftIcon={<DollarSign className="h-4 w-4" />}
                  >
                    Record Disbursement
                  </Button>
                )}
                {selectedApplication.status !== 'submitted' &&
                 selectedApplication.status !== 'approved' &&
                 selectedApplication.status !== 'disbursed' && (
                  <div className="text-sm text-amber-600 flex items-center">
                    <AlertCircle className="h-4 w-4 mr-2" />
                    Current status: {selectedApplication.status.replace('_', ' ')}
                  </div>
                )}
              </div>
            </div>

            {/* Export application with the T&C the employee accepted */}
            <div className="p-3 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  Download this application with the Terms &amp; Conditions the employee accepted.
                </p>
                <div className="flex space-x-2 flex-shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExportApplication('pdf')}
                    isLoading={exportingFormat === 'pdf'}
                    disabled={exportingFormat !== null}
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExportApplication('excel')}
                    isLoading={exportingFormat === 'excel'}
                    disabled={exportingFormat !== null}
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    Excel
                  </Button>
                </div>
              </div>
              {exportError && (
                <p className="text-xs text-red-600">{exportError}</p>
              )}
            </div>

            {/* Employee & Loan Details */}
            <div className="grid grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  Employee Details
                </h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-slate-500">Name:</span>{' '}
                    <span className="font-medium">
                      {selectedApplication.employee.first_name}{' '}
                      {selectedApplication.employee.last_name}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Phone:</span>{' '}
                    <span className="font-medium">
                      {selectedApplication.employee.phone_number}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Employer:</span>{' '}
                    <span className="font-medium">
                      {selectedApplication.employer.name}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  Loan Details
                </h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-slate-500">Amount:</span>{' '}
                    <span className="font-medium">
                      KES{' '}
                      {parseFloat(
                        selectedApplication.principal_amount
                      ).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Period:</span>{' '}
                    <span className="font-medium">
                      {selectedApplication.repayment_months} months
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Monthly Deduction:</span>{' '}
                    <span className="font-medium">
                      KES{' '}
                      {parseFloat(
                        selectedApplication.monthly_deduction
                      ).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Total Repayment:</span>{' '}
                    <span className="font-medium">
                      KES{' '}
                      {parseFloat(
                        selectedApplication.total_repayment
                      ).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Disbursement Method & Details - Prominently Displayed */}
            {selectedApplication.disbursement_method === 'mpesa' && (
              <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-600 text-white">
                    M-Pesa
                  </span>
                  <span className="text-sm text-green-700 font-medium">Disbursement Method</span>
                </div>
                <div className="bg-white rounded-md p-3 border border-green-200">
                  <label className="text-xs font-medium text-green-700 uppercase tracking-wide">M-Pesa Number to Send Money To:</label>
                  <p className="mt-1 text-lg font-bold text-green-900">
                    {selectedApplication.employee.phone_number || 'Not provided'}
                  </p>
                </div>
              </div>
            )}
            {selectedApplication.disbursement_method === 'bank' && (
              <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-blue-600 text-white">
                    Bank Transfer
                  </span>
                  <span className="text-sm text-blue-700 font-medium">Disbursement Method</span>
                </div>
                <div className="bg-white rounded-md p-3 border border-blue-200 space-y-3">
                  <div>
                    <label className="text-xs font-medium text-blue-700 uppercase tracking-wide">Bank Name:</label>
                    <p className="mt-1 text-lg font-bold text-blue-900">{selectedApplication.bank_name || 'Not provided'}</p>
                  </div>
                  {selectedApplication.bank_branch && (
                    <div className="border-t border-blue-100 pt-2">
                      <label className="text-xs font-medium text-blue-700 uppercase tracking-wide">Branch:</label>
                      <p className="mt-1 text-base font-semibold text-blue-900">{selectedApplication.bank_branch}</p>
                    </div>
                  )}
                  <div className="border-t border-blue-100 pt-2">
                    <label className="text-xs font-medium text-blue-700 uppercase tracking-wide">Account Number:</label>
                    <p className="mt-1 text-lg font-bold text-blue-900 font-mono">{selectedApplication.account_number || 'Not provided'}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Uploaded Documents Section */}
            <div className="border-t border-slate-200 pt-4">
              <h4 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Uploaded Documents
                {documents.length > 0 && (
                  <span className="ml-1 text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-normal">
                    {documents.length}
                  </span>
                )}
              </h4>
              {loadingDocuments ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                  <span className="ml-2 text-sm text-slate-500">Loading documents...</span>
                </div>
              ) : documents.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {documents.map((doc) => {
                    const isImage = isImageDocument(doc);
                    const isPdf = isPdfDocument(doc);
                    return (
                      <div
                        key={doc.id}
                        className="border border-slate-200 rounded-lg overflow-hidden hover:border-slate-300 transition-colors"
                      >
                        {/* Thumbnail */}
                        {isImage ? (
                          <div
                            className="h-28 bg-slate-100 overflow-hidden cursor-pointer"
                            onClick={() => handlePreviewDocument(doc)}
                            title="Click to preview"
                          >
                            <img
                              src={doc.file_url || doc.file}
                              alt={doc.original_filename}
                              className="w-full h-full object-cover hover:opacity-90 transition-opacity"
                            />
                          </div>
                        ) : isPdf ? (
                          <div
                            className="h-28 bg-red-50 flex flex-col items-center justify-center cursor-pointer hover:bg-red-100 transition-colors"
                            onClick={() => handlePreviewDocument(doc)}
                            title="Click to preview"
                          >
                            <FileText className="h-10 w-10 text-red-400" />
                            <span className="text-xs text-red-500 mt-1.5 font-semibold uppercase tracking-wide">PDF</span>
                          </div>
                        ) : (
                          <div className="h-28 bg-slate-50 flex flex-col items-center justify-center">
                            <FileText className="h-10 w-10 text-slate-300" />
                          </div>
                        )}
                        {/* Info + actions */}
                        <div className="p-2.5">
                          <p className="text-xs font-medium text-slate-900 leading-snug">
                            {getDocumentTypeLabel(doc.document_type)}
                          </p>
                          <p className="text-xs text-slate-400 truncate mt-0.5">{doc.original_filename}</p>
                          <div className="flex items-center gap-1 mt-2">
                            {(isImage || isPdf) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handlePreviewDocument(doc)}
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                              >
                                View
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDownloadDocument(doc.id, doc.original_filename)}
                              disabled={downloadingDoc === doc.id}
                            >
                              {downloadingDoc === doc.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6 bg-slate-50 rounded-lg border border-dashed border-slate-300">
                  <FileText className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">No documents uploaded for this application</p>
                </div>
              )}
            </div>

            {/* Purpose */}
            <div>
              <h4 className="text-sm font-semibold text-slate-900 mb-2">
                Purpose
              </h4>
              <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-lg">
                {selectedApplication.purpose || 'Not specified'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        isOpen={previewDocument !== null}
        onClose={handleClosePreview}
        title={previewDocument ? getDocumentTypeLabel(previewDocument.document_type) : 'Document Preview'}
        size="xl"
      >
        {previewDocument && (
          <div className="space-y-4">
            {previewLoading ? (
              <div className="flex items-center justify-center h-[60vh]">
                <Loader2 className="h-8 w-8 animate-spin text-[#008080]" />
              </div>
            ) : previewError ? (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-3" />
                <p className="text-slate-600">{previewError}</p>
              </div>
            ) : previewUrl && isImageDocument(previewDocument) ? (
              <div className="flex justify-center">
                <img
                  src={previewUrl}
                  alt={previewDocument.original_filename}
                  className="max-w-full max-h-[60vh] object-contain rounded-lg border border-slate-200"
                />
              </div>
            ) : previewUrl && isPdfDocument(previewDocument) ? (
              <div className="w-full h-[60vh]">
                <iframe
                  src={previewUrl}
                  className="w-full h-full rounded-lg border border-slate-200"
                  title={previewDocument.original_filename}
                />
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-slate-400 mx-auto mb-3" />
                <p className="text-slate-600">Preview not available for this file type</p>
              </div>
            )}
            <div className="flex justify-between items-center pt-4 border-t border-slate-200">
              <p className="text-sm text-slate-500">{previewDocument.original_filename}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownloadDocument(previewDocument.id, previewDocument.original_filename)}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Download
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Loan Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setIsViewModalOpen(true);
          setError(null);
        }}
        title="Edit Loan"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setIsEditModalOpen(false);
                setIsViewModalOpen(true);
                setError(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleUpdateLoan} isLoading={isSubmitting}>
              Save Changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            Total repayment and monthly deduction are recalculated automatically.
            {selectedApplication?.status === 'disbursed' &&
              ' The repayment schedule will be regenerated; this is not allowed once any installment has been paid.'}
          </p>

          {error && (
            <div className="flex items-start space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <MoneyInput
            label="Loan Amount (KES)"
            value={editPrincipal}
            onChange={(e) => setEditPrincipal(e.target.value)}
          />

          <Input
            label="Interest Rate (% per month)"
            type="number"
            min="0"
            step="0.01"
            value={editRatePercent}
            onChange={(e) => setEditRatePercent(e.target.value)}
          />

          <Input
            label="Repayment Period (months)"
            type="number"
            min="1"
            step="1"
            value={editMonths}
            onChange={(e) => setEditMonths(e.target.value)}
          />
        </div>
      </Modal>

      {/* Approve Modal */}
      <Modal
        isOpen={isApproveModalOpen}
        onClose={() => {
          setIsApproveModalOpen(false);
          setIsViewModalOpen(true);
          setError(null);
        }}
        title="Approve Application"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setIsApproveModalOpen(false);
                setIsViewModalOpen(true);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleApprove} isLoading={isSubmitting}>
              Confirm Approval
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            Are you sure you want to approve this loan application?
          </p>

          {error && (
            <div className="flex items-start space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Credit Score Notes (Optional)
            </label>
            <textarea
              className="w-full h-24 rounded-lg border border-slate-300 p-3 focus:ring-[#00BCD4] focus:border-[#00BCD4] resize-none"
              placeholder="Add any credit assessment notes..."
              value={creditScoreNotes}
              onChange={(e) => setCreditScoreNotes(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Comments (Optional)
            </label>
            <textarea
              className="w-full h-24 rounded-lg border border-slate-300 p-3 focus:ring-[#00BCD4] focus:border-[#00BCD4] resize-none"
              placeholder="Add any additional comments..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* Decline Modal */}
      <Modal
        isOpen={isDeclineModalOpen}
        onClose={() => {
          setIsDeclineModalOpen(false);
          setIsViewModalOpen(true);
          setError(null);
        }}
        title="Decline Application"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setIsDeclineModalOpen(false);
                setIsViewModalOpen(true);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDecline}
              isLoading={isSubmitting}
            >
              Decline Application
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            Please provide a reason for declining this application.
          </p>

          {error && (
            <div className="flex items-start space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Credit Score Notes (Optional)
            </label>
            <textarea
              className="w-full h-24 rounded-lg border border-slate-300 p-3 focus:ring-[#00BCD4] focus:border-[#00BCD4] resize-none"
              placeholder="Add any credit assessment notes..."
              value={creditScoreNotes}
              onChange={(e) => setCreditScoreNotes(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Decline Reason *
            </label>
            <textarea
              className="w-full h-24 rounded-lg border border-slate-300 p-3 focus:ring-[#00BCD4] focus:border-[#00BCD4] resize-none"
              placeholder="Enter reason for declining..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* Mass Disbursement Modal */}
      <Modal
        isOpen={isMassDisbursementModalOpen}
        onClose={() => {
          setIsMassDisbursementModalOpen(false);
          setError(null);
        }}
        title="Mass Disbursement Confirmation"
        size="xl"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setIsMassDisbursementModalOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleMassDisbursement} isLoading={isSubmitting}>
              Approve & Disburse All
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            You are about to approve and disburse {selectedApplications.size} loan{selectedApplications.size > 1 ? 's' : ''}. Please review the details below and provide a disbursement reference.
          </p>

          {error && (
            <div className="flex items-start space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <Input
            label="Disbursement Date"
            type="date"
            value={disbursementDate}
            onChange={(e) => setDisbursementDate(e.target.value)}
            required
          />

          <Input
            label="Disbursement Reference Prefix"
            value={disbursementReference}
            onChange={(e) => setDisbursementReference(e.target.value)}
            placeholder="e.g. BATCH-001"
            helperText="Will be suffixed with application number for each disbursement"
            required
          />

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    App #
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Employee
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Method
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {applications
                  .filter(app => selectedApplications.has(app.id))
                  .map((app) => (
                    <tr key={app.id}>
                      <td className="px-4 py-3 text-sm text-slate-900">
                        {app.application_number}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-900">
                        {getEmployeeName(app)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-900">
                        KES {parseFloat(app.principal_amount).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <Badge
                          variant={app.disbursement_method === 'bank' ? 'pending' : 'approved'}
                        >
                          {app.disbursement_method === 'bank' ? 'Bank' : 'M-Pesa'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {app.disbursement_method === 'bank' ? (
                          <div>
                            <div className="text-xs text-blue-700 font-medium">Bank:</div>
                            <div className="font-semibold text-slate-900">{app.bank_name || 'Not provided'}</div>
                            <div className="text-xs text-blue-700 font-medium mt-1">Account:</div>
                            <div className="font-semibold text-slate-900 font-mono text-xs">{app.account_number || 'Not provided'}</div>
                          </div>
                        ) : (
                          <div>
                            <div className="text-xs text-green-700 font-medium">M-Pesa Number:</div>
                            <div className="font-semibold text-slate-900">{getEmployeePhone(app) || 'Not provided'}</div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Disbursement Modal */}
      <Modal
        isOpen={isDisbursementModalOpen}
        onClose={() => {
          setIsDisbursementModalOpen(false);
          setIsViewModalOpen(true);
          setError(null);
        }}
        title={selectedApplication?.status === 'submitted' ? 'Approve and Disburse' : 'Record Disbursement'}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setIsDisbursementModalOpen(false);
                setIsViewModalOpen(true);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={selectedApplication?.status === 'submitted' ? handleApproveAndDisburse : handleDisburse}
              isLoading={isSubmitting}
            >
              {selectedApplication?.status === 'submitted' ? 'Approve & Disburse' : 'Record Disbursement'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-slate-600">
            {selectedApplication?.status === 'submitted'
              ? 'This will approve the loan and immediately disburse it.'
              : 'Record the disbursement details for this approved loan.'}
          </p>

          {error && (
            <div className="flex items-start space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <Input
            label="Disbursement Date"
            type="date"
            value={disbursementDate}
            onChange={(e) => setDisbursementDate(e.target.value)}
            required
          />

          <Input
            label="Disbursement Reference/Transaction ID"
            value={disbursementReference}
            onChange={(e) => setDisbursementReference(e.target.value)}
            placeholder="e.g. TXN123456789"
            required
          />

          {selectedApplication?.disbursement_method === 'mpesa' && (
            <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-600 text-white">
                  M-Pesa
                </span>
                <span className="text-sm text-green-700 font-medium">Disbursement Method</span>
              </div>
              <div className="bg-white rounded-md p-3 border border-green-200">
                <label className="text-xs font-medium text-green-700 uppercase tracking-wide">M-Pesa Number to Send Money To:</label>
                <p className="mt-1 text-lg font-bold text-green-900">
                  {selectedApplication.employee.phone_number || 'Not provided'}
                </p>
              </div>
            </div>
          )}
          {selectedApplication?.disbursement_method === 'bank' && (
            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-blue-600 text-white">
                  Bank Transfer
                </span>
                <span className="text-sm text-blue-700 font-medium">Disbursement Method</span>
              </div>
              <div className="bg-white rounded-md p-3 border border-blue-200 space-y-3">
                <div>
                  <label className="text-xs font-medium text-blue-700 uppercase tracking-wide">Bank Name:</label>
                  <p className="mt-1 text-lg font-bold text-blue-900">{selectedApplication.bank_name || 'Not provided'}</p>
                </div>
                {selectedApplication.bank_branch && (
                  <div className="border-t border-blue-100 pt-2">
                    <label className="text-xs font-medium text-blue-700 uppercase tracking-wide">Branch:</label>
                    <p className="mt-1 text-base font-semibold text-blue-900">{selectedApplication.bank_branch}</p>
                  </div>
                )}
                <div className="border-t border-blue-100 pt-2">
                  <label className="text-xs font-medium text-blue-700 uppercase tracking-wide">Account Number:</label>
                  <p className="mt-1 text-lg font-bold text-blue-900 font-mono">{selectedApplication.account_number || 'Not provided'}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
