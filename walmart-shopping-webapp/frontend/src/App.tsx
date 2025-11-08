import { useState } from 'react'
import './index.css'

const API_URL = 'http://localhost:8000'

interface PurchaseResponse {
  success: boolean
  message: string
  data: {
    response: string
    full_result?: string
  }
}

function App() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<string | null>(null)
  const [sessionData, setSessionData] = useState<any>(null)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  const handleGetQuote = async () => {
    if (!query.trim()) {
      alert('Please enter what you want to buy')
      return
    }

    setLoading(true)
    setResponse(null)
    setSessionData(null)
    setAwaitingConfirmation(false)

    try {
      const res = await fetch(`${API_URL}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query,
          confirm_payment: false
        })
      })

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`)
      }

      const data: PurchaseResponse = await res.json()

      if (data.success) {
        setResponse(data.data.response)
        // Parse response to extract session data
        // This is a simple parser - agent should return structured data
        const responseText = data.data.response
        const sessionMatch = responseText.match(/SESSION_ID:\s*([^\s]+)/)
        const totalMatch = responseText.match(/TOTAL:\s*\$?([\d.]+)/)
        const addressMatch = responseText.match(/PAYMENT_ADDRESS:\s*(0x[a-fA-F0-9]{40})/)

        if (sessionMatch && totalMatch && addressMatch) {
          setSessionData({
            sessionId: sessionMatch[1],
            total: parseFloat(totalMatch[1]),
            paymentAddress: addressMatch[1]
          })
          setAwaitingConfirmation(true)
        }
      } else {
        setResponse('Error: ' + data.message)
      }
    } catch (error) {
      console.error('Error:', error)
      setResponse('Error connecting to server: ' + (error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmPayment = async () => {
    if (!sessionData) return

    setLoading(true)
    setAwaitingConfirmation(false)

    try {
      const res = await fetch(`${API_URL}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query,
          confirm_payment: true
        })
      })

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`)
      }

      const data: PurchaseResponse = await res.json()

      if (data.success) {
        setResponse(data.data.response)
      } else {
        setResponse('Error: ' + data.message)
      }
    } catch (error) {
      console.error('Error:', error)
      setResponse('Error: ' + (error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            🛒 Walmart Shopping Agent
          </h1>
          <p className="text-xl text-gray-600">
            Powered by Locus • Pay with USDC
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Type what you want to buy and let the AI agent handle the rest
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {/* Input Section */}
          <div className="mb-6">
            <label htmlFor="query" className="block text-sm font-medium text-gray-700 mb-2">
              What do you want to buy?
            </label>
            <input
              id="query"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !loading && handleGetQuote()}
              placeholder="e.g., AirPods Pro, Nintendo Switch, Instant Pot..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-lg"
              disabled={loading}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleGetQuote}
              disabled={loading || !query.trim()}
              className="flex-1 bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </span>
              ) : (
                '🔍 Get Quote'
              )}
            </button>

            {awaitingConfirmation && sessionData && (
              <button
                onClick={handleConfirmPayment}
                disabled={loading}
                className="flex-1 bg-green-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                ✅ Confirm & Pay ${sessionData.total.toFixed(2)}
              </button>
            )}
          </div>

          {/* Response Section */}
          {response && (
            <div className="mt-8 p-6 bg-gray-50 rounded-lg border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Agent Response:</h3>
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-sm text-gray-700 font-mono bg-white p-4 rounded border border-gray-200">
                  {response}
                </pre>
              </div>

              {sessionData && awaitingConfirmation && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-semibold text-blue-900 mb-2">Payment Details:</h4>
                  <div className="text-sm text-blue-800 space-y-1">
                    <p><strong>Total:</strong> ${sessionData.total.toFixed(2)} USDC</p>
                    <p><strong>Payment Address:</strong> <code className="text-xs">{sessionData.paymentAddress}</code></p>
                    <p><strong>Session ID:</strong> <code className="text-xs">{sessionData.sessionId}</code></p>
                  </div>
                  <p className="mt-3 text-sm text-blue-700">
                    Click "Confirm & Pay" above to complete the purchase
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Info Box */}
          {!response && (
            <div className="mt-8 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-100">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">How it works:</h3>
              <ol className="list-decimal list-inside space-y-2 text-gray-700">
                <li>Enter what you want to buy in the text box</li>
                <li>Click "Get Quote" to search Walmart and get pricing</li>
                <li>Review the product details and total cost</li>
                <li>Click "Confirm & Pay" to purchase with USDC via Locus</li>
                <li>The agent handles everything: payment, gift card, and checkout</li>
                <li>Get your order confirmation!</li>
              </ol>

              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> This is a demo. Make sure you have USDC in your Locus wallet and valid credentials configured.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-8 text-sm text-gray-500">
          <p>Built with Claude, Locus MCP, and Walmart MCP</p>
          <p className="mt-1">The first ever agentic payment layer 🚀</p>
        </div>
      </div>
    </div>
  )
}

export default App
