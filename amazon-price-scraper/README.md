# Amazon Price Scraper with Crypto Payment

A web scraper that searches for items on Amazon, gets the final checkout price with taxes and shipping, then automatically purchases an Amazon gift card on cryptorefills.com with USDC on Base network. Includes both a REST API backend and a React frontend.

## Setup

### Backend Setup

1. Create virtual environment (requires Python 3.11 or 3.12, NOT 3.14):
```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Install Playwright browsers:
```bash
playwright install chromium
```

4. Set up Amazon credentials (required for checkout prices):
```bash
cp .env.example .env
# Edit .env and add your Amazon credentials
```

Your `.env` file should contain:
```
AMAZON_EMAIL=your_email@example.com
AMAZON_PASSWORD=your_password_here
```

**Note:** These credentials are used to automatically log in to Amazon during checkout to retrieve final prices with taxes and shipping. Make sure you have a default shipping address set in your Amazon account.

### Frontend Setup

```bash
cd frontend
npm install
```

## Running the Application

### Start Backend Server (Terminal 1)

```bash
cd backend
source venv/bin/activate
python main.py
```

The backend server will start on `http://localhost:8000`

### Start Frontend (Terminal 2)

```bash
cd frontend
npm run dev
```

The frontend will start on `http://localhost:5173`

Open your browser and go to `http://localhost:5173` to use the app!

## API Endpoints

### POST /get-price

Get the cart price for an item on Amazon.

**Request:**
```json
{
  "item_name": "AirPods Pro"
}
```

**Response:**
```json
{
  "success": true,
  "item_name": "AirPods Pro",
  "product_title": "Apple AirPods Pro (2nd Generation)...",
  "product_price": "$249.00",
  "cart_price": "$249.00",
  "message": "Successfully added 'Apple AirPods Pro...' to cart. Cart price: $249.00"
}
```

## Testing

You can test the API using curl:

```bash
curl -X POST http://localhost:8000/get-price \
  -H "Content-Type: application/json" \
  -d '{"item_name": "wireless mouse"}'
```

Or visit `http://localhost:8000/docs` for the interactive Swagger UI.

## How It Works

1. **Amazon Flow:**
   - Opens a Chrome browser using Playwright
   - Navigates to Amazon.com
   - Searches for the specified item
   - Clicks on the first search result
   - Adds the item to cart
   - Proceeds to checkout
   - Automatically logs in with your credentials
   - Uses your default shipping address
   - Extracts the final price breakdown (Subtotal, Shipping, Tax, Total)

2. **Cryptorefills Flow:**
   - Navigates to cryptorefills.com/buy/amazon
   - Selects gift card amount (checkout total + $0.01)
   - Enters your email for gift card delivery
   - Selects USDC as payment method
   - Selects Base network
   - Extracts the payment address (0x...)

3. **Returns:**
   - All Amazon pricing information
   - Crypto payment address to send USDC
   - Gift card amount needed

## Notes

- The browser is set to `headless=False` by default for debugging. You can change this in `amazon_scraper.py`
- Amazon may require CAPTCHA verification or show bot detection - you may need to manually solve these
- The scraper targets the first search result only
- **Required:** You must have a default shipping address saved in your Amazon account for the checkout to work properly
- The scraper always retrieves the final checkout price with taxes and shipping included
