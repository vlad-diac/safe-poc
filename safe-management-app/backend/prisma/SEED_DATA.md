# Seed Data Documentation

This document describes the seed data created for the Safe Wallet Management application based on the Figma design specifications.

## Overview

The seed data creates a realistic dataset for development and testing, matching the design shown in Figma for the Tasks page (October 2025).

## Data Structure

### Safe Sessions (2 Wallets)

#### 1. Sky Frontier Foundation (SFF)
- **Name**: Sky Frontier Foundation
- **Safe Address**: `0xF0E22B1F1DAE3e0e5B1E5c5F5E5B5E5B5E5CE6A`
- **Chain**: Ethereum Mainnet (Chain ID: 1)
- **Total USDS**: 960,430
- **Number of Vendors**: 8 tasks (4 needs invoice, 3 ready to post)
- **Connected Wallet**: `0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb`
- **Default**: Yes

#### 2. Sky Buffer Budget (SBB)
- **Name**: Sky Buffer Budget
- **Safe Address**: `7Gf8uPxdKhS9mN2pQ4rT6vW8xZ1aC3bE5fG7hJ9uyaY`
- **Chain**: Ethereum Mainnet (Chain ID: 1)
- **Total USDS**: 1,138,360
- **Number of Vendors**: 5 tasks (all ready to post)
- **Connected Wallet**: `0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb`
- **Default**: No

### Tasks

All tasks are grouped under **October 2025** for organizational purposes.

#### Sky Frontier Foundation Tasks

**Status: Needs Invoice (4 tasks)**
| Vendor | Address | Amount (USDS) | Has Invoice |
|--------|---------|---------------|-------------|
| Ephy | 0xc3...821a | 71,944 | No |
| Nebula Spellcrafters | 0xCa...5e62 | 240,000 | No |
| People4DAOs | 0xac...8Fcd | 46,834 | No |
| Viridian | 0xac...8Fcd | 58,687 | No |

**Status: Ready to Post (3 tasks)**
| Vendor | Address | Amount (USDS) | Has Invoice |
|--------|---------|---------------|-------------|
| Chainlink | 0xac...8Fcd | 65,000 | Yes |
| Jetstream | 0x32...6577 | 250,000 | Yes |
| Steakhouse | 0xf7...c379 | 212,965 | Yes |

**SFF Total**: 945,430 USDS across 7 tasks

#### Sky Buffer Budget Tasks

**Status: Ready to Post (5 tasks)**
| Vendor | Address | Amount (USDS) | Has Invoice |
|--------|---------|---------------|-------------|
| Amatsu | 0x5f...6634 | 131,431 | Yes |
| BA Labs | 0xac...8Fcd | 250,000 | Yes |
| Ozone | 0xf1...0460 | 319,645 | Yes |
| Sidestream | 0xCa...5e62 | 162,284 | Yes |
| Vamsi | 0xb2...1d82 | 275,000 | Yes |

**SBB Total**: 1,138,360 USDS across 5 tasks

## Running the Seed

### Prerequisites
1. PostgreSQL database running
2. Database connection configured in `.env`
3. Prisma migrations applied

### Commands

```bash
# Run the seed script directly
npm run prisma:seed

# Or run it as part of a migration
npx prisma migrate reset
# (This will reset the database and run the seed automatically)

# Or manually with prisma db seed
npx prisma db seed
```

### Expected Output

```
Starting seed...
Cleaning up existing data...
Creating Safe Sessions...
Creating Tasks for Sky Frontier Foundation...
Creating Tasks for Sky Buffer Budget...
Seed completed successfully!

=== Seed Summary ===
Safe Sessions created: 2
Total Tasks created: 12
  - Needs Invoice: 4
  - Ready to Post: 8
===================
```

## Task Workflow

The seed data demonstrates the task workflow:

1. **needs_invoice**: Tasks that require invoice upload before they can be posted
   - `hasInvoice: false`
   - No `invoiceUrl`
   - User must upload invoice to progress

2. **ready_to_post**: Tasks with invoices that are ready for batch processing
   - `hasInvoice: true`
   - Has `invoiceUrl`
   - Can be selected for batch transaction creation

3. **batched**: (Not in seed) Tasks that have been included in a batch
   - Associated with a `TaskBatch`

4. **proposed**: (Not in seed) Tasks in a proposed transaction
   - Waiting for signatures/execution

## Design Source

This seed data is based on the Figma design:
- **File**: 2025-07 [Amatsu] UI Ready for demo
- **Frame**: 2025-09 Admin - 101
- **Node ID**: 2279-4971
- **Date**: October 2025 view

## Notes

- All Ethereum addresses are checksummed format (except the Solana-style SBB address)
- Invoice URLs are placeholder URLs (`https://example.com/invoices/...`)
- All amounts are in USDS (Sky Dollar Stablecoin)
- The month field is set to `2025-10-01` for all tasks to match the Figma design
- Connected wallet is the same across both Safe sessions for testing purposes

