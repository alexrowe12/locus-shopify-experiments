#!/usr/bin/env node

/**
 * Home Depot MCP Server
 * Provides AI agents with tools to autonomously purchase items from Home Depot using crypto
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool
} from '@modelcontextprotocol/sdk/types.js';
import { chromium } from 'playwright';
import { v4 as uuidv4 } from 'uuid';

import { SessionManager } from './sessionManager.js';
import { HomeDepotService } from './homeDepotService.js';
import { CryptorefillsService } from './cryptorefillsService.js';
import { EmailService } from './emailService.js';
import {
  SessionData,
  InitializePurchaseResult,
  ConfirmPaymentResult,
  CompleteCheckoutResult,
  ShippingInfo
} from './types.js';

// Initialize services
const sessionManager = new SessionManager();
const homeDepotService = new HomeDepotService();
const cryptorefillsService = new CryptorefillsService();

// Default shipping info
const DEFAULT_SHIPPING: ShippingInfo = {
  name: 'Locus Demo',
  address: '347 W Doty St',
  city: 'Madison',
  state: 'WI',
  zipCode: '53703',
  phone: '608-555-0100'
};

// Define tools
const tools: Tool[] = [
  {
    name: 'initializeHomeDepotPurchase',
    description: 'Initializes a Home Depot purchase flow. Searches Home Depot for the product, adds item to cart, calculates total price, then navigates to Cryptorefills to get a payment address for purchasing a gift card. Returns the payment address and order details.',
    inputSchema: {
      type: 'object',
      properties: {
        searchQuery: {
          type: 'string',
          description: 'Product to search for on Home Depot (e.g., "drill", "nails", "paint"). If not provided, uses demo product.'
        },
        quantity: {
          type: 'number',
          description: 'Quantity of items to purchase (default: 1)',
          default: 1
        }
      }
    }
  },
  {
    name: 'confirmPaymentAndGetGiftCard',
    description: 'After payment is sent, this tool monitors Cryptorefills for confirmation and retrieves the gift card credentials from email. Returns the gift card number and PIN.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: {
          type: 'string',
          description: 'Session ID from initializeHomeDepotPurchase'
        },
        txHash: {
          type: 'string',
          description: 'Transaction hash of the USDC payment'
        }
      },
      required: ['sessionId', 'txHash']
    }
  },
  {
    name: 'completeHomeDepotCheckout',
    description: 'Completes the Home Depot checkout using the gift card credentials. Returns order confirmation details.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: {
          type: 'string',
          description: 'Session ID from initializeHomeDepotPurchase'
        }
      },
      required: ['sessionId']
    }
  }
];

// Create MCP server
const server = new Server(
  {
    name: 'homedepot-shopping',
    version: '1.0.0'
  },
  {
    capabilities: {
      tools: {}
    }
  }
);

// Handle tool listing
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'initializeHomeDepotPurchase':
        return await handleInitializePurchase(args as { searchQuery?: string; quantity?: number });

      case 'confirmPaymentAndGetGiftCard':
        return await handleConfirmPayment(args as { sessionId: string; txHash: string });

      case 'completeHomeDepotCheckout':
        return await handleCompleteCheckout(args as { sessionId: string });

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${errorMessage}`
        }
      ],
      isError: true
    };
  }
});

/**
 * Tool 1: Initialize Purchase
 */
async function handleInitializePurchase(args: { searchQuery?: string; quantity?: number }) {
  const { searchQuery, quantity = 1 } = args;
  const sessionId = uuidv4();

  console.error(`\n🚀 Starting new purchase session: ${sessionId}`);
  if (searchQuery) {
    console.error(`🔍 Product search: "${searchQuery}"`);
  }

  // Launch browser first (we'll need it for product search)
  const browser = await chromium.launch({
    headless: false, // Set to true for production
    args: ['--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  // Create pages
  const storePageMain = await context.newPage();
  const cryptorefillsPage = await context.newPage();

  // Step 1: Search for product (if query provided)
  let product;
  if (searchQuery) {
    product = await homeDepotService.searchProduct(storePageMain, searchQuery);
  } else {
    product = homeDepotService.getProduct();
  }

  // Create session
  const session: SessionData = {
    sessionId,
    status: 'initializing',
    product,
    quantity,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  sessionManager.createSession(sessionId, session);
  sessionManager.setBrowserContext(sessionId, browser, context);
  sessionManager.setWalmartPage(sessionId, storePageMain);
  sessionManager.setCryptorefillsPage(sessionId, cryptorefillsPage);

  // Step 2: Add to cart on Home Depot
  await homeDepotService.addToCart(storePageMain, product);

  // Step 3: Proceed to checkout and get total
  const storeDetails = await homeDepotService.proceedToCheckout(storePageMain, product);

  // Step 3: Create temporary email for Cryptorefills
  const emailService = new EmailService();
  const email = await emailService.createTempEmail();

  // Step 4: Initiate Cryptorefills purchase
  const giftCardAmount = storeDetails.total + 0.01; // Add 1 cent buffer
  const cryptorefillsDetails = await cryptorefillsService.initiatePurchase(
    cryptorefillsPage,
    giftCardAmount,
    email
  );

  // Update session
  sessionManager.updateSession(sessionId, {
    status: 'awaiting_payment',
    storeDetails,
    cryptorefillsDetails: {
      ...cryptorefillsDetails,
      email
    }
  });

  // Store email service in session (we'll need it later)
  (session as any).emailService = emailService;

  const result: InitializePurchaseResult = {
    sessionId,
    totalPrice: storeDetails.total,
    paymentAddress: cryptorefillsDetails.paymentAddress,
    orderDetails: {
      product,
      quantity,
      subtotal: storeDetails.subtotal,
      tax: storeDetails.tax,
      shipping: storeDetails.shipping,
      total: storeDetails.total
    }
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }
    ]
  };
}

/**
 * Tool 2: Confirm Payment and Get Gift Card
 */
async function handleConfirmPayment(args: { sessionId: string; txHash: string }) {
  const { sessionId, txHash } = args;

  console.error(`\n💳 Confirming payment for session: ${sessionId}`);
  console.error(`   Transaction hash: ${txHash}`);

  const session = sessionManager.getSession(sessionId);
  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  if (session.status !== 'awaiting_payment') {
    throw new Error(`Invalid session status: ${session.status}. Expected: awaiting_payment`);
  }

  sessionManager.updateSession(sessionId, { status: 'processing_payment' });

  const browserContext = sessionManager.getBrowserContext(sessionId);
  if (!browserContext?.cryptorefillsPage) {
    throw new Error('Cryptorefills page not found');
  }

  // Wait for payment confirmation on Cryptorefills
  console.error('⏳ Waiting for Cryptorefills to confirm payment...');
  const confirmed = await cryptorefillsService.waitForPaymentConfirmation(
    browserContext.cryptorefillsPage,
    180000 // 3 minutes
  );

  if (!confirmed) {
    console.error('⚠️  Could not confirm on Cryptorefills, checking email anyway...');
  }

  // Retrieve gift card from email
  const emailService = (session as any).emailService as EmailService;
  if (!emailService) {
    throw new Error('Email service not initialized');
  }

  console.error('📧 Checking email for gift card...');
  const giftCard = await emailService.waitForGiftCardEmail(300000); // 5 minutes

  // Update session
  sessionManager.updateSession(sessionId, {
    status: 'completing_checkout',
    giftCardDetails: {
      cardNumber: giftCard.cardNumber,
      pin: giftCard.pin,
      balance: session.cryptorefillsDetails?.giftCardAmount || 0
    }
  });

  const result: ConfirmPaymentResult = {
    giftCardNumber: giftCard.cardNumber,
    giftCardPin: giftCard.pin,
    balance: session.cryptorefillsDetails?.giftCardAmount || 0
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }
    ]
  };
}

/**
 * Tool 3: Complete Checkout
 */
async function handleCompleteCheckout(args: { sessionId: string }) {
  const { sessionId } = args;

  console.error(`\n✅ Completing checkout for session: ${sessionId}`);

  const session = sessionManager.getSession(sessionId);
  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  if (!session.giftCardDetails) {
    throw new Error('Gift card details not available');
  }

  const browserContext = sessionManager.getBrowserContext(sessionId);
  if (!browserContext?.walmartPage) {
    throw new Error('Store page not found');
  }

  // Complete checkout with gift card
  const orderConfirmation = await homeDepotService.completeCheckoutWithGiftCard(
    browserContext.walmartPage,
    session.giftCardDetails.cardNumber,
    session.giftCardDetails.pin,
    DEFAULT_SHIPPING
  );

  // Update session
  sessionManager.updateSession(sessionId, {
    status: 'completed',
    orderConfirmation
  });

  const result: CompleteCheckoutResult = {
    orderId: orderConfirmation.orderId,
    trackingInfo: orderConfirmation.trackingNumber,
    confirmation: {
      product: session.product.name,
      total: session.storeDetails?.total || 0,
      shippingAddress: `${DEFAULT_SHIPPING.address}, ${DEFAULT_SHIPPING.city}, ${DEFAULT_SHIPPING.state} ${DEFAULT_SHIPPING.zipCode}`
    }
  };

  // Cleanup browser after a delay
  setTimeout(() => {
    sessionManager.cleanup(sessionId);
  }, 10000); // 10 seconds

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(result, null, 2)
      }
    ]
  };
}

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // All logs must go to stderr, not stdout (stdout is for MCP JSON-RPC only)
  console.error('🛒 Home Depot MCP Server running on stdio');
  console.error('Available tools:', tools.map(t => t.name).join(', '));

  // Cleanup on exit
  process.on('SIGINT', async () => {
    console.error('\n🛑 Shutting down...');
    await sessionManager.cleanupAll();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
