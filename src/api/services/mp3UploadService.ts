// Frontend service for MP3 upload operations (communicates with backend API)

export interface ScrapedMP3File {
  id: string;
  originalFilename: string;
  filePath: string;
  fileSize: number;
  fileHash: string;
  metadata: any;
  processingStatus: 'pending' | 'completed' | 'failed';
  errorMessage?: string;
  scrapedAt: string;
}

export interface BatchUploadProgress {
  jobId: string;
  totalFiles: number;
  processedFiles: number;
  successfulFiles: number;
  failedFiles: number;
  currentFile?: string;
  currentStatus?: 'extracting_metadata' | 'moving_file' | 'organizing_file';
  overallProgress: number;
  estimatedTimeRemaining?: string;
  startedAt: string;
  estimatedCompletionAt?: string;
}

export interface BatchUploadResult {
  jobId: string;
  totalFiles: number;
  successfulFiles: number;
  failedFiles: number;
  duplicateFiles: number;
  results: Array<{
    fileId: string;
    originalFilename: string;
    status: 'success' | 'failed' | 'duplicate';
    filePath?: string;
    relativePath?: string;
    error?: string;
    metadata?: any;
  }>;
  startedAt: string;
  completedAt: string;
  processingTime: number;
}

export interface UploadSettings {
  organizeByArtist: boolean;
  organizeByAlbum: boolean;
  enhanceMetadata: boolean;
  skipDuplicates: boolean;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

class MP3UploadService {
  private apiUrl: string;

  constructor() {
    this.apiUrl = API_BASE_URL;
  }

  /**
   * Upload MP3 files to server
   */
  async uploadFiles(files: File[]): Promise<{
    success: boolean;
    data?: {
      jobId: string;
      totalFiles: number;
      successfulFiles: number;
      failedFiles: number;
      files: ScrapedMP3File[];
    };
    error?: { code: string; message: string; details?: string };
  }> {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });

    try {
      const response = await fetch(`${this.apiUrl}/mp3/upload`, {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error?.message || 'Upload failed');
      }

      return result;
    } catch (error) {
      console.error('Upload error:', error);
      return {
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: error instanceof Error ? error.message : 'Upload failed',
        },
      };
    }
  }

  /**
   * Process and organize uploaded files
   */
  async processAndOrganize(
    files: ScrapedMP3File[],
    settings: UploadSettings
  ): Promise<{
    success: boolean;
    data?: BatchUploadResult;
    error?: { code: string; message: string; details?: string };
  }> {
    try {
      const response = await fetch(`${this.apiUrl}/mp3/process-and-organize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          files,
          options: {
            organizeByArtist: settings.organizeByArtist,
            organizeByAlbum: settings.organizeByAlbum,
            skipDuplicates: settings.skipDuplicates,
            enhanceMetadata: settings.enhanceMetadata,
          },
        }),
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error?.message || 'Processing failed');
      }

      return result;
    } catch (error) {
      console.error('Processing error:', error);
      return {
        success: false,
        error: {
          code: 'PROCESS_ERROR',
          message: error instanceof Error ? error.message : 'Processing failed',
        },
      };
    }
  }

  /**
   * Get folder status
   */
  async getFolderStatus(): Promise<{
    success: boolean;
    data?: {
      musicFolder: string;
      musicFolderSize: number;
      organizationEnabled: {
        byArtist: boolean;
        byAlbum: boolean;
      };
      note: string;
    };
    error?: { code: string; message: string; details?: string };
  }> {
    try {
      const response = await fetch(`${this.apiUrl}/mp3/folder-status`);
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error?.message || 'Failed to get folder status');
      }

      return result;
    } catch (error) {
      console.error('Folder status error:', error);
      return {
        success: false,
        error: {
          code: 'FOLDER_STATUS_ERROR',
          message: error instanceof Error ? error.message : 'Failed to get folder status',
        },
      };
    }
  }


  /**
   * Check server health
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.apiUrl}/health`);
      return response.ok;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }
}

export const mp3UploadService = new MP3UploadService();
export default mp3UploadService;