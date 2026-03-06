// Database types for song tracking and download management

export interface CSVUpload {
  id: string;
  filename: string;
  upload_date: string;
  total_tracks: number;
  processed_tracks: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface CSVTrack {
  id: string;
  csv_upload_id: string;
  track_name: string;
  artist_name: string;
  album_name?: string;
  duration_ms?: number;
  release_date?: string;
  spotify_uri?: string;
  track_position?: number;
  created_at: string;
}

export interface DownloadedSong {
  id: string;
  navidrome_id?: string;
  file_path: string;
  file_name: string;
  file_size?: number;
  file_format?: string;
  
  // Song metadata
  title: string;
  artist: string;
  album?: string;
  album_artist?: string;
  duration_seconds?: number;
  year?: number;
  genre?: string;
  track_number?: number;
  disc_number?: number;
  
  // Download info
  youtube_url?: string;
  youtube_id?: string;
  download_date: string;
  download_quality?: string;
  
  // Status and verification
  status: 'active' | 'deleted' | 'corrupted' | 'missing';
  last_verified?: string;
  file_hash?: string;
  
  // Additional metadata
  metadata?: Record<string, any>;
  
  created_at: string;
  updated_at: string;
}

export interface CSVTrackDownload {
  id: string;
  csv_track_id: string;
  downloaded_song_id: string;
  match_confidence: number; // 0.0 to 1.0
  match_method: 'exact' | 'fuzzy' | 'manual' | 'spotify_uri';
  created_at: string;
}

export interface DownloadAttempt {
  id: string;
  csv_track_id: string;
  youtube_url?: string;
  search_query?: string;
  attempt_number: number;
  status: 'pending' | 'downloading' | 'completed' | 'failed' | 'skipped';
  error_message?: string;
  error_code?: string;
  started_at?: string;
  completed_at?: string;
  file_path?: string;
  file_size?: number;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface FuzzyMatchCache {
  id: string;
  csv_track_id: string;
  downloaded_song_id: string;
  similarity_score: number;
  match_fields?: Record<string, any>;
  created_at: string;
  expires_at: string;
}

export interface NavidromeSync {
  id: string;
  downloaded_song_id: string;
  sync_type: 'add' | 'update' | 'delete' | 'scan';
  sync_status: 'pending' | 'syncing' | 'completed' | 'failed';
  navidrome_response?: Record<string, any>;
  error_message?: string;
  last_sync_attempt?: string;
  created_at: string;
}

// View types
export interface CSVTrackStatus {
  csv_track_id: string;
  track_name: string;
  artist_name: string;
  album_name?: string;
  duration_ms?: number;
  spotify_uri?: string;
  csv_filename: string;
  upload_date: string;
  download_status: 'downloaded' | 'failed' | 'downloading' | 'pending' | 'not_attempted';
  downloaded_title?: string;
  downloaded_artist?: string;
  file_path?: string;
  download_date?: string;
  match_confidence?: number;
  match_method?: string;
  attempt_number?: number;
  last_error?: string;
  last_attempt_date?: string;
}

export interface DownloadStatistics {
  filename: string;
  upload_date: string;
  total_tracks: number;
  total_csv_tracks: number;
  downloaded_tracks: number;
  failed_tracks: number;
  pending_tracks: number;
  download_percentage: number;
  unique_downloaded_songs: number;
  total_download_size?: number;
}

// API request/response types
export interface DownloadRequest {
  csv_track_ids: string[];
  options?: {
    quality?: 'best' | 'high' | 'medium' | 'low';
    format?: 'mp3' | 'flac' | 'm4a' | 'opus';
    concurrent_downloads?: number;
    search_platforms?: string[];
  };
}

export interface DownloadResponse {
  job_id: string;
  total_tracks: number;
  started_tracks: number;
  failed_tracks: number;
  estimated_completion_time?: string;
}

export interface SearchQuery {
  track_name: string;
  artist_name: string;
  album_name?: string;
  duration_ms?: number;
  platforms?: string[];
  max_results?: number;
}

export interface SearchResult {
  youtube_id: string;
  title: string;
  channel: string;
  duration_seconds: number;
  view_count: number;
  upload_date: string;
  thumbnail_url: string;
  relevance_score: number;
}

export interface NavidromeConfig {
  server_url: string;
  username: string;
  password: string;
  music_folder: string;
  scan_interval?: number;
}

export interface DownloadJob {
  id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  total_tracks: number;
  completed_tracks: number;
  failed_tracks: number;
  current_track?: string;
  progress_percentage: number;
  started_at?: string;
  completed_at?: string;
  error_message?: string;
}