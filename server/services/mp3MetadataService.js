import ffmpeg from 'fluent-ffmpeg';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export class MP3MetadataService {
  constructor() {
    this.ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg';
    this.ffprobePath = process.env.FFPROBE_PATH || 'ffprobe';
    
    // Configure ffmpeg paths if provided
    if (this.ffmpegPath !== 'ffmpeg') {
      ffmpeg.setFfmpegPath(this.ffmpegPath);
    }
    if (this.ffprobePath !== 'ffprobe') {
      ffmpeg.setFfprobePath(this.ffprobePath);
    }
  }

  /**
   * Extract metadata from audio file
   */
  async extractMetadata(filePath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(new Error(`Failed to extract metadata: ${err.message}`));
          return;
        }

        const format = metadata.format;
        const audioStream = metadata.streams.find(stream => stream.codec_type === 'audio');
        
        // Calculate file hash
        const fileHash = this.calculateFileHash(filePath);

        const extractedMetadata = {
          title: format.tags?.title || path.basename(filePath, path.extname(filePath)),
          artist: format.tags?.artist || 'Unknown Artist',
          album: format.tags?.album || 'Unknown Album',
          duration: Math.round(format.duration || 0),
          year: format.tags?.date ? parseInt(format.tags.date) : null,
          genre: format.tags?.genre || null,
          trackNumber: format.tags?.track ? parseInt(format.tags.track) : null,
          format: format.format_name || 'unknown',
          bitrate: format.bit_rate || (audioStream?.bit_rate || 0),
          sampleRate: audioStream?.sample_rate || 0,
          channels: audioStream?.channels || 0,
          fileSize: format.size || 0,
          fileHash: fileHash,
        };

        resolve(extractedMetadata);
      });
    });
  }

  /**
   * Calculate SHA-256 hash of file
   */
  calculateFileHash(filePath) {
    try {
      const fileBuffer = fs.readFileSync(filePath);
      const hashSum = crypto.createHash('sha256');
      hashSum.update(fileBuffer);
      return hashSum.digest('hex');
    } catch (error) {
      console.warn(`Failed to calculate hash for ${filePath}:`, error.message);
      return '';
    }
  }

  /**
   * Enhance metadata with filename parsing if metadata is missing
   */
  async enhanceMetadata(metadata, filename) {
    const enhanced = { ...metadata };
    
    // Try to extract info from filename if metadata is missing
    if (!enhanced.title || enhanced.title === path.basename(filename, path.extname(filename))) {
      const parsed = this.parseFilename(filename);
      if (parsed.title) enhanced.title = parsed.title;
      if (parsed.artist && enhanced.artist === 'Unknown Artist') {
        enhanced.artist = parsed.artist;
      }
      if (parsed.album && enhanced.album === 'Unknown Album') {
        enhanced.album = parsed.album;
      }
      if (parsed.trackNumber && !enhanced.trackNumber) {
        enhanced.trackNumber = parsed.trackNumber;
      }
    }

    return enhanced;
  }

  /**
   * Parse common filename patterns to extract metadata
   */
  parseFilename(filename) {
    const nameWithoutExt = path.basename(filename, path.extname(filename));
    
    // Common patterns:
    // "01 - Artist Name - Song Title"
    // "Artist Name - Song Title"
    // "01 Song Title"
    // "Artist Name - Album Name - 01 - Song Title"

    const patterns = [
      // "01 - Artist - Song"
      /^(\d+)\s*-\s*(.+?)\s*-\s*(.+)$/,
      // "Artist - Song"
      /^(.+?)\s*-\s*(.+)$/,
      // "01 Song"
      /^(\d+)\s+(.+)$/,
    ];

    for (const pattern of patterns) {
      const match = nameWithoutExt.match(pattern);
      if (match) {
        if (match.length === 4 && pattern.source.includes('Artist')) {
          return {
            trackNumber: parseInt(match[1]),
            artist: match[2].trim(),
            title: match[3].trim(),
          };
        } else if (match.length === 3 && pattern.source.includes('-')) {
          return {
            artist: match[1].trim(),
            title: match[2].trim(),
          };
        } else if (match.length === 3 && pattern.source.includes('\\d+')) {
          return {
            trackNumber: parseInt(match[1]),
            title: match[2].trim(),
          };
        }
      }
    }

    return { title: nameWithoutExt.trim() };
  }

  /**
   * Verify FFmpeg and ffprobe are available
   */
  async verifyDependencies() {
    return new Promise((resolve) => {
      const result = {
        ffmpeg: false,
        ffprobe: false,
      };

      // Check ffmpeg
      ffmpeg.getAvailableFormats((err) => {
        result.ffmpeg = !err;
        
        // Check ffprobe
        ffmpeg.ffprobe('', (err) => {
          result.ffprobe = !err || err.message.includes('Invalid data');
          resolve(result);
        });
      });
    });
  }
}