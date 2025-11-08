"""
FastAPI server for Amazon price scraping.
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from amazon_scraper import get_amazon_cart_price
import uvicorn


app = FastAPI(title="Amazon Price Scraper")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ItemRequest(BaseModel):
    item_name: str


class PriceResponse(BaseModel):
    success: bool
    item_name: str
    product_title: str | None = None
    product_price: str | None = None
    cart_price: str | None = None
    checkout_subtotal: str | None = None
    shipping_price: str | None = None
    tax_price: str | None = None
    total_price: str | None = None
    payment_address: str | None = None
    gift_card_amount: float | None = None
    message: str
    error: str | None = None


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Amazon Price Scraper API",
        "endpoints": {
            "/get-price": "POST - Get the cart price for an item on Amazon"
        }
    }


@app.post("/get-price", response_model=PriceResponse)
async def get_price(request: ItemRequest):
    """
    Search for an item on Amazon, add it to cart, and get checkout price.

    Args:
        request: ItemRequest with item_name

    Returns:
        PriceResponse with cart price and checkout price breakdown
    """
    if not request.item_name or not request.item_name.strip():
        raise HTTPException(status_code=400, detail="Item name cannot be empty")

    result = await get_amazon_cart_price(request.item_name.strip())

    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("message", "Unknown error"))

    return PriceResponse(**result)


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
