"""
Amazon scraper using Playwright to search for items, add to cart, and get cart price.
"""
import asyncio
from playwright.async_api import async_playwright, Browser, Page
import re
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()


class AmazonScraper:
    def __init__(self):
        self.browser: Browser | None = None
        self.context = None

    async def start(self):
        """Initialize the browser."""
        playwright = await async_playwright().start()
        self.browser = await playwright.chromium.launch(
            headless=False,
            args=[
                '--disable-blink-features=AutomationControlled',
            ]
        )
        self.context = await self.browser.new_context(
            user_agent='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            viewport={'width': 1920, 'height': 1080}
        )

    async def close(self):
        """Close the browser."""
        if self.browser:
            await self.browser.close()

    async def _purchase_gift_card_cryptorefills(self, page: Page, amount: float) -> dict:
        """
        Purchase an Amazon gift card from cryptorefills.com with USDC on Base network.

        Args:
            page: The current page
            amount: The amount in USD (will be rounded up to nearest cent + $0.01)

        Returns:
            dict with payment_address and gift_card_amount
        """
        try:
            # Use placeholder email
            email = "locusagent@gmail.com"

            # Calculate gift card amount (checkout price + $0.01)
            # Round to nearest dollar for dropdown selection
            gift_card_amount = round(amount + 0.01, 2)
            dropdown_amount = int(round(gift_card_amount))  # Round to nearest dollar for dropdown

            print(f"🎁 Purchasing Amazon gift card for ${gift_card_amount:.2f} (selecting ${dropdown_amount} from dropdown) on cryptorefills.com...")

            # Step 1: Navigate to Amazon gift cards page
            await page.goto("https://www.cryptorefills.com/buy/amazon", wait_until="networkidle")
            print("✅ Loaded cryptorefills Amazon page")
            await asyncio.sleep(3)

            # Step 2: Select amount from dropdown
            print(f"Selecting amount ${dropdown_amount} from dropdown...")

            # Click on the dropdown button
            dropdown_selectors = [
                "button:has-text('2 - 2000')",
                "[class*='amount'] button",
                "button[class*='select']"
            ]

            dropdown_clicked = False
            for selector in dropdown_selectors:
                try:
                    dropdown = await page.wait_for_selector(selector, timeout=5000)
                    if dropdown:
                        await dropdown.click()
                        print(f"✅ Clicked dropdown with selector: {selector}")
                        dropdown_clicked = True
                        await asyncio.sleep(2)
                        break
                except Exception as e:
                    print(f"Could not click dropdown {selector}: {e}")
                    continue

            if not dropdown_clicked:
                print("⚠️  Could not find amount dropdown, trying alternative approach...")

            # Type the amount or select from list
            # Try to find an input field or select the closest value
            await page.keyboard.type(str(dropdown_amount))
            await asyncio.sleep(1)
            await page.keyboard.press("Enter")
            print(f"✅ Entered amount: ${dropdown_amount}")
            await asyncio.sleep(2)

            # Step 3: Click "Buy now" or "Add to cart" button
            print("Clicking 'Buy now' button...")
            buy_selectors = [
                "button:has-text('Buy now')",
                "button:has-text('Add to cart')",
                "button:has-text('Continue')"
            ]

            for selector in buy_selectors:
                try:
                    button = await page.wait_for_selector(selector, timeout=5000)
                    if button:
                        await button.click()
                        print(f"✅ Clicked buy button")
                        await asyncio.sleep(3)
                        break
                except:
                    continue

            # Step 4: Enter email on checkout page
            print("Entering email address on checkout page...")
            email_selectors = [
                'input[type="email"]',
                'input[placeholder*="email" i]',
                'input[name="email"]'
            ]

            email_entered = False
            for selector in email_selectors:
                try:
                    input_elem = await page.wait_for_selector(selector, timeout=5000)
                    if input_elem:
                        is_visible = await input_elem.is_visible()
                        if is_visible:
                            await input_elem.fill(email)
                            print(f"✅ Entered email: {email}")
                            email_entered = True
                            await asyncio.sleep(1)
                            break
                except Exception as e:
                    print(f"Could not enter email with {selector}: {e}")
                    continue

            if not email_entered:
                print("⚠️  Warning: Could not find email input")

            # Check the terms checkbox if present
            try:
                checkbox_selectors = [
                    'input[type="checkbox"]',
                    '[type="checkbox"]'
                ]
                for selector in checkbox_selectors:
                    checkbox = await page.query_selector(selector)
                    if checkbox:
                        is_checked = await checkbox.is_checked()
                        if not is_checked:
                            await checkbox.click()
                            print("✅ Checked terms and conditions")
                            await asyncio.sleep(0.5)
                            break
            except:
                pass

            # Click Continue button
            print("Clicking 'Continue' button...")
            continue_selectors = [
                "button:has-text('Continue')",
                "button[type='submit']",
                "button:has-text('Proceed')"
            ]

            for selector in continue_selectors:
                try:
                    button = await page.wait_for_selector(selector, timeout=5000)
                    if button:
                        await button.click()
                        print(f"✅ Clicked continue button")
                        await asyncio.sleep(3)
                        break
                except:
                    continue

            # Step 5: Select USDC as payment method
            print("Selecting USDC payment method...")
            await asyncio.sleep(2)

            usdc_selectors = [
                "button:has-text('USDC')",
                "[aria-label*='USDC']",
                "div:has-text('USDC')",
                "button[class*='usdc' i]"
            ]

            usdc_clicked = False
            for selector in usdc_selectors:
                try:
                    button = await page.wait_for_selector(selector, timeout=5000)
                    if button:
                        is_visible = await button.is_visible()
                        if is_visible:
                            await button.click()
                            print(f"✅ Selected USDC payment")
                            usdc_clicked = True
                            await asyncio.sleep(3)
                            break
                except Exception as e:
                    print(f"Could not click USDC with {selector}: {e}")
                    continue

            if not usdc_clicked:
                print("⚠️  Could not find USDC button")

            # Step 6: Select Base network
            print("Selecting Base network...")
            base_selectors = [
                "button:has-text('Base')",
                "[aria-label*='Base']",
                "div:has-text('Base')",
                "button[class*='base' i]"
            ]

            base_clicked = False
            for selector in base_selectors:
                try:
                    button = await page.wait_for_selector(selector, timeout=5000)
                    if button:
                        is_visible = await button.is_visible()
                        if is_visible:
                            await button.click()
                            print(f"✅ Selected Base network")
                            base_clicked = True
                            await asyncio.sleep(3)
                            break
                except Exception as e:
                    print(f"Could not click Base with {selector}: {e}")
                    continue

            if not base_clicked:
                print("⚠️  Could not find Base network button")

            # Click "Continue to payment" if needed
            try:
                continue_payment_selectors = [
                    "button:has-text('Continue to payment')",
                    "button:has-text('Proceed to payment')",
                    "button:has-text('Continue')"
                ]

                for selector in continue_payment_selectors:
                    button = await page.query_selector(selector)
                    if button:
                        is_visible = await button.is_visible()
                        if is_visible:
                            await button.click()
                            print("✅ Clicked 'Continue to payment'")
                            await asyncio.sleep(3)
                            break
            except:
                pass

            # Step 7: Extract payment address from final page
            print("Extracting payment address...")
            await asyncio.sleep(2)
            payment_address = await self._extract_payment_address(page)

            if not payment_address:
                # Debug: try to see what's on the page
                content = await page.content()
                print("⚠️  Could not find payment address. Checking page content...")

                raise Exception("Could not extract payment address from cryptorefills")

            print(f"✅ Payment address obtained: {payment_address[:8]}...{payment_address[-6:]}")

            return {
                "payment_address": payment_address,
                "gift_card_amount": gift_card_amount
            }

        except Exception as e:
            print(f"Error purchasing gift card: {e}")
            # Take a screenshot for debugging
            try:
                await page.screenshot(path="/tmp/cryptorefills_error.png")
                print("Screenshot saved to /tmp/cryptorefills_error.png")
            except:
                pass
            raise Exception(f"Failed to purchase gift card from cryptorefills: {str(e)}")

    async def _extract_payment_address(self, page: Page) -> str | None:
        """Extract the crypto payment address from the cryptorefills page."""
        try:
            print("Looking for payment address on page...")

            # Wait a moment for the address to appear
            await asyncio.sleep(2)

            # Look for the address in various ways
            # From screenshot 5, the address appears below "Send USDC on Base to this address"

            # Try to find elements containing "0x"
            address_selectors = [
                # Text that says "Send USDC on Base to this address" followed by the address
                'p:has-text("0x")',
                'div:has-text("0x")',
                'span:has-text("0x")',
                'code:has-text("0x")',
                # Input field (readonly)
                'input[value^="0x"]',
                'input[readonly]',
                # Generic containers
                '[data-testid*="address"]',
                '.address',
                '.payment-address',
                '[class*="address"]'
            ]

            for selector in address_selectors:
                try:
                    elements = await page.query_selector_all(selector)
                    for element in elements:
                        text = await element.text_content()
                        if text:
                            # Look for 0x address pattern (42 characters)
                            match = re.search(r'(0x[a-fA-F0-9]{40})', text)
                            if match:
                                address = match.group(1)
                                print(f"✅ Found address with selector {selector}: {address[:8]}...{address[-6:]}")
                                return address

                        # Also try getting value attribute for input fields
                        try:
                            value = await element.get_attribute('value')
                            if value and value.startswith('0x') and len(value) == 42:
                                print(f"✅ Found address in input value: {value[:8]}...{value[-6:]}")
                                return value
                        except:
                            pass
                except Exception as e:
                    print(f"Could not check selector {selector}: {e}")
                    continue

            # Try to extract from page content using regex as fallback
            print("Trying regex extraction from page content...")
            content = await page.content()

            # Look for pattern like "Send USDC on Base to this address" followed by address
            match = re.search(r'Send USDC.*?to this address[^0-9a-fA-F]*(0x[a-fA-F0-9]{40})', content, re.IGNORECASE | re.DOTALL)
            if match:
                address = match.group(1)
                print(f"✅ Found address via 'Send USDC' pattern: {address[:8]}...{address[-6:]}")
                return address

            # Generic 0x address search
            match = re.search(r'(0x[a-fA-F0-9]{40})', content)
            if match:
                address = match.group(1)
                print(f"✅ Found address via regex: {address[:8]}...{address[-6:]}")
                return address

            print("⚠️  No address found on page")
            return None
        except Exception as e:
            print(f"Error extracting payment address: {e}")
            return None

    async def _login_to_amazon(self, page: Page) -> bool:
        """
        Log in to Amazon using credentials from environment variables.

        Args:
            page: The current page (should be on sign-in page)

        Returns:
            bool: True if login successful, False otherwise
        """
        email = os.getenv("AMAZON_EMAIL")
        password = os.getenv("AMAZON_PASSWORD")

        if not email or not password:
            print("Warning: AMAZON_EMAIL or AMAZON_PASSWORD not set in .env file")
            return False

        try:
            print("Attempting to log in to Amazon...")

            # Enter email
            email_selectors = [
                "#ap_email",
                "input[name='email']",
                "input[type='email']"
            ]

            email_field = None
            for selector in email_selectors:
                try:
                    email_field = await page.wait_for_selector(selector, timeout=5000)
                    if email_field:
                        break
                except:
                    continue

            if not email_field:
                print("Could not find email field")
                return False

            await email_field.fill(email)
            await asyncio.sleep(1)

            # Click Continue button (if present)
            continue_selectors = [
                "#continue",
                "input[id='continue']",
                "#ap_email_login"
            ]

            for selector in continue_selectors:
                try:
                    continue_btn = await page.wait_for_selector(selector, timeout=3000)
                    if continue_btn:
                        await continue_btn.click()
                        await asyncio.sleep(2)
                        break
                except:
                    continue

            # Enter password
            password_selectors = [
                "#ap_password",
                "input[name='password']",
                "input[type='password']"
            ]

            password_field = None
            for selector in password_selectors:
                try:
                    password_field = await page.wait_for_selector(selector, timeout=5000)
                    if password_field:
                        break
                except:
                    continue

            if not password_field:
                print("Could not find password field")
                return False

            await password_field.fill(password)
            await asyncio.sleep(1)

            # Click Sign-In button
            signin_selectors = [
                "#signInSubmit",
                "input[id='signInSubmit']",
                "#auth-signin-button"
            ]

            for selector in signin_selectors:
                try:
                    signin_btn = await page.wait_for_selector(selector, timeout=3000)
                    if signin_btn:
                        await signin_btn.click()
                        await asyncio.sleep(4)
                        break
                except:
                    continue

            # Check if login was successful
            current_url = page.url
            if "signin" not in current_url and "ap/signin" not in current_url:
                print("Login successful!")
                return True
            else:
                print("Login may have failed or requires additional verification")
                return False

        except Exception as e:
            print(f"Error during login: {e}")
            return False

    async def _proceed_to_checkout(self, page: Page) -> dict:
        """
        Proceed through checkout to get final price with taxes and shipping.
        Uses the default address saved in the Amazon account.

        Args:
            page: The current page (should be on cart page)

        Returns:
            dict with subtotal, shipping, tax, and total prices
        """
        print("Proceeding to checkout...")

        # Click "Proceed to checkout" button
        checkout_selectors = [
            "input[name='proceedToRetailCheckout']",
            "#sc-buy-box-ptc-button",
            "a[href*='checkout']",
            "input[value='Proceed to checkout']"
        ]

        checkout_button = None
        for selector in checkout_selectors:
            try:
                checkout_button = await page.wait_for_selector(selector, timeout=5000)
                if checkout_button:
                    break
            except:
                continue

        if not checkout_button:
            raise Exception("Could not find checkout button")

        await checkout_button.click()
        await asyncio.sleep(4)

        # Handle sign-in page - try to log in with credentials
        current_url = page.url
        print(f"Current URL after checkout click: {current_url}")

        # If we're on a sign-in page, attempt to log in
        if "signin" in current_url or "ap/signin" in current_url:
            print("On sign-in page, attempting to log in...")

            login_success = await self._login_to_amazon(page)

            if not login_success:
                # If login failed, try guest checkout as fallback
                print("Login failed, looking for guest checkout option...")
                guest_selectors = [
                    "#continue-without-account-button",
                    "a:has-text('Continue as guest')",
                    "input[name='guestCheckout']"
                ]

                for selector in guest_selectors:
                    try:
                        guest_button = await page.wait_for_selector(selector, timeout=3000)
                        if guest_button:
                            await guest_button.click()
                            await asyncio.sleep(3)
                            break
                    except:
                        continue
            else:
                # Login successful, wait for page to load
                await asyncio.sleep(3)

        # Check for Amazon Prime promotional popup and dismiss it
        print("Checking for Prime promotional popup...")
        await asyncio.sleep(2)

        prime_no_thanks_selectors = [
            "a:has-text('No thanks')",
            "button:has-text('No thanks')",
            "#prime-declineCTA-announce",
            "input[aria-labelledby='prime-declineCTA-announce']"
        ]

        for selector in prime_no_thanks_selectors:
            try:
                no_thanks_btn = await page.query_selector(selector)
                if no_thanks_btn:
                    is_visible = await no_thanks_btn.is_visible()
                    if is_visible:
                        print("Found Prime promotional popup, clicking 'No thanks'...")
                        await no_thanks_btn.click()
                        await asyncio.sleep(3)
                        break
            except:
                continue

        # Use saved default address
        print("Looking for saved address...")
        await asyncio.sleep(3)

        # Try to continue to next step with default address
        # Look for "Use this address" or "Continue" button
        continue_buttons = [
            "input[name='address-book-entry-0']",
            "#address-book-entry-0",
            "button:has-text('Use this address')",
            "input[aria-labelledby='orderSummaryPrimaryActionBtn-announce']",
            "#shipToThisAddressButton",
            "input[name='shipToThisAddress']",
            "input[name='submissionURL']"
        ]

        clicked_continue = False
        for selector in continue_buttons:
            try:
                continue_btn = await page.wait_for_selector(selector, timeout=3000)
                if continue_btn:
                    print(f"Clicking continue button: {selector}")
                    await continue_btn.click()
                    clicked_continue = True
                    await asyncio.sleep(5)
                    break
            except:
                continue

        # If we clicked continue, wait longer for the next page to load
        if clicked_continue:
            print("Waiting for order review page to load...")
            await asyncio.sleep(5)

        # Extract prices from checkout page
        print(f"Extracting checkout prices from URL: {page.url}")
        await asyncio.sleep(2)

        # Try to get price breakdown
        subtotal = None
        shipping = None
        tax = None
        total = None

        # First try to find prices using DOM selectors (more accurate)
        try:
            # Look for order summary section
            summary_selectors = [
                "#subtotals-marketplace-table",
                ".order-summary",
                "#checkout-summary",
                "[data-name='Subtotals']"
            ]

            # Try to find prices in the order summary with specific selectors
            price_elements = await page.query_selector_all(".a-row .a-text-right")
            if price_elements:
                print(f"Found {len(price_elements)} potential price elements")
        except Exception as e:
            print(f"Could not query price elements: {e}")

        # Get page content for regex extraction as backup
        content = await page.content()

        # Try to find subtotal with more specific patterns
        try:
            # More specific patterns that avoid promotional text
            subtotal_patterns = [
                r'Items?\s*\(\d+\):\s*(\$[\d,]+\.\d{2})',  # Items (1): $XX.XX
                r'Subtotal\s*\(\d+\s*items?\):\s*(\$[\d,]+\.\d{2})',  # Subtotal (X items): $XX.XX
                r'(?<!Prime\s)(?<!for\s)Subtotal[:\s]*(\$[\d,]+\.\d{2})',  # Subtotal: $XX.XX (not "for Subtotal")
            ]
            for pattern in subtotal_patterns:
                subtotal_match = re.search(pattern, content, re.IGNORECASE)
                if subtotal_match:
                    potential_subtotal = subtotal_match.group(1)
                    print(f"Found potential subtotal: {potential_subtotal}")
                    # Validate it's not a promotional price
                    amount = float(potential_subtotal.replace("$", "").replace(",", ""))
                    prime_prices = [11.92, 11.99, 12.99, 13.99, 14.99]
                    if amount > 0 and amount < 1000 and amount not in prime_prices:  # Reasonable range
                        subtotal = potential_subtotal
                        print(f"✅ Validated subtotal: {subtotal}")
                        break
                    else:
                        print(f"⚠️  Rejected subtotal {potential_subtotal} - invalid amount or Prime price")
        except Exception as e:
            print(f"Error extracting subtotal: {e}")

        # Try to find shipping
        try:
            if 'FREE' in content or 'free' in content.lower():
                # Look for "FREE Shipping" or similar
                if re.search(r'FREE.*[Ss]hipping', content) or re.search(r'[Ss]hipping.*FREE', content):
                    shipping = "$0.00"
                    print(f"Found shipping: FREE ($0.00)")

            if not shipping:
                shipping_patterns = [
                    r'Shipping[^\$]*(\$[\d,]+\.?\d*)',
                    r'Delivery[^\$]*(\$[\d,]+\.?\d*)',
                    r'shipping[^\$]*(\$[\d,]+\.?\d*)'
                ]
                for pattern in shipping_patterns:
                    shipping_match = re.search(pattern, content, re.IGNORECASE)
                    if shipping_match:
                        shipping = shipping_match.group(1)
                        print(f"Found shipping: {shipping}")
                        break
        except Exception as e:
            print(f"Error extracting shipping: {e}")

        # Try to find tax with more specific patterns
        try:
            tax_patterns = [
                r'Estimated\s+tax[:\s]*(\$[\d,]+\.\d{2})',
                r'Est\.\s+tax[:\s]*(\$[\d,]+\.\d{2})',
                r'(?<!for\s)(?<!Prime\s)Tax[:\s]*(\$[\d,]+\.\d{2})'
            ]
            for pattern in tax_patterns:
                tax_match = re.search(pattern, content, re.IGNORECASE)
                if tax_match:
                    potential_tax = tax_match.group(1)
                    amount = float(potential_tax.replace("$", "").replace(",", ""))
                    if amount >= 0 and amount < 100:  # Reasonable tax range
                        tax = potential_tax
                        print(f"Found tax: {tax}")
                        break
        except Exception as e:
            print(f"Error extracting tax: {e}")

        # Try to find total with more specific patterns
        try:
            total_patterns = [
                r'Order\s+total[:\s]*(\$[\d,]+\.\d{2})',
                r'(?<!Prime\s)(?<!for\s)(?<!monthly\s)Total[:\s]*(\$[\d,]+\.\d{2})',
            ]
            for pattern in total_patterns:
                total_match = re.search(pattern, content, re.IGNORECASE)
                if total_match:
                    potential_total = total_match.group(1)
                    amount = float(potential_total.replace("$", "").replace(",", ""))
                    print(f"Found potential total: {potential_total} (${amount:.2f})")

                    # Validate it's reasonable and not a subscription price
                    if amount > 0 and amount < 1000:
                        # Filter out common Prime subscription prices
                        prime_prices = [11.92, 11.99, 12.99, 13.99, 14.99]
                        if amount not in prime_prices:
                            # Additional validation: if we have subtotal, total should be >= subtotal
                            if subtotal:
                                subtotal_amount = float(subtotal.replace("$", "").replace(",", ""))
                                if amount >= subtotal_amount:
                                    total = potential_total
                                    print(f"✅ Validated total: {total} (>= subtotal: {subtotal})")
                                    break
                                else:
                                    print(f"⚠️  Rejected total {potential_total} - less than subtotal {subtotal}")
                            else:
                                total = potential_total
                                print(f"Found total: {total}")
                                break
                        else:
                            print(f"⚠️  Rejected {potential_total} - matches Prime subscription price")
        except Exception as e:
            print(f"Error extracting total: {e}")

        print(f"Checkout prices - Subtotal: {subtotal}, Shipping: {shipping}, Tax: {tax}, Total: {total}")

        return {
            "subtotal": subtotal,
            "shipping": shipping,
            "tax": tax,
            "total": total
        }

    async def search_and_add_to_cart(self, item_name: str) -> dict:
        """
        Search for an item on Amazon, add to cart, and get checkout price with taxes/shipping.

        Args:
            item_name: The name of the item to search for

        Returns:
            dict with item info, cart price, and checkout price breakdown
        """
        try:
            page = await self.context.new_page()

            print(f"Navigating to Amazon...")
            # Go to Amazon
            await page.goto("https://www.amazon.com", wait_until="domcontentloaded")
            await asyncio.sleep(2)

            # Search for the item
            print(f"Searching for '{item_name}'...")
            # Try different search box selectors
            search_box = None
            for selector in ["#twotabsearchtextbox", "input[name='field-keywords']", "#nav-search-bar-form input"]:
                try:
                    search_box = await page.wait_for_selector(selector, timeout=5000)
                    if search_box:
                        break
                except:
                    continue

            if not search_box:
                raise Exception("Could not find search box")

            await search_box.fill(item_name)
            await asyncio.sleep(1)
            await search_box.press("Enter")
            await page.wait_for_load_state("domcontentloaded")
            await asyncio.sleep(2)

            # Get the first search result
            print(f"Looking for first product...")
            first_result = None
            product_title = "Unknown Product"

            # Try multiple selectors for search results
            selectors = [
                "[data-component-type='s-search-result'] h2 a",
                "div[data-component-type='s-search-result'] a.a-link-normal",
                ".s-result-item h2 a",
                "div.s-result-item a[href*='/dp/']"
            ]

            for selector in selectors:
                try:
                    first_result = await page.wait_for_selector(selector, timeout=5000)
                    if first_result:
                        title_text = await first_result.text_content()
                        product_title = title_text.strip() if title_text and title_text.strip() else "Unknown Product"
                        print(f"Found product title: {product_title}")
                        break
                except:
                    continue

            if not first_result:
                raise Exception("Could not find any search results")

            # Click on the first result
            print(f"Clicking on: {product_title}")
            await first_result.click()
            await page.wait_for_load_state("domcontentloaded")
            await asyncio.sleep(3)

            # Get product price on detail page (optional, for reference)
            print(f"Getting product price...")
            product_price = None
            try:
                # Try multiple price selectors
                price_selectors = [
                    (".a-price-whole", ".a-price-fraction"),
                    (".priceToPay .a-price-whole", ".priceToPay .a-price-fraction"),
                    (".a-price.a-text-price .a-offscreen", None)
                ]

                for whole_sel, frac_sel in price_selectors:
                    try:
                        price_whole = await page.query_selector(whole_sel)
                        if price_whole:
                            if frac_sel:
                                price_fraction = await page.query_selector(frac_sel)
                                if price_fraction:
                                    whole = await price_whole.text_content()
                                    fraction = await price_fraction.text_content()
                                    product_price = f"${whole}{fraction}"
                                    break
                            else:
                                # Offscreen price
                                whole = await price_whole.text_content()
                                product_price = whole
                                break
                    except:
                        continue
            except:
                pass

            # Add to cart
            print(f"Adding to cart...")
            add_to_cart_button = None
            for selector in ["#add-to-cart-button", "input[name='submit.add-to-cart']", "#buy-now-button"]:
                try:
                    add_to_cart_button = await page.wait_for_selector(selector, timeout=5000)
                    if add_to_cart_button:
                        break
                except:
                    continue

            if not add_to_cart_button:
                raise Exception("Could not find add-to-cart button")

            await add_to_cart_button.click()
            await asyncio.sleep(3)

            # Go to cart
            print(f"Going to cart...")
            await page.goto("https://www.amazon.com/cart", wait_until="domcontentloaded")
            await asyncio.sleep(3)

            # Get cart subtotal
            print(f"Getting cart price...")
            cart_price = None

            # Try multiple cart price selectors
            cart_selectors = [
                ("#sc-subtotal-amount-activecart", ".a-price-whole", ".a-price-fraction"),
                ("#sc-subtotal-amount-buybox", ".a-price-whole", ".a-price-fraction"),
                ("span[data-a-color='price']", None, None)
            ]

            for container, whole_sel, frac_sel in cart_selectors:
                try:
                    if whole_sel:
                        subtotal = await page.wait_for_selector(f"{container} {whole_sel}", timeout=5000)
                        subtotal_text = await subtotal.text_content()

                        # Get fraction if it exists
                        fraction_text = "00"
                        if frac_sel:
                            try:
                                fraction = await page.query_selector(f"{container} {frac_sel}")
                                if fraction:
                                    fraction_text = await fraction.text_content()
                            except:
                                pass
                        cart_price = f"${subtotal_text}{fraction_text}"
                        break
                    else:
                        # Try getting price directly
                        price_elem = await page.wait_for_selector(container, timeout=5000)
                        if price_elem:
                            cart_price = await price_elem.text_content()
                            break
                except:
                    continue

            # If still no price, try regex on page content
            if not cart_price:
                try:
                    content = await page.content()
                    match = re.search(r'Subtotal[^\$]*(\$[\d,]+\.?\d*)', content)
                    if match:
                        cart_price = match.group(1)
                except:
                    pass

            # Initialize checkout price variables
            checkout_subtotal = None
            shipping_price = None
            tax_price = None
            total_price = None

            # Always proceed to checkout to get final price
            try:
                checkout_result = await self._proceed_to_checkout(page)
                checkout_subtotal = checkout_result.get("subtotal")
                shipping_price = checkout_result.get("shipping")
                tax_price = checkout_result.get("tax")
                total_price = checkout_result.get("total")
            except Exception as e:
                print(f"Error during checkout: {e}")
                # Continue anyway, just without checkout prices

            # Purchase gift card from cryptorefills
            payment_address = None
            gift_card_amount = None

            # Use total_price if available, otherwise fall back to cart_price
            price_for_gift_card = total_price or cart_price

            if price_for_gift_card:
                try:
                    # Convert price string to float (e.g., "$16.21" -> 16.21)
                    # Clean up the price string first
                    clean_price = price_for_gift_card.replace("$", "").replace(",", "").strip()
                    if clean_price:  # Make sure it's not empty
                        total_amount = float(clean_price)

                        print(f"Using {'checkout' if total_price else 'cart'} price for gift card: ${total_amount:.2f}")

                        # Purchase gift card on cryptorefills
                        cryptorefills_result = await self._purchase_gift_card_cryptorefills(page, total_amount)
                        payment_address = cryptorefills_result.get("payment_address")
                        gift_card_amount = cryptorefills_result.get("gift_card_amount")
                except Exception as e:
                    print(f"Error purchasing gift card from cryptorefills: {e}")
                    # Continue anyway, just without payment address
            else:
                print("⚠️  No price available for gift card purchase")

            await page.close()

            return {
                "success": True,
                "item_name": item_name,
                "product_title": product_title,
                "product_price": product_price,
                "cart_price": cart_price,
                "checkout_subtotal": checkout_subtotal,
                "shipping_price": shipping_price,
                "tax_price": tax_price,
                "total_price": total_price,
                "payment_address": payment_address,
                "gift_card_amount": gift_card_amount,
                "message": f"Successfully added '{product_title}' to cart. Cart price: {cart_price}"
            }

        except Exception as e:
            return {
                "success": False,
                "item_name": item_name,
                "error": str(e),
                "message": f"Error processing item: {str(e)}"
            }


async def get_amazon_cart_price(item_name: str) -> dict:
    """
    Convenience function to search for an item and get cart and checkout price.

    Args:
        item_name: The name of the item to search for

    Returns:
        dict with item info, cart price, and checkout price breakdown
    """
    scraper = AmazonScraper()
    await scraper.start()
    try:
        result = await scraper.search_and_add_to_cart(item_name)
        return result
    finally:
        await scraper.close()
