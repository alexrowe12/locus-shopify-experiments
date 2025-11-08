"""
Simple example of using the Amazon scraper.
"""
import asyncio
from amazon_scraper import get_amazon_cart_price


async def main():
    # Example: Get cart price for an item
    items_to_check = [
        "wireless keyboard",
        "usb-c cable",
        "desk lamp"
    ]

    for item in items_to_check:
        print(f"\n{'='*60}")
        print(f"Getting cart price for: {item}")
        print('='*60)

        result = await get_amazon_cart_price(item)

        if result["success"]:
            print(f"✓ Product: {result['product_title']}")
            print(f"  List Price: {result['product_price']}")
            print(f"  Cart Price: {result['cart_price']}")
        else:
            print(f"✗ Error: {result['error']}")


if __name__ == "__main__":
    asyncio.run(main())
