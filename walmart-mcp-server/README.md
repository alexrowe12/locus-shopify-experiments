# Walmart MCP Server

An MCP (Model Context Protocol) server that enables AI agents to autonomously purchase items from Walmart using cryptocurrency payments via gift cards.

## Overview

This server provides 3 tools that work together to complete a full purchase flow:

1. **initializeWalmartPurchase** - Navigates Walmart, adds item to cart, calculates total, and initiates Cryptorefills gift card purchase
2. **confirmPaymentAndGetGiftCard** - Monitors payment confirmation and retrieves gift card credentials from email
3. **completeWalmartCheckout** - Applies gift card and completes the Walmart purchase

## Architecture

```
AI Agent (Claude)
    ↓ calls MCP tools
Walmart MCP Server
    ↓ orchestrates
┌─────────────┬──────────────────┬─────────────┐
│  Playwright │  temp-mail.org   │   Session   │
│  (Browser)  │  (Email)         │  Manager    │
└─────────────┴──────────────────┴─────────────┘
    ↓              ↓                    ↓
Walmart.com   Gift Card Email   State Tracking
Cryptorefills
```

## Installation

```bash
cd walmart-mcp-server
npm install

# Install Playwright browsers
npx playwright install chromium
```

## Usage

### Running the Server

The MCP server runs on stdio and is designed to be used with Claude Desktop or other MCP clients.

```bash
npm run dev
```

### Configuration for Claude Desktop

Add to your Claude Desktop config (`~/Library/Application Support/Claude/claude_desktop_config.json`):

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

Or for development:

```json
{
  "mcpServers": {
    "walmart-shopping": {
      "command": "npm",
      "args": ["run", "dev"],
      "cwd": "/Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server"
    }
  }
}
```

### Using with LangChain

```typescript
import { MCPClientCredentials } from '@locus-technologies/langchain-mcp-m2m';
import { ChatAnthropic } from '@langchain/anthropic';
import { createReactAgent } from '@langchain/langgraph/prebuilt';

// Initialize MCP clients
const walmartClient = new MCPClientCredentials({
  mcpServers: {
    'walmart-shopping': {
      command: 'npm',
      args: ['run', 'dev'],
      cwd: '/path/to/walmart-mcp-server'
    }
  }
});

const locusClient = new MCPClientCredentials({
  mcpServers: {
    'locus': {
      url: 'https://mcp.paywithlocus.com/mcp',
      auth: {
        clientId: 'your-client-id',
        clientSecret: 'your-client-secret'
      }
    }
  }
});

// Get all tools
await walmartClient.initializeConnections();
await locusClient.initializeConnections();

const walmartTools = await walmartClient.getTools();
const locusTools = await locusClient.getTools();

// Create agent with both sets of tools
const llm = new ChatAnthropic({ model: 'claude-sonnet-4-20250514' });
const agent = createReactAgent({
  llm,
  tools: [...walmartTools, ...locusTools]
});

// Run the agent
const result = await agent.invoke({
  messages: [{
    role: 'user',
    content: 'Buy me Wonder Nation Boys socks from Walmart'
  }]
});
```

## Demo Flow

**User:** "Buy me Wonder Nation Boys socks from Walmart"

**Agent workflow:**

1. Calls `initializeWalmartPurchase()`
   - Returns: `{ sessionId, totalPrice: 5.43, paymentAddress: "0xabc..." }`

2. Agent asks user: "I need to send 5.43 USDC to complete this purchase. Shall I proceed?"

3. User confirms: "Yes"

4. Agent calls Locus MCP: `sendUSDC({ to: "0xabc...", amount: 5.43, network: "base" })`
   - Returns: `{ txHash: "0x123..." }`

5. Agent calls `confirmPaymentAndGetGiftCard({ sessionId, txHash })`
   - Waits for email...
   - Returns: `{ giftCardNumber: "6084...", giftCardPin: "1234" }`

6. Agent calls `completeWalmartCheckout({ sessionId })`
   - Returns: `{ orderId: "WM-...", confirmation: {...} }`

7. Agent responds: "✅ Purchase complete! Your order ID is WM-..."

## Testing

### Manual Testing (Individual Services)

Test the email service:
```bash
npm run test
```

Test browser automation manually by importing services in your own script.

### Integration Testing

The best way to test is with Claude Desktop:

1. Build the project: `npm run build`
2. Add to Claude Desktop config (see above)
3. Restart Claude Desktop
4. Chat with Claude: "Buy me Wonder Nation Boys socks from Walmart"

## Configuration

### Hardcoded Demo Product

Currently configured with:
- **Product:** Wonder Nation Boys 3-Pack No Show Socks
- **URL:** https://www.walmart.com/ip/Wonder-Nation-Boys-3-Pack-No-Show-Socks-Shoe-Sizes-S-4-5-8-5-L-3-9/482229151
- **Price:** ~$4.98

### Shipping Address

Default shipping address (can be modified in `src/index.ts`):
```
347 W Doty St
Madison, WI 53703
```

### Email Service

Uses temp-mail.org API (mail.tm) for receiving gift card credentials. No configuration needed.

## Troubleshooting

### Browser doesn't launch
- Make sure Playwright is installed: `npx playwright install chromium`
- Set `headless: false` in `src/index.ts` to see what's happening

### Can't extract payment address
- Cryptorefills UI may have changed
- Check browser screenshots or run in headed mode
- Update selectors in `src/cryptorefillsService.ts`

### Email not received
- temp-mail.org API might be rate limited
- Increase timeout in `waitForGiftCardEmail()`
- Check email service logs

### Session not found
- Sessions are stored in-memory
- If server restarts, all sessions are lost
- For production, use persistent storage (Redis/DB)

## Development

### Project Structure

```
walmart-mcp-server/
├── src/
│   ├── index.ts                  # Main MCP server
│   ├── types.ts                  # TypeScript interfaces
│   ├── sessionManager.ts         # Session state management
│   ├── walmartService.ts         # Walmart browser automation
│   ├── cryptorefillsService.ts   # Cryptorefills automation
│   └── emailService.ts           # Email retrieval
├── package.json
├── tsconfig.json
└── README.md
```

### Adding New Products

To support more products, modify `walmartService.ts`:

```typescript
private readonly PRODUCTS: WalmartProduct[] = [
  {
    id: '482229151',
    name: 'Wonder Nation Boys Socks',
    url: 'https://www.walmart.com/ip/...',
    basePrice: 4.98
  },
  // Add more products here
];
```

Then update `initializeWalmartPurchase` to accept a product ID.

## Security Notes

- Never log full gift card numbers or PINs
- Use environment variables for sensitive data in production
- Rate limit MCP tool calls
- Sanitize all user inputs
- Use secure session tokens

## Next Steps

- [ ] Add support for multiple products
- [ ] Persistent session storage (Redis)
- [ ] Better error recovery
- [ ] Support for different shipping addresses
- [ ] Screenshot capture on errors
- [ ] Metrics and logging
- [ ] Production deployment guide

## License

MIT
