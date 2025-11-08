import { useState } from 'react'
import './App.css'

interface PriceResult {
  success: boolean
  item_name: string
  product_title?: string
  product_price?: string
  cart_price?: string
  checkout_subtotal?: string
  shipping_price?: string
  tax_price?: string
  total_price?: string
  payment_address?: string
  gift_card_amount?: number
  message: string
  error?: string
}

function App() {
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<PriceResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      setError('Please enter a search term')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const response = await fetch('http://localhost:8000/get-price', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ item_name: searchTerm }),
      })

      if (!response.ok) {
        throw new Error('Failed to get price')
      }

      const data = await response.json()
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleSearch()
    }
  }

  return (
    <div className="app">
      <div className="container">
        <h1>Amazon Crypto Checkout</h1>
        <p className="subtitle">Search for any Amazon item and get a crypto payment address to buy it with USDC</p>

        <div className="search-box">
          <input
            type="text"
            placeholder="Enter product name (e.g., wireless mouse)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={loading}
            className="search-input"
          />
          <button
            onClick={handleSearch}
            disabled={loading || !searchTerm.trim()}
            className="search-button"
          >
            {loading ? 'Searching...' : 'Get Price'}
          </button>
        </div>

        {error && (
          <div className="error-box">
            <p>Error: {error}</p>
          </div>
        )}

        {loading && (
          <div className="loading-box">
            <div className="spinner"></div>
            <p>Searching Amazon and adding to cart...</p>
            <p>Going through checkout to get final price...</p>
            <p>Purchasing gift card on cryptorefills.com...</p>
            <p className="small">This may take 60-90 seconds</p>
          </div>
        )}

        {result && result.success && (
          <div className="result-box">
            <h2>Price Found!</h2>
            <div className="result-item">
              <span className="label">Search Term:</span>
              <span className="value">{result.item_name}</span>
            </div>
            {result.product_title && (
              <div className="result-item">
                <span className="label">Product:</span>
                <span className="value">{result.product_title}</span>
              </div>
            )}
            {result.product_price && (
              <div className="result-item">
                <span className="label">Product Price:</span>
                <span className="value price">{result.product_price}</span>
              </div>
            )}

            <div className="checkout-breakdown">
              <h3>Checkout Price Breakdown</h3>
              {result.checkout_subtotal && (
                <div className="result-item">
                  <span className="label">Subtotal:</span>
                  <span className="value price">{result.checkout_subtotal}</span>
                </div>
              )}
              {result.shipping_price && (
                <div className="result-item">
                  <span className="label">Shipping:</span>
                  <span className="value price">{result.shipping_price}</span>
                </div>
              )}
              {result.tax_price && (
                <div className="result-item">
                  <span className="label">Estimated Tax:</span>
                  <span className="value price">{result.tax_price}</span>
                </div>
              )}
              {result.total_price && (
                <div className="result-item highlight">
                  <span className="label">Order Total:</span>
                  <span className="value price-large">{result.total_price}</span>
                </div>
              )}
            </div>

            {result.payment_address && (
              <div className="payment-section">
                <h3>Payment Information</h3>
                <div className="result-item">
                  <span className="label">Gift Card Amount:</span>
                  <span className="value price">${result.gift_card_amount?.toFixed(2)}</span>
                </div>
                <div className="result-item payment-address-item">
                  <span className="label">Send USDC (Base) to:</span>
                  <div className="payment-address-container">
                    <code className="payment-address">{result.payment_address}</code>
                    <button
                      className="copy-button"
                      onClick={() => {
                        navigator.clipboard.writeText(result.payment_address!)
                        alert('Address copied to clipboard!')
                      }}
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
