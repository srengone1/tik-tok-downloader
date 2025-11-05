import type { NextApiRequest, NextApiResponse } from 'next'
import * as cheerio from 'cheerio'

type ResponseData = {
  downloadUrl?: string
  error?: string
}

type Platform = 'tiktok' | 'facebook' | 'instagram'

const ALLOWED_DOMAINS: Record<Platform, string[]> = {
  tiktok: ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'm.tiktok.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'],
  instagram: ['instagram.com', 'www.instagram.com']
}

function validateAndDetectPlatform(url: string): Platform | null {
  try {
    const parsedUrl = new URL(url)
    const hostname = parsedUrl.hostname.toLowerCase()

    for (const [platform, domains] of Object.entries(ALLOWED_DOMAINS)) {
      if (domains.some(domain => hostname === domain || hostname.endsWith(`.${domain}`))) {
        return platform as Platform
      }
    }

    return null
  } catch (error) {
    return null
  }
}

async function fetchWithValidatedRedirects(
  initialUrl: string,
  headers: HeadersInit,
  timeoutMs: number = 15000,
  maxRedirects: number = 5
): Promise<Response | null> {
  let currentUrl = initialUrl
  let redirectCount = 0

  while (redirectCount <= maxRedirects) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch(currentUrl, {
        headers,
        signal: controller.signal,
        redirect: 'manual'
      })

      clearTimeout(timeout)

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location) {
          return null
        }

        let nextUrl: string
        try {
          nextUrl = new URL(location, currentUrl).href
        } catch {
          return null
        }

        if (!validateAndDetectPlatform(nextUrl)) {
          return null
        }

        currentUrl = nextUrl
        redirectCount++
        continue
      }

      return response
    } catch (error) {
      clearTimeout(timeout)
      return null
    }
  }

  return null
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ResponseData>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { url } = req.body

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'URL is required' })
  }

  const platform = validateAndDetectPlatform(url)

  if (!platform) {
    return res.status(400).json({ error: 'Unsupported platform. Please use TikTok, Facebook, or Instagram URLs.' })
  }

  try {
    let downloadUrl: string | null = null

    if (platform === 'tiktok') {
      downloadUrl = await extractTikTokVideo(url)
    } else if (platform === 'facebook') {
      downloadUrl = await extractFacebookVideo(url)
    } else if (platform === 'instagram') {
      downloadUrl = await extractInstagramVideo(url)
    }

    if (!downloadUrl) {
      return res.status(400).json({ error: 'Cannot extract video. The video might be private or unavailable.' })
    }

    return res.status(200).json({ downloadUrl })
  } catch (error) {
    console.error('Error extracting video:', error)
    return res.status(500).json({ error: 'Failed to extract video. Please try again.' })
  }
}

async function extractTikTokVideo(url: string): Promise<string | null> {
  try {
    const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`
    
    const response = await fetchWithValidatedRedirects(apiUrl, {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    })

    if (!response || !response.ok) {
      return null
    }

    const data = await response.json()

    if (data.code === 0 && data.data?.play) {
      return data.data.play
    }

    if (data.code === 0 && data.data?.wmplay) {
      return data.data.wmplay
    }

    return null
  } catch (error) {
    console.error('TikTok extraction error:', error)
    return null
  }
}

async function extractFacebookVideo(url: string): Promise<string | null> {
  try {
    const response = await fetchWithValidatedRedirects(url, {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    })

    if (!response || !response.ok) {
      return null
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    const scriptTags = $('script').toArray()
    
    for (const script of scriptTags) {
      const content = $(script).html() || ''
      
      if (content.includes('playable_url')) {
        const playableUrlMatch = content.match(/"playable_url":"([^"]+)"/)
        if (playableUrlMatch && playableUrlMatch[1]) {
          const videoUrl = playableUrlMatch[1].replace(/\\u0025/g, '%').replace(/\\/g, '')
          return decodeURIComponent(videoUrl)
        }
      }

      if (content.includes('browser_native_hd_url')) {
        const hdUrlMatch = content.match(/"browser_native_hd_url":"([^"]+)"/)
        if (hdUrlMatch && hdUrlMatch[1]) {
          const videoUrl = hdUrlMatch[1].replace(/\\u0025/g, '%').replace(/\\/g, '')
          return decodeURIComponent(videoUrl)
        }
      }

      if (content.includes('browser_native_sd_url')) {
        const sdUrlMatch = content.match(/"browser_native_sd_url":"([^"]+)"/)
        if (sdUrlMatch && sdUrlMatch[1]) {
          const videoUrl = sdUrlMatch[1].replace(/\\u0025/g, '%').replace(/\\/g, '')
          return decodeURIComponent(videoUrl)
        }
      }
    }

    return null
  } catch (error) {
    console.error('Facebook extraction error:', error)
    return null
  }
}

async function extractInstagramVideo(url: string): Promise<string | null> {
  try {
    const response = await fetchWithValidatedRedirects(url, {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    })

    if (!response || !response.ok) {
      return null
    }

    const html = await response.text()
    
    const videoUrlMatch = html.match(/"video_url":"([^"]+)"/)
    if (videoUrlMatch && videoUrlMatch[1]) {
      return videoUrlMatch[1].replace(/\\u0026/g, '&')
    }

    const $ = cheerio.load(html)
    const scriptTags = $('script[type="application/ld+json"]').toArray()
    
    for (const script of scriptTags) {
      try {
        const content = $(script).html()
        if (content) {
          const data = JSON.parse(content)
          if (data.video && data.video.contentUrl) {
            return data.video.contentUrl
          }
        }
      } catch (e) {
        continue
      }
    }

    return null
  } catch (error) {
    console.error('Instagram extraction error:', error)
    return null
  }
}
