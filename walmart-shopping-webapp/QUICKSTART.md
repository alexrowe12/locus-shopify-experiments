# Walmart Shopping Webapp - Quick Start Guide

## What This Is

A **web application** where users type what they want to buy, and an AI agent autonomously purchases it from Walmart using USDC cryptocurrency.

```
User types: "Buy me AirPods"
         ↓
Agent searches Walmart for AirPods
         ↓
Agent shows quote: "AirPods Pro $249.99 + tax = $272.49"
         ↓
User clicks: "Confirm & Pay"
         ↓
Agent sends $272.50 USDC (via Locus MCP)
         ↓
Agent waits for Walmart gift card in email
         ↓
Agent completes Walmart checkout
         ↓
User gets: "Order WM-123456 placed!"
```

## Architecture

```
┌──────────────┐
│   Frontend   │  React + TypeScript + Tailwind
│  (Port 5173) │  - Text input: "What to buy?"
└──────┬───────┘  - Display quote & confirmation
       │
       │ HTTP POST /purchase
       ↓
┌──────────────┐
│   Backend    │  FastAPI + Python
│  (Port 8000) │  - LangChain + Claude Agent
└──────┬───────┘  - Orchestrates MCP tools
       │
       ├─────────────────────┬─────────────────────┐
       │                     │                     │
       ↓                     ↓                     ↓
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│ Walmart MCP │      │  Locus MCP  │      │   Claude    │
│   (stdio)   │      │   (HTTP)    │      │     API     │
└─────────────┘      └─────────────┘      └─────────────┘
   3 tools:            Payment tools         Agent brain
   - initializePurchase
   - confirmPayment
   - completeCheckout
```

## Prerequisites

- **Node.js** (v18+) - For Walmart MCP server
- **Python 3.8+** - For backend
- **Anthropic API Key** - For Claude agent
- **Locus Credentials** - Client ID & Secret for payments

## Setup

### 1. Walmart MCP Server (Already Built)

The Walmart MCP server is already built in `../walmart-mcp-server/`. Make sure it's compiled:

```bash
cd ../walmart-mcp-server
npm install
npm run build
# Verify dist/index.js exists
ls dist/index.js
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python3 -m venv shopi-venv
source shopi-venv/bin/activate  # On Windows: shopi-venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env

# Edit .env with your credentials
nano .env
```

Your `.env` should look like:

```bash
# Anthropic API (for Claude agent)
ANTHROPIC_API_KEY=sk-ant-api03-xxxxx

# Locus MCP (for USDC payments)
LOCUS_CLIENT_ID=your-locus-client-id
LOCUS_CLIENT_SECRET=your-locus-client-secret

# Walmart MCP Server Path (absolute path!)
WALMART_MCP_PATH=/Users/alexrowe/Desktop/Locus/shopify-integration/walmart-mcp-server/dist/index.js
```

**Important:** Update `WALMART_MCP_PATH` to the absolute path on your system.

### 3. Frontend Setup

```bash
cd ../frontend

# Install dependencies (ignore postinstall scripts to avoid patch-package error)
npm install --ignore-scripts
```

## Running the Application

You need **2 terminals** running simultaneously:

### Terminal 1 - Backend

```bash
cd backend
source shopi-venv/bin/activate  # Activate virtual environment
python main.py
```

You should see:
```
🚀 Initializing Walmart Shopping Agent...
🛒 Connecting to Walmart MCP server...
✅ Walmart MCP connected (3 tools)
💳 Connecting to Locus MCP server...
✅ Locus MCP connected (X tools)
🔧 Total tools available: X+3
✅ Agent ready!
INFO:     Uvicorn running on http://0.0.0.0:8000
```

### Terminal 2 - Frontend

```bash
cd frontend
npm run dev
```

You should see:
```
VITE v5.x.x  ready in XXX ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

### 4. Open in Browser

Go to: **http://localhost:5173**

## Usage

### Step 1: Get a Quote

1. Type what you want to buy in the text box:
   ```
   AirPods Pro
   ```

2. Click **"Get Quote"**

3. Wait for the agent to:
   - Search Walmart for "AirPods Pro"
   - Add first result to cart
   - Calculate total with tax
   - Get Cryptorefills payment address

4. Review the quote:
   ```
   PRODUCT: Apple AirPods Pro (2nd Gen)
   PRICE: $249.99
   TOTAL: $272.49
   PAYMENT_ADDRESS: 0x1234...
   SESSION_ID: abc-123-def
   ```

### Step 2: Confirm Payment

1. Review the payment details in the blue box
2. Click **"Confirm & Pay $272.49"**
3. Wait for the agent to:
   - Send $272.50 USDC via Locus MCP
   - Wait for gift card email (2-5 minutes)
   - Apply gift card to Walmart checkout
   - Complete purchase

4. Get confirmation:
   ```
   ✅ Order WM-123456 placed!
   Product: Apple AirPods Pro (2nd Gen)
   Total: $272.49
   Shipping to: 560 20th St, San Francisco, CA 94107
   ```

## What's Happening Behind the Scenes

1. **Frontend** sends query to `/purchase` endpoint
2. **Backend agent** (Claude with MCP tools) executes:
   ```python
   # Phase 1: Quote
   agent.ainvoke("Search Walmart for AirPods and get quote")
   # → Calls initializeWalmartPurchase()
   # → Returns payment address & total

   # Phase 2: Payment (after user confirms)
   agent.ainvoke("Send USDC and complete purchase")
   # → Calls sendUSDC() via Locus MCP
   # → Calls confirmPaymentAndGetGiftCard()
   # → Calls completeWalmartCheckout()
   ```
3. **Walmart MCP** handles browser automation (Playwright)
4. **Locus MCP** handles USDC payment on Base
5. **Email service** retrieves gift card from temp-mail.org
6. **Agent** returns final confirmation to frontend

## API Endpoints

### Backend (Port 8000)

- `GET /` - Health check
- `GET /status` - Check if agent is ready
- `POST /purchase` - Main purchase endpoint
  ```json
  {
    "query": "AirPods Pro",
    "confirm_payment": false
  }
  ```
- `POST /purchase-stream` - Streaming version (real-time updates)

## Project Structure

```
walmart-shopping-webapp/
├── backend/
│   ├── main.py              # FastAPI server + agent orchestration
│   ├── requirements.txt     # Python dependencies
│   ├── .env                 # Your credentials (not in git)
│   └── .env.example         # Template
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Main React component
│   │   ├── main.tsx         # Entry point
│   │   └── index.css        # Tailwind styles
│   ├── package.json
│   └── vite.config.ts
└── QUICKSTART.md            # This file
```

## Troubleshooting

### Backend won't start

**Error: "ANTHROPIC_API_KEY not found"**
- Make sure `.env` file exists in `backend/` directory
- Verify `ANTHROPIC_API_KEY=sk-ant-...` is set correctly
- Restart the backend after editing `.env`

**Error: "WALMART_MCP_PATH not found"**
- Make sure path in `.env` is **absolute** (not relative)
- Verify file exists: `ls /path/to/walmart-mcp-server/dist/index.js`
- On Windows, use forward slashes: `C:/Users/.../dist/index.js`

**Error: "Walmart MCP connected (0 tools)"**
- Walmart MCP server might not be built
- Run: `cd ../walmart-mcp-server && npm run build`

**Error: "Locus MCP connection failed"**
- Check `LOCUS_CLIENT_ID` and `LOCUS_CLIENT_SECRET` in `.env`
- Verify credentials work by testing with Locus directly

### Frontend issues

**Error: "Failed to fetch"**
- Make sure backend is running on port 8000
- Check backend logs for errors
- Try: `curl http://localhost:8000/status`

**Quote shows but can't confirm payment**
- Check if sessionData was parsed correctly
- Look for SESSION_ID, PAYMENT_ADDRESS in response
- Agent might need better prompt formatting

**Payment takes forever**
- Email service might be slow (Cryptorefills → temp-mail.org)
- Normal wait time: 2-5 minutes for gift card email
- Check backend logs for progress

### Browser automation issues

**Walmart selectors not working**
- Walmart UI may have changed
- Update selectors in `../walmart-mcp-server/src/walmartService.ts`
- Run Walmart MCP in headed mode to debug: `headless: false`

**Cryptorefills payment address not extracted**
- Cryptorefills UI may have changed
- Update selectors in `../walmart-mcp-server/src/cryptorefillsService.ts`

## Testing

### Quick Test (Without Real Payment)

Modify backend `main.py` temporarily to mock responses:

```python
# In /purchase endpoint, add:
if not request.confirm_payment:
    return PurchaseResponse(
        success=True,
        message="Test mode",
        data={
            "response": """PRODUCT: Test Product
PRICE: $10.00
TOTAL: $10.90
PAYMENT_ADDRESS: 0x1234567890123456789012345678901234567890
SESSION_ID: test-123

Would you like to proceed with the payment?"""
        }
    )
```

### Full Integration Test

1. Start with a cheap item (~$5-10) for first test
2. Use query: "Wonder Nation Boys socks"
3. Verify each step:
   - ✅ Walmart search works
   - ✅ Payment address received
   - ✅ USDC transaction sent
   - ✅ Gift card email received
   - ✅ Walmart checkout completes
   - ✅ Order confirmation received

## Next Steps

1. **Test with real purchase** - Try with small item
2. **Add error handling** - Better user feedback for failures
3. **Add transaction history** - Track previous purchases
4. **Add product selection** - Show top 5 results, let user choose
5. **Add user wallets** - Let users connect their own wallets
6. **Deploy** - Host backend and frontend in production

## Environment Variables Reference

### Backend `.env`

```bash
# Required
ANTHROPIC_API_KEY=          # Get from console.anthropic.com
LOCUS_CLIENT_ID=            # Get from Locus dashboard
LOCUS_CLIENT_SECRET=        # Get from Locus dashboard
WALMART_MCP_PATH=           # Absolute path to walmart-mcp-server/dist/index.js

# Optional (with defaults)
API_HOST=0.0.0.0            # Default: 0.0.0.0
API_PORT=8000               # Default: 8000
FRONTEND_URL=http://localhost:5173  # For CORS
```

## Support

- Check `../walmart-mcp-server/README.md` for MCP server details
- Check `../walmart-mcp-server/TESTING.md` for debugging browser automation
- Review backend logs for agent decisions and tool calls
- Use browser DevTools Network tab to debug frontend API calls

---

**Built for Locus - The Agentic Payment Layer 🚀**
