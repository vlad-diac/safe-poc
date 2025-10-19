const axios = require('axios');
const FormData = require('form-data');

// OCR service configuration
const OCR_SERVICE_URL = process.env.OCR_SERVICE_URL || 'http://localhost:8001';

/**
 * Check if OCR service is available
 */
async function checkHealth() {
  try {
    const response = await axios.get(`${OCR_SERVICE_URL}/health`, {
      timeout: 5000
    });
    return {
      status: 'available',
      ...response.data
    };
  } catch (error) {
    throw new Error(`OCR service unavailable: ${error.message}`);
  }
}

/**
 * Extract invoice data from PDF
 * @param {Buffer} fileBuffer - PDF file buffer
 * @param {Object} options - Extraction options
 * @param {string} options.filename - Original filename
 * @param {boolean} options.useSchema - Whether to use JSON schema extraction
 */
async function extractInvoice(fileBuffer, options = {}) {
  const { filename = 'invoice.pdf', useSchema = true } = options;

  try {
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: filename,
      contentType: 'application/pdf'
    });
    formData.append('use_schema', useSchema.toString());

    const response = await axios.post(
      `${OCR_SERVICE_URL}/extract/invoice`,
      formData,
      {
        headers: {
          ...formData.getHeaders()
        },
        timeout: 60000, // 60 second timeout for processing
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    return response.data;
  } catch (error) {
    console.error('OCR Service error:', error.response?.data || error.message);
    throw new Error(
      error.response?.data?.detail || 
      `Failed to extract invoice data: ${error.message}`
    );
  }
}

/**
 * Extract custom fields from PDF
 * @param {Buffer} fileBuffer - PDF file buffer
 * @param {Object} options - Extraction options
 * @param {string} options.filename - Original filename
 * @param {string} options.fields - Comma-separated fields to extract
 */
async function extractCustomFields(fileBuffer, options = {}) {
  const { filename = 'document.pdf', fields } = options;

  if (!fields) {
    throw new Error('Fields parameter is required');
  }

  try {
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: filename,
      contentType: 'application/pdf'
    });
    formData.append('fields', fields);

    const response = await axios.post(
      `${OCR_SERVICE_URL}/extract/custom`,
      formData,
      {
        headers: {
          ...formData.getHeaders()
        },
        timeout: 60000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    return response.data;
  } catch (error) {
    console.error('OCR Service error:', error.response?.data || error.message);
    throw new Error(
      error.response?.data?.detail || 
      `Failed to extract fields: ${error.message}`
    );
  }
}

/**
 * Extract data using custom JSON schema
 * @param {Buffer} fileBuffer - PDF file buffer
 * @param {Object} options - Extraction options
 * @param {string} options.filename - Original filename
 * @param {Object} options.schema - JSON schema for extraction
 */
async function extractWithSchema(fileBuffer, options = {}) {
  const { filename = 'document.pdf', schema } = options;

  if (!schema) {
    throw new Error('Schema parameter is required');
  }

  try {
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: filename,
      contentType: 'application/pdf'
    });
    formData.append('schema', JSON.stringify(schema));

    const response = await axios.post(
      `${OCR_SERVICE_URL}/extract/custom`,
      formData,
      {
        headers: {
          ...formData.getHeaders()
        },
        timeout: 60000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    return response.data;
  } catch (error) {
    console.error('OCR Service error:', error.response?.data || error.message);
    throw new Error(
      error.response?.data?.detail || 
      `Failed to extract with schema: ${error.message}`
    );
  }
}

/**
 * Extract markdown from PDF
 * @param {Buffer} fileBuffer - PDF file buffer
 * @param {Object} options - Extraction options
 * @param {string} options.filename - Original filename
 */
async function extractMarkdown(fileBuffer, options = {}) {
  const { filename = 'document.pdf' } = options;

  try {
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: filename,
      contentType: 'application/pdf'
    });

    const response = await axios.post(
      `${OCR_SERVICE_URL}/extract/markdown`,
      formData,
      {
        headers: {
          ...formData.getHeaders()
        },
        timeout: 60000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    return response.data;
  } catch (error) {
    console.error('OCR Service error:', error.response?.data || error.message);
    throw new Error(
      error.response?.data?.detail || 
      `Failed to extract markdown: ${error.message}`
    );
  }
}

module.exports = {
  checkHealth,
  extractInvoice,
  extractCustomFields,
  extractWithSchema,
  extractMarkdown
};

