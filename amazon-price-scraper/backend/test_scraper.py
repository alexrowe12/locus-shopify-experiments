"""
Test script for the Amazon scraper.
Run this directly to test the scraper without the API server.
"""
import asyncio
from amazon_scraper import get_amazon_cart_price


async def main():
    print("Testing Amazon Price Scraper...")
    print("=" * 50)

    # Test with a simple item
    test_items = [
        "wireless mouse",
        # "usb cable",
        # "notebook"
    ]

    for item in test_items:
        print(f"\nSearching for: {item}")
        print("-" * 50)

        result = await get_amazon_cart_price(item)

        if result["success"]:
            print(f"✓ Success!")
            print(f"  Product: {result['product_title']}")
            print(f"  Product Price: {result['product_price']}")
            print(f"  Cart Price: {result['cart_price']}")
        else:
            print(f"✗ Failed!")
            print(f"  Error: {result['error']}")

        print("=" * 50)


if __name__ == "__main__":
    asyncio.run(main())
