/**
 * Cryptorefills Service - Automates gift card purchase
 */

import { Page } from 'playwright';

export class CryptorefillsService {
  private readonly CRYPTOREFILLS_URL = 'https://www.cryptorefills.com';
  private readonly WALMART_GIFT_CARD_URL = 'https://www.cryptorefills.com/buy/walmart';

  // Mock mode - set to true to use test payment address instead of real Cryptorefills
  private readonly MOCK_MODE = process.env.MOCK_CRYPTOREFILLS === 'true' || true; // Default to true for demo
  private readonly MOCK_PAYMENT_ADDRESS = process.env.MOCK_PAYMENT_ADDRESS || '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'; // Default test address

  /**
   * Navigates to Cryptorefills and initiates Walmart gift card purchase
   */
  async initiatePurchase(
    page: Page,
    amount: number,
    email: string
  ): Promise<{
    paymentAddress: string;
    giftCardAmount: number;
  }> {
    try {
      console.error(`🎁 Initiating Cryptorefills purchase for $${amount.toFixed(2)}...`);

      // Mock mode - return test address immediately
      if (this.MOCK_MODE) {
        console.error('⚠️  MOCK MODE: Using test payment address instead of real Cryptorefills');
        console.error(`   Payment address: ${this.MOCK_PAYMENT_ADDRESS}`);
        console.error(`   Amount: $${Math.ceil(amount).toFixed(2)}`);
        console.error(`   Email: ${email}`);

        return {
          paymentAddress: this.MOCK_PAYMENT_ADDRESS,
          giftCardAmount: Math.ceil(amount)
        };
      }

      // Navigate to Walmart gift cards page
      await page.goto(this.WALMART_GIFT_CARD_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });

      await page.waitForTimeout(3000);

      // Look for amount input or denomination selection
      // Note: Cryptorefills UI may vary - these are common patterns
      const amountSelectors = [
        'input[name="amount"]',
        'input[placeholder*="amount"]',
        'input[type="number"]',
        '#amount'
      ];

      let amountEntered = false;
      for (const selector of amountSelectors) {
        try {
          const input = await page.$(selector);
          if (input && await input.isVisible()) {
            await input.fill(Math.ceil(amount).toString());
            console.error(`✅ Entered amount: $${Math.ceil(amount)}`);
            amountEntered = true;
            break;
          }
        } catch (error) {
          continue;
        }
      }

      // If there's a custom amount option, we might need to click it first
      if (!amountEntered) {
        try {
          const customAmountButton = await page.$('button:has-text("Custom")');
          if (customAmountButton) {
            await customAmountButton.click();
            await page.waitForTimeout(1000);
            const input = await page.$('input[type="number"]');
            if (input) {
              await input.fill(Math.ceil(amount).toString());
              amountEntered = true;
            }
          }
        } catch (error) {
          console.error('Could not find custom amount option');
        }
      }

      // Enter email address
      const emailSelectors = [
        'input[type="email"]',
        'input[name="email"]',
        'input[placeholder*="email"]'
      ];

      let emailEntered = false;
      for (const selector of emailSelectors) {
        try {
          const input = await page.$(selector);
          if (input && await input.isVisible()) {
            await input.fill(email);
            console.error(`✅ Entered email: ${email}`);
            emailEntered = true;
            break;
          }
        } catch (error) {
          continue;
        }
      }

      // Click "Buy" or "Continue" button
      const buySelectors = [
        'button:has-text("Buy")',
        'button:has-text("Continue")',
        'button:has-text("Purchase")',
        'button[type="submit"]'
      ];

      for (const selector of buySelectors) {
        try {
          const button = await page.$(selector);
          if (button && await button.isVisible()) {
            await button.click();
            console.error(`✅ Clicked buy button: ${selector}`);
            break;
          }
        } catch (error) {
          continue;
        }
      }

      await page.waitForTimeout(3000);

      // Select USDC as payment method
      const usdcSelectors = [
        'button:has-text("USDC")',
        '[data-currency="USDC"]',
        'button:has-text("USD Coin")'
      ];

      for (const selector of usdcSelectors) {
        try {
          const button = await page.$(selector);
          if (button && await button.isVisible()) {
            await button.click();
            console.error(`✅ Selected USDC payment`);
            break;
          }
        } catch (error) {
          continue;
        }
      }

      await page.waitForTimeout(2000);

      // Select Base network
      const baseSelectors = [
        'button:has-text("Base")',
        '[data-network="base"]',
        'button:has-text("BASE")'
      ];

      for (const selector of baseSelectors) {
        try {
          const button = await page.$(selector);
          if (button && await button.isVisible()) {
            await button.click();
            console.error(`✅ Selected Base network`);
            break;
          }
        } catch (error) {
          continue;
        }
      }

      await page.waitForTimeout(3000);

      // Extract payment address
      const paymentAddress = await this.extractPaymentAddress(page);

      if (!paymentAddress) {
        throw new Error('Could not extract payment address from Cryptorefills');
      }

      console.error(`✅ Payment address obtained: ${paymentAddress.substring(0, 8)}...${paymentAddress.substring(paymentAddress.length - 6)}`);

      return {
        paymentAddress,
        giftCardAmount: Math.ceil(amount)
      };
    } catch (error) {
      console.error('Error initiating Cryptorefills purchase:', error);
      throw new Error(`Failed to initiate Cryptorefills purchase: ${error}`);
    }
  }

  /**
   * Extracts the payment address from the page
   */
  private async extractPaymentAddress(page: Page): Promise<string | null> {
    try {
      // Look for common patterns for crypto addresses
      const addressSelectors = [
        '[data-testid="payment-address"]',
        'code:has-text("0x")',
        'input[readonly]:has-text("0x")',
        'pre:has-text("0x")',
        '.address',
        '.payment-address'
      ];

      for (const selector of addressSelectors) {
        try {
          const element = await page.$(selector);
          if (element) {
            const text = await element.textContent();
            if (text && text.startsWith('0x') && text.length === 42) {
              return text.trim();
            }
          }
        } catch (error) {
          continue;
        }
      }

      // Try to extract from page content
      const content = await page.content();
      const addressMatch = content.match(/(0x[a-fA-F0-9]{40})/);
      if (addressMatch) {
        return addressMatch[1];
      }

      return null;
    } catch (error) {
      console.error('Error extracting payment address:', error);
      return null;
    }
  }

  /**
   * Monitors the Cryptorefills page for payment confirmation
   */
  async waitForPaymentConfirmation(page: Page, timeoutMs: number = 300000): Promise<boolean> {
    try {
      // Mock mode - immediately return confirmed
      if (this.MOCK_MODE) {
        console.error('⚠️  MOCK MODE: Simulating payment confirmation');
        await new Promise(resolve => setTimeout(resolve, 2000)); // Brief delay for realism
        console.error('✅ Mock payment confirmed');
        return true;
      }

      console.error(`⏳ Waiting for payment confirmation on Cryptorefills...`);

      const startTime = Date.now();

      while (Date.now() - startTime < timeoutMs) {
        // Look for confirmation indicators
        const confirmationSelectors = [
          'text="Payment confirmed"',
          'text="Payment received"',
          'text="Processing"',
          '[data-status="confirmed"]',
          '.payment-confirmed'
        ];

        for (const selector of confirmationSelectors) {
          try {
            const element = await page.$(selector);
            if (element && await element.isVisible()) {
              console.error(`✅ Payment confirmed!`);
              return true;
            }
          } catch (error) {
            continue;
          }
        }

        await page.waitForTimeout(5000); // Check every 5 seconds
      }

      console.error('⚠️  Timeout waiting for payment confirmation');
      return false;
    } catch (error) {
      console.error('Error waiting for payment confirmation:', error);
      return false;
    }
  }
}
