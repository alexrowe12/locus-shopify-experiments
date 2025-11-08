# Quick Start Guide

## What We Built

An MCP server that allows AI agents to autonomously purchase ANY product from Walmart using cryptocurrency. User types what they want in a text box → Agent buys it!

## The Flow

```
User: "Buy me AirPods"
    ↓
Agent searches Walmart for "AirPods"
    ↓
Agent adds to cart, gets total ($249.99 + tax = $272.49)
    ↓
Agent goes to Cryptorefills, gets payment address
    ↓
Agent sends $272.50 USDC to address (via Locus MCP)
    ↓
Agent waits for gift card email
    ↓
Agent applies gift card to Walmart checkout
    ↓
Agent completes purchase
    ↓
User: "✅ Order WM-123456 placed! Shipping to 560 20th St..."
```

## How to Test

### Option 1: Quick Test (Claude Desktop)

**1. Configure Claude Desktop:**

Open `~/Library/Application Support/Claude/claude_desktop_config.json` and add:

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

**2. Restart Claude Desktop**

**3. Test it:**

Type in Claude:
```
"Buy me a Nintendo Switch from Walmart"
```

Claude will:
- Search Walmart for Nintendo Switch
- Add first result to cart
- Get total price
- Navigate to Cryptorefills
- Return payment address
- Ask if you want to proceed

**4. To complete the purchase** (requires Locus MCP):

Add Locus to your config:
```json
{
  "mcpServers": {
    "walmart-shopping": {
      "command": "node",
      "args": ["/Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server/dist/index.js"]
    },
    "locus": {
      "command": "node",
      "args": ["/path/to/locus-mcp-server.js"],
      "env": {
        "LOCUS_CLIENT_ID": "your-client-id",
        "LOCUS_CLIENT_SECRET": "your-client-secret"
      }
    }
  }
}
```

Then Claude can:
1. Get payment address from Walmart MCP
2. Send USDC via Locus MCP
3. Complete checkout via Walmart MCP

### Option 2: Test Individual Components

**Test Product Search:**

Create `test-search.ts`:
```typescript
import { chromium } from 'playwright';
import { WalmartService } from './src/walmartService.js';

async function test() {
  const browser = await chromium.launch({ headless: false });
  const page = await (await browser.newContext()).newPage();

  const walmart = new WalmartService();
  const product = await walmart.searchProduct(page, 'AirPods');

  console.log('Found:', product);

  await new Promise(r => setTimeout(r, 10000));
  await browser.close();
}

test();
```

Run: `npx tsx test-search.ts`

**Test Email Service:**

```bash
npm run test
```

Sends a test email to the generated address with gift card details.

## Three MCP Tools

### 1. initializeWalmartPurchase

**Input:**
- `searchQuery` (string): What to buy (e.g., "AirPods Pro")
- `quantity` (number, optional): How many (default: 1)

**Output:**
```json
{
  "sessionId": "abc-123-def",
  "totalPrice": 272.49,
  "paymentAddress": "0x1234567890abcdef...",
  "orderDetails": {
    "product": {
      "id": "123456789",
      "name": "Apple AirPods Pro (2nd Gen)",
      "url": "https://walmart.com/ip/...",
      "basePrice": 249.99
    },
    "quantity": 1,
    "subtotal": 249.99,
    "tax": 22.50,
    "shipping": 0,
    "total": 272.49
  }
}
```

### 2. confirmPaymentAndGetGiftCard

**Input:**
- `sessionId` (string): From step 1
- `txHash` (string): USDC transaction hash

**Output:**
```json
{
  "giftCardNumber": "6084123456781234",
  "giftCardPin": "1234",
  "balance": 272.50
}
```

### 3. completeWalmartCheckout

**Input:**
- `sessionId` (string): From step 1

**Output:**
```json
{
  "orderId": "WM-1731023456-ABC123",
  "trackingInfo": null,
  "confirmation": {
    "product": "Apple AirPods Pro (2nd Gen)",
    "total": 272.49,
    "shippingAddress": "560 20th St, San Francisco, CA 94107"
  }
}
```

## Key Features

✅ **Dynamic Product Search** - User can request any product, not hardcoded
✅ **Automatic Price Calculation** - Includes tax and shipping
✅ **Email-based Gift Card Retrieval** - Uses temp-mail.org
✅ **Session Management** - Maintains browser state between tool calls
✅ **Error Handling** - Fallbacks for common failures
✅ **Base Network USDC** - Integrates with Locus for payments

## Architecture

```
walmart-mcp-server/
├── src/
│   ├── index.ts                  # Main MCP server (3 tools)
│   ├── walmartService.ts         # Search, add to cart, checkout
│   ├── cryptorefillsService.ts   # Gift card purchase
│   ├── emailService.ts           # temp-mail.org integration
│   ├── sessionManager.ts         # Browser session management
│   └── types.ts                  # TypeScript interfaces
└── dist/                         # Compiled JavaScript
```

## Configuration

All hardcoded in `src/index.ts`:
- **Shipping Address:** 560 20th St, San Francisco, CA 94107
- **Network:** Base
- **Currency:** USDC
- **Email Provider:** temp-mail.org (mail.tm API)

## Troubleshooting

**"Session not found"**
- Sessions are in-memory only
- Restart = lost sessions
- Use persistent storage (Redis) for production

**"Could not find search input"**
- Walmart UI changed
- Update selectors in `walmartService.ts:33`
- Run in headed mode (`headless: false`) to debug

**"Email timeout"**
- Cryptorefills might be slow
- Increase timeout in `emailService.ts:71`
- Check temp-mail.org status

**"Payment address not extracted"**
- Cryptorefills UI changed
- Update selectors in `cryptorefillsService.ts:125`
- Check if logged in is required

## Next Steps

1. **Test with real purchase** - Small item ($5-10)
2. **Add error recovery** - Retry logic for flaky steps
3. **Add user confirmation** - Show product before purchasing
4. **Support multiple products** - Let user choose from top 5 results
5. **Build web UI** - Simple text box → buy flow
6. **Deploy backend** - Host MCP server in cloud
7. **Monitor transactions** - Track success rate

## Web UI Integration (Future)

Simple example:
```html
<input id="query" placeholder="What do you want to buy?">
<button onclick="buy()">Buy Now</button>

<script>
async function buy() {
  const query = document.getElementById('query').value;

  // Call your agent API
  const response = await fetch('/api/purchase', {
    method: 'POST',
    body: JSON.stringify({ query }),
    headers: { 'Content-Type': 'application/json' }
  });

  const result = await response.json();
  alert(`Order ${result.orderId} placed!`);
}
</script>
```

Backend agent uses both MCP servers to complete the purchase.

## Demo Script

```
User types: "Buy me a Kindle"

Agent thinks:
1. I need to use initializeWalmartPurchase to search for "Kindle"
2. [Calls initializeWalmartPurchase({searchQuery: "Kindle"})]
3. Got total: $99.43, payment address: 0xabc...
4. I should ask user before spending money

Agent says: "I found a Kindle Paperwhite for $89.99 (+tax = $99.43).
Should I purchase it with USDC?"

User: "Yes"

Agent thinks:
5. User confirmed, I'll send USDC via Locus
6. [Calls sendUSDC({to: "0xabc...", amount: 99.43, network: "base"})]
7. Got transaction hash: 0x123...
8. [Calls confirmPaymentAndGetGiftCard({sessionId: "...", txHash: "0x123..."})]
9. Waiting for gift card... (may take 2-5 minutes)
10. Got gift card!
11. [Calls completeWalmartCheckout({sessionId: "..."})]

Agent says: "✅ Purchase complete! Your Kindle Paperwhite is on the way.
Order ID: WM-123456
Shipping to: 560 20th St, San Francisco, CA 94107"
```

---

**Built for Locus - The Agentic Payment Layer**
