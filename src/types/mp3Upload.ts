// MP3 upload related types

import { ScrapedMP3File } from "../api/services/mp3UploadService";

export interface MP3UploadJob {
  id: string;
  job_name?: string;
  total_files: number;
  processed_files: number;
  successful_files: number;
  failed_files: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  source_type: 'local_files' | 'retry_failed' | 'folder_import';
  options?: Record<string, any>;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface MP3FileProcessing {
  id: string;
  upload_job_id: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  file_hash: string;
  metadata?: Record<string, any>;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed';
  error_message?: string;
  navidrome_id?: string;
  navidrome_sync_status: 'pending' | 'syncing' | 'completed' | 'failed';
  navidrome_sync_error?: string;
  processing_started_at?: string;
  processing_completed_at?: string;
  navidrome_sync_started_at?: string;
  navidrome_sync_completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface MP3UploadJobStatistics {
  job_id: string;
  job_name?: string;
  total_files: number;
  processed_files: number;
  successful_files: number;
  failed_files: number;
  status: string;
  source_type: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
  progress_percentage: number;
  success_rate: number;
  processing_duration?: string;
  completed_files: number;
  failed_files_count: number;
  synced_to_navidrome: number;
  navidrome_sync_failed: number;
}

export interface MP3FileProcessingWithSongs {
  processing_id: string;
  upload_job_id: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  file_hash: string;
  metadata?: Record<string, any>;
  processing_status: string;
  error_message?: string;
  navidrome_id?: string;
  navidrome_sync_status: string;
  navidrome_sync_error?: string;
  processing_started_at?: string;
  processing_completed_at?: string;
  navidrome_sync_started_at?: string;
  navidrome_sync_completed_at?: string;
  created_at: string;
  updated_at: string;
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  duration_seconds?: number;
  year?: number;
  track_number?: number;
  bitrate?: number;
  downloaded_song_id?: string;
  final_navidrome_id?: string;
  song_status?: string;
}

// API Request/Response types for MP3 uploads
export interface MP3UploadRequest {
  files: File[];
  options?: {
    organizeByArtist?: boolean;
    organizeByAlbum?: boolean;
    enhanceMetadata?: boolean;
    skipDuplicates?: boolean;
    quality?: 'best' | 'high' | 'medium' | 'low';
    format?: 'mp3' | 'flac' | 'm4a' | 'opus';
  };
}

export interface MP3UploadResponse {
  jobId: string;
  totalFiles: number;
  successfulFiles: number;
  failedFiles: number;
  files: Array<{
    id: string;
    originalFilename: string;
    status: 'completed' | 'failed';
    metadata?: any;
    error?: string;
  }>;
}

export interface MP3ProcessAndSyncRequest {
  files: ScrapedMP3File[];
  navidromeConfig: {
    server_url: string;
    username: string;
    password: string;
    music_folder: string;
  };
  options?: {
    organizeByArtist?: boolean;
    organizeByAlbum?: boolean;
    skipDuplicates?: boolean;
    enhanceMetadata?: boolean;
  };
}

export interface MP3ProcessAndSyncResponse {
  totalFiles: number;
  successfulSyncs: number;
  duplicates: number;
  failedSyncs: number;
  results: Array<{
    fileId: string;
    originalFilename: string;
    status: 'success' | 'failed' | 'duplicate';
    navidromeId?: string;
    songId?: string;
    error?: string;
  }>;
}

export interface MP3UploadProgressResponse {
  jobId: string;
  totalFiles: number;
  processedFiles: number;
  successfulFiles: number;
  failedFiles: number;
  currentFile?: string;
  currentStatus?: 'extracting_metadata' | 'moving_file' | 'syncing_to_navidrome';
  overallProgress: number;
  estimatedTimeRemaining?: string;
  startedAt: string;
  estimatedCompletionAt?: string;
}

export interface MP3UploadJobListResponse {
  jobs: MP3UploadJobStatistics[];
  total: number;
  page: number;
  limit: number;
}

export interface MP3FileListResponse {
  files: MP3FileProcessingWithSongs[];
  total: number;
  page: number;
  limit: number;
}

// Progress tracking types
export interface UploadProgressEvent {
  type: 'file_start' | 'file_progress' | 'file_complete' | 'file_error' | 'job_complete';
  jobId: string;
  fileId?: string;
  filename?: string;
  progress?: number;
  status?: string;
  error?: string;
  metadata?: any;
}

// Configuration types
export interface MP3UploadConfig {
  maxFileSize: number;
  supportedFormats: string[];
  maxConcurrentUploads: number;
  tempDirectory: string;
  outputDirectory: string;
  organizeByArtist: boolean;
  organizeByAlbum: boolean;
  enhanceMetadata: boolean;
  skipDuplicates: boolean;
  navidromeSync: boolean;
}