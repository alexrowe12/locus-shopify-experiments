/**
 * Email Service - Uses temp-mail.org to receive gift card credentials
 */

import fetch from 'node-fetch';

interface TempMailMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  body_text: string;
  body_html: string;
  created_at: string;
}

export class EmailService {
  private baseUrl = 'https://api.mail.tm';
  private email: string | null = null;
  private token: string | null = null;
  private accountId: string | null = null;

  // Mock mode - set to true to use test gift card instead of waiting for email
  private readonly MOCK_MODE = process.env.MOCK_CRYPTOREFILLS === 'true' || true; // Default to true for demo

  /**
   * Creates a temporary email address
   */
  async createTempEmail(): Promise<string> {
    try {
      // Get available domains
      const domainsResponse = await fetch(`${this.baseUrl}/domains`);
      const domains = await domainsResponse.json() as any;
      const domain = domains['hydra:member'][0].domain;

      // Generate random email
      const randomString = Math.random().toString(36).substring(2, 12);
      this.email = `walmart-${randomString}@${domain}`;

      // Create account
      const password = Math.random().toString(36).substring(2, 15);
      const createResponse = await fetch(`${this.baseUrl}/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: this.email,
          password: password
        })
      });

      if (!createResponse.ok) {
        throw new Error(`Failed to create email account: ${createResponse.statusText}`);
      }

      const account = await createResponse.json() as any;
      this.accountId = account.id;

      // Get token
      const tokenResponse = await fetch(`${this.baseUrl}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: this.email,
          password: password
        })
      });

      if (!tokenResponse.ok) {
        throw new Error(`Failed to get token: ${tokenResponse.statusText}`);
      }

      const tokenData = await tokenResponse.json() as any;
      this.token = tokenData.token;

      console.error(`📧 Created temporary email: ${this.email}`);
      return this.email;
    } catch (error) {
      console.error('Error creating temp email:', error);
      throw new Error(`Failed to create temporary email: ${error}`);
    }
  }

  /**
   * Polls for emails from Cryptorefills containing gift card info
   */
  async waitForGiftCardEmail(timeoutMs: number = 300000): Promise<{
    cardNumber: string;
    pin: string;
  }> {
    // Mock mode - return test gift card immediately
    if (this.MOCK_MODE) {
      console.error('⚠️  MOCK MODE: Using test gift card credentials');
      const mockCard = {
        cardNumber: '6084123456781234',
        pin: '1234'
      };
      console.error(`   Card: ${mockCard.cardNumber.substring(0, 4)}...${mockCard.cardNumber.substring(12)}`);
      console.error(`   PIN: ${mockCard.pin}`);

      // Brief delay for realism
      await new Promise(resolve => setTimeout(resolve, 2000));

      return mockCard;
    }

    if (!this.email || !this.token) {
      throw new Error('Email not initialized. Call createTempEmail() first');
    }

    const startTime = Date.now();
    console.error(`📬 Waiting for gift card email (timeout: ${timeoutMs / 1000}s)...`);

    while (Date.now() - startTime < timeoutMs) {
      try {
        const response = await fetch(`${this.baseUrl}/messages`, {
          headers: {
            'Authorization': `Bearer ${this.token}`
          }
        });

        if (!response.ok) {
          console.error('Failed to fetch messages:', response.statusText);
          await this.sleep(5000);
          continue;
        }

        const data = await response.json() as any;
        const messages = data['hydra:member'] || [];

        for (const message of messages) {
          // Check if email is from Cryptorefills or contains gift card info
          if (
            message.from.toLowerCase().includes('cryptorefills') ||
            message.from.toLowerCase().includes('walmart') ||
            message.subject.toLowerCase().includes('gift card')
          ) {
            console.error(`📨 Found email from: ${message.from}`);

            // Get full message
            const msgResponse = await fetch(`${this.baseUrl}/messages/${message.id}`, {
              headers: {
                'Authorization': `Bearer ${this.token}`
              }
            });

            const fullMessage = await msgResponse.json() as any;
            const giftCard = this.extractGiftCardInfo(fullMessage.text || fullMessage.html);

            if (giftCard) {
              console.error(`✅ Gift card extracted successfully`);
              return giftCard;
            }
          }
        }

        await this.sleep(5000); // Poll every 5 seconds
      } catch (error) {
        console.error('Error polling for emails:', error);
        await this.sleep(5000);
      }
    }

    throw new Error('Timeout waiting for gift card email');
  }

  /**
   * Extracts gift card number and PIN from email content
   */
  private extractGiftCardInfo(content: string): {
    cardNumber: string;
    pin: string;
  } | null {
    try {
      // Look for Walmart gift card patterns
      // Card numbers are typically 16 digits: 6084-XXXX-XXXX-XXXX
      const cardMatch = content.match(/(?:card\s*(?:number|#)?:?\s*)?(\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4})/i);

      // PIN is typically 4 digits
      const pinMatch = content.match(/(?:pin|code):?\s*(\d{4})/i);

      if (cardMatch && pinMatch) {
        return {
          cardNumber: cardMatch[1].replace(/[-\s]/g, ''),
          pin: pinMatch[1]
        };
      }

      // Try alternative patterns
      const altCardMatch = content.match(/(\d{16})/);
      const altPinMatch = content.match(/(\d{4})/);

      if (altCardMatch && altPinMatch) {
        return {
          cardNumber: altCardMatch[1],
          pin: altPinMatch[1]
        };
      }

      return null;
    } catch (error) {
      console.error('Error extracting gift card info:', error);
      return null;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getEmail(): string | null {
    return this.email;
  }
}
