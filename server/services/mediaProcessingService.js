// Media Processing Service for handling complex folder structures and multiple files
import * as fs from 'fs/promises';
import * as path from 'path';
import { MovieService } from './movieService.js';
import { TVShowService } from './tvShowService.js';

/**
 * @typedef {Object} ProcessedMediaFile
 * @property {string} file_path - Original file path
 * @property {string} new_path - New organized path
 * @property {string} type - 'movie', 'tv_episode', 'subtitle', 'extra'
 * @property {boolean} success - Processing success
 * @property {string} [error] - Error message if failed
 */

/**
 * @typedef {Object} MediaProcessingResult
 * @property {string} type - 'movie' or 'tv_show'
 * @property {string} title - Media title
 * @property {ProcessedMediaFile[]} files - Processed files
 * @property {number} total_files - Total files processed
 * @property {number} successful_files - Successfully processed files
 */

export class MediaProcessingService {
  constructor(mediaDir = './media') {
    this.mediaDir = mediaDir;
    this.movieService = new MovieService(path.join(mediaDir, 'movies'));
    this.tvShowService = new TVShowService(path.join(mediaDir, 'tvshows'));
  }

  /**
   * Initialize the service
   */
  async initialize() {
    await this.movieService.initialize();
    await this.tvShowService.initialize();
  }

  /**
   * Process a folder with media files (handles complex nested structures)
   * @param {string} folderPath - Path to the folder to process
   * @param {string} mediaType - 'movie' or 'tv_show'
   * @param {Object} metadata - Media metadata
   * @returns {Promise<MediaProcessingResult>}
   */
  async processMediaFolder(folderPath, mediaType, metadata) {
    try {
      const stats = await fs.stat(folderPath);
      if (!stats.isDirectory()) {
        throw new Error('Source path is not a directory');
      }

      // Scan folder recursively
      const allFiles = await this.scanFolderRecursively(folderPath);
      const mediaFiles = this.categorizeMediaFiles(allFiles);

      let results = [];

      if (mediaType === 'movie') {
        results = await this.processMovieFiles(mediaFiles, metadata);
      } else if (mediaType === 'tv_show') {
        results = await this.processTVShowFiles(mediaFiles, metadata);
      }

      const successfulFiles = results.filter(r => r.success).length;

      return {
        type: mediaType,
        title: metadata.title,
        files: results,
        total_files: results.length,
        successful_files: successfulFiles
      };

    } catch (error) {
      return {
        type: mediaType,
        title: metadata.title,
        files: [],
        total_files: 0,
        successful_files: 0,
        error: error.message
      };
    }
  }

  /**
   * Scan folder recursively and return all files
   */
  async scanFolderRecursively(folderPath) {
    const files = [];
    
    async function scanDir(currentPath) {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry.name);
        
        if (entry.isDirectory()) {
          // Recursively scan subdirectories
          await scanDir(fullPath);
        } else if (entry.isFile()) {
          files.push({
            path: fullPath,
            name: entry.name,
            relative_path: path.relative(folderPath, fullPath),
            size: (await fs.stat(fullPath)).size
          });
        }
      }
    }
    
    await scanDir(folderPath);
    return files;
  }

  /**
   * Categorize files into video, subtitle, extra, etc.
   */
  categorizeMediaFiles(files) {
    const categories = {
      video: [],
      subtitles: [],
      extras: [],
      trailers: [],
      unknown: []
    };

    for (const file of files) {
      const ext = path.extname(file.name).toLowerCase();
      const name = file.name.toLowerCase();

      // Video files
      if (['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.m4v', '.webm'].includes(ext)) {
        if (name.includes('trailer') || name.includes('preview')) {
          categories.trailers.push(file);
        } else if (name.includes('extra') || name.includes('bonus') || name.includes('featurette')) {
          categories.extras.push(file);
        } else {
          categories.video.push(file);
        }
      }
      // Subtitle files
      else if (['.srt', '.vtt', '.ass', '.ssa', '.sub'].includes(ext)) {
        categories.subtitles.push(file);
      }
      // Unknown files
      else {
        categories.unknown.push(file);
      }
    }

    return categories;
  }

  /**
   * Process movie files
   */
  async processMovieFiles(mediaFiles, metadata) {
    const results = [];
    
    // Process main video file (usually the largest)
    const mainVideo = this.selectMainVideoFile(mediaFiles.video);
    if (mainVideo) {
      const movieMetadata = {
        title: metadata.title,
        year: metadata.year,
        imdb_id: metadata.imdb_id,
        tmdb_id: metadata.tmdb_id,
        resolution: metadata.resolution,
        video_codec: metadata.video_codec,
        audio_codec: metadata.audio_codec,
        duration_seconds: metadata.duration_seconds,
        bitrate: metadata.bitrate,
        container_format: metadata.container_format
      };

      const result = await this.movieService.processMovie(mainVideo.path, movieMetadata);
      
      results.push({
        file_path: mainVideo.path,
        new_path: result.file_path,
        type: 'movie',
        success: result.success,
        error: result.error
      });

      // Process additional video files as extras if they exist
      const additionalVideos = mediaFiles.video.filter(v => v.path !== mainVideo.path);
      for (const extra of additionalVideos) {
        // For movies, additional videos go in the same folder as extras
        const extraResult = await this.processMovieExtra(extra, result.file_path);
        results.push(extraResult);
      }
    }

    // Process subtitles
    for (const subtitle of mediaFiles.subtitles) {
      const subtitleResult = await this.processSubtitle(subtitle, results[0]?.new_path);
      results.push(subtitleResult);
    }

    return results;
  }

  /**
   * Process TV show files
   */
  async processTVShowFiles(mediaFiles, metadata) {
    const results = [];
    
    // Group video files by season and episode
    const episodes = this.groupEpisodesBySeasonAndEpisode(mediaFiles.video);
    
    for (const [seasonKey, seasonEpisodes] of Object.entries(episodes)) {
      const seasonNumber = this.extractSeasonNumber(seasonKey);
      
      for (const episode of seasonEpisodes) {
        const episodeMetadata = {
          title: episode.title || `Episode ${episode.episode_number}`,
          season_number: seasonNumber,
          episode_number: episode.episode_number,
          air_date: episode.air_date,
          imdb_id: episode.imdb_id,
          tmdb_id: episode.tmdb_id,
          resolution: episode.resolution,
          video_codec: episode.video_codec,
          audio_codec: episode.audio_codec,
          duration_seconds: episode.duration_seconds,
          bitrate: episode.bitrate,
          container_format: episode.container_format
        };

        const episodeResults = await this.tvShowService.processTVShow(
          episode.file.path,
          { title: metadata.title, year: metadata.year, imdb_id: metadata.imdb_id, tmdb_id: metadata.tmdb_id },
          episodeMetadata,
          false // Single file, not folder
        );
        
        // Convert to our format
        for (const epResult of episodeResults) {
          results.push({
            file_path: episode.file.path,
            new_path: epResult.file_path,
            type: 'tv_episode',
            success: epResult.success,
            error: epResult.error
          });
        }
      }
    }

    // Process subtitles and match them to episodes
    for (const subtitle of mediaFiles.subtitles) {
      const matchedEpisode = this.findMatchingSubtitle(subtitle, mediaFiles.video);
      if (matchedEpisode) {
        const episodeResult = results.find(r => r.file_path === matchedEpisode.path);
        if (episodeResult) {
          const subtitleResult = await this.processSubtitle(subtitle, episodeResult.new_path);
          results.push(subtitleResult);
        }
      }
    }

    return results;
  }

  /**
   * Select the main video file (usually the largest or best quality)
   */
  selectMainVideoFile(videoFiles) {
    if (videoFiles.length === 0) return null;
    if (videoFiles.length === 1) return videoFiles[0];

    // Sort by file size (largest first) and pick the first one
    return videoFiles.sort((a, b) => b.size - a.size)[0];
  }

  /**
   * Group episodes by season and episode number
   */
  groupEpisodesBySeasonAndEpisode(videoFiles) {
    const episodes = {};

    for (const file of videoFiles) {
      const seasonEpisode = this.extractSeasonEpisodeInfo(file.name);
      if (seasonEpisode) {
        const key = `S${seasonEpisode.season}E${seasonEpisode.episode}`;
        if (!episodes[key]) {
          episodes[key] = [];
        }
        episodes[key].push({
          ...file,
          season_number: seasonEpisode.season,
          episode_number: seasonEpisode.episode,
          title: seasonEpisode.title || `Episode ${seasonEpisode.episode}`
        });
      }
    }

    return episodes;
  }

  /**
   * Extract season and episode information from filename
   */
  extractSeasonEpisodeInfo(fileName) {
    const name = fileName.toLowerCase();
    
    // Common patterns: S01E01, 1x01, Season 1 Episode 1, etc.
    const patterns = [
      /S(\d+)E(\d+)/i,                    // S01E01
      /(\d+)x(\d+)/i,                    // 1x01
      /Season\s+(\d+).*?Episode\s+(\d+)/i, // Season 1 Episode 1
      /(\d+)(\d{2})/i,                   // 101 (season 1, episode 01)
    ];

    for (const pattern of patterns) {
      const match = name.match(pattern);
      if (match) {
        return {
          season: parseInt(match[1]),
          episode: parseInt(match[2])
        };
      }
    }

    return null;
  }

  /**
   * Extract season number from season folder name
   */
  extractSeasonNumber(seasonFolder) {
    const match = seasonFolder.match(/Season\s+(\d+)/i) || seasonFolder.match(/(\d+)/);
    return match ? parseInt(match[1]) : 1;
  }

  /**
   * Process movie extra (bonus features, etc.)
   */
  async processMovieExtra(extraFile, mainMoviePath) {
    try {
      const movieDir = path.dirname(mainMoviePath);
      const extraName = `extras/${extraFile.name}`;
      const extraPath = path.join(movieDir, extraName);

      // Create extras directory
      await fs.mkdir(path.dirname(extraPath), { recursive: true });
      
      // Copy extra file
      await fs.copyFile(extraFile.path, extraPath);

      return {
        file_path: extraFile.path,
        new_path: extraPath,
        type: 'extra',
        success: true
      };
    } catch (error) {
      return {
        file_path: extraFile.path,
        new_path: null,
        type: 'extra',
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Process subtitle file
   */
  async processSubtitle(subtitleFile, mainVideoPath) {
    try {
      const videoDir = path.dirname(mainVideoPath);
      const videoName = path.basename(mainVideoPath, path.extname(mainVideoPath));
      const subtitleExt = path.extname(subtitleFile.path);
      const language = this.extractLanguageFromFilename(subtitleFile.name) || 'en';
      
      // Jellyfin naming convention: Movie Name (2020).en.srt
      const subtitleName = `${videoName}.${language}${subtitleExt}`;
      const subtitlePath = path.join(videoDir, subtitleName);

      // Copy subtitle file
      await fs.copyFile(subtitleFile.path, subtitlePath);

      return {
        file_path: subtitleFile.path,
        new_path: subtitlePath,
        type: 'subtitle',
        success: true
      };
    } catch (error) {
      return {
        file_path: subtitleFile.path,
        new_path: null,
        type: 'subtitle',
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Find matching subtitle for a video file
   */
  findMatchingSubtitle(subtitleFile, videoFiles) {
    // Simple matching based on filename similarity
    const subtitleName = path.basename(subtitleFile.path, path.extname(subtitleFile.path)).toLowerCase();
    
    for (const video of videoFiles) {
      const videoName = path.basename(video.path, path.extname(video.path)).toLowerCase();
      if (subtitleName.includes(videoName) || videoName.includes(subtitleName)) {
        return video;
      }
    }
    
    return null;
  }

  /**
   * Extract language from filename
   */
  extractLanguageFromFilename(fileName) {
    const name = fileName.toLowerCase();
    const languageCodes = {
      'en': 'English',
      'es': 'Spanish',
      'fr': 'French',
      'de': 'German',
      'it': 'Italian',
      'pt': 'Portuguese',
      'ru': 'Russian',
      'ja': 'Japanese',
      'ko': 'Korean',
      'zh': 'Chinese'
    };

    for (const [code, name] of Object.entries(languageCodes)) {
      if (name.includes(code) || name.includes(name.toLowerCase())) {
        return code;
      }
    }

    return 'en'; // Default to English
  }
}