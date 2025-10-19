const express = require('express');
const router = express.Router();
const multer = require('multer');
const ocrService = require('../services/ocrService');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Only accept PDF files
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

/**
 * POST /api/ocr/invoice
 * Extract structured data from an invoice PDF
 */
router.post('/invoice', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Please upload a PDF file'
      });
    }

    const useSchema = req.body.use_schema !== 'false';

    const result = await ocrService.extractInvoice(req.file.buffer, {
      filename: req.file.originalname,
      useSchema
    });

    res.json({
      success: true,
      data: result.data,
      format: result.format,
      markdown: result.markdown,
      filename: req.file.originalname
    });

  } catch (error) {
    console.error('OCR Invoice extraction error:', error);
    res.status(500).json({
      error: 'Invoice extraction failed',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * POST /api/ocr/extract-fields
 * Extract specific fields from a PDF
 */
router.post('/extract-fields', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Please upload a PDF file'
      });
    }

    const fields = req.body.fields;
    if (!fields) {
      return res.status(400).json({
        error: 'Missing fields parameter',
        message: 'Please provide comma-separated fields to extract'
      });
    }

    const result = await ocrService.extractCustomFields(req.file.buffer, {
      filename: req.file.originalname,
      fields
    });

    res.json({
      success: true,
      data: result.data,
      format: result.format,
      filename: req.file.originalname
    });

  } catch (error) {
    console.error('OCR field extraction error:', error);
    res.status(500).json({
      error: 'Field extraction failed',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * POST /api/ocr/extract-schema
 * Extract data using a custom JSON schema
 */
router.post('/extract-schema', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Please upload a PDF file'
      });
    }

    const schema = req.body.schema;
    if (!schema) {
      return res.status(400).json({
        error: 'Missing schema parameter',
        message: 'Please provide a JSON schema'
      });
    }

    let parsedSchema;
    try {
      parsedSchema = typeof schema === 'string' ? JSON.parse(schema) : schema;
    } catch (e) {
      return res.status(400).json({
        error: 'Invalid schema',
        message: 'Schema must be valid JSON'
      });
    }

    const result = await ocrService.extractWithSchema(req.file.buffer, {
      filename: req.file.originalname,
      schema: parsedSchema
    });

    res.json({
      success: true,
      data: result.data,
      format: result.format,
      filename: req.file.originalname
    });

  } catch (error) {
    console.error('OCR schema extraction error:', error);
    res.status(500).json({
      error: 'Schema extraction failed',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * POST /api/ocr/markdown
 * Convert PDF to Markdown
 */
router.post('/markdown', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Please upload a PDF file'
      });
    }

    const result = await ocrService.extractMarkdown(req.file.buffer, {
      filename: req.file.originalname
    });

    res.json({
      success: true,
      markdown: result.markdown,
      filename: req.file.originalname
    });

  } catch (error) {
    console.error('OCR markdown extraction error:', error);
    res.status(500).json({
      error: 'Markdown extraction failed',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * GET /api/ocr/health
 * Check if OCR service is available
 */
router.get('/health', async (req, res) => {
  try {
    const health = await ocrService.checkHealth();
    res.json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unavailable',
      error: error.message
    });
  }
});

// Error handler for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'File too large',
        message: 'Maximum file size is 10MB'
      });
    }
    return res.status(400).json({
      error: 'Upload error',
      message: error.message
    });
  }
  next(error);
});

module.exports = router;

