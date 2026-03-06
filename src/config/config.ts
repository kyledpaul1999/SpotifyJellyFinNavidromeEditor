// Simplified configuration for file-system-only music management

import path from "path";

export interface FileSystemConfig {
  music_folder: string;
  temp_directory: string;
  organize_by_artist: boolean;
  organize_by_album: boolean;
}

export interface DatabaseConfig {
  // ExpressJS API configuration
  api_url?: string;
  api_key?: string;
}

export interface MP3UploadConfig {
  max_file_size?: number;
  supported_formats?: string[];
  temp_directory?: string;
  output_directory?: string;
  organize_by_artist?: boolean;
  organize_by_album?: boolean;
  skip_duplicates?: boolean;
}

export interface SystemConfig {
  ffmpeg_path?: string;
  ffprobe_path?: string;
  yt_dlp_path?: string;
}

// Default configuration values
export const DEFAULT_CONFIG = {
  file_system: {
    music_folder: './music',
    temp_directory: './uploads/temp',
    organize_by_artist: true,
    organize_by_album: true,
  },
  mp3_upload: {
    max_file_size: 100 * 1024 * 1024, // 100MB
    supported_formats: ['.mp3', '.m4a', '.flac', '.ogg', '.opus', '.wma', '.aac'],
    temp_directory: './uploads/temp',
    output_directory: './music/uploaded',
    organize_by_artist: true,
    organize_by_album: true,
    skip_duplicates: true,
  },
  system: {
    ffmpeg_path: process.env.FFMPEG_PATH || 'ffmpeg',
    ffprobe_path: process.env.FFPROBE_PATH || 'ffprobe',
    yt_dlp_path: process.env.YT_DLP_PATH || 'yt-dlp',
  }
};

export function validateFileSystemConfig(config: any): FileSystemConfig {
  if (!config.music_folder) {
    throw new Error('File system config missing required field: music_folder');
  }
  
  return {
    music_folder: path.resolve(config.music_folder),
    temp_directory: config.temp_directory || './uploads/temp',
    organize_by_artist: config.organize_by_artist !== false,
    organize_by_album: config.organize_by_album !== false,
  };
}

export function validateDatabaseConfig(config: any): DatabaseConfig {
  // ExpressJS API configuration is optional since we have defaults
  return {
    api_url: config.api_url || process.env.VITE_API_URL || 'http://localhost:3001/api',
    api_key: config.api_key || process.env.VITE_API_KEY,
  };
}

// Environment-based configuration loader
export function loadConfigFromEnv(): {
  database: DatabaseConfig;
  file_system: FileSystemConfig;
  mp3_upload: MP3UploadConfig;
  system: SystemConfig;
} {
  const database: DatabaseConfig = {
    api_url: process.env.VITE_API_URL || 'http://localhost:3001/api',
    api_key: process.env.VITE_API_KEY,
  };

  const file_system: FileSystemConfig = {
    music_folder: process.env.MUSIC_FOLDER || './music',
    temp_directory: process.env.TEMP_DIRECTORY || './uploads/temp',
    organize_by_artist: process.env.ORGANIZE_BY_ARTIST !== 'false',
    organize_by_album: process.env.ORGANIZE_BY_ALBUM !== 'false',
  };

  const mp3_upload: MP3UploadConfig = {
    max_file_size: parseInt(process.env.MP3_MAX_FILE_SIZE || '104857600'),
    supported_formats: (process.env.MP3_SUPPORTED_FORMATS || '.mp3,.m4a,.flac,.ogg,.opus,.wma,.aac').split(','),
    temp_directory: process.env.MP3_TEMP_DIRECTORY || './uploads/temp',
    output_directory: process.env.MP3_OUTPUT_DIRECTORY || './music/uploaded',
    organize_by_artist: process.env.MP3_ORGANIZE_BY_ARTIST !== 'false',
    organize_by_album: process.env.MP3_ORGANIZE_BY_ALBUM !== 'false',
    skip_duplicates: process.env.MP3_SKIP_DUPLICATES !== 'false',
  };

  const system: SystemConfig = {
    ffmpeg_path: process.env.FFMPEG_PATH || 'ffmpeg',
    ffprobe_path: process.env.FFPROBE_PATH || 'ffprobe',
    yt_dlp_path: process.env.YT_DLP_PATH || 'yt-dlp',
  };

  return { database, file_system, mp3_upload, system };
}

// Simple validation function
export function validateConfig() {
  const config = loadConfigFromEnv();
  
  // Validate database (optional for ExpressJS API)
  if (config.database.api_url) {
    validateDatabaseConfig(config.database);
  }
  
  // Validate file system
  validateFileSystemConfig(config.file_system);
  
  return config;
}