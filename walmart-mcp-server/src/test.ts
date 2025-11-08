/**
 * Simple test script to verify services work
 */

import { EmailService } from './emailService.js';

async function testEmailService() {
  console.log('🧪 Testing Email Service...\n');

  const emailService = new EmailService();

  try {
    // Create temp email
    const email = await emailService.createTempEmail();
    console.log(`✅ Created temporary email: ${email}`);

    console.log('\n📧 To test email retrieval:');
    console.log(`   1. Send a test email to: ${email}`);
    console.log('   2. Include text like "Card Number: 6084123456781234" and "PIN: 1234"');
    console.log('   3. The service will poll for 2 minutes...\n');

    // Wait for email (with shorter timeout for testing)
    const giftCard = await emailService.waitForGiftCardEmail(120000); // 2 minutes

    console.log('\n✅ Gift card extracted:');
    console.log(`   Card Number: ${giftCard.cardNumber}`);
    console.log(`   PIN: ${giftCard.pin}`);

  } catch (error) {
    console.error('\n❌ Error:', error);
  }
}

// Run test
testEmailService();
