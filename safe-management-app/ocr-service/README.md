# PDF OCR Service

FastAPI service for extracting structured data from PDF invoices using DocStrange.

## Features

- Extract structured data from PDF invoices
- Support for custom field extraction
- Support for JSON schema-based extraction
- Convert PDFs to Markdown
- Built with FastAPI for high performance
- Uses DocStrange for accurate OCR

## Installation

1. Install Python dependencies:

```bash
cd safe-management-app/ocr-service
pip install -r requirements.txt
```

2. (Optional) Authenticate with DocStrange for higher limits:

```bash
docstrange login
```

This gives you 10,000 documents/month for free.

## Running the Service

### Development Mode

```bash
python main.py
```

Or using uvicorn directly:

```bash
uvicorn main:app --reload --port 8001
```

### Production Mode

```bash
uvicorn main:app --host 0.0.0.0 --port 8001 --workers 4
```

The service will be available at `http://localhost:8001`

## API Endpoints

### Health Check

```bash
GET /health
```

### Extract Invoice Data

Extract structured invoice data using the default invoice schema:

```bash
POST /extract/invoice
Content-Type: multipart/form-data

file: <PDF file>
use_schema: true (optional, default: true)
```

Example using curl:

```bash
curl -X POST "http://localhost:8001/extract/invoice" \
  -F "file=@invoice.pdf" \
  -F "use_schema=true"
```

### Extract Custom Fields

Extract specific fields from a PDF:

```bash
POST /extract/custom
Content-Type: multipart/form-data

file: <PDF file>
fields: "invoice_number,total_amount,vendor_name"
```

Example:

```bash
curl -X POST "http://localhost:8001/extract/custom" \
  -F "file=@invoice.pdf" \
  -F "fields=invoice_number,total_amount,vendor_name,due_date"
```

### Extract with Custom Schema

Extract data using a custom JSON schema:

```bash
POST /extract/custom
Content-Type: multipart/form-data

file: <PDF file>
schema: <JSON schema string>
```

Example:

```bash
curl -X POST "http://localhost:8001/extract/custom" \
  -F "file=@invoice.pdf" \
  -F 'schema={"invoice_number":"string","total":"number"}'
```

### Extract Markdown

Convert PDF to clean Markdown:

```bash
POST /extract/markdown
Content-Type: multipart/form-data

file: <PDF file>
```

Example:

```bash
curl -X POST "http://localhost:8001/extract/markdown" \
  -F "file=@document.pdf"
```

## Response Format

All endpoints return JSON responses:

### Success Response

```json
{
  "success": true,
  "data": {
    "invoice_number": "INV-001",
    "total_amount": 1500.00,
    "vendor_name": "Acme Corp",
    ...
  },
  "format": "structured_json",
  "markdown": "# Invoice\n\n..."
}
```

### Error Response

```json
{
  "detail": "Error message here"
}
```

## Default Invoice Schema

The service uses this default schema for invoice extraction:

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

## Testing

Test the service with a sample PDF:

```bash
# Test health endpoint
curl http://localhost:8001/health

# Test invoice extraction
curl -X POST "http://localhost:8001/extract/invoice" \
  -F "file=@sample_invoice.pdf"
```

## Integration with Node.js Backend

The Node.js backend includes routes that proxy to this service. See `backend/src/routes/ocr.routes.js` for integration details.

## Configuration

- **Port**: Default 8001 (configurable via command line)
- **Host**: Default 0.0.0.0 (accessible from network)
- **Workers**: Configure based on your CPU cores

## Error Handling

The service handles common errors:

- Invalid file format (only PDF supported)
- Missing DocStrange installation
- Processing errors
- Temporary file cleanup failures

## Performance Notes

- Uses DocStrange cloud API by default (free with rate limits)
- Authenticate with `docstrange login` for 10,000 docs/month
- Temporary files are automatically cleaned up after processing
- Supports concurrent requests via FastAPI/Uvicorn

## License

MIT

