# Testing Guide

## Quick Test Options

### Option 1: Test with Claude Desktop (Recommended)

This is the easiest way to test the full end-to-end flow.

#### Setup:

1. **Build the server:**
   ```bash
   cd /Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server
   npm run build
   ```

2. **Configure Claude Desktop:**

   Edit `~/Library/Application Support/Claude/claude_desktop_config.json`:

   ```json
   {
     "mcpServers": {
       "walmart-shopping": {
         "command": "node",
         "args": [
           "/Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server/dist/index.js"
         ]
       }
     }
   }
   ```

3. **Restart Claude Desktop**

4. **Test the flow:**

   In Claude Desktop, type:
   ```
   "I want to buy Wonder Nation Boys socks from Walmart. Can you help?"
   ```

   Claude should:
   - Call `initializeWalmartPurchase()`
   - Show you the total price and payment address
   - Ask if you want to proceed

   At this point you can:
   - Actually send USDC (if you have Locus MCP configured)
   - Or manually test the next steps by providing a fake transaction hash

### Option 2: Test Individual Services

#### Test Email Service:

```bash
cd /Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server
npm run test
```

This will:
1. Create a temporary email address
2. Show you the email address
3. Wait for 2 minutes for a test email
4. Extract gift card info from the email

**To test properly:**
1. Run the test script
2. Copy the email address it generates
3. Send a test email to that address with content like:
   ```
   Your Walmart Gift Card
   Card Number: 6084123456781234
   PIN: 1234
   ```
4. The script should extract and display the gift card info

#### Test Browser Automation (Manual):

Create a test file `manual-test.ts`:

```typescript
import { chromium } from 'playwright';
import { WalmartService } from './src/walmartService.js';

async function test() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  const walmartService = new WalmartService();

  // Test adding to cart
  await walmartService.addToCart(page);

  // Test proceeding to checkout
  const totals = await walmartService.proceedToCheckout(page);
  console.log('Totals:', totals);

  // Keep browser open to inspect
  await new Promise(resolve => setTimeout(resolve, 60000));

  await browser.close();
}

test();
```

Run with: `npx tsx manual-test.ts`

### Option 3: Test with LangChain (Full Integration)

If you want to test the complete agent flow with both Walmart MCP and Locus MCP:

```typescript
import { MCPClientCredentials } from '@locus-technologies/langchain-mcp-m2m';
import { ChatAnthropic } from '@langchain/anthropic';
import { createReactAgent } from '@langchain/langgraph/prebuilt';

async function testFullFlow() {
  // Initialize Walmart MCP
  const walmartClient = new MCPClientCredentials({
    mcpServers: {
      'walmart-shopping': {
        command: 'node',
        args: ['/Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server/dist/index.js']
      }
    }
  });

  // Initialize Locus MCP (you'll need your credentials)
  const locusClient = new MCPClientCredentials({
    mcpServers: {
      'locus': {
        url: 'https://mcp.paywithlocus.com/mcp',
        auth: {
          clientId: process.env.LOCUS_CLIENT_ID,
          clientSecret: process.env.LOCUS_CLIENT_SECRET
        }
      }
    }
  });

  // Connect and get tools
  await walmartClient.initializeConnections();
  await locusClient.initializeConnections();

  const walmartTools = await walmartClient.getTools();
  const locusTools = await locusClient.getTools();

  // Create agent
  const llm = new ChatAnthropic({
    model: 'claude-sonnet-4-20250514',
    apiKey: process.env.ANTHROPIC_API_KEY
  });

  const agent = createReactAgent({
    llm,
    tools: [...walmartTools, ...locusTools]
  });

  // Test purchase flow
  const result = await agent.invoke({
    messages: [{
      role: 'user',
      content: 'Buy me Wonder Nation Boys socks from Walmart using USDC'
    }]
  });

  console.log('Result:', result);
}

testFullFlow();
```

## Expected Flow

### Step-by-Step Test:

1. **Initialize Purchase**
   ```
   User: "Buy me Wonder Nation Boys socks"
   Agent: [calls initializeWalmartPurchase()]
   Response: {
     "sessionId": "abc-123",
     "totalPrice": 5.43,
     "paymentAddress": "0x1234...",
     "orderDetails": {...}
   }
   ```

2. **Send Payment** (requires Locus MCP)
   ```
   Agent: "I need to send 5.43 USDC to 0x1234... Proceed?"
   User: "Yes"
   Agent: [calls sendUSDC()]
   Response: {
     "txHash": "0x5678..."
   }
   ```

3. **Get Gift Card**
   ```
   Agent: [calls confirmPaymentAndGetGiftCard()]
   ... waiting for email ...
   Response: {
     "giftCardNumber": "6084...",
     "giftCardPin": "1234",
     "balance": 5.43
   }
   ```

4. **Complete Checkout**
   ```
   Agent: [calls completeWalmartCheckout()]
   Response: {
     "orderId": "WM-123456",
     "confirmation": {...}
   }
   ```

## Debugging Tips

### Browser Issues

If browser automation fails:

1. **Run in headed mode** - Set `headless: false` in `src/index.ts` to see what's happening
2. **Add screenshots** - Add `await page.screenshot({ path: 'debug.png' })` at key points
3. **Check selectors** - Walmart/Cryptorefills UI may have changed, update selectors in services

### Email Issues

If email retrieval fails:

1. **Check temp-mail.org status** - Service might be down
2. **Increase timeout** - Change timeout in `waitForGiftCardEmail()`
3. **Test manually** - Use the test script to verify email service works
4. **Check extraction regex** - Gift card format might have changed

### MCP Connection Issues

If Claude Desktop can't connect:

1. **Check config path** - Make sure paths in config are absolute
2. **Check logs** - Claude Desktop logs are in `~/Library/Logs/Claude/`
3. **Rebuild** - Run `npm run build` again
4. **Test stdio** - Run `node dist/index.js` manually to test

### Payment Issues

1. **Cryptorefills might require login** - You may need to handle authentication
2. **Payment confirmation slow** - Increase timeout or mock for testing
3. **Network issues** - Ensure you're selecting the right network (Base)

## Mock Testing

For faster testing without actually purchasing:

1. **Mock Cryptorefills** - Return a test payment address instead of navigating
2. **Mock Email** - Return hardcoded gift card credentials
3. **Mock Walmart checkout** - Skip actual checkout, return mock order ID

Example mock in `src/index.ts`:

```typescript
// Add environment variable check
const MOCK_MODE = process.env.MOCK_MODE === 'true';

if (MOCK_MODE) {
  // Return mock data instead of actual browser automation
  return {
    sessionId,
    totalPrice: 5.43,
    paymentAddress: '0x1234567890123456789012345678901234567890',
    orderDetails: {...}
  };
}
```

## Performance Tips

- Sessions are in-memory - restart clears all sessions
- Browser contexts stay alive between tool calls for the same session
- Set reasonable timeouts (email: 5min, payment: 3min)
- Clean up sessions after completion to free memory

## Next Steps After Testing

Once basic testing works:

1. Test with real Locus payment
2. Verify gift card actually works on Walmart
3. Test error scenarios (insufficient funds, timeout, etc.)
4. Add retry logic for flaky steps
5. Add proper logging and monitoring
6. Deploy to production environment
