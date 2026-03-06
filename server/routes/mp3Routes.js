// Simplified Express API routes for MP3 file upload and processing (file system only)
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import { MP3MetadataService } from '../services/mp3MetadataService.js';
import { MP3BatchUploadService } from '../services/mp3BatchUploadService.js';
import { FileSystemService } from '../services/fileSystemService.js';
import { DatabaseService } from '../services/databaseService.js';
import config, { validateConfig } from '../config/config.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads', 'temp');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${crypto.randomUUID()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /\.(mp3|m4a|flac|ogg|opus|wma|aac)$/i;
    cb(null, allowedTypes.test(file.originalname));
  },
});

// Services initialization
const metadataService = new MP3MetadataService();

// MP3 Upload and Processing Routes

/**
 * POST /api/mp3/upload
 * Upload multiple MP3 files and extract metadata
 */
router.post('/upload', upload.array('files', 50), async (req, res) => {
  try {
    const files = req.files;
    
    if (!files || files.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_FILES', message: 'No files uploaded' },
      });
    }

    const jobId = crypto.randomUUID();
    const results = [];

    // Process files sequentially to avoid overwhelming the system
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      try {
        // Extract metadata
        const metadata = await metadataService.extractMetadata(file.path);
        
        // Enhance metadata with filename parsing if needed
        const enhancedMetadata = await metadataService.enhanceMetadata(
          metadata,
          file.originalname
        );

        const scrapedFile = {
          id: crypto.randomUUID(),
          originalFilename: file.originalname,
          filePath: file.path,
          fileSize: file.size,
          fileHash: metadata.fileHash || '',
          metadata: enhancedMetadata,
          processingStatus: 'completed',
          scrapedAt: new Date().toISOString(),
        };

        results.push(scrapedFile);
      } catch (error) {
        const failedFile = {
          id: crypto.randomUUID(),
          originalFilename: file.originalname,
          filePath: file.path,
          fileSize: file.size,
          fileHash: '',
          metadata: {},
          processingStatus: 'failed',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          scrapedAt: new Date().toISOString(),
        };

        results.push(failedFile);
      }
    }

    res.json({
      success: true,
      data: {
        jobId,
        totalFiles: files.length,
        successfulFiles: results.filter(f => f.processingStatus === 'completed').length,
        failedFiles: results.filter(f => f.processingStatus === 'failed').length,
        files: results,
      },
    });

  } catch (error) {
    console.error('MP3 upload error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'UPLOAD_ERROR',
        message: 'Failed to process uploaded files',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});

/**
 * POST /api/mp3/process-and-organize
 * Process MP3 files and organize in file system (no Navidrome API needed)
 */
router.post('/process-and-organize', async (req, res) => {
  try {
    const { files, options = {} } = req.body;

    if (!files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_FILES', message: 'No files provided' },
      });
    }

    // Load configuration
    const config = validateConfig();

    // Initialize services
    const uploadService = new MP3BatchUploadService(
      '', // No database URL needed for file system only
      '', // No database key needed for file system only
      {
        fileSystemConfig: {
          music_folder: config.musicFolder,
          temp_folder: config.tempFolder,
          organize_by_artist: config.organizeByArtist,
          organize_by_album: config.organizeByAlbum,
        },
        organizeByArtist: options.organizeByArtist ?? config.organizeByArtist,
        organizeByAlbum: options.organizeByAlbum ?? config.organizeByAlbum,
        skipDuplicates: options.skipDuplicates ?? config.skipDuplicates,
        enhanceMetadata: options.enhanceMetadata ?? true,
      }
    );

    const results = [];

    // Process files using the upload service
    const batchResult = await uploadService.processBatch(files);

    // Map results to API format
    for (const result of batchResult.results) {
      results.push({
        fileId: result.fileId,
        originalFilename: result.originalFilename,
        status: result.status,
        filePath: result.filePath,
        relativePath: result.relativePath,
        songId: result.songId,
        error: result.error,
      });
    }

    res.json({
      success: true,
      data: {
        totalFiles: files.length,
        successfulFiles: batchResult.successfulFiles,
        duplicates: batchResult.duplicateFiles,
        failedFiles: batchResult.failedFiles,
        results,
        navidromeNote: 'Files have been organized in the music folder. Navidrome will automatically detect these files during its next scan.',
      },
    });

  } catch (error) {
    console.error('Process and organize error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'PROCESS_ERROR',
        message: 'Failed to process and organize files',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});



/**
 * GET /api/mp3/folder-status
 * Get status of music folder (for Navidrome monitoring)
 */
router.get('/folder-status', async (req, res) => {
  try {
    const config = validateConfig();
    const fileSystemService = new FileSystemService({
      musicFolder: config.musicFolder,
      tempFolder: config.tempFolder,
      organizeByArtist: config.organizeByArtist,
      organizeByAlbum: config.organizeByAlbum,
    });
    
    // Initialize file system
    await fileSystemService.initialize();
    
    // Get folder info
    const diskUsage = await fileSystemService.getDiskUsage();
    
    res.json({
      success: true,
      data: {
        musicFolder: config.musicFolder,
        musicFolderSize: diskUsage.musicFolderSize,
        organizationEnabled: {
          byArtist: config.organizeByArtist,
          byAlbum: config.organizeByAlbum,
        },
        note: 'Navidrome will automatically scan this folder for new files',
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'FOLDER_STATUS_ERROR',
        message: 'Failed to get folder status',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }
});


export default router;