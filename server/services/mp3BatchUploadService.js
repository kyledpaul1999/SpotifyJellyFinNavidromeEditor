import { MP3MetadataService } from './mp3MetadataService.js';
import { FileSystemService } from './fileSystemService.js';
import crypto from 'crypto';

export class MP3BatchUploadService {
  constructor(supabaseUrl, supabaseKey, options = {}) {
    this.supabaseUrl = supabaseUrl;
    this.supabaseKey = supabaseKey;
    this.options = options;
    this.metadataService = new MP3MetadataService();
    this.fileSystemService = new FileSystemService(options.fileSystemConfig || {
      musicFolder: './music',
      tempFolder: './uploads/temp',
      organizeByArtist: true,
      organizeByAlbum: true
    });
  }

  /**
   * Process a batch of MP3 files
   */
  async processBatch(files, batchName = 'MP3 Batch Upload') {
    const jobId = crypto.randomUUID();
    const startedAt = new Date().toISOString();
    const results = [];
    
    let successfulFiles = 0;
    let failedFiles = 0;
    let duplicateFiles = 0;

    console.log(`🎵 Starting batch processing: ${batchName} (${files.length} files)`);

    // Initialize file system
    await this.fileSystemService.initialize();

    // Process each file
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileId = crypto.randomUUID();

      try {
        console.log(`📁 Processing file ${i + 1}/${files.length}: ${file.originalFilename}`);

        // Extract metadata if not already done
        let metadata = file.metadata;
        if (!metadata || Object.keys(metadata).length === 0) {
          metadata = await this.metadataService.extractMetadata(file.filePath);
          metadata = await this.metadataService.enhanceMetadata(metadata, file.originalFilename);
        }

        // Move file to organized location
        const moveResult = await this.fileSystemService.moveFileToMusicFolder(
          file.filePath,
          metadata,
          {
            organizeByArtist: this.options.organizeByArtist ?? true,
            organizeByAlbum: this.options.organizeByAlbum ?? true,
            skipDuplicates: this.options.skipDuplicates ?? true
          }
        );

        if (moveResult.success) {
          successfulFiles++;
          results.push({
            fileId,
            originalFilename: file.originalFilename,
            status: 'success',
            filePath: moveResult.filePath,
            relativePath: moveResult.relativePath,
            metadata: moveResult.metadata
          });
          console.log(`✅ Successfully organized: ${file.originalFilename} -> ${moveResult.relativePath}`);
        } else if (moveResult.duplicate) {
          duplicateFiles++;
          results.push({
            fileId,
            originalFilename: file.originalFilename,
            status: 'duplicate',
            error: moveResult.error
          });
          console.log(`⚠️  Duplicate detected: ${file.originalFilename}`);
        } else {
          failedFiles++;
          results.push({
            fileId,
            originalFilename: file.originalFilename,
            status: 'failed',
            error: moveResult.error
          });
          console.log(`❌ Failed to organize: ${file.originalFilename} - ${moveResult.error}`);
        }

      } catch (error) {
        failedFiles++;
        results.push({
          fileId,
          originalFilename: file.originalFilename,
          status: 'failed',
          error: error.message
        });
        console.log(`❌ Error processing ${file.originalFilename}: ${error.message}`);
      }
    }

    const completedAt = new Date().toISOString();
    const processingTime = new Date(completedAt) - new Date(startedAt);

    console.log(`🎉 Batch processing completed:`);
    console.log(`   ✅ Successful: ${successfulFiles}`);
    console.log(`   ⚠️  Duplicates: ${duplicateFiles}`);
    console.log(`   ❌ Failed: ${failedFiles}`);
    console.log(`   ⏱️  Time: ${Math.round(processingTime / 1000)}s`);

    return {
      jobId,
      totalFiles: files.length,
      successfulFiles,
      failedFiles,
      duplicateFiles,
      results,
      startedAt,
      completedAt,
      processingTime
    };
  }

  /**
   * Get batch processing status
   */
  async getBatchStatus(jobId) {
    // In a real implementation, you'd query the database
    // For now, return a simple status
    return {
      jobId,
      status: 'completed',
      progress: 100,
      message: 'Batch processing completed'
    };
  }
}