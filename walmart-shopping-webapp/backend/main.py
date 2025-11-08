from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langchain_anthropic import ChatAnthropic
from langchain_mcp_m2m import MCPClientCredentials
from langgraph.prebuilt import create_react_agent
from dotenv import load_dotenv
from pydantic import BaseModel
import os
import json
import asyncio

# Load environment variables
load_dotenv()

app = FastAPI()

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration from .env
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
LOCUS_CLIENT_ID = os.getenv("LOCUS_CLIENT_ID")
LOCUS_CLIENT_SECRET = os.getenv("LOCUS_CLIENT_SECRET")
WALMART_MCP_PATH = os.getenv("WALMART_MCP_PATH")
MOCK_PAYMENT_ADDRESS = os.getenv("MOCK_PAYMENT_ADDRESS")  # Optional: custom test address
WALMART_EMAIL = os.getenv("WALMART_EMAIL")  # Optional: for auto-login
WALMART_PASSWORD = os.getenv("WALMART_PASSWORD")  # Optional: for auto-login

# Validate required env vars
if not ANTHROPIC_API_KEY:
    raise ValueError("ANTHROPIC_API_KEY not found in .env")
if not LOCUS_CLIENT_ID or not LOCUS_CLIENT_SECRET:
    raise ValueError("LOCUS_CLIENT_ID and LOCUS_CLIENT_SECRET not found in .env")
if not WALMART_MCP_PATH:
    raise ValueError("WALMART_MCP_PATH not found in .env")

# Pydantic models
class PurchaseRequest(BaseModel):
    query: str  # e.g., "Buy me AirPods"
    confirm_payment: bool = False  # User must confirm payment before sending USDC

class PurchaseResponse(BaseModel):
    success: bool
    message: str
    data: dict = {}

# Global MCP clients and agent (initialized once)
walmart_client = None
locus_client = None
agent = None

@app.on_event("startup")
async def startup_event():
    """Initialize MCP connections and agent on startup"""
    global walmart_client, locus_client, agent

    print("🚀 Initializing Walmart Shopping Agent...")

    try:
        # Initialize Walmart MCP (stdio)
        print("🛒 Connecting to Walmart MCP server...")

        # Build env vars to pass to MCP server
        walmart_env = {}
        if MOCK_PAYMENT_ADDRESS:
            walmart_env["MOCK_PAYMENT_ADDRESS"] = MOCK_PAYMENT_ADDRESS
            print(f"   Using custom payment address: {MOCK_PAYMENT_ADDRESS}")
        if WALMART_EMAIL and WALMART_PASSWORD:
            walmart_env["WALMART_EMAIL"] = WALMART_EMAIL
            walmart_env["WALMART_PASSWORD"] = WALMART_PASSWORD
            print(f"   Walmart auto-login enabled for: {WALMART_EMAIL}")

        walmart_client = MCPClientCredentials({
            "walmart": {
                "command": "node",
                "args": [WALMART_MCP_PATH],
                "transport": "stdio",
                "env": walmart_env if walmart_env else None
            }
        })
        await walmart_client.initialize()
        walmart_tools = await walmart_client.get_tools()
        print(f"✅ Walmart MCP connected ({len(walmart_tools)} tools)")

        # Initialize Locus MCP (HTTP)
        print("💳 Connecting to Locus MCP server...")
        locus_client = MCPClientCredentials({
            "locus": {
                "url": "https://mcp.paywithlocus.com/mcp",
                "transport": "streamable_http",
                "auth": {
                    "client_id": LOCUS_CLIENT_ID,
                    "client_secret": LOCUS_CLIENT_SECRET
                }
            }
        })
        await locus_client.initialize()
        locus_tools = await locus_client.get_tools()
        print(f"✅ Locus MCP connected ({len(locus_tools)} tools)")

        # Combine tools from both MCP servers
        all_tools = walmart_tools + locus_tools
        print(f"🔧 Total tools available: {len(all_tools)}")

        # Create Claude agent with all tools
        llm = ChatAnthropic(
            model="claude-sonnet-4-20250514",
            api_key=ANTHROPIC_API_KEY,
            temperature=0
        )
        agent = create_react_agent(llm, all_tools)
        print("✅ Agent ready!")

    except Exception as e:
        print(f"❌ Error initializing: {e}")
        raise

@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup MCP connections on shutdown"""
    print("🛑 Shutting down...")
    # The MCPClientCredentials should handle cleanup automatically

@app.get("/")
async def root():
    return {
        "message": "Walmart Shopping Agent API",
        "status": "ready" if agent else "initializing",
        "endpoints": {
            "/purchase": "POST - Purchase an item from Walmart",
            "/status": "GET - Check agent status"
        }
    }

@app.get("/status")
async def status():
    """Check if agent is ready"""
    if not agent:
        return {"ready": False, "message": "Agent still initializing"}
    return {"ready": True, "message": "Agent ready to process purchases"}

@app.post("/purchase")
async def purchase_item(request: PurchaseRequest):
    """
    Purchase an item from Walmart using the agent.

    Flow:
    1. Agent searches Walmart for the item
    2. Agent initiates purchase and gets payment address
    3. If confirm_payment=True, agent sends USDC
    4. Agent waits for gift card email
    5. Agent completes Walmart checkout
    """
    try:
        if not agent:
            raise HTTPException(status_code=503, detail="Agent not ready yet")

        print(f"\n🛍️  New purchase request: '{request.query}'")

        # Build the agent prompt based on confirmation status
        if not request.confirm_payment:
            # Initial request - just get quote
            agent_prompt = f"""
            A user wants to purchase: "{request.query}"

            Your task:
            1. Use initializeWalmartPurchase to search for this product and start the purchase flow
            2. Return the following information to the user:
               - Product name and price
               - Total cost including tax
               - Payment address for USDC
               - Session ID

            DO NOT send any payments yet. Just gather the information.

            Respond in a structured format like:
            PRODUCT: [product name]
            PRICE: $[price]
            TOTAL: $[total with tax]
            PAYMENT_ADDRESS: [address]
            SESSION_ID: [session id]

            Then ask: "Would you like to proceed with the payment?"
            """
        else:
            # User confirmed - complete the purchase
            agent_prompt = f"""
            A user wants to complete their Walmart purchase for: "{request.query}"

            They have already confirmed payment. Your task:
            1. Use the Locus tools to send the required USDC amount to the payment address
            2. Use confirmPaymentAndGetGiftCard with the session ID and transaction hash
            3. Use completeWalmartCheckout to finalize the order
            4. Return the order confirmation

            Respond with the final order details including:
            - Order ID
            - Product name
            - Total amount paid
            - Shipping address
            """

        print("🤖 Invoking agent...")
        result = await agent.ainvoke({
            "messages": [{"role": "user", "content": agent_prompt}]
        })

        # Extract response
        messages = result.get("messages", [])
        if messages:
            response_text = messages[-1].content
        else:
            response_text = str(result)

        print(f"✅ Agent response received")

        return PurchaseResponse(
            success=True,
            message="Request processed",
            data={
                "response": response_text,
                "full_result": str(result)
            }
        )

    except Exception as e:
        print(f"❌ Error processing purchase: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=f"Error processing purchase: {str(e)}"
        )

@app.post("/purchase-stream")
async def purchase_item_stream(request: PurchaseRequest):
    """
    Stream the purchase process to the frontend in real-time.
    Returns server-sent events with updates.
    """
    async def event_generator():
        try:
            if not agent:
                yield f"data: {json.dumps({'error': 'Agent not ready'})}\n\n"
                return

            yield f"data: {json.dumps({'status': 'started', 'message': 'Processing your request...'})}\n\n"

            # Build prompt
            agent_prompt = f"""
            A user wants to purchase: "{request.query}"

            Please follow these steps and report progress:
            1. Search Walmart for this product
            2. Initialize the purchase flow
            3. Get the total price and payment address
            4. {"Send the USDC payment if user confirmed, then wait for gift card and complete checkout" if request.confirm_payment else "Ask user to confirm payment"}
            """

            yield f"data: {json.dumps({'status': 'thinking', 'message': 'Agent is processing...'})}\n\n"

            result = await agent.ainvoke({
                "messages": [{"role": "user", "content": agent_prompt}]
            })

            messages = result.get("messages", [])
            if messages:
                response_text = messages[-1].content
            else:
                response_text = str(result)

            yield f"data: {json.dumps({'status': 'completed', 'message': 'Done!', 'response': response_text})}\n\n"

        except Exception as e:
            yield f"data: {json.dumps({'status': 'error', 'message': str(e)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
