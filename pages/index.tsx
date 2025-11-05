import { useState } from 'react'
import Head from 'next/head'

export default function Home() {
  const [url, setUrl] = useState('')
  const [downloadUrl, setDownloadUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const validateUrl = (url: string): boolean => {
    const patterns = [
      /tiktok\.com/,
      /facebook\.com/,
      /instagram\.com/
    ]
    return patterns.some(pattern => pattern.test(url))
  }

  const handleGetDownloadLink = async () => {
    setError('')
    setDownloadUrl('')

    if (!url.trim()) {
      setError('Please enter a video URL')
      return
    }

    if (!validateUrl(url)) {
      setError('Please enter a valid TikTok, Facebook, or Instagram URL')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/direct', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url }),
      })

      const data = await response.json()

      if (!response.ok || data.error) {
        setError(data.error || 'Failed to extract video. The video might be private or unavailable.')
        return
      }

      if (data.downloadUrl) {
        setDownloadUrl(data.downloadUrl)
      } else {
        setError('Could not extract video URL')
      }
    } catch (err) {
      setError('An error occurred while fetching the video')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Head>
        <title>Video Downloader - TikTok, Facebook, Instagram</title>
        <meta name="description" content="Download videos from TikTok, Facebook, and Instagram" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-center mb-2 text-gray-800">
            Video Downloader
          </h1>
          <p className="text-center text-gray-600 mb-8">
            Download videos from TikTok, Facebook, and Instagram
          </p>

          <div className="space-y-4">
            <div>
              <label htmlFor="video-url" className="block text-sm font-medium text-gray-700 mb-2">
                Paste Video URL
              </label>
              <input
                id="video-url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.tiktok.com/@user/video/..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                disabled={loading}
              />
            </div>

            <button
              onClick={handleGetDownloadLink}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition duration-200 ease-in-out transform hover:scale-[1.02] active:scale-[0.98]"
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
                'Get Download Link'
              )}
            </button>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                <p className="text-sm">{error}</p>
              </div>
            )}

            {downloadUrl && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-green-800 font-medium mb-3">Video ready to download!</p>
                <a
                  href={downloadUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition duration-200 ease-in-out transform hover:scale-[1.02] active:scale-[0.98] text-center"
                >
                  Download Video
                </a>
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              Supports TikTok, Facebook, and Instagram public videos only
            </p>
          </div>
        </div>
      </main>
    </>
  )
}
