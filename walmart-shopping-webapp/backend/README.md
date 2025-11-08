# Backend - Walmart Shopping Agent

FastAPI backend that orchestrates AI agent with MCP tools.

## Setup

```bash
# Create virtual environment
python3 -m venv shopi-venv
source shopi-venv/bin/activate  # On Windows: shopi-venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
nano .env  # Add your credentials
```

## Running

```bash
source shopi-venv/bin/activate
python main.py
```

Server starts on http://localhost:8000

## Environment Variables

Required:
- `ANTHROPIC_API_KEY` - Claude API key
- `LOCUS_CLIENT_ID` - Locus MCP client ID
- `LOCUS_CLIENT_SECRET` - Locus MCP client secret
- `WALMART_MCP_PATH` - Absolute path to walmart-mcp-server/dist/index.js

## Architecture

```
main.py
  ├─ FastAPI app
  ├─ CORS middleware
  ├─ Startup: Initialize MCP clients
  │   ├─ Walmart MCP (stdio)
  │   └─ Locus MCP (HTTP)
  ├─ Create Claude agent with tools
  └─ Endpoints:
      ├─ GET / (health check)
      ├─ GET /status (agent ready?)
      └─ POST /purchase (main endpoint)
```

## Agent Flow

### Phase 1: Quote (confirm_payment=False)

```
Agent receives: "Buy me AirPods"
Agent thinks: "I need to search Walmart and get pricing"
Agent calls: initializeWalmartPurchase({searchQuery: "AirPods"})
Agent receives: {sessionId, total, paymentAddress, orderDetails}
Agent responds: "Found AirPods Pro for $249.99..."
```

### Phase 2: Purchase (confirm_payment=True)

```
Agent receives: "Proceed with payment"
Agent thinks: "User confirmed, I should pay and complete"
Agent calls: sendUSDC({to: address, amount: total})
Agent receives: {txHash: "0x123..."}
Agent calls: confirmPaymentAndGetGiftCard({sessionId, txHash})
Agent waits: (2-5 minutes for email)
Agent receives: {giftCardNumber, giftCardPin}
Agent calls: completeWalmartCheckout({sessionId})
Agent receives: {orderId, confirmation}
Agent responds: "Order WM-123456 placed!"
```

## Endpoints

### `POST /purchase`

**Request:**
```json
{
  "query": "Nintendo Switch",
  "confirm_payment": false
}
```

**Response:**
```json
{
  "success": true,
  "message": "Request processed",
  "data": {
    "response": "Agent's response text"
  }
}
```

## Debugging

Enable verbose logging:
```python
# In main.py, add:
import logging
logging.basicConfig(level=logging.DEBUG)
```

Check agent decisions:
```
🤖 Invoking agent...
[Tool calls will be logged here]
✅ Agent response received
```

## Dependencies

- `fastapi` - Web framework
- `langchain-anthropic` - Claude integration
- `langchain-mcp-m2m` - MCP client for Locus
- `langgraph` - Agent framework

See `requirements.txt` for full list.
