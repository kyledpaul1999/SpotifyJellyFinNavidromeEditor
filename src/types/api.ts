// API Routes and endpoints for song download management

export const API_ENDPOINTS = {
  // CSV Upload Management
  CSV_UPLOADS: {
    LIST: '/api/csv-uploads',
    CREATE: '/api/csv-uploads',
    GET: '/api/csv-uploads/:id',
    TRACKS: '/api/csv-uploads/:id/tracks',
    DELETE: '/api/csv-uploads/:id',
  },

  // CSV Track Management
  CSV_TRACKS: {
    LIST: '/api/csv-tracks',
    GET: '/api/csv-tracks/:id',
    SEARCH: '/api/csv-tracks/search',
    STATUS: '/api/csv-tracks/:id/status',
  },

  // Download Management
  DOWNLOADS: {
    // Download jobs
    JOBS: '/api/downloads/jobs',
    JOB_DETAIL: '/api/downloads/jobs/:id',
    JOB_CANCEL: '/api/downloads/jobs/:id/cancel',
    JOB_PROGRESS: '/api/downloads/jobs/:id/progress',
    
    // Individual track downloads
    REQUEST: '/api/downloads/request',
    RETRY: '/api/downloads/retry',
    BULK_DOWNLOAD: '/api/downloads/bulk',
    
    // Downloaded songs
    SONGS: '/api/downloads/songs',
    SONG_DETAIL: '/api/downloads/songs/:id',
    SONG_VERIFY: '/api/downloads/songs/:id/verify',
    SONG_DELETE: '/api/downloads/songs/:id',
    
    // Statistics
    STATS: '/api/downloads/statistics',
    OVERVIEW: '/api/downloads/overview',
  },

  // Search and Matching
  SEARCH: {
    YOUTUBE: '/api/search/youtube',
    MATCHES: '/api/search/matches',
    FUZZY_MATCH: '/api/search/fuzzy-match',
  },

  // Navidrome Integration
  NAVIDROME: {
    CONFIG: '/api/navidrome/config',
    TEST_CONNECTION: '/api/navidrome/test',
    SCAN: '/api/navidrome/scan',
    SYNC: '/api/navidrome/sync',
    SYNC_STATUS: '/api/navidrome/sync-status',
    LIBRARY: '/api/navidrome/library',
  },

  // System and Utility
  SYSTEM: {
    HEALTH: '/api/system/health',
    CONFIG: '/api/system/config',
    LOGS: '/api/system/logs',
    CLEANUP: '/api/system/cleanup',
  },
};

// API Response Types
export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata?: {
    timestamp: string;
    version: string;
    request_id?: string;
  };
}

export interface PaginatedResponse<T = any> extends APIResponse<T> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
  };
}

// Request/Response types for key endpoints
export interface CreateCSVUploadRequest {
  filename: string;
  tracks: Array<{
    track_name: string;
    artist_name: string;
    album_name?: string;
    duration_ms?: number;
    release_date?: string;
    spotify_uri?: string;
  }>;
}

export interface CreateCSVUploadResponse {
  upload_id: string;
  total_tracks: number;
  status: string;
}

export interface SearchYouTubeRequest {
  query: string;
  max_results?: number;
  filters?: {
    duration?: 'short' | 'medium' | 'long';
    upload_date?: 'hour' | 'day' | 'week' | 'month' | 'year';
  };
}

export interface SearchYouTubeResponse {
  results: Array<{
    video_id: string;
    title: string;
    channel: string;
    duration: number;
    view_count: number;
    upload_date: string;
    thumbnail_url: string;
    relevance_score: number;
  }>;
  query: string;
  total_results: number;
}

export interface RequestDownloadRequest {
  csv_track_id: string;
  youtube_url?: string;
  search_query?: string;
  options?: {
    quality?: 'best' | 'high' | 'medium' | 'low';
    format?: 'mp3' | 'flac' | 'm4a' | 'opus';
    audio_only?: boolean;
    embed_metadata?: boolean;
  };
}

export interface RequestDownloadResponse {
  attempt_id: string;
  status: string;
  message: string;
  estimated_time?: string;
}

export interface BulkDownloadRequest {
  csv_upload_id: string;
  track_ids?: string[]; // Optional: specific tracks to download, if not provided downloads all
  options?: {
    quality?: 'best' | 'high' | 'medium' | 'low';
    format?: 'mp3' | 'flac' | 'm4a' | 'opus';
    concurrent_downloads?: number;
    search_platforms?: string[];
    auto_retry_failed?: boolean;
  };
}

export interface BulkDownloadResponse {
  job_id: string;
  total_tracks: number;
  included_tracks: number;
  status: string;
  message: string;
}

export interface DownloadProgressResponse {
  job_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  total_tracks: number;
  completed_tracks: number;
  failed_tracks: number;
  current_track?: {
    id: string;
    name: string;
    artist: string;
    progress: number;
    status: string;
  };
  overall_progress: number;
  estimated_completion_time?: string;
  started_at?: string;
  completed_at?: string;
}

export interface NavidromeConfigRequest {
  server_url: string;
  username: string;
  password: string;
  music_folder: string;
  scan_interval?: number;
}

export interface NavidromeTestResponse {
  connected: boolean;
  server_version?: string;
  library_size?: number;
  error?: string;
}

export interface SystemHealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  services: {
    database: 'connected' | 'disconnected';
    navidrome: 'connected' | 'disconnected' | 'not_configured';
    download_service: 'running' | 'stopped' | 'error';
  };
  disk_space?: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  active_downloads: number;
  queue_size: number;
}