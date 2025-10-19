/**
 * OCR Service - Frontend API client for PDF OCR extraction
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

interface OCRInvoiceResponse {
  success: boolean;
  data: any;
  format: string;
  markdown?: string;
  filename: string;
}

interface OCRFieldsResponse {
  success: boolean;
  data: any;
  format: string;
  filename: string;
}

interface OCRMarkdownResponse {
  success: boolean;
  markdown: string;
  filename: string;
}

interface OCRHealthResponse {
  status: string;
  docstrange?: string;
}

/**
 * Extract invoice data from a PDF file
 */
export async function extractInvoiceData(
  file: File,
  useSchema: boolean = true
): Promise<OCRInvoiceResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('use_schema', useSchema.toString());

  // Create abort controller for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout

  try {
    const response = await fetch(`${API_BASE_URL}/api/ocr/invoice`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to extract invoice data');
    }

    return response.json();
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('OCR processing timed out. The file may be too large or complex.');
    }
    throw error;
  }
}

/**
 * Extract specific fields from a PDF file
 */
export async function extractFields(
  file: File,
  fields: string[]
): Promise<OCRFieldsResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('fields', fields.join(','));

  const response = await fetch(`${API_BASE_URL}/api/ocr/extract-fields`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to extract fields');
  }

  return response.json();
}

/**
 * Extract data using a custom JSON schema
 */
export async function extractWithSchema(
  file: File,
  schema: object
): Promise<OCRFieldsResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('schema', JSON.stringify(schema));

  const response = await fetch(`${API_BASE_URL}/api/ocr/extract-schema`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to extract with schema');
  }

  return response.json();
}

/**
 * Convert PDF to Markdown
 */
export async function extractMarkdown(file: File): Promise<OCRMarkdownResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/api/ocr/markdown`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to extract markdown');
  }

  return response.json();
}

/**
 * Check OCR service health
 */
export async function checkOCRHealth(): Promise<OCRHealthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/ocr/health`);

  if (!response.ok) {
    throw new Error('OCR service unavailable');
  }

  return response.json();
}

