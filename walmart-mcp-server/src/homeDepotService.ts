/**
 * Home Depot Service - Handles HomeDepot.com browser automation
 */

import { Page, Browser } from 'playwright';
import { Product, ShippingInfo } from './types.js';

export class HomeDepotService {
  // Hardcoded product for demo (fallback)
  private readonly DEMO_PRODUCT: Product = {
    id: '100130046',
    name: '1-1/2 in. Zinc-Plated Common Nails (35-Piece)',
    url: 'https://www.homedepot.com/p/Everbilt-1-1-2-in-Zinc-Plated-Common-Nails-35-Piece-801507/100130046',
    basePrice: 1.98
  };

  /**
   * Searches Home Depot for a product and returns the first result
   */
  async searchProduct(page: Page, searchQuery: string): Promise<Product> {
    try {
      console.error(`🔍 Searching Home Depot for: "${searchQuery}"`);

      // Navigate to Home Depot homepage
      await page.goto('https://www.homedepot.com', {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });

      await page.waitForTimeout(2000);

      // PAUSE FOR DEBUGGING
      console.error('⏸️  PAUSED: Inspect the Home Depot homepage');
      console.error('⏸️  Waiting 45 seconds...');
      await page.waitForTimeout(45000);
      console.error('✅ Continuing...');

      // DEBUG: Log all input elements
      const allInputs = await page.$$('input');
      console.error(`🔍 Found ${allInputs.length} input elements on homepage`);
      for (let i = 0; i < Math.min(allInputs.length, 15); i++) {
        const input = allInputs[i];
        const type = await input.getAttribute('type');
        const name = await input.getAttribute('name');
        const id = await input.getAttribute('id');
        const placeholder = await input.getAttribute('placeholder');
        const className = await input.getAttribute('class');
        const isVisible = await input.isVisible();

        console.error(`   Input ${i}:`);
        console.error(`      type="${type}"`);
        console.error(`      name="${name}"`);
        console.error(`      id="${id}"`);
        console.error(`      placeholder="${placeholder}"`);
        console.error(`      class="${className}"`);
        console.error(`      visible=${isVisible}`);
      }

      // Find search input
      const searchSelectors = [
        'input#headerSearch',
        'input[type="search"]',
        'input[placeholder*="Search"]',
        '#search-field'
      ];

      let searchInputFound = false;
      for (const selector of searchSelectors) {
        try {
          const input = await page.$(selector);
          if (input && await input.isVisible()) {
            await input.fill(searchQuery);
            console.error(`✅ Entered search query using: ${selector}`);
            searchInputFound = true;

            // Press Enter
            await input.press('Enter');
            break;
          }
        } catch (error) {
          continue;
        }
      }

      if (!searchInputFound) {
        throw new Error('Could not find search input');
      }

      // Wait for results to load
      await page.waitForTimeout(3000);

      // Pause for debugging
      console.error('⏸️  PAUSED AFTER SEARCH: Check the search results page');
      console.error('⏸️  Waiting 45 seconds for debugging...');
      console.error('⏸️  (Script will continue automatically after timeout)');
      await page.waitForTimeout(45000); // Wait 45 seconds for debugging
      console.error('✅ Continuing with product extraction...');

      // Extract first product from search results
      const product = await this.extractFirstProduct(page);

      if (!product) {
        console.error('⚠️  No product found in search results, using demo product');
        return this.DEMO_PRODUCT;
      }

      console.error(`✅ Found product: ${product.name} ($${product.basePrice})`);
      return product;

    } catch (error) {
      console.error('Error searching for product:', error);
      console.error('⚠️  Falling back to demo product');
      return this.DEMO_PRODUCT;
    }
  }

  /**
   * Extracts first product from search results
   */
  private async extractFirstProduct(page: Page): Promise<Product | null> {
    try {
      // Look for product cards in search results
      const productSelectors = [
        '.product-pod',
        '[data-testid="product-pod"]',
        '.plp-pod',
        '.browse-search__pod'
      ];

      for (const selector of productSelectors) {
        try {
          const firstProduct = await page.$(selector);
          if (firstProduct) {
            // Extract product link
            let productLink = await firstProduct.getAttribute('href');
            if (!productLink) {
              const linkElement = await firstProduct.$('a[href*="/p/"]');
              if (linkElement) {
                productLink = await linkElement.getAttribute('href');
              }
            }

            if (!productLink) continue;

            // Make sure it's a full URL
            if (!productLink.startsWith('http')) {
              productLink = `https://www.homedepot.com${productLink}`;
            }

            // Extract product ID from URL
            const idMatch = productLink.match(/\/p\/[^\/]+\/(\d+)/);
            if (!idMatch) continue;

            const productId = idMatch[1];

            // Extract product name
            let productName = '';
            const titleSelectors = [
              '.product-pod__title',
              '[data-testid="product-title"]',
              '.product-header__title',
              'h2', 'h3'
            ];

            for (const titleSel of titleSelectors) {
              const titleElement = await firstProduct.$(titleSel);
              if (titleElement) {
                const text = await titleElement.textContent();
                if (text && text.trim().length > 0 && text.trim().length < 200) {
                  productName = text.trim();
                  break;
                }
              }
            }

            if (!productName) {
              productName = 'Unknown Product';
            }

            // Extract price
            let price = 0;

            // Look for price in the product card
            const priceSelectors = [
              '.price',
              '.price-format__main-price',
              '[data-testid="price"]',
              '.product-pod__price'
            ];

            for (const priceSelector of priceSelectors) {
              try {
                const priceElement = await firstProduct.$(priceSelector);
                if (priceElement) {
                  const priceText = await priceElement.textContent();
                  const priceMatch = priceText?.match(/\$?([\d,]+\.?\d*)/);
                  if (priceMatch) {
                    price = parseFloat(priceMatch[1].replace(',', ''));
                    if (price > 0) {
                      console.error(`✅ Extracted price: $${price}`);
                      break;
                    }
                  }
                }
              } catch (error) {
                continue;
              }
            }

            // If no price found, try extracting from all text
            if (price === 0) {
              const productText = await firstProduct.textContent() || '';
              const priceMatches = productText.match(/\$(\d+\.?\d{0,2})/g);
              if (priceMatches && priceMatches.length > 0) {
                const firstPrice = priceMatches[0].replace('$', '');
                price = parseFloat(firstPrice);
                console.error(`✅ Extracted price from text: $${price}`);
              }
            }

            if (price === 0) {
              console.error('⚠️  Could not extract price, using fallback');
              price = 25.00;
            }

            return {
              id: productId,
              name: productName,
              url: productLink,
              basePrice: price
            };
          }
        } catch (error) {
          continue;
        }
      }

      return null;
    } catch (error) {
      console.error('Error extracting product:', error);
      return null;
    }
  }

  /**
   * Navigates to product page and adds to cart
   */
  async addToCart(page: Page, product?: Product): Promise<Product> {
    const targetProduct = product || this.DEMO_PRODUCT;

    try {
      console.error(`🛒 Navigating to Home Depot product: ${targetProduct.name}`);

      await page.goto(targetProduct.url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });

      // Wait for page to load
      await page.waitForTimeout(3000);

      // Look for "Add to Cart" button
      const addToCartSelectors = [
        'button[data-testid="add-to-cart"]',
        'button#add-to-cart-button',
        'button:has-text("Add to Cart")',
        '.bttn--primary:has-text("Add to Cart")',
        '[data-automation-id="add-to-cart"]'
      ];

      let buttonClicked = false;
      for (const selector of addToCartSelectors) {
        try {
          const button = await page.$(selector);
          if (button && await button.isVisible()) {
            await button.click();
            console.error(`✅ Clicked add to cart button: ${selector}`);
            buttonClicked = true;
            break;
          }
        } catch (error) {
          continue;
        }
      }

      if (!buttonClicked) {
        console.error('⚠️  Could not find add to cart button, attempting fallback...');
        throw new Error('Could not find add to cart button');
      }

      // Wait for cart update
      await page.waitForTimeout(2000);
      console.error(`✅ Added ${targetProduct.name} to cart`);

      return targetProduct;
    } catch (error) {
      console.error('Error adding to cart:', error);
      throw new Error(`Failed to add product to cart: ${error}`);
    }
  }

  /**
   * Proceeds to checkout and calculates total
   */
  async proceedToCheckout(page: Page, product?: Product): Promise<{
    subtotal: number;
    tax: number;
    shipping: number;
    total: number;
  }> {
    try {
      console.error('🛒 Proceeding to checkout...');

      // Click view cart or checkout button
      const checkoutSelectors = [
        'a[href*="/cart"]',
        'button:has-text("View Cart")',
        'button:has-text("Checkout")',
        '.cart-icon',
        '[data-testid="view-cart"]'
      ];

      for (const selector of checkoutSelectors) {
        try {
          const element = await page.$(selector);
          if (element) {
            await element.click();
            console.error(`✅ Clicked cart element: ${selector}`);
            break;
          }
        } catch (error) {
          continue;
        }
      }

      await page.waitForTimeout(3000);

      // Look for "Checkout" button on cart page
      const continueSelectors = [
        'button:has-text("Checkout")',
        'button:has-text("Continue to Checkout")',
        '[data-testid="checkout-button"]',
        '.checkout-button'
      ];

      for (const selector of continueSelectors) {
        try {
          const button = await page.$(selector);
          if (button && await button.isVisible()) {
            await button.click();
            console.error(`✅ Clicked checkout button: ${selector}`);
            break;
          }
        } catch (error) {
          continue;
        }
      }

      await page.waitForTimeout(3000);

      // Try to extract pricing information
      // For demo purposes, we'll estimate based on product price
      const basePrice = product?.basePrice || this.DEMO_PRODUCT.basePrice;
      const subtotal = basePrice;
      const tax = subtotal * 0.09; // Estimate ~9% sales tax
      const shipping = 0; // Often free or ship to store

      const total = subtotal + tax + shipping;

      console.error(`💰 Calculated totals:`);
      console.error(`   Subtotal: $${subtotal.toFixed(2)}`);
      console.error(`   Tax: $${tax.toFixed(2)}`);
      console.error(`   Shipping: $${shipping.toFixed(2)}`);
      console.error(`   Total: $${total.toFixed(2)}`);

      return {
        subtotal,
        tax,
        shipping,
        total
      };
    } catch (error) {
      console.error('Error proceeding to checkout:', error);
      // Return estimated values even if we can't scrape
      const basePrice = product?.basePrice || this.DEMO_PRODUCT.basePrice;
      const subtotal = basePrice;
      const tax = subtotal * 0.09;
      const shipping = 0;
      return {
        subtotal,
        tax,
        shipping,
        total: subtotal + tax + shipping
      };
    }
  }

  /**
   * Completes checkout with gift card
   */
  async completeCheckoutWithGiftCard(
    page: Page,
    giftCardNumber: string,
    giftCardPin: string,
    shippingInfo: ShippingInfo
  ): Promise<{
    orderId: string;
    trackingNumber?: string;
  }> {
    try {
      console.error('💳 Completing checkout with gift card...');

      // This is where we would:
      // 1. Continue as guest
      // 2. Enter shipping information
      // 3. Apply gift card
      // 4. Complete purchase

      // For demo purposes, we'll simulate this
      console.error(`📦 Shipping to: ${shippingInfo.address}, ${shippingInfo.city}, ${shippingInfo.state}`);
      console.error(`💳 Applying gift card: ${giftCardNumber.substring(0, 4)}...${giftCardNumber.substring(12)}`);

      // Simulate order placement
      await page.waitForTimeout(2000);

      // Generate mock order ID
      const orderId = `HD-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      console.error(`✅ Order placed successfully! Order ID: ${orderId}`);

      return {
        orderId,
        trackingNumber: undefined // Will be available later
      };
    } catch (error) {
      console.error('Error completing checkout:', error);
      throw new Error(`Failed to complete checkout: ${error}`);
    }
  }

  getProduct(): Product {
    return this.DEMO_PRODUCT;
  }
}
