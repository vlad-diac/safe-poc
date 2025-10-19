const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Get all vendors for a session
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { status } = req.query;

    const where = { sessionId };
    
    // Filter by status if provided
    if (status) {
      // For now, we'll consider all vendors as active
      // In the future, you might want to add an 'isActive' field to the Vendor model
    }

    const vendors = await prisma.vendor.findMany({
      where,
      include: {
        tasks: {
          select: {
            id: true,
            amount: true,
            token: true,
            status: true,
            month: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Calculate statistics for each vendor
    const vendorsWithStats = vendors.map(vendor => ({
      ...vendor,
      taskCount: vendor.tasks.length,
      totalSpent: vendor.tasks
        .filter(t => t.status === 'batched' || t.status === 'proposed')
        .reduce((sum, t) => sum + parseFloat(t.amount || '0'), 0),
      lastPaymentDate: vendor.tasks.length > 0 
        ? new Date(Math.max(...vendor.tasks.map(t => new Date(t.month))))
        : null,
    }));

    res.json(vendorsWithStats);
  } catch (error) {
    console.error('Error fetching vendors:', error);
    res.status(500).json({ error: 'Failed to fetch vendors' });
  }
});

// Get a single vendor by ID
router.get('/:sessionId/vendor/:vendorId', async (req, res) => {
  try {
    const { sessionId, vendorId } = req.params;

    const vendor = await prisma.vendor.findFirst({
      where: {
        id: vendorId,
        sessionId,
      },
      include: {
        tasks: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!vendor) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    res.json(vendor);
  } catch (error) {
    console.error('Error fetching vendor:', error);
    res.status(500).json({ error: 'Failed to fetch vendor' });
  }
});

// Create a new vendor
router.post('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { name, address, description, category } = req.body;

    // Validate required fields
    if (!name || !address) {
      return res.status(400).json({ error: 'Name and address are required' });
    }

    // Check if vendor with this address already exists for this session
    const existingVendor = await prisma.vendor.findFirst({
      where: {
        sessionId,
        address,
      },
    });

    if (existingVendor) {
      return res.status(409).json({ 
        error: 'A vendor with this address already exists',
        vendor: existingVendor 
      });
    }

    const vendor = await prisma.vendor.create({
      data: {
        sessionId,
        name,
        address,
        description,
        category,
      },
    });

    res.status(201).json(vendor);
  } catch (error) {
    console.error('Error creating vendor:', error);
    res.status(500).json({ error: 'Failed to create vendor' });
  }
});

// Update a vendor
router.put('/:sessionId/vendor/:vendorId', async (req, res) => {
  try {
    const { sessionId, vendorId } = req.params;
    const { name, address, description, category } = req.body;

    // Check if vendor exists and belongs to this session
    const existingVendor = await prisma.vendor.findFirst({
      where: {
        id: vendorId,
        sessionId,
      },
    });

    if (!existingVendor) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    // If address is being changed, check for duplicates
    if (address && address !== existingVendor.address) {
      const duplicateVendor = await prisma.vendor.findFirst({
        where: {
          sessionId,
          address,
          id: { not: vendorId },
        },
      });

      if (duplicateVendor) {
        return res.status(409).json({ 
          error: 'A vendor with this address already exists' 
        });
      }
    }

    const vendor = await prisma.vendor.update({
      where: { id: vendorId },
      data: {
        name,
        address,
        description,
        category,
      },
    });

    res.json(vendor);
  } catch (error) {
    console.error('Error updating vendor:', error);
    res.status(500).json({ error: 'Failed to update vendor' });
  }
});

// Delete a vendor
router.delete('/:sessionId/vendor/:vendorId', async (req, res) => {
  try {
    const { sessionId, vendorId } = req.params;

    // Check if vendor exists and belongs to this session
    const existingVendor = await prisma.vendor.findFirst({
      where: {
        id: vendorId,
        sessionId,
      },
      include: {
        tasks: true,
      },
    });

    if (!existingVendor) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    // Check if vendor has tasks
    if (existingVendor.tasks && existingVendor.tasks.length > 0) {
      return res.status(409).json({ 
        error: 'Cannot delete vendor with existing tasks',
        taskCount: existingVendor.tasks.length 
      });
    }

    await prisma.vendor.delete({
      where: { id: vendorId },
    });

    res.json({ message: 'Vendor deleted successfully' });
  } catch (error) {
    console.error('Error deleting vendor:', error);
    res.status(500).json({ error: 'Failed to delete vendor' });
  }
});

// Import vendors from CSV
router.post('/:sessionId/import', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { vendors } = req.body;

    if (!Array.isArray(vendors) || vendors.length === 0) {
      return res.status(400).json({ error: 'Invalid vendors data' });
    }

    const results = {
      imported: [],
      failed: [],
      skipped: [],
    };

    for (const vendorData of vendors) {
      try {
        const { name, address, description, category } = vendorData;

        if (!name || !address) {
          results.failed.push({
            data: vendorData,
            error: 'Name and address are required',
          });
          continue;
        }

        // Check if vendor already exists
        const existingVendor = await prisma.vendor.findFirst({
          where: {
            sessionId,
            address,
          },
        });

        if (existingVendor) {
          results.skipped.push({
            data: vendorData,
            reason: 'Vendor with this address already exists',
            vendor: existingVendor,
          });
          continue;
        }

        const vendor = await prisma.vendor.create({
          data: {
            sessionId,
            name,
            address,
            description,
            category,
          },
        });

        results.imported.push(vendor);
      } catch (error) {
        results.failed.push({
          data: vendorData,
          error: error.message,
        });
      }
    }

    res.json(results);
  } catch (error) {
    console.error('Error importing vendors:', error);
    res.status(500).json({ error: 'Failed to import vendors' });
  }
});

module.exports = router;

