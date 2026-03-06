// Core download service for managing yt-dlp and ffmpeg operations
import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { DownloadAttempt, SearchResult, DownloadedSong } from '../../types/database';

const execAsync = promisify(exec);

export interface DownloadOptions {
  quality?: 'best' | 'high' | 'medium' | 'low';
  format?: 'mp3' | 'flac' | 'm4a' | 'opus';
  audioOnly?: boolean;
  embedMetadata?: boolean;
  outputPath: string;
  tempPath?: string;
}

export interface SearchOptions {
  maxResults?: number;
  duration?: 'short' | 'medium' | 'long';
  uploadDate?: 'hour' | 'day' | 'week' | 'month' | 'year';
  sortBy?: 'relevance' | 'upload_date' | 'view_count';
}

export class DownloadService {
  private readonly config = {
    ytDlpPath: process.env.YT_DLP_PATH || 'yt-dlp',
    ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
    ffprobePath: process.env.FFPROBE_PATH || 'ffprobe',
    defaultQuality: 'best',
    defaultFormat: 'mp3',
    maxRetries: 3,
    retryDelay: 5000,
    concurrentDownloads: 3,
  };

  /**
   * Search for songs on YouTube
   */
  async searchYouTube(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
    try {
      const maxResults = options.maxResults || 10;
      const searchQuery = this.buildSearchQuery(query, options);
      
      const command = `${this.config.ytDlpPath} "ytsearch${maxResults}:${searchQuery}" --dump-json --no-warnings`;
      const { stdout } = await execAsync(command);
      
      const results = stdout.trim().split('\n').filter(line => line.length > 0);
      return results.map(line => this.parseYouTubeResult(JSON.parse(line)));
    } catch (error) {
      throw new Error(`YouTube search failed: ${error.message}`);
    }
  }

  /**
   * Download a song from YouTube
   */
  async downloadSong(
    youtubeUrl: string, 
    outputPath: string, 
    options: DownloadOptions
  ): Promise<DownloadedSong> {
    const tempPath = options.tempPath || path.join(outputPath, '.temp');
    await fs.mkdir(tempPath, { recursive: true });

    try {
      // Step 1: Download audio with yt-dlp
      const tempAudioPath = await this.downloadAudio(youtubeUrl, tempPath, options);
      
      // Step 2: Extract metadata
      const metadata = await this.extractMetadata(youtubeUrl);
      
      // Step 3: Process with ffmpeg (convert format, add metadata)
      const finalPath = await this.processAudio(tempAudioPath, outputPath, metadata, options);
      
      // Step 4: Get file info
      const fileStats = await fs.stat(finalPath);
      const fileHash = await this.calculateFileHash(finalPath);
      
      // Step 5: Clean up temp files
      await this.cleanupTempFiles(tempPath);

      return {
        id: crypto.randomUUID(),
        file_path: finalPath,
        file_name: path.basename(finalPath),
        file_size: fileStats.size,
        file_format: options.format || this.config.defaultFormat,
        title: metadata.title || 'Unknown Title',
        artist: metadata.artist || 'Unknown Artist',
        album: metadata.album,
        duration_seconds: metadata.duration,
        youtube_url: youtubeUrl,
        youtube_id: this.extractYouTubeId(youtubeUrl),
        download_date: new Date().toISOString(),
        download_quality: options.quality || this.config.defaultQuality,
        status: 'active',
        file_hash: fileHash,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    } catch (error) {
      await this.cleanupTempFiles(tempPath);
      throw new Error(`Download failed: ${error.message}`);
    }
  }

  /**
   * Download audio using yt-dlp
   */
  private async downloadAudio(
    youtubeUrl: string, 
    tempPath: string, 
    options: DownloadOptions
  ): Promise<string> {
    const quality = options.quality || this.config.defaultQuality;
    const format = options.format || this.config.defaultFormat;
    
    let formatString: string;
    if (options.audioOnly) {
      formatString = 'bestaudio/best';
    } else {
      formatString = quality === 'best' ? 'best' : 
                    quality === 'high' ? 'best[height<=720]' :
                    quality === 'medium' ? 'best[height<=480]' :
                    'worst';
    }

    const outputTemplate = path.join(tempPath, '%(title)s.%(ext)s');
    
    const command = [
      this.config.ytDlpPath,
      `"${youtubeUrl}"`,
      '-f', formatString,
      '-o', `"${outputTemplate}"`,
      '--write-info-json',
      '--no-warnings',
      '--no-playlist',
      '--extract-audio' // Extract audio only
    ].join(' ');

    await execAsync(command);
    
    // Find the downloaded file
    const files = await fs.readdir(tempPath);
    const audioFile = files.find(f => 
      ['.mp3', '.m4a', '.webm', '.opus', '.aac'].some(ext => f.endsWith(ext))
    );
    
    if (!audioFile) {
      throw new Error('No audio file found after download');
    }
    
    return path.join(tempPath, audioFile);
  }

  /**
   * Process audio with ffmpeg (convert format, add metadata)
   */
  private async processAudio(
    inputPath: string,
    outputPath: string,
    metadata: any,
    options: DownloadOptions
  ): Promise<string> {
    const format = options.format || this.config.defaultFormat;
    const outputFileName = this.sanitizeFileName(`${metadata.artist || 'Unknown'} - ${metadata.title || 'Unknown'}.${format}`);
    const outputFilePath = path.join(outputPath, outputFileName);

    await fs.mkdir(outputPath, { recursive: true });

    const ffmpegArgs = [
      '-i', `"${inputPath}"`,
      '-c:a', this.getAudioCodec(format),
      '-b:a', this.getAudioBitrate(format, options.quality),
    ];

    // Add metadata if requested
    if (options.embedMetadata) {
      ffmpegArgs.push(
        '-metadata', `title="${metadata.title || ''}"`,
        '-metadata', `artist="${metadata.artist || ''}"`,
        '-metadata', `album="${metadata.album || ''}"`,
        '-metadata', `date="${metadata.date || ''}"`,
        '-metadata', `genre="${metadata.genre || ''}"`
      );
    }

    ffmpegArgs.push('-y', `"${outputFilePath}"`);

    const command = `${this.config.ffmpegPath} ${ffmpegArgs.join(' ')}`;
    await execAsync(command);

    return outputFilePath;
  }

  /**
   * Extract metadata from YouTube video
   */
  private async extractMetadata(youtubeUrl: string): Promise<any> {
    try {
      const command = `${this.config.ytDlpPath} "${youtubeUrl}" --dump-json --no-warnings`;
      const { stdout } = await execAsync(command);
      const data = JSON.parse(stdout.trim());
      
      return {
        title: data.title,
        artist: data.channel || data.uploader,
        album: data.album,
        duration: data.duration,
        date: data.upload_date,
        genre: data.genre,
        description: data.description,
        thumbnail: data.thumbnail,
      };
    } catch (error) {
      console.warn('Failed to extract metadata:', error.message);
      return {};
    }
  }

  /**
   * Search for the best matching YouTube video for a song
   */
  async findBestMatch(trackName: string, artistName: string, albumName?: string, durationMs?: number): Promise<SearchResult | null> {
    const queries = [
      `${artistName} ${trackName}`,
      `${artistName} ${trackName} official`,
      `${artistName} ${trackName} audio`,
      `${artistName} ${trackName} lyrics`,
    ];

    if (albumName) {
      queries.push(`${artistName} ${albumName} ${trackName}`);
    }

    for (const query of queries) {
      try {
        const results = await this.searchYouTube(query, { maxResults: 5 });
        const bestMatch = this.selectBestMatch(results, trackName, artistName, durationMs);
        if (bestMatch && bestMatch.relevance_score >= 0.7) {
          return bestMatch;
        }
      } catch (error) {
        console.warn(`Search failed for query "${query}":`, error.message);
      }
    }

    return null;
  }

  /**
   * Select the best match from search results
   */
  private selectBestMatch(results: SearchResult[], trackName: string, artistName: string, durationMs?: number): SearchResult | null {
    return results.reduce((best, current) => {
      const score = this.calculateRelevanceScore(current, trackName, artistName, durationMs);
      const currentWithScore = { ...current, relevance_score: score };
      
      if (!best || score > best.relevance_score) {
        return currentWithScore;
      }
      return best;
    }, null as SearchResult | null);
  }

  /**
   * Calculate relevance score for a search result
   */
  private calculateRelevanceScore(result: SearchResult, trackName: string, artistName: string, durationMs?: number): number {
    let score = 0;
    
    // Title matching
    const titleScore = this.similarityScore(result.title, trackName);
    score += titleScore * 0.4;
    
    // Artist matching
    const artistScore = this.similarityScore(result.channel, artistName);
    score += artistScore * 0.3;
    
    // Duration matching (if available)
    if (durationMs && result.duration_seconds) {
      const expectedDuration = Math.round(durationMs / 1000);
      const durationDiff = Math.abs(expectedDuration - result.duration_seconds);
      const durationScore = Math.max(0, 1 - (durationDiff / expectedDuration));
      score += durationScore * 0.2;
    }
    
    // Channel credibility (official channels get bonus)
    if (result.channel.toLowerCase().includes('official') || 
        result.channel.toLowerCase().includes('vevo') ||
        result.channel.toLowerCase().includes('topic')) {
      score += 0.1;
    }
    
    return Math.min(1.0, score);
  }

  /**
   * Simple similarity score calculation
   */
  private similarityScore(text1: string, text2: string): number {
    const clean = (str: string) => str.toLowerCase().replace(/[^\w\s]/g, '');
    const clean1 = clean(text1);
    const clean2 = clean(text2);
    
    if (clean1 === clean2) return 1.0;
    if (clean1.includes(clean2) || clean2.includes(clean1)) return 0.9;
    
    const words1 = clean1.split(' ');
    const words2 = clean2.split(' ');
    const common = words1.filter(word => words2.includes(word));
    
    return common.length / Math.max(words1.length, words2.length);
  }

  /**
   * Calculate file hash for duplicate detection
   */
  private async calculateFileHash(filePath: string): Promise<string> {
    const hash = crypto.createHash('sha256');
    const stream = require('fs').createReadStream(filePath);
    
    return new Promise((resolve, reject) => {
      stream.on('data', (data: Buffer) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /**
   * Extract YouTube ID from URL
   */
  private extractYouTubeId(url: string): string {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
    return match ? match[1] : '';
  }

  /**
   * Build search query
   */
  private buildSearchQuery(baseQuery: string, options: SearchOptions): string {
    let query = baseQuery;
    
    if (options.duration) {
      query += ` ${options.duration}`;
    }
    
    if (options.uploadDate) {
      query += ` ${options.uploadDate}`;
    }
    
    return query;
  }

  /**
   * Parse YouTube search result
   */
  private parseYouTubeResult(data: any): SearchResult {
    return {
      youtube_id: data.id,
      title: data.title,
      channel: data.channel || data.uploader,
      duration_seconds: data.duration,
      view_count: data.view_count || 0,
      upload_date: data.upload_date,
      thumbnail_url: data.thumbnail,
      relevance_score: 0, // Will be calculated later
    };
  }

  /**
   * Get audio codec for format
   */
  private getAudioCodec(format: string): string {
    switch (format) {
      case 'mp3': return 'libmp3lame';
      case 'flac': return 'flac';
      case 'm4a': return 'aac';
      case 'opus': return 'libopus';
      default: return 'libmp3lame';
    }
  }

  /**
   * Get audio bitrate for format and quality
   */
  private getAudioBitrate(format: string, quality?: string): string {
    if (format === 'flac') return 'lossless';
    
    switch (quality) {
      case 'best': return '320k';
      case 'high': return '256k';
      case 'medium': return '192k';
      case 'low': return '128k';
      default: return '256k';
    }
  }

  /**
   * Sanitize file name
   */
  private sanitizeFileName(fileName: string): string {
    return fileName.replace(/[<>:"/\\|?*]/g, '_').replace(/\s+/g, ' ').trim();
  }

  /**
   * Clean up temporary files
   */
  private async cleanupTempFiles(tempPath: string): Promise<void> {
    try {
      await fs.rm(tempPath, { recursive: true, force: true });
    } catch (error) {
      console.warn('Failed to cleanup temp files:', error.message);
    }
  }

  /**
   * Verify yt-dlp and ffmpeg are available
   */
  async verifyDependencies(): Promise<{ ytDlp: boolean; ffmpeg: boolean; ffprobe: boolean }> {
    const results = {
      ytDlp: false,
      ffmpeg: false,
      ffprobe: false,
    };

    try {
      await execAsync(`${this.config.ytDlpPath} --version`);
      results.ytDlp = true;
    } catch (error) {
      console.error('yt-dlp not found:', error.message);
    }

    try {
      await execAsync(`${this.config.ffmpegPath} -version`);
      results.ffmpeg = true;
    } catch (error) {
      console.error('ffmpeg not found:', error.message);
    }

    try {
      await execAsync(`${this.config.ffprobePath} -version`);
      results.ffprobe = true;
    } catch (error) {
      console.error('ffprobe not found:', error.message);
    }

    return results;
  }
}