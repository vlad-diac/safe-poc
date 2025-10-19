const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Clean up existing data
  console.log('Cleaning up existing data...');
  await prisma.task.deleteMany();
  await prisma.taskBatch.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.draftTransaction.deleteMany();
  await prisma.paymentLink.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.transactionSync.deleteMany();
  await prisma.safeSession.deleteMany();

  // Create Safe Sessions (Admin Wallets)
  console.log('Creating Safe Sessions (Admin Wallets)...');
  
  // Sky Frontier Foundation (SFF) - Admin Safe Wallet
  const sffSession = await prisma.safeSession.create({
    data: {
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'Sky Frontier Foundation',
      safeAddress: '0xF0E22B1F1DAE3e0e5B1E5c5F5E5B5E5B5E5CE6A',
      chainId: 1, // Ethereum Mainnet
      transactionServiceUrl: 'https://safe-transaction-mainnet.safe.global',
      isDefault: true,
      totalAssetValueUsd: '960430',
      connectedWallet: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      autoReconnect: true,
    },
  });

  // Sky Buffer Budget (SBB) - Admin Safe Wallet
  const sbbSession = await prisma.safeSession.create({
    data: {
      id: '550e8400-e29b-41d4-a716-446655440002',
      name: 'Sky Buffer Budget',
      safeAddress: '7Gf8uPxdKhS9mN2pQ4rT6vW8xZ1aC3bE5fG7hJ9uyaY',
      chainId: 1, // Ethereum Mainnet
      transactionServiceUrl: 'https://safe-transaction-mainnet.safe.global',
      isDefault: false,
      totalAssetValueUsd: '1138360',
      connectedWallet: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      autoReconnect: true,
    },
  });

  console.log('Creating Vendors for Sky Frontier Foundation...');
  
  // SFF Vendors (from address book)
  const sffVendors = [
    {
      name: 'Ephy',
      address: '0xc3a4B5C7D8E9F0a1B2c3D4e5F6a7B8c9D0e1821a',
      category: 'contractor',
    },
    {
      name: 'Nebula Spellcrafters',
      address: '0xCa1B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e75e62',
      category: 'service',
    },
    {
      name: 'People4DAOs',
      address: '0xac1B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e78Fcd',
      category: 'contractor',
    },
    {
      name: 'Viridian',
      address: '0xac2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D7e88Fcd',
      category: 'service',
    },
    {
      name: 'Chainlink',
      address: '0xac3B4c5D6e7F8a9B0c1D2e3F4a5B6c7D8e98Fcd',
      category: 'service',
    },
    {
      name: 'Jetstream',
      address: '0x321B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e576577',
      category: 'service',
    },
    {
      name: 'Steakhouse',
      address: '0xf71B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e7c379',
      category: 'contractor',
    },
  ];

  const sffVendorRecords = {};
  for (const vendor of sffVendors) {
    const record = await prisma.vendor.create({
      data: {
        sessionId: sffSession.id,
        name: vendor.name,
        address: vendor.address,
        category: vendor.category,
        description: `Vendor: ${vendor.name}`,
      },
    });
    sffVendorRecords[vendor.name] = record;
  }

  console.log('Creating Vendors for Sky Buffer Budget...');
  
  // SBB Vendors (from address book)
  const sbbVendors = [
    {
      name: 'Amatsu',
      address: '0x5f1B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e76634',
      category: 'service',
    },
    {
      name: 'BA Labs',
      address: '0xac4B5c6D7e8F9a0B1c2D3e4F5a6B7c8D9e08Fcd',
      category: 'contractor',
    },
    {
      name: 'Ozone',
      address: '0xf11B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e70460',
      category: 'service',
    },
    {
      name: 'Sidestream',
      address: '0xCa2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D7e85e62',
      category: 'contractor',
    },
    {
      name: 'Vamsi',
      address: '0xb21B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e71d82',
      category: 'contractor',
    },
  ];

  const sbbVendorRecords = {};
  for (const vendor of sbbVendors) {
    const record = await prisma.vendor.create({
      data: {
        sessionId: sbbSession.id,
        name: vendor.name,
        address: vendor.address,
        category: vendor.category,
        description: `Vendor: ${vendor.name}`,
      },
    });
    sbbVendorRecords[vendor.name] = record;
  }

  // Month for grouping (October 2025)
  const monthOct2025 = new Date('2025-10-01T00:00:00Z');

  console.log('Creating Tasks for Sky Frontier Foundation...');
  
  // SFF Tasks - Needs Invoice
  const sffNeedsInvoiceTasks = [
    {
      vendorName: 'Ephy',
      amount: '71944',
      status: 'needs_invoice',
      hasInvoice: false,
    },
    {
      vendorName: 'Nebula Spellcrafters',
      amount: '240000',
      status: 'needs_invoice',
      hasInvoice: false,
    },
    {
      vendorName: 'People4DAOs',
      amount: '46834',
      status: 'needs_invoice',
      hasInvoice: false,
    },
    {
      vendorName: 'Viridian',
      amount: '58687',
      status: 'needs_invoice',
      hasInvoice: false,
    },
  ];

  for (const task of sffNeedsInvoiceTasks) {
    await prisma.task.create({
      data: {
        sessionId: sffSession.id,
        vendorId: sffVendorRecords[task.vendorName].id,
        amount: task.amount,
        token: 'USDS',
        status: task.status,
        hasInvoice: task.hasInvoice,
        month: monthOct2025,
        description: `Payment to ${task.vendorName}`,
      },
    });
  }

  // SFF Tasks - Ready to Post
  const sffReadyToPostTasks = [
    {
      vendorName: 'Chainlink',
      amount: '65000',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/chainlink-oct-2025.pdf',
    },
    {
      vendorName: 'Jetstream',
      amount: '250000',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/jetstream-oct-2025.pdf',
    },
    {
      vendorName: 'Steakhouse',
      amount: '212965',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/steakhouse-oct-2025.pdf',
    },
  ];

  for (const task of sffReadyToPostTasks) {
    await prisma.task.create({
      data: {
        sessionId: sffSession.id,
        vendorId: sffVendorRecords[task.vendorName].id,
        amount: task.amount,
        token: 'USDS',
        status: task.status,
        hasInvoice: task.hasInvoice,
        invoiceUrl: task.invoiceUrl,
        month: monthOct2025,
        description: `Payment to ${task.vendorName}`,
      },
    });
  }

  console.log('Creating Tasks for Sky Buffer Budget...');

  // SBB Tasks - All Ready to Post
  const sbbReadyToPostTasks = [
    {
      vendorName: 'Amatsu',
      amount: '131431',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/amatsu-oct-2025.pdf',
    },
    {
      vendorName: 'BA Labs',
      amount: '250000',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/ba-labs-oct-2025.pdf',
    },
    {
      vendorName: 'Ozone',
      amount: '319645',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/ozone-oct-2025.pdf',
    },
    {
      vendorName: 'Sidestream',
      amount: '162284',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/sidestream-oct-2025.pdf',
    },
    {
      vendorName: 'Vamsi',
      amount: '275000',
      status: 'ready_to_post',
      hasInvoice: true,
      invoiceUrl: 'https://example.com/invoices/vamsi-oct-2025.pdf',
    },
  ];

  for (const task of sbbReadyToPostTasks) {
    await prisma.task.create({
      data: {
        sessionId: sbbSession.id,
        vendorId: sbbVendorRecords[task.vendorName].id,
        amount: task.amount,
        token: 'USDS',
        status: task.status,
        hasInvoice: task.hasInvoice,
        invoiceUrl: task.invoiceUrl,
        month: monthOct2025,
        description: `Payment to ${task.vendorName}`,
      },
    });
  }

  console.log('Seed completed successfully!');
  
  // Summary
  const sessions = await prisma.safeSession.count();
  const vendors = await prisma.vendor.count();
  const tasks = await prisma.task.count();
  const needsInvoice = await prisma.task.count({ where: { status: 'needs_invoice' } });
  const readyToPost = await prisma.task.count({ where: { status: 'ready_to_post' } });
  
  console.log('\n=== Seed Summary ===');
  console.log(`Safe Sessions (Admin Wallets): ${sessions}`);
  console.log(`Vendors (Address Book): ${vendors}`);
  console.log(`  - SFF Vendors: 7`);
  console.log(`  - SBB Vendors: 5`);
  console.log(`Total Tasks created: ${tasks}`);
  console.log(`  - Needs Invoice: ${needsInvoice}`);
  console.log(`  - Ready to Post: ${readyToPost}`);
  console.log('===================\n');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
