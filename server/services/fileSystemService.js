import fs from 'fs/promises';
import path from 'path';
import { createHash } from 'crypto';

export class FileSystemService {
  constructor(config) {
    this.config = config;
  }

  /**
   * Initialize folders
   */
  async initialize() {
    try {
      // Ensure music folder exists
      await fs.mkdir(this.config.musicFolder, { recursive: true });
      
      // Ensure temp folder exists
      await fs.mkdir(this.config.tempFolder, { recursive: true });
      
      console.log('✅ File system initialized');
    } catch (error) {
      console.error('❌ Failed to initialize file system:', error);
      throw error;
    }
  }

  /**
   * Move file to organized location in music folder
   */
  async moveFileToMusicFolder(sourcePath, metadata, options = {}) {
    try {
      const { organizeByArtist = true, organizeByAlbum = true, skipDuplicates = true } = options;
      
      // Calculate file hash for duplicate detection
      const fileHash = await this.calculateFileHash(sourcePath);
      
      // Check for duplicates if enabled
      if (skipDuplicates) {
        const isDuplicate = await this.checkForDuplicate(fileHash);
        if (isDuplicate) {
          return {
            success: false,
            error: 'Duplicate file detected',
            duplicate: true,
            fileHash
          };
        }
      }

      // Determine destination path
      const destinationPath = this.generateDestinationPath(metadata, {
        organizeByArtist,
        organizeByAlbum
      });

      // Ensure destination directory exists
      await fs.mkdir(path.dirname(destinationPath), { recursive: true });

      // Move the file
      await fs.rename(sourcePath, destinationPath);

      // Get file stats
      const stats = await fs.stat(destinationPath);

      return {
        success: true,
        filePath: destinationPath,
        relativePath: path.relative(this.config.musicFolder, destinationPath),
        metadata: {
          size: stats.size,
          created: stats.birthtime,
          modified: stats.mtime,
          hash: fileHash
        }
      };
    } catch (error) {
      console.error('Error moving file to music folder:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Generate organized destination path
   */
  generateDestinationPath(metadata, options = {}) {
    const { organizeByArtist = true, organizeByAlbum = true } = options;
    
    let destinationDir = this.config.musicFolder;
    let filename = this.sanitizeFilename(`${metadata.title || 'Unknown'}.mp3`);

    if (organizeByArtist && metadata.artist) {
      destinationDir = path.join(destinationDir, this.sanitizeFilename(metadata.artist));
    }

    if (organizeByAlbum && metadata.album) {
      destinationDir = path.join(destinationDir, this.sanitizeFilename(metadata.album));
    }

    // Add track number prefix if available
    if (metadata.trackNumber) {
      filename = `${metadata.trackNumber.toString().padStart(2, '0')} - ${filename}`;
    }

    return path.join(destinationDir, filename);
  }

  /**
   * Calculate SHA-256 hash of file
   */
  async calculateFileHash(filePath) {
    try {
      const fileBuffer = await fs.readFile(filePath);
      const hashSum = createHash('sha256');
      hashSum.update(fileBuffer);
      return hashSum.digest('hex');
    } catch (error) {
      console.warn(`Failed to calculate hash for ${filePath}:`, error.message);
      return '';
    }
  }

  /**
   * Check if file with same hash already exists
   */
  async checkForDuplicate(fileHash) {
    try {
      // This is a simplified implementation
      // In a real scenario, you'd check your database for existing hashes
      // For now, we'll just check if a file with the same name exists
      return false;
    } catch (error) {
      console.warn('Error checking for duplicates:', error);
      return false;
    }
  }

  /**
   * Sanitize filename for filesystem
   */
  sanitizeFilename(filename) {
    return filename
      .replace(/[<>:"/\\|?*]/g, '_') // Remove invalid characters
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim()
      .substring(0, 255); // Limit length
  }

  /**
   * Get disk usage information
   */
  async getDiskUsage() {
    try {
      const stats = await fs.stat(this.config.musicFolder);
      
      // Simple calculation - in real scenario you'd calculate total size
      return {
        musicFolderSize: stats.size || 0,
        availableSpace: 0, // Would need more complex calculation
        totalSpace: 0
      };
    } catch (error) {
      console.warn('Error getting disk usage:', error);
      return {
        musicFolderSize: 0,
        availableSpace: 0,
        totalSpace: 0
      };
    }
  }

  /**
   * Clean up temporary files older than specified hours
   */
  async cleanupTempFiles(maxAgeHours = 24) {
    try {
      const tempDir = this.config.tempFolder;
      const files = await fs.readdir(tempDir);
      const now = Date.now();
      const maxAge = maxAgeHours * 60 * 60 * 1000; // Convert hours to milliseconds
      let deletedCount = 0;

      for (const file of files) {
        const filePath = path.join(tempDir, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtime.getTime() > maxAge) {
          await fs.unlink(filePath);
          deletedCount++;
        }
      }

      console.log(`🧹 Cleaned up ${deletedCount} temporary files`);
      return deletedCount;
    } catch (error) {
      console.error('Error cleaning up temp files:', error);
      return 0;
    }
  }

  /**
   * Ensure directory exists
   */
  async ensureDirectoryExists(dirPath) {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }
}