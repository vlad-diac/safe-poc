const express = require('express');
const router = express.Router();

/**
 * Server-Sent Events (SSE) endpoint
 * Provides real-time updates to frontend when tasks are completed
 */

// Store SSE clients in memory
global.sseClients = global.sseClients || [];

/**
 * SSE endpoint for real-time notifications
 * GET /api/events/stream/:sessionId
 */
router.get('/stream/:sessionId', (req, res) => {
  const { sessionId } = req.params;

  console.log(`📡 SSE client connected for session: ${sessionId}`);

  // Set headers for SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  // Send initial connection message
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', sessionId })}\n\n`);

  // Add client to global list
  const client = {
    id: Date.now(),
    sessionId,
    res,
  };
  global.sseClients.push(client);

  // Remove client on disconnect
  req.on('close', () => {
    console.log(`📡 SSE client disconnected: ${sessionId}`);
    global.sseClients = global.sseClients.filter(c => c.id !== client.id);
  });
});

/**
 * Manually trigger a test event (for debugging)
 * POST /api/events/test/:sessionId
 */
router.post('/test/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const { type, data } = req.body;

  const event = {
    type: type || 'TEST_EVENT',
    ...data,
    timestamp: new Date().toISOString(),
  };

  // Broadcast to all clients of this session
  let sent = 0;
  global.sseClients.forEach(client => {
    if (client.sessionId === sessionId) {
      client.res.write(`data: ${JSON.stringify(event)}\n\n`);
      sent++;
    }
  });

  res.json({
    success: true,
    message: `Event sent to ${sent} client(s)`,
    event,
  });
});

/**
 * Get connected clients (for debugging)
 * GET /api/events/clients
 */
router.get('/clients', (req, res) => {
  const clients = global.sseClients.map(c => ({
    id: c.id,
    sessionId: c.sessionId,
  }));

  res.json({
    count: clients.length,
    clients,
  });
});

module.exports = router;

