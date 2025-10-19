const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Import routes
const sessionsRoutes = require('./routes/sessions.routes');
const safeRoutes = require('./routes/safe.routes');
const paymentLinksRoutes = require('./routes/payment-links.routes');
const transactionsRoutes = require('./routes/transactions.routes');
const pricesRoutes = require('./routes/prices.routes');
const batchTransactionsRoutes = require('./routes/batch-transactions.routes');
const tokensRoutes = require('./routes/tokens.routes');
const tasksRoutes = require('./routes/tasks.routes');
const ocrRoutes = require('./routes/ocr.routes');
const vendorsRoutes = require('./routes/vendors.routes');
const webhooksRoutes = require('./routes/webhooks.routes');
const eventsRoutes = require('./routes/events.routes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ 
  origin: process.env.FRONTEND_URL || 'http://localhost:3000' || 'http://localhost:3001',
  credentials: true 
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Safe Management API' });
});

// API Routes
app.use('/api/sessions', sessionsRoutes);
app.use('/api/safe', safeRoutes);
app.use('/api/payment-links', paymentLinksRoutes);
app.use('/api/transactions', transactionsRoutes);
app.use('/api/prices', pricesRoutes);
app.use('/api/batch-transactions', batchTransactionsRoutes);
app.use('/api/tokens', tokensRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/vendors', vendorsRoutes);
app.use('/api/webhooks', webhooksRoutes);
app.use('/api/events', eventsRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.url} not found`
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
  console.log(`📚 API Documentation:`);
  console.log(`   - Health: GET http://localhost:${PORT}/health`);
  console.log(`   - Sessions: http://localhost:${PORT}/api/sessions`);
  console.log(`   - Safe: http://localhost:${PORT}/api/safe/:sessionId/*`);
  console.log(`   - Payment Links: http://localhost:${PORT}/api/payment-links`);
  console.log(`   - Transactions: http://localhost:${PORT}/api/transactions/:sessionId`);
  console.log(`   - Prices: http://localhost:${PORT}/api/prices/*`);
  console.log(`   - Batch Transactions: http://localhost:${PORT}/api/batch-transactions`);
  console.log(`   - Tokens: http://localhost:${PORT}/api/tokens`);
  console.log(`   - Tasks: http://localhost:${PORT}/api/tasks`);
  console.log(`   - OCR: http://localhost:${PORT}/api/ocr/*`);
  console.log(`   - Vendors: http://localhost:${PORT}/api/vendors/:sessionId`);
});

module.exports = app;
