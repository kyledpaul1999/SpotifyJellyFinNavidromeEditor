import path from 'path';

// Load environment variables
const config = {
  // Server configuration
  port: process.env.PORT || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // File system configuration
  musicFolder: process.env.MUSIC_FOLDER || path.join(process.cwd(), 'music'),
  tempFolder: process.env.TEMP_FOLDER || path.join(process.cwd(), 'uploads', 'temp'),
  dataFolder: process.env.DATA_FOLDER || path.join(process.cwd(), 'data'),
  
  // Upload configuration
  maxFileSize: parseInt(process.env.MP3_MAX_FILE_SIZE) || 100 * 1024 * 1024, // 100MB
  supportedFormats: process.env.MP3_SUPPORTED_FORMATS?.split(',') || ['.mp3', '.m4a', '.flac', '.ogg', '.opus', '.wma', '.aac'],
  skipDuplicates: process.env.MP3_SKIP_DUPLICATES !== 'false',
  organizeByArtist: process.env.ORGANIZE_BY_ARTIST !== 'false',
  organizeByAlbum: process.env.ORGANIZE_BY_ALBUM !== 'false',
  
  // System paths
  ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
  ffprobePath: process.env.FFPROBE_PATH || 'ffprobe',
  
  // CORS configuration - localhost only for security
  cors: {
    origin: [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173',
    ],
    credentials: true
  }
};

// Validate configuration
export function validateConfig() {
  const errors = [];
  
  if (!config.musicFolder) {
    errors.push('MUSIC_FOLDER is required');
  }
  
  if (!config.tempFolder) {
    errors.push('TEMP_FOLDER is required');
  }
  
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
  
  return config;
}

export default config;