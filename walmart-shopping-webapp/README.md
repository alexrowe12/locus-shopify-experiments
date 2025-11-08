# Walmart Shopping Webapp

**The first ever agentic payment layer demo** - A web application where users type what they want to buy, and an AI agent autonomously purchases it from Walmart using USDC cryptocurrency.

## Quick Demo

```
User: "Buy me AirPods"
  ↓
Agent: *searches Walmart* → "Found AirPods Pro for $249.99 ($272.49 total)"
  ↓
User: *clicks Confirm & Pay*
  ↓
Agent: *sends USDC → waits for gift card → completes checkout*
  ↓
User: "✅ Order WM-123456 placed!"
```

## Features

- 🔍 **Natural Language Search** - Just type what you want
- 🤖 **AI-Powered Agent** - Claude orchestrates the entire flow
- 💳 **Crypto Payments** - Pay with USDC on Base via Locus
- 🎁 **Automatic Gift Cards** - Agent handles Cryptorefills purchase
- 📧 **Email Integration** - Retrieves gift card credentials
- ✅ **Complete Checkout** - Applies gift card and finishes order
- 🌐 **Beautiful UI** - Clean, modern React frontend

## Architecture

- **Frontend**: React + TypeScript + Tailwind CSS (Port 5173)
- **Backend**: FastAPI + Python + LangChain (Port 8000)
- **AI Agent**: Claude Sonnet 4 with MCP tools
- **MCP Servers**:
  - Walmart MCP (stdio) - Browser automation for Walmart + Cryptorefills
  - Locus MCP (HTTP) - USDC payments on Base
- **Automation**: Playwright for web scraping
- **Email**: temp-mail.org for gift card retrieval

## Getting Started

See **[QUICKSTART.md](./QUICKSTART.md)** for detailed setup instructions.

### TL;DR

```bash
# 1. Build Walmart MCP server
cd ../walmart-mcp-server
npm install && npm run build

# 2. Setup backend
cd ../walmart-shopping-webapp/backend
python3 -m venv shopi-venv
source shopi-venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your credentials
nano .env

# 3. Setup frontend
cd ../frontend
npm install

# 4. Run (2 terminals)
# Terminal 1:
cd backend && source shopi-venv/bin/activate && python main.py

# Terminal 2:
cd frontend && npm run dev

# 5. Open http://localhost:5173
```

## How It Works

### User Flow

1. User types: "Buy me Nintendo Switch"
2. Agent searches Walmart and returns quote
3. User confirms payment
4. Agent:
   - Sends USDC to Cryptorefills
   - Waits for gift card email
   - Applies gift card to Walmart
   - Completes checkout
5. User receives order confirmation

### Technical Flow

```
Frontend (React)
    ↓ POST /purchase
Backend (FastAPI + Claude Agent)
    ↓ orchestrates
MCP Tools:
  - initializeWalmartPurchase(searchQuery)
  - sendUSDC(address, amount)
  - confirmPaymentAndGetGiftCard(sessionId, txHash)
  - completeWalmartCheckout(sessionId)
```

### Agent Orchestration

The Claude agent has access to tools from both MCP servers:

**Walmart MCP Tools:**
1. `initializeWalmartPurchase` - Searches Walmart, adds to cart, gets Cryptorefills payment address
2. `confirmPaymentAndGetGiftCard` - Monitors payment, retrieves gift card from email
3. `completeWalmartCheckout` - Applies gift card and completes purchase

**Locus MCP Tools:**
- `sendUSDC` - Sends USDC payment on Base network
- `getBalance` - Check wallet balance
- (other Locus tools)

The agent decides which tools to call and in what order based on the user's request.

## Project Structure

```
walmart-shopping-webapp/
├── backend/
│   ├── main.py              # FastAPI server + agent orchestration
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Environment variables template
│   └── .gitignore
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Main React component
│   │   ├── main.tsx         # Entry point
│   │   └── index.css        # Tailwind styles
│   ├── package.json
│   ├── vite.config.ts
│   └── index.html
├── QUICKSTART.md            # Detailed setup guide
└── README.md                # This file
```

## API Endpoints

### `GET /`
Health check

**Response:**
```json
{
  "message": "Walmart Shopping Agent API",
  "status": "ready"
}
```

### `GET /status`
Check if agent is initialized

**Response:**
```json
{
  "ready": true,
  "message": "Agent ready to process purchases"
}
```

### `POST /purchase`
Main purchase endpoint

**Request:**
```json
{
  "query": "AirPods Pro",
  "confirm_payment": false
}
```

**Response (Quote):**
```json
{
  "success": true,
  "message": "Request processed",
  "data": {
    "response": "PRODUCT: Apple AirPods Pro...\nTOTAL: $272.49..."
  }
}
```

**Request (Confirmed):**
```json
{
  "query": "AirPods Pro",
  "confirm_payment": true
}
```

**Response (Completed):**
```json
{
  "success": true,
  "message": "Request processed",
  "data": {
    "response": "✅ Order WM-123456 placed!..."
  }
}
```

## Configuration

### Environment Variables

Create `backend/.env`:

```bash
# Required
ANTHROPIC_API_KEY=sk-ant-...
LOCUS_CLIENT_ID=your-client-id
LOCUS_CLIENT_SECRET=your-client-secret
WALMART_MCP_PATH=/absolute/path/to/walmart-mcp-server/dist/index.js
```

See `.env.example` for all options.

## Dependencies

### Backend
- `fastapi` - Web framework
- `langchain` - LLM orchestration
- `langchain-anthropic` - Claude integration
- `langgraph` - Agent framework
- `langchain-mcp-m2m` - MCP client (Locus adapter)
- `python-dotenv` - Environment variables

### Frontend
- `react` - UI framework
- `typescript` - Type safety
- `tailwindcss` - Styling
- `vite` - Build tool

### Walmart MCP Server (separate project)
- `@modelcontextprotocol/sdk` - MCP protocol
- `playwright` - Browser automation
- `node-fetch` - HTTP requests
- `uuid` - Session IDs

## Development

### Backend Development

```bash
cd backend
source shopi-venv/bin/activate
python main.py
# Server runs on http://localhost:8000
# Auto-reload not enabled, restart manually after changes
```

### Frontend Development

```bash
cd frontend
npm run dev
# Vite dev server with hot reload on http://localhost:5173
```

### Testing

See [QUICKSTART.md](./QUICKSTART.md#testing) for testing guide.

## Troubleshooting

### Common Issues

**Agent not initializing**
- Check all env vars are set in `.env`
- Verify Walmart MCP server is built (`npm run build`)
- Check Locus credentials are valid

**Frontend can't connect to backend**
- Ensure backend is running on port 8000
- Check CORS settings in `main.py`
- Verify frontend is on port 5173

**Payment failing**
- Check Locus wallet has sufficient USDC
- Verify Locus credentials have payment permissions
- Check network (should be Base)

**Browser automation failing**
- Walmart/Cryptorefills selectors may have changed
- Run Walmart MCP in headed mode to debug
- Update selectors in `walmartService.ts` or `cryptorefillsService.ts`

See [QUICKSTART.md](./QUICKSTART.md#troubleshooting) for more.

## Limitations & Future Work

### Current Limitations
- Hardcoded shipping address (347 W Doty St, Madison, WI)
- No product selection (uses first search result)
- No transaction history
- No user authentication
- Email service can be slow (2-5 min wait)

### Planned Features
- [ ] Multiple product selection
- [ ] User wallet connection
- [ ] Transaction history dashboard
- [ ] Custom shipping addresses
- [ ] Price tracking & alerts
- [ ] Multi-retailer support (Amazon, Target, etc.)
- [ ] Faster gift card delivery
- [ ] Mobile app

## Security Notes

⚠️ **This is a demo.** For production:
- Don't hardcode API keys in frontend
- Add user authentication
- Implement rate limiting
- Validate all inputs
- Use secure session management
- Encrypt sensitive data
- Add transaction confirmations
- Implement proper error handling

## Contributing

This is a demo project. Feel free to fork and modify for your use case.

## License

MIT

## Credits

Built for **Locus** - The Agentic Payment Layer

- **MCP Protocol**: Model Context Protocol by Anthropic
- **Claude**: Anthropic's AI assistant
- **Locus**: USDC payment infrastructure
- **Walmart**: Product catalog
- **Cryptorefills**: Gift card provider

---

**🚀 Making crypto payments as easy as typing what you want**
