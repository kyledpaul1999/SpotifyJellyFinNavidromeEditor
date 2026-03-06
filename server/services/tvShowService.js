// TV Show Management Service for Jellyfin integration
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * @typedef {Object} TVShowMetadata
 * @property {string} title - Show title
 * @property {number} [year] - First aired year
 * @property {string} [imdb_id] - IMDB ID
 * @property {number} [tmdb_id] - TMDB ID
 */

/**
 * @typedef {Object} EpisodeMetadata
 * @property {string} title - Episode title
 * @property {number} season_number - Season number
 * @property {number} episode_number - Episode number
 * @property {string} [air_date] - Air date (YYYY-MM-DD)
 * @property {string} [imdb_id] - IMDB ID
 * @property {number} [tmdb_id] - TMDB ID
 * @property {string} [resolution] - Video resolution
 * @property {string} [video_codec] - Video codec
 * @property {string} [audio_codec] - Audio codec
 * @property {number} [duration_seconds] - Duration in seconds
 * @property {number} [bitrate] - Bitrate in kbps
 * @property {string} [container_format] - Container format
 */

/**
 * @typedef {Object} ProcessedEpisode
 * @property {number} id - Database ID
 * @property {string} title - Episode title
 * @property {number} season_number - Season number
 * @property {number} episode_number - Episode number
 * @property {string} file_path - Final file path
 * @property {string} file_name - File name
 * @property {boolean} success - Processing success
 * @property {string} [error] - Error message if failed
 */

export class TVShowService {
  constructor(tvShowsDir = './media/tvshows') {
    this.tvShowsDir = tvShowsDir;
    this.nextShowId = 1;
    this.nextSeasonId = 1;
    this.nextEpisodeId = 1;
  }

  /**
   * Initialize the service and create directories
   */
  async initialize() {
    await fs.mkdir(this.tvShowsDir, { recursive: true });
  }

  /**
   * Process and organize a TV show with its episodes
   * @param {string} sourcePath - Source file path or folder
   * @param {TVShowMetadata} showMetadata - Show metadata
   * @param {EpisodeMetadata} episodeMetadata - Episode metadata
   * @param {boolean} isFolder - Whether sourcePath is a folder containing multiple episodes
   * @returns {Promise<ProcessedEpisode[]>}
   */
  async processTVShow(sourcePath, showMetadata, episodeMetadata, isFolder = false) {
    const results = [];

    try {
      // Get or create the TV show
      const show = await this.getOrCreateShow(showMetadata);

      if (isFolder) {
        // Process folder with multiple files
        results.push(...await this.processSeasonFolder(sourcePath, show, episodeMetadata));
      } else {
        // Process single episode file
        const result = await this.processEpisode(sourcePath, show, episodeMetadata);
        results.push(result);
      }

      // Update show statistics
      await this.updateShowStatistics(show.id);

      return results;

    } catch (error) {
      return [{
        title: episodeMetadata.title,
        season_number: episodeMetadata.season_number,
        episode_number: episodeMetadata.episode_number,
        file_path: sourcePath,
        file_name: path.basename(sourcePath),
        success: false,
        error: error.message
      }];
    }
  }

  /**
   * Get or create a TV show
   */
  async getOrCreateShow(metadata) {
    try {
      const data = await this.loadTVShowsData();
      
      // Try to find existing show by title and year
      const existingShow = data.shows.find(show => 
        show.title === metadata.title && 
        (show.year === (metadata.year || null) || !show.year)
      );

      if (existingShow) {
        return existingShow;
      }

      // Create new show
      const newShow = {
        id: this.nextShowId++,
        title: metadata.title,
        year: metadata.year || null,
        imdb_id: metadata.imdb_id || null,
        tmdb_id: metadata.tmdb_id || null,
        total_seasons: 0,
        total_episodes: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.shows.push(newShow);
      await this.saveTVShowsData(data);

      return newShow;
    } catch (error) {
      throw new Error(`Failed to get or create show: ${error.message}`);
    }
  }

  /**
   * Get or create a season
   */
  async getOrCreateSeason(showId, seasonNumber, year = null) {
    try {
      const data = await this.loadTVShowsData();
      const show = data.shows.find(s => s.id === showId);
      
      if (!show) {
        throw new Error('Show not found');
      }

      // Create season folder path
      const seasonFolderName = seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber.toString().padStart(2, '0')}`;
      const showFolderName = this.sanitizeTitle(show.title);
      const folderPath = path.join(this.tvShowsDir, showFolderName, seasonFolderName);
      await fs.mkdir(folderPath, { recursive: true });

      // Create season object
      const season = {
        id: this.nextSeasonId++,
        show_id: showId,
        season_number: seasonNumber,
        season_name: seasonFolderName,
        year: year,
        folder_path: folderPath,
        episode_count: 0,
        created_at: new Date().toISOString()
      };

      return season;
    } catch (error) {
      throw new Error(`Failed to get or create season: ${error.message}`);
    }
  }

  /**
   * Process a single episode file
   */
  async processEpisode(sourcePath, show, episodeMetadata) {
    try {
      const stats = await fs.stat(sourcePath);
      if (!stats.isFile()) {
        throw new Error('Source path is not a file');
      }

      // Get or create season
      const season = await this.getOrCreateSeason(show.id, episodeMetadata.season_number);

      // Create episode file name following Jellyfin conventions
      const ext = path.extname(sourcePath);
      const fileName = this.createEpisodeFileName(
        show.title,
        episodeMetadata.season_number,
        episodeMetadata.episode_number,
        episodeMetadata.title,
        episodeMetadata.resolution,
        ext
      );
      
      const destinationPath = path.join(season.folder_path, fileName);

      // Check if episode already exists
      if (await this.fileExists(destinationPath)) {
        return {
          id: `${show.id}-${episodeMetadata.season_number}-${episodeMetadata.episode_number}`,
          title: episodeMetadata.title,
          season_number: episodeMetadata.season_number,
          episode_number: episodeMetadata.episode_number,
          file_path: destinationPath,
          file_name: fileName,
          success: true,
          message: 'Episode already exists'
        };
      }

      // Copy file to destination
      await fs.copyFile(sourcePath, destinationPath);

      return {
        id: `${show.id}-${episodeMetadata.season_number}-${episodeMetadata.episode_number}`,
        title: episodeMetadata.title,
        season_number: episodeMetadata.season_number,
        episode_number: episodeMetadata.episode_number,
        file_path: destinationPath,
        file_name: fileName,
        success: true
      };

    } catch (error) {
      return {
        title: episodeMetadata.title,
        season_number: episodeMetadata.season_number,
        episode_number: episodeMetadata.episode_number,
        file_path: sourcePath,
        file_name: path.basename(sourcePath),
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Process a season folder with multiple episodes
   */
  async processSeasonFolder(folderPath, show, baseEpisodeMetadata) {
    const results = [];
    
    try {
      const files = await fs.readdir(folderPath);
      const videoFiles = files.filter(file => this.isVideoFile(file));

      // Sort files to process in order
      videoFiles.sort();

      for (let i = 0; i < videoFiles.length; i++) {
        const fileName = videoFiles[i];
        const filePath = path.join(folderPath, fileName);
        
        // Extract episode info from filename if possible
        const episodeInfo = this.extractEpisodeInfo(fileName, baseEpisodeMetadata);
        
        const result = await this.processEpisode(filePath, show, episodeInfo);
        results.push(result);
      }

      return results;

    } catch (error) {
      return [{
        title: baseEpisodeMetadata.title,
        season_number: baseEpisodeMetadata.season_number,
        episode_number: baseEpisodeMetadata.episode_number,
        file_path: folderPath,
        file_name: path.basename(folderPath),
        success: false,
        error: error.message
      }];
    }
  }

  /**
   * Extract episode information from filename
   */
  extractEpisodeInfo(fileName, baseMetadata) {
    // Common patterns: S01E01, 1x01, Season 1 Episode 1, etc.
    const patterns = [
      /S(\d+)E(\d+)/i,           // S01E01
      /(\d+)x(\d+)/i,           // 1x01
      /Season\s+(\d+).*?Episode\s+(\d+)/i, // Season 1 Episode 1
      /(\d+)(\d{2})/i,          // 101 (season 1, episode 01)
    ];

    let seasonNumber = baseMetadata.season_number;
    let episodeNumber = baseMetadata.episode_number;

    for (const pattern of patterns) {
      const match = fileName.match(pattern);
      if (match) {
        seasonNumber = parseInt(match[1]);
        episodeNumber = parseInt(match[2]);
        break;
      }
    }

    return {
      ...baseMetadata,
      season_number: seasonNumber,
      episode_number: episodeNumber,
      title: baseMetadata.title || `Episode ${episodeNumber}`
    };
  }

  /**
   * Create episode file name following Jellyfin conventions
   */
  createEpisodeFileName(showTitle, seasonNumber, episodeNumber, episodeTitle, resolution, extension) {
    const seasonPrefix = seasonNumber === 0 ? 'S00' : `S${seasonNumber.toString().padStart(2, '0')}`;
    const episodePrefix = `E${episodeNumber.toString().padStart(2, '0')}`;
    
    const parts = [`${showTitle} - ${seasonPrefix}${episodePrefix}`];
    
    if (episodeTitle) {
      parts.push(` - ${episodeTitle}`);
    }
    
    if (resolution) {
      parts.push(`-${resolution}`);
    }

    return parts.join('') + extension.toLowerCase();
  }

  /**
   * Get show folder name
   */
  getShowFolderName(showId) {
    // This method is no longer needed since we have the show object
    return null;
  }

  /**
   * Check if file exists
   */
  async fileExists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Update show statistics (total seasons and episodes)
   */
  async updateShowStatistics(showId) {
    try {
      // For local server implementation, we'll use file-based storage
      const showsData = await this.loadTVShowsData();
      const show = showsData.shows.find(s => s.id === showId);
      
      if (!show) return;

      // Count seasons and episodes from file system
      const showDir = path.join(this.tvShowsDir, this.sanitizeTitle(show.title));
      let seasonCount = 0;
      let episodeCount = 0;

      if (await this.directoryExists(showDir)) {
        const seasons = await fs.readdir(showDir);
        seasonCount = seasons.filter(s => s.startsWith('Season ')).length;

        for (const seasonDir of seasons) {
          if (seasonDir.startsWith('Season ')) {
            const seasonPath = path.join(showDir, seasonDir);
            const files = await fs.readdir(seasonPath);
            episodeCount += files.filter(f => this.isVideoFile(f)).length;
          }
        }
      }

      // Update show data
      show.total_seasons = seasonCount;
      show.total_episodes = episodeCount;
      show.updated_at = new Date().toISOString();

      await this.saveTVShowsData(showsData);
    } catch (error) {
      console.error('Error updating show statistics:', error);
    }
  }

  /**
   * Load TV shows data from file
   */
  async loadTVShowsData() {
    try {
      const dataPath = path.join(this.tvShowsDir, 'tvshows.json');
      const data = await fs.readFile(dataPath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { shows: [], last_updated: new Date().toISOString() };
      }
      throw error;
    }
  }

  /**
   * Save TV shows data to file
   */
  async saveTVShowsData(data) {
    const dataPath = path.join(this.tvShowsDir, 'tvshows.json');
    await fs.writeFile(dataPath, JSON.stringify(data, null, 2));
  }

  /**
   * Check if directory exists
   */
  async directoryExists(dirPath) {
    try {
      const stats = await fs.stat(dirPath);
      return stats.isDirectory();
    } catch {
      return false;
    }
  }

  /**
   * Get all TV shows
   */
  async getAllShows() {
    try {
      const data = await this.loadTVShowsData();
      return data.shows || [];
    } catch (error) {
      console.error('Error fetching TV shows:', error);
      return [];
    }
  }

  /**
   * Search TV shows by title
   */
  async searchShows(query) {
    try {
      const data = await this.loadTVShowsData();
      const shows = data.shows || [];
      return shows.filter(show => 
        show.title.toLowerCase().includes(query.toLowerCase())
      );
    } catch (error) {
      console.error('Error searching TV shows:', error);
      return [];
    }
  }

  /**
   * Get show with seasons and episodes
   */
  async getShowWithEpisodes(showId) {
    try {
      const data = await this.loadTVShowsData();
      const show = data.shows.find(s => s.id === showId);
      
      if (!show) {
        return null;
      }

      // Build seasons and episodes from file system
      const showDir = path.join(this.tvShowsDir, this.sanitizeTitle(show.title));
      const seasons = [];

      if (await this.directoryExists(showDir)) {
        const seasonDirs = await fs.readdir(showDir);
        
        for (const seasonDir of seasonDirs) {
          if (seasonDir.startsWith('Season ')) {
            const seasonNumber = parseInt(seasonDir.replace('Season ', '')) || 1;
            const seasonPath = path.join(showDir, seasonDir);
            const files = await fs.readdir(seasonPath);
            const videoFiles = files.filter(f => this.isVideoFile(f));

            const season = {
              id: seasonNumber,
              season_number: seasonNumber,
              season_name: seasonDir,
              episode_count: videoFiles.length,
              episodes: []
            };

            // Create episodes from video files
            for (let i = 0; i < videoFiles.length; i++) {
              const fileName = videoFiles[i];
              const episodeNumber = i + 1;
              const filePath = path.join(seasonPath, fileName);

              season.episodes.push({
                id: `${showId}-${seasonNumber}-${episodeNumber}`,
                episode_number: episodeNumber,
                title: `Episode ${episodeNumber}`,
                file_path: filePath,
                file_name: fileName,
                season_number: seasonNumber
              });
            }

            seasons.push(season);
          }
        }
      }

      show.seasons = seasons;
      return show;
    } catch (error) {
      console.error('Error fetching show with episodes:', error);
      return null;
    }
  }

  /**
   * Delete episode
   */
  async deleteEpisode(episodeId) {
    try {
      // Parse episode ID to get show and season info
      const parts = episodeId.split('-');
      if (parts.length < 3) {
        return { success: false, error: 'Invalid episode ID format' };
      }

      const showId = parseInt(parts[0]);
      const seasonNumber = parseInt(parts[1]);
      const episodeNumber = parseInt(parts[2]);

      // Get show data
      const data = await this.loadTVShowsData();
      const show = data.shows.find(s => s.id === showId);
      if (!show) {
        return { success: false, error: 'Show not found' };
      }

      // Find and delete the episode file
      const showDir = path.join(this.tvShowsDir, this.sanitizeTitle(show.title));
      const seasonDir = `Season ${seasonNumber.toString().padStart(2, '0')}`;
      const seasonPath = path.join(showDir, seasonDir);

      if (await this.directoryExists(seasonPath)) {
        const files = await fs.readdir(seasonPath);
        const videoFiles = files.filter(f => this.isVideoFile(f));
        
        if (episodeNumber <= videoFiles.length) {
          const fileToDelete = videoFiles[episodeNumber - 1];
          const filePath = path.join(seasonPath, fileToDelete);
          await fs.unlink(filePath);
          
          // Update show statistics
          await this.updateShowStatistics(showId);
          
          return { success: true };
        }
      }

      return { success: false, error: 'Episode file not found' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Check if file is a video file
   */
  isVideoFile(fileName) {
    const videoExtensions = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.m4v', '.webm'];
    const ext = path.extname(fileName).toLowerCase();
    return videoExtensions.includes(ext);
  }

  /**
   * Sanitize title for file system
   */
  sanitizeTitle(title) {
    return title
      .replace(/[<>:"|?*]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
  }
}