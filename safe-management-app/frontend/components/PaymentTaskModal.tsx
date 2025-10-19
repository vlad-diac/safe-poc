'use client';

import { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CircleDashed, Upload, X, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { createTasks } from '@/lib/services/taskService';
import { useSafe } from '@/app/providers/SafeProvider';
import { extractInvoiceData } from '@/lib/services/ocrService';
import { vendorService, type Vendor } from '@/lib/services/vendorService';

interface PaymentTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

interface FormData {
  vendorName: string;
  vendorAddress: string;
  fromWallet: string;
  toWallet: string;
  amount: string;
  label: string;
  invoiceUrl: string | null;
  hasInvoice: boolean;
}

export function PaymentTaskModal({ open, onOpenChange, onSuccess }: PaymentTaskModalProps) {
  const { session } = useSafe();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessingOCR, setIsProcessingOCR] = useState(false);
  const [ocrData, setOcrData] = useState<any>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<FormData>({
    vendorName: '',
    vendorAddress: '',
    fromWallet: session?.safeAddress || '',
    toWallet: '',
    amount: '',
    label: '',
    invoiceUrl: null,
    hasInvoice: false,
  });

  const fetchVendors = async () => {
    if (!session?.id) return;

    try {
      setLoadingVendors(true);
      const fetchedVendors = await vendorService.getVendors(session.id);
      setVendors(fetchedVendors);
    } catch (error) {
      console.error('Failed to fetch vendors:', error);
      toast.error('Failed to load vendors');
    } finally {
      setLoadingVendors(false);
    }
  };

  // Fetch vendors when modal opens
  useEffect(() => {
    if (open && session?.id) {
      fetchVendors();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session?.id]);

  // Reset form when modal opens
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      resetForm();
    }
    onOpenChange(open);
  };

  const resetForm = () => {
    setFormData({
      vendorName: '',
      vendorAddress: '',
      fromWallet: session?.safeAddress || '',
      toWallet: '',
      amount: '',
      label: '',
      invoiceUrl: null,
      hasInvoice: false,
    });
    setUploadedFile(null);
    setPreviewUrl(null);
    setOcrData(null);
    setIsProcessingOCR(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type - only PDF allowed
    if (file.type !== 'application/pdf') {
      toast.error('Please upload a PDF file only');
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }

    setUploadedFile(file);
    
    // Create PDF preview URL
    const fileUrl = URL.createObjectURL(file);
    setPreviewUrl(fileUrl);

    toast.success('File uploaded successfully');

    // Process OCR
    try {
      setIsProcessingOCR(true);
      toast.info('Processing invoice with OCR...');
      
      const result = await extractInvoiceData(file, true);
      
      setOcrData(result.data);
      
      // Output to console
      console.log('=== OCR EXTRACTION RESULT ===');
      console.log('Filename:', result.filename);
      console.log('Format:', result.format);
      console.log('Extracted Data:', result.data);
      if (result.markdown) {
        console.log('Markdown:', result.markdown);
      }
      console.log('============================');
      
      toast.success('Invoice processed successfully');
    } catch (error: any) {
      console.error('OCR processing error:', error);
      toast.error(error.message || 'Failed to process invoice');
    } finally {
      setIsProcessingOCR(false);
    }
  };

  const removeFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setUploadedFile(null);
    setPreviewUrl(null);
    setOcrData(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isFormValid = () => {
    // Check if a vendor is selected
    const selectedVendor = vendors.find(v => v.id === formData.vendorName);
    
    return (
      formData.vendorName.trim() !== '' &&
      selectedVendor !== undefined &&
      formData.fromWallet.match(/^0x[a-fA-F0-9]{40}$/) &&
      formData.amount !== '' &&
      !isNaN(parseFloat(formData.amount)) &&
      parseFloat(formData.amount) > 0
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!session?.id) {
      toast.error('No active session found');
      return;
    }

    if (!isFormValid()) {
      toast.error('Please fill in all required fields correctly');
      return;
    }

    try {
      setIsSubmitting(true);

      // Get current month in YYYY-MM format
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // Get selected vendor
      const selectedVendor = vendors.find(v => v.id === formData.vendorName);
      if (!selectedVendor) {
        toast.error('Please select a vendor');
        return;
      }

      // Create task
      await createTasks(session.id, month, [{
        vendorName: selectedVendor.name,
        vendorAddress: selectedVendor.address,
        amount: formData.amount,
        token: 'USDS',
        description: formData.label || undefined,
        hasInvoice: !!uploadedFile,
        invoiceUrl: uploadedFile ? uploadedFile.name : undefined, // In real app, upload to storage first
      }]);

      toast.success('Payment task created');
      onOpenChange(false);
      resetForm();
      
      if (onSuccess) {
        onSuccess();
      }
    } catch (error: any) {
      console.error('Failed to create task:', error);
      toast.error(error.message || 'Failed to create task');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent 
        className="max-w-[95vw] lg:max-w-[1200px] h-[95vh] lg:h-[840px] bg-[#FAFAF9] border-[#E7E5E4] shadow-lg rounded-[10px] p-4 sm:p-6 flex flex-col overflow-hidden"
        showCloseButton={false}
      >
        {/* Header */}
        <DialogHeader className="mb-4 sm:mb-6">
          <DialogTitle className="text-lg font-semibold text-[#292524]">
            Payment details
          </DialogTitle>
          <Button
            variant="ghost"
            size="sm"
            className="absolute top-4 right-4 h-auto p-1.5"
            onClick={() => onOpenChange(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>

        {/* Form - Scrollable */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden">
          <div className="flex flex-col lg:flex-row gap-4 h-full overflow-y-auto">
            {/* Form Section */}
            <div className="flex gap-4 px-2 sm:px-4 w-full lg:w-auto lg:min-w-[528px]">
              {/* Left Column - Labels */}
              <div className="hidden sm:flex flex-col gap-2 w-[120px] flex-shrink-0">
              {/* Invoice Label */}
              <div className="flex items-center gap-2 py-2 h-9">
                <Label className="text-sm font-semibold text-[#292524]">Invoice</Label>
                <CircleDashed className="h-4 w-4 text-[#A8A29E]" />
              </div>
              
              {/* Vendor Label */}
              <div className="flex items-center py-2 h-9">
                <Label className="text-sm font-semibold text-[#292524]">Vendor</Label>
              </div>
              
              {/* From Label */}
              <div className="flex items-center py-2 h-9">
                <Label className="text-sm font-semibold text-[#292524]">From</Label>
              </div>
              
              {/* To wallet Label */}
              <div className="flex items-center py-2 h-9">
                <Label className="text-sm font-semibold text-[#292524]">To wallet</Label>
              </div>
              
              {/* Amount Label */}
              <div className="flex items-center py-2 h-9">
                <Label className="text-sm font-semibold text-[#292524]">Amount to pay</Label>
              </div>
              
              {/* Label/Category Label */}
              <div className="flex items-center py-2 h-9">
                <Label className="text-sm font-semibold text-[#292524]">Label</Label>
              </div>
            </div>

            {/* Right Column - Inputs */}
            <div className="flex flex-col gap-2 w-full sm:w-[376px] flex-1">
              {/* Upload File Button - Compact to maintain alignment */}
              <div className="flex flex-col gap-2">
                {/* Mobile Label */}
                <Label className="sm:hidden text-sm font-semibold text-[#292524] flex items-center gap-2">
                  Invoice
                  <CircleDashed className="h-4 w-4 text-[#A8A29E]" />
                </Label>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isProcessingOCR}
                />
                
                {!uploadedFile ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full h-9 justify-start gap-2 border-[#D6D3D1] shadow-xs bg-white"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isProcessingOCR}
                  >
                    {isProcessingOCR ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span className="text-xs font-medium">Processing...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3 w-3" />
                        <span className="text-xs font-medium">Upload PDF</span>
                      </>
                    )}
                  </Button>
                ) : (
                  <>
                    <div className="w-full h-9 bg-white rounded-lg shadow-xs border border-[#E7E5E4] px-3 flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#DC2626] flex-shrink-0" />
                      <span className="text-xs font-semibold text-[#292524] truncate flex-1">
                        {uploadedFile.name}
                      </span>
                      {isProcessingOCR && <Loader2 className="h-3 w-3 animate-spin text-blue-600 flex-shrink-0" />}
                      {ocrData && !isProcessingOCR && (
                        <div className="h-3 w-3 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
                          <span className="text-white text-[8px] leading-none">✓</span>
                        </div>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-auto p-0.5 hover:bg-transparent"
                        onClick={removeFile}
                        disabled={isProcessingOCR}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    {isProcessingOCR && (
                      <p className="text-xs text-blue-600">Extracting invoice data...</p>
                    )}
                    {/* Mobile PDF Preview - Only shown on mobile/tablet */}
                    {previewUrl && (
                      <div className="lg:hidden w-full mt-2 bg-[#F5F5F4] rounded-lg overflow-hidden border border-[#E7E5E4]">
                        <iframe
                          src={previewUrl}
                          className="w-full h-[300px]"
                          title="PDF Preview"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Vendor Input */}
              <div className="flex flex-col gap-1">
                <Label className="sm:hidden text-sm font-semibold text-[#292524]">Vendor</Label>
                <Select 
                  value={formData.vendorName} 
                  onValueChange={(value) => {
                    const selectedVendor = vendors.find(v => v.id === value);
                    setFormData({ 
                      ...formData, 
                      vendorName: value,
                      vendorAddress: selectedVendor?.address || '',
                      toWallet: selectedVendor?.address || ''
                    });
                  }}
                  disabled={loadingVendors}
                >
                  <SelectTrigger className="w-full h-9 bg-white rounded-lg shadow-xs border-0">
                    <SelectValue placeholder={loadingVendors ? "Loading vendors..." : "Select Vendor"} />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.length === 0 ? (
                      <SelectItem value="no-vendors" disabled>
                        No vendors found
                      </SelectItem>
                    ) : (
                      vendors.map((vendor) => (
                        <SelectItem key={vendor.id} value={vendor.id}>
                          {vendor.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* From (Foundation) Input */}
              <div className="flex flex-col gap-1">
                <Label className="sm:hidden text-sm font-semibold text-[#292524]">From</Label>
                <Select value={formData.fromWallet} onValueChange={(value) => setFormData({ ...formData, fromWallet: value })}>
                  <SelectTrigger className="w-full h-9 bg-white rounded-lg shadow-xs border-0">
                    <SelectValue placeholder="Select Foundation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={session?.safeAddress || ''}>
                      {session?.safeAddress ? `${session.safeAddress.slice(0, 6)}...${session.safeAddress.slice(-4)}` : 'Current Safe'}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* To wallet Input */}
              <div className="flex flex-col gap-1">
                <Label className="sm:hidden text-sm font-semibold text-[#292524]">To wallet</Label>
                <Input
                  type="text"
                  placeholder="Select a vendor first"
                  value={formData.toWallet}
                  readOnly
                  className="w-full h-9 bg-[#F5F5F4] rounded-lg shadow-xs border-0 text-sm px-3 cursor-not-allowed"
                />
                {formData.toWallet && (
                  <p className="text-xs text-[#78716C] mt-1">Auto-filled from vendor</p>
                )}
              </div>

              {/* Amount Input */}
              <div className="flex flex-col gap-1">
                <Label className="sm:hidden text-sm font-semibold text-[#292524]">Amount to pay</Label>
                <Input
                  type="text"
                  placeholder="Type an amount"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full h-9 bg-white rounded-lg shadow-xs border-0 text-sm px-3"
                  required
                />
              </div>

              {/* Label/Category Input */}
              <div className="flex flex-col gap-1">
                <Label className="sm:hidden text-sm font-semibold text-[#292524]">Label</Label>
                <Select value={formData.label} onValueChange={(value) => setFormData({ ...formData, label: value })}>
                  <SelectTrigger className="w-full h-9 bg-white rounded-lg shadow-xs border-0">
                    <SelectValue placeholder="Select or add new label" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="development">Development</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                    <SelectItem value="operations">Operations</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

            {/* Preview Card - Only shows when file is uploaded on larger screens */}
            {uploadedFile && previewUrl && (
              <div className="hidden lg:flex flex-col bg-white rounded-[14px] shadow-xs p-4 w-full lg:w-[400px] flex-shrink-0">
                <div className="flex flex-col gap-2 mb-4">
                  <h3 className="text-lg font-semibold text-[#292524] truncate">
                    {uploadedFile.name}
                  </h3>
                  <p className="text-sm text-[#78716C]">Document preview</p>
                </div>
                <div className="flex-1 bg-[#F5F5F4] rounded-lg overflow-hidden border border-[#E7E5E4]">
                  <iframe
                    src={previewUrl}
                    className="w-full h-full min-h-[600px]"
                    title="PDF Preview"
                  />
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Footer */}
        <DialogFooter className="flex flex-col sm:flex-row justify-end gap-2 mt-4 pt-4 border-t border-[#E7E5E4]">
          <Button
            type="button"
            variant="outline"
            className="h-9 px-4 border-[#D6D3D1] w-full sm:w-auto"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            <span className="text-sm font-medium">Cancel</span>
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            disabled={!isFormValid() || isSubmitting}
            className="h-9 px-4 bg-[#292524] text-white shadow-xs hover:bg-[#292524]/90 disabled:opacity-50 w-full sm:w-auto"
          >
            <span className="text-sm font-medium">Save changes</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

