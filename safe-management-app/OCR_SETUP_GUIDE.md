# OCR Service Setup Guide

This guide explains how to set up and use the PDF OCR extraction service in the Safe Management App.

## Architecture

The OCR system consists of three layers:

1. **Python FastAPI Service** (`ocr-service/`) - Core OCR processing using DocStrange
2. **Node.js Backend Routes** (`backend/src/routes/ocr.routes.js`) - Proxy layer for the frontend
3. **Frontend Integration** (`frontend/components/PaymentTaskModal.tsx`) - User interface

## Installation

### 1. Install Python OCR Service

```bash
cd safe-management-app/ocr-service

# Install Python dependencies
pip install -r requirements.txt

# (Optional) Authenticate for higher limits (10k docs/month free)
docstrange login
```

### 2. Install Node.js Backend Dependencies

```bash
cd ../backend

# Install new dependencies (multer and form-data)
npm install
```

### 3. Configure Environment Variables

#### Backend `.env`
```env
OCR_SERVICE_URL=http://localhost:8001
```

#### Frontend `.env.local` (if needed)
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

## Running the Services

You need to run **both** services:

### Terminal 1: Python OCR Service
```bash
cd safe-management-app/ocr-service
python main.py
```

The OCR service will start on `http://localhost:8001`

### Terminal 2: Node.js Backend
```bash
cd safe-management-app/backend
npm run dev
```

The backend will start on `http://localhost:5000`

### Terminal 3: Frontend
```bash
cd safe-management-app/frontend
npm run dev
```

The frontend will start on `http://localhost:3000`

## Usage

### In the UI (PaymentTaskModal)

1. Click "Create Payment Task"
2. Click "Upload PDF" button
3. Select a PDF invoice file
4. The system will:
   - Display the PDF preview
   - Automatically extract invoice data using OCR
   - Show processing status
   - Output extracted data to browser console
   - Display success message

### Console Output

After uploading a PDF invoice, check the browser console (F12) to see the extracted data:

```
=== OCR EXTRACTION RESULT ===
Filename: invoice.pdf
Format: structured_json
Extracted Data: {
  invoice_number: "INV-001",
  invoice_date: "2024-01-15",
  vendor_name: "Acme Corp",
  total_amount: 1500.00,
  line_items: [...],
  ...
}
============================
```

## API Endpoints

### Python OCR Service (Port 8001)

- `GET /health` - Health check
- `POST /extract/invoice` - Extract invoice data with default schema
- `POST /extract/custom` - Extract custom fields or schema
- `POST /extract/markdown` - Convert PDF to markdown

### Node.js Backend (Port 5000)

- `GET /api/ocr/health` - Check OCR service status
- `POST /api/ocr/invoice` - Extract invoice data
- `POST /api/ocr/extract-fields` - Extract specific fields
- `POST /api/ocr/extract-schema` - Extract with custom schema
- `POST /api/ocr/markdown` - Convert to markdown

## Testing

### Test OCR Service Directly

```bash
# Health check
curl http://localhost:8001/health

# Extract invoice data
curl -X POST "http://localhost:8001/extract/invoice" \
  -F "file=@sample_invoice.pdf"
```

### Test via Backend

```bash
# Health check
curl http://localhost:5000/api/ocr/health

# Extract invoice
curl -X POST "http://localhost:5000/api/ocr/invoice" \
  -F "file=@sample_invoice.pdf"
```

## Default Invoice Schema

The service extracts these fields by default:

```json
{
  "invoice_number": "string",
  "invoice_date": "string",
  "due_date": "string",
  "vendor_name": "string",
  "vendor_address": "string",
  "customer_name": "string",
  "customer_address": "string",
  "total_amount": "number",
  "subtotal": "number",
  "tax_amount": "number",
  "tax_rate": "number",
  "currency": "string",
  "payment_terms": "string",
  "line_items": [{
    "description": "string",
    "quantity": "number",
    "unit_price": "number",
    "total": "number"
  }],
  "notes": "string"
}
```

## Troubleshooting

### OCR Service Not Starting

**Error**: `ModuleNotFoundError: No module named 'docstrange'`

**Solution**: 
```bash
cd ocr-service
pip install -r requirements.txt
```

### Backend Cannot Connect to OCR Service

**Error**: `OCR service unavailable`

**Solution**:
1. Make sure the Python OCR service is running on port 8001
2. Check `OCR_SERVICE_URL` in backend `.env`
3. Verify with: `curl http://localhost:8001/health`

### File Upload Fails

**Error**: `Only PDF files are allowed`

**Solution**: The system only accepts PDF files. Convert your invoice to PDF first.

**Error**: `File size must be less than 10MB`

**Solution**: Compress your PDF or split it into smaller files.

### CORS Errors

**Error**: `Access to fetch blocked by CORS policy`

**Solution**: Ensure CORS is properly configured in both services. The OCR service allows all origins by default in development.

## Performance Notes

- **Cloud Mode** (default): Uses DocStrange cloud API
  - Rate-limited without authentication
  - 10,000 docs/month with `docstrange login`
  - Best for quick testing
  
- **Local GPU Mode**: 100% private processing
  - Requires CUDA-capable GPU
  - No internet connection needed
  - Slower but completely private

## Security Considerations

- Temporary files are automatically cleaned up after processing
- PDF files are stored in memory during upload
- No files are persisted on disk (except temporarily during OCR)
- Consider implementing file size limits in production
- Add authentication/authorization for production use

## Next Steps

1. **Auto-fill Form**: Use extracted OCR data to auto-populate the payment task form
2. **Validation**: Add validation for extracted invoice data
3. **Storage**: Implement proper file storage (S3, etc.)
4. **History**: Store OCR results in database for future reference
5. **Batch Processing**: Process multiple invoices at once

## Resources

- [DocStrange Documentation](https://github.com/NanoNets/docstrange)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Multer Documentation](https://github.com/expressjs/multer)

