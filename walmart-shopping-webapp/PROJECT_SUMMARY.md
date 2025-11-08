# Project Summary: Walmart Shopping Webapp

## What Was Built

A complete **web application** that enables users to purchase items from Walmart using USDC cryptocurrency through a simple text interface. The AI agent handles everything: searching, quoting, payment, gift card retrieval, and checkout.

## Two Main Components

### 1. Walmart MCP Server (Node.js/TypeScript)
**Location:** `../walmart-mcp-server/`

An MCP (Model Context Protocol) server that exposes 3 tools for AI agents:

- **`initializeWalmartPurchase`** - Searches Walmart, adds to cart, initiates Cryptorefills gift card purchase
  - Input: `searchQuery` (e.g., "AirPods Pro")
  - Output: `{sessionId, totalPrice, paymentAddress, orderDetails}`

- **`confirmPaymentAndGetGiftCard`** - Monitors payment confirmation, retrieves gift card from email
  - Input: `{sessionId, txHash}`
  - Output: `{giftCardNumber, giftCardPin, balance}`

- **`completeWalmartCheckout`** - Applies gift card and completes Walmart purchase
  - Input: `{sessionId}`
  - Output: `{orderId, trackingInfo, confirmation}`

**Technology:**
- TypeScript + Node.js
- Playwright (browser automation)
- temp-mail.org API (email retrieval)
- MCP SDK (protocol implementation)

### 2. Web Application (Python + React)
**Location:** `./walmart-shopping-webapp/`

A full-stack web app that provides a user interface for the shopping agent.

**Backend (FastAPI + Python):**
- Connects to Walmart MCP server (stdio)
- Connects to Locus MCP server (HTTP)
- Creates Claude agent with tools from both MCP servers
- Orchestrates the purchase flow via agent
- Exposes REST API for frontend

**Frontend (React + TypeScript):**
- Simple text input for user query
- Quote display with payment details
- Confirm & Pay button
- Order confirmation display
- Beautiful UI with Tailwind CSS

## Complete User Flow

```
┌──────────────────────────────────────────────────────────────┐
│ 1. User opens http://localhost:5173                          │
│    Types: "Buy me AirPods"                                   │
│    Clicks: "Get Quote"                                       │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 2. Frontend → Backend                                         │
│    POST /purchase {query: "AirPods", confirm_payment: false} │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 3. Backend Agent (Claude)                                     │
│    Thinks: "I need to search Walmart for AirPods"           │
│    Calls: initializeWalmartPurchase({searchQuery: "AirPods"})│
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 4. Walmart MCP Server                                         │
│    - Launches browser (Playwright)                           │
│    - Searches Walmart.com for "AirPods"                      │
│    - Adds first result to cart                               │
│    - Gets total: $249.99 + $22.50 tax = $272.49             │
│    - Opens Cryptorefills.com                                 │
│    - Selects $273 Walmart gift card                          │
│    - Gets payment address: 0xabc123...                       │
│    Returns: {sessionId, total: 272.49, paymentAddress}      │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 5. Backend → Frontend                                         │
│    Returns quote: "AirPods Pro $272.49, pay to 0xabc123..."  │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 6. User Reviews Quote                                         │
│    Sees: Product, Price, Total, Payment Address              │
│    Clicks: "Confirm & Pay $272.49"                           │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 7. Frontend → Backend                                         │
│    POST /purchase {query: "AirPods", confirm_payment: true}  │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 8. Backend Agent (Claude)                                     │
│    Thinks: "User confirmed, I should send payment"           │
│    Calls: sendUSDC({to: "0xabc123", amount: 272.50})        │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 9. Locus MCP Server                                           │
│    - Sends 272.50 USDC on Base network                       │
│    Returns: {txHash: "0x456def..."}                          │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 10. Backend Agent (Claude)                                    │
│     Calls: confirmPaymentAndGetGiftCard({sessionId, txHash}) │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 11. Walmart MCP Server                                        │
│     - Monitors Cryptorefills for payment confirmation        │
│     - Waits for email (2-5 minutes)                          │
│     - Retrieves gift card: 6084123456781234, PIN: 1234       │
│     Returns: {giftCardNumber, giftCardPin, balance}          │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 12. Backend Agent (Claude)                                    │
│     Calls: completeWalmartCheckout({sessionId})              │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 13. Walmart MCP Server                                        │
│     - Applies gift card to Walmart checkout                  │
│     - Enters shipping address                                │
│     - Completes purchase                                     │
│     Returns: {orderId: "WM-123456", confirmation}            │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 14. Backend → Frontend                                        │
│     Returns: "Order WM-123456 placed! Shipping to..."        │
└──────────────────────┬───────────────────────────────────────┘
                       ↓
┌──────────────────────────────────────────────────────────────┐
│ 15. User Sees Confirmation                                    │
│     ✅ Order placed!                                          │
│     Product: Apple AirPods Pro (2nd Gen)                     │
│     Total: $272.49                                           │
│     Order ID: WM-123456                                      │
│     Shipping: 347 W Doty St, Madison, WI 53703               │
└──────────────────────────────────────────────────────────────┘
```

## Key Technologies

### MCP (Model Context Protocol)
- Anthropic's standard for connecting AI agents to tools
- Two types of connections:
  - **stdio**: For local tools (Walmart MCP server)
  - **HTTP**: For remote services (Locus MCP server)

### LangChain & LangGraph
- Orchestrates AI agents
- Manages tool selection and execution
- Handles conversation flow

### Claude (Anthropic)
- AI agent that makes decisions
- Selects which tools to call and when
- Interprets results and responds to user

### Playwright
- Browser automation framework
- Handles all web scraping (Walmart, Cryptorefills)
- Simulates user interactions

### FastAPI
- Modern Python web framework
- Async support for long-running operations
- Automatic API documentation

### React + TypeScript
- Modern frontend framework
- Type-safe development
- Component-based UI

## File Structure

```
/Users/alexrowe/Desktop/Locus/shopify-integration/
│
├── walmart-mcp-server/              # MCP Server for Walmart automation
│   ├── src/
│   │   ├── index.ts                 # Main MCP server (3 tools)
│   │   ├── walmartService.ts        # Walmart search & checkout
│   │   ├── cryptorefillsService.ts  # Gift card purchase
│   │   ├── emailService.ts          # Email retrieval
│   │   ├── sessionManager.ts        # Browser state management
│   │   └── types.ts                 # TypeScript interfaces
│   ├── dist/                        # Compiled JavaScript
│   │   └── index.js                 # ← Backend connects here
│   ├── package.json
│   └── README.md
│
└── walmart-shopping-webapp/         # Web Application
    ├── backend/                     # Python FastAPI backend
    │   ├── main.py                  # API server + agent orchestration
    │   ├── requirements.txt         # Python dependencies
    │   ├── .env                     # Your credentials (create this)
    │   └── .env.example             # Template
    │
    ├── frontend/                    # React frontend
    │   ├── src/
    │   │   ├── App.tsx              # Main component
    │   │   ├── main.tsx             # Entry point
    │   │   └── index.css            # Tailwind styles
    │   ├── package.json
    │   └── index.html
    │
    ├── QUICKSTART.md                # Setup instructions
    ├── README.md                    # Project overview
    └── PROJECT_SUMMARY.md           # This file
```

## Environment Setup Required

### Backend `.env` file:

```bash
ANTHROPIC_API_KEY=sk-ant-api03-xxxxx
LOCUS_CLIENT_ID=your-locus-client-id
LOCUS_CLIENT_SECRET=your-locus-client-secret
WALMART_MCP_PATH=/Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server/dist/index.js
```

## How to Test

### 1. Build Walmart MCP Server
```bash
cd walmart-mcp-server
npm install
npm run build
```

### 2. Setup Backend
```bash
cd walmart-shopping-webapp/backend
python3 -m venv shopi-venv
source shopi-venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your credentials
```

### 3. Setup Frontend
```bash
cd walmart-shopping-webapp/frontend
npm install
```

### 4. Run Both Servers

**Terminal 1 - Backend:**
```bash
cd walmart-shopping-webapp/backend
source shopi-venv/bin/activate
python main.py
```

**Terminal 2 - Frontend:**
```bash
cd walmart-shopping-webapp/frontend
npm run dev
```

### 5. Test in Browser

1. Open http://localhost:5173
2. Type: "AirPods Pro"
3. Click: "Get Quote"
4. Wait 10-20 seconds
5. Review quote
6. Click: "Confirm & Pay"
7. Wait 2-5 minutes (gift card email)
8. See confirmation!

## What Makes This Special

### 1. Fully Autonomous
- User only types what they want
- Agent handles everything else
- No manual steps required

### 2. Cross-Platform Integration
- Walmart (e-commerce)
- Cryptorefills (gift cards)
- Locus (crypto payments)
- Email (credentials)

### 3. Real Browser Automation
- Not just API calls
- Handles dynamic JavaScript
- Works with any Walmart product

### 4. Crypto → Fiat Bridge
- User pays USDC
- Walmart receives fiat (via gift card)
- Transparent to both sides

### 5. Agent-Based
- Claude makes intelligent decisions
- Handles errors gracefully
- Can adapt to UI changes

## Current Limitations

1. **Hardcoded shipping** - 560 20th St, San Francisco
2. **First result only** - Doesn't let user choose product
3. **Long wait times** - Email retrieval takes 2-5 minutes
4. **No history** - Doesn't track previous orders
5. **Single user** - No authentication or multi-user support
6. **Demo credentials** - Not production-ready security

## Production Considerations

To make this production-ready:

1. **Security**
   - Add user authentication
   - Secure credential storage
   - Rate limiting
   - Input validation

2. **Performance**
   - Cache product searches
   - Faster gift card delivery
   - Parallel operations where possible

3. **UX Improvements**
   - Show multiple product options
   - Custom shipping addresses
   - Order history dashboard
   - Transaction status tracking
   - Email notifications

4. **Reliability**
   - Error recovery
   - Transaction rollback
   - Browser automation fallbacks
   - Health monitoring

5. **Scalability**
   - Queue system for purchases
   - Multiple MCP server instances
   - Load balancing
   - Database for state

## Success Metrics

A successful demo should:
- ✅ Search Walmart and find relevant product
- ✅ Calculate accurate total with tax
- ✅ Get valid payment address from Cryptorefills
- ✅ Send USDC transaction successfully
- ✅ Retrieve gift card credentials
- ✅ Complete Walmart checkout
- ✅ Return order confirmation

## Next Steps

1. **Test with small item** (~$5-10 first purchase)
2. **Verify each step** logs correctly
3. **Handle errors** gracefully
4. **Add user feedback** for long operations
5. **Deploy to cloud** for public demo

## Documentation

- **[QUICKSTART.md](./QUICKSTART.md)** - Detailed setup guide
- **[README.md](./README.md)** - Project overview
- **[backend/README.md](./backend/README.md)** - Backend specifics
- **[../walmart-mcp-server/README.md](../walmart-mcp-server/README.md)** - MCP server docs

## Support

If something breaks:
1. Check backend logs for agent decisions
2. Check Walmart MCP server is running
3. Verify .env file has all credentials
4. Test Locus MCP connection separately
5. Run Walmart MCP in headed mode to debug browser automation

---

**Built for Locus - The Agentic Payment Layer 🚀**

*Making crypto payments as simple as typing what you want*
