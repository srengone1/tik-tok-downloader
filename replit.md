# Video Downloader

## Overview

This is a Next.js-based web application that enables users to download videos from popular social media platforms (TikTok, Facebook, and Instagram). The application provides a simple interface where users can paste a video URL and receive a direct download link. The system extracts video URLs by making HTTP requests to the platform pages or using third-party APIs (like TikWM for TikTok), parsing HTML content, and returning downloadable video links.

The application is designed to be serverless-compatible for deployment on platforms like Vercel, avoiding dependencies on system-level tools like yt-dlp or ffmpeg.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: Next.js 14 with React 18 and TypeScript

The frontend uses a Pages Router architecture with a single-page application pattern:

- **UI Layer**: Built with React functional components and hooks (`useState` for state management)
- **Styling**: TailwindCSS utility-first approach for responsive design
- **Form Validation**: Client-side URL validation before API calls to reduce unnecessary requests
- **State Management**: Local component state manages URL input, loading states, error messages, and download URLs

**Design Decision**: Chose TailwindCSS over CSS modules or styled-components for rapid development and consistent styling with minimal bundle size overhead.

### Backend Architecture

**API Design**: RESTful API using Next.js API Routes (serverless functions)

- **Single Endpoint**: `/api/direct` handles POST requests for all supported platforms
- **Platform Detection**: Automatic platform identification based on URL domain patterns
- **Video Extraction Strategy**:
  - **TikTok**: Uses external API (tikwm.com) for video extraction
  - **Facebook**: Direct HTML scraping to extract `playable_url` from page source
  - **Instagram**: HTML parsing to extract video URLs from embedded JSON data structures
- **Security**: 
  - **SSRF Protection**: Strict domain validation using URL parsing to verify hostnames match platform allowlist
  - **Redirect Safety**: Custom redirect handler validates each redirect hop against allowlist (max 5 redirects)
  - **Timeout Controls**: 15-second AbortController timeout on each fetch request
  - **Allowlisted Domains**: 
    - TikTok: tiktok.com, www.tiktok.com, vm.tiktok.com, m.tiktok.com
    - Facebook: facebook.com, www.facebook.com, m.facebook.com, fb.watch
    - Instagram: instagram.com, www.instagram.com
- **Error Handling**: Structured error responses with descriptive messages

**Design Decision**: Implemented platform-specific extraction logic in a single API route rather than separate endpoints to simplify the frontend API calls and reduce code duplication. The trade-off is slightly more complex routing logic, but improved maintainability.

**Redirect Handling**: Custom `fetchWithValidatedRedirects` function handles legitimate redirect chains (e.g., facebook.com → m.facebook.com, fb.watch shortlinks) while preventing SSRF attacks through hop-by-hop validation. Relative redirect URLs are properly resolved using `new URL(location, currentUrl).href`.

### HTTP Client Strategy

- **Custom Headers**: Sets appropriate User-Agent headers to mimic browser requests and bypass basic bot detection
- **Timeout Management**: 15-second timeout on all HTTP requests to prevent hanging serverless functions
- **Abort Controllers**: Proper cleanup of pending requests to avoid memory leaks

### Caching Strategy

**Cache-Control Headers**: Configured to disable caching across all routes (`no-cache, no-store, must-revalidate`)

**Rationale**: Video URLs from social platforms are often time-sensitive and can expire. Aggressive no-cache policy ensures users always attempt to fetch fresh download links.

### Development vs Production Configuration

- **Development Server**: Runs on port 5000, binds to 0.0.0.0 for network accessibility (useful for testing on mobile devices)
- **Build Process**: Standard Next.js production build with TypeScript compilation
- **TypeScript Configuration**: Strict mode enabled for type safety with ES5 target for broad browser compatibility

## External Dependencies

### Third-Party APIs

1. **TikWM API** (`https://www.tikwm.com/api/`)
   - Purpose: TikTok video extraction
   - Integration: HTTP GET request with video URL as query parameter
   - Response: JSON containing download URL
   - No authentication required

### NPM Packages

1. **cheerio** (^1.0.0-rc.12)
   - Purpose: Server-side HTML parsing for Facebook and Instagram
   - Used for: DOM traversal and data extraction from scraped pages

2. **next** (^14.0.4)
   - Purpose: React framework with SSR and API routes
   - Provides: Routing, serverless functions, build optimization

3. **react** / **react-dom** (^18.2.0)
   - Purpose: UI rendering library
   - Used for: Component-based frontend architecture

4. **tailwindcss** (^3.3.6)
   - Purpose: Utility-first CSS framework
   - Integration: PostCSS plugin with autoprefixer

### Development Dependencies

- **TypeScript** (^5.3.3): Static type checking
- **@types packages**: Type definitions for Node.js, React, and React DOM
- **PostCSS & Autoprefixer**: CSS processing pipeline

### Deployment Platform

**Target**: Vercel (serverless deployment)
- Serverless function limits: Must complete within platform timeout constraints
- No persistent storage or system-level dependencies required
- Static assets served via CDN

### External Services (Scraped)

1. **TikTok** (`tiktok.com`)
   - Method: Third-party API proxy (TikWM)
   
2. **Facebook** (`facebook.com`)
   - Method: Direct HTML scraping for public video pages
   
3. **Instagram** (`instagram.com`)
   - Method: HTML parsing of embedded JSON data

**Note**: All scraping operations are subject to platform changes. The architecture relies on publicly accessible data and may break if platforms modify their HTML structure or implement stricter bot detection.