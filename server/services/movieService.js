// Movie Management Service for Jellyfin integration
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * @typedef {Object} MovieMetadata
 * @property {string} title - Movie title
 * @property {number} [year] - Release year
 * @property {string} [imdb_id] - IMDB ID
 * @property {number} [tmdb_id] - TMDB ID
 * @property {string} [resolution] - Video resolution (e.g., '1080p', '4K')
 * @property {string} [video_codec] - Video codec (e.g., 'H.264', 'H.265')
 * @property {string} [audio_codec] - Audio codec (e.g., 'AAC', 'DTS')
 * @property {number} [duration_seconds] - Duration in seconds
 * @property {number} [bitrate] - Bitrate in kbps
 * @property {string} [container_format] - Container format (e.g., 'mp4', 'mkv')
 */

/**
 * @typedef {Object} ProcessedMovie
 * @property {number} id - Database ID
 * @property {string} title - Movie title
 * @property {string} file_path - Final file path
 * @property {string} file_name - File name
 * @property {boolean} success - Processing success
 * @property {string} [error] - Error message if failed
 */

export class MovieService {
  constructor(moviesDir = './media/movies') {
    this.moviesDir = moviesDir;
  }

  /**
   * Initialize the service and create directories
   */
  async initialize() {
    await fs.mkdir(this.moviesDir, { recursive: true });
  }

  /**
   * Process and organize a movie file
   * @param {string} sourcePath - Source file path
   * @param {MovieMetadata} metadata - Movie metadata
   * @returns {Promise<ProcessedMovie>}
   */
  async processMovie(sourcePath, metadata) {
    try {
      // Validate source file
      const stats = await fs.stat(sourcePath);
      if (!stats.isFile()) {
        throw new Error('Source path is not a file');
      }

      // Clean and sanitize title
      const cleanTitle = this.sanitizeTitle(metadata.title);
      const year = metadata.year || '';
      
      // Create movie folder structure: movies/Movie Title (Year)/
      const movieFolderName = year ? `${cleanTitle} (${year})` : cleanTitle;
      const movieFolderPath = path.join(this.moviesDir, movieFolderName);
      await fs.mkdir(movieFolderPath, { recursive: true });

      // Get file extension and create destination file name
      const ext = path.extname(sourcePath);
      const fileName = this.createMovieFileName(cleanTitle, year, metadata.resolution, ext);
      const destinationPath = path.join(movieFolderPath, fileName);

      // Check if file already exists
      const moviesData = await this.loadMoviesData();
      const existingMovie = moviesData.movies.find(m => m.file_path === destinationPath);

      if (existingMovie) {
        // File already exists, return existing entry
        return {
          id: existingMovie.id,
          title: metadata.title,
          file_path: existingMovie.file_path,
          file_name: fileName,
          success: true,
          message: 'Movie already exists in database'
        };
      }

      // Move/copy file to destination
      await fs.copyFile(sourcePath, destinationPath);

      // Create new movie entry
      const newMovie = {
        id: Date.now(), // Simple ID generation
        title: metadata.title,
        year: metadata.year || null,
        imdb_id: metadata.imdb_id || null,
        tmdb_id: metadata.tmdb_id || null,
        file_path: destinationPath,
        file_size: stats.size,
        file_name: fileName,
        video_codec: metadata.video_codec || null,
        audio_codec: metadata.audio_codec || null,
        resolution: metadata.resolution || null,
        duration_seconds: metadata.duration_seconds || null,
        bitrate: metadata.bitrate || null,
        container_format: metadata.container_format || null,
        created_at: new Date().toISOString()
      };

      // Add to local data
      moviesData.movies.push(newMovie);
      moviesData.last_updated = new Date().toISOString();
      await this.saveMoviesData(moviesData);

      return {
        id: newMovie.id,
        title: metadata.title,
        file_path: destinationPath,
        file_name: fileName,
        success: true
      };

    } catch (error) {
      return {
        title: metadata.title,
        file_path: sourcePath,
        file_name: path.basename(sourcePath),
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get all movies
   */
  async getAllMovies() {
    try {
      const moviesData = await this.loadMoviesData();
      return moviesData.movies || [];
    } catch (error) {
      console.error('Error fetching movies:', error);
      return [];
    }
  }

  /**
   * Load movies data from file
   */
  async loadMoviesData() {
    try {
      const dataPath = path.join(this.moviesDir, 'movies.json');
      const data = await fs.readFile(dataPath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { movies: [], last_updated: new Date().toISOString() };
      }
      throw error;
    }
  }

  /**
   * Save movies data to file
   */
  async saveMoviesData(data) {
    const dataPath = path.join(this.moviesDir, 'movies.json');
    await fs.writeFile(dataPath, JSON.stringify(data, null, 2));
  }

  /**
   * Get movie by ID
   */
  async getMovieById(id) {
    try {
      const moviesData = await this.loadMoviesData();
      return moviesData.movies.find(m => m.id === id) || null;
    } catch (error) {
      console.error('Error fetching movie by ID:', error);
      return null;
    }
  }

  /**
   * Delete movie
   */
  async deleteMovie(id) {
    try {
      const moviesData = await this.loadMoviesData();
      const movieIndex = moviesData.movies.findIndex(m => m.id === id);
      
      if (movieIndex === -1) {
        return { success: false, error: 'Movie not found' };
      }

      const movie = moviesData.movies[movieIndex];

      // Delete file from filesystem
      if (await this.fileExists(movie.file_path)) {
        await fs.unlink(movie.file_path);
      }
      
      // Delete from local data
      moviesData.movies.splice(movieIndex, 1);
      moviesData.last_updated = new Date().toISOString();
      
      await this.saveMoviesData(moviesData);
      
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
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
   * Update movie metadata
   */
  async updateMovie(id, metadata) {
    const fields = [];
    const values = [];
    let paramCount = 1;

    // Build dynamic update query
    for (const [key, value] of Object.entries(metadata)) {
      if (value !== undefined) {
        fields.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    }

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    values.push(id); // Add ID as last parameter
    const query = `UPDATE movies SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`;

    try {
      const result = await this.db.query(query, values);
      return { success: true, movie: result.rows[0] };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Search movies by title
   */
  async searchMovies(query) {
    const result = await this.db.query(
      'SELECT * FROM movies WHERE title ILIKE $1 ORDER BY title',
      [`%${query}%`]
    );
    return result.rows;
  }

  /**
   * Sanitize title for folder names
   */
  sanitizeTitle(title) {
    return title
      .replace(/[<>:"|?*]/g, '') // Remove invalid characters
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim()
      .slice(0, 200); // Limit length
  }

  /**
   * Create movie file name following Jellyfin conventions
   */
  createMovieFileName(title, year, resolution, extension) {
    const parts = [];
    parts.push(this.sanitizeTitle(title));
    
    if (year) {
      parts.push(`(${year})`);
    }
    
    if (resolution) {
      parts.push(`-${resolution}`);
    }

    return parts.join(' ') + extension.toLowerCase();
  }

  /**
   * Extract metadata from video file (basic implementation)
   * In a real implementation, you might use ffprobe
   */
  async extractVideoMetadata(filePath) {
    // This is a placeholder - you would typically use ffprobe here
    const stats = await fs.stat(filePath);
    const ext = path.extname(filePath).toLowerCase();
    
    return {
      container_format: ext.slice(1), // Remove the dot
      file_size: stats.size,
      // Other metadata would come from ffprobe
    };
  }

  /**
   * Get Jellyfin-compatible folder structure
   */
  getJellyfinMovieStructure(movie) {
    const folderName = movie.year ? 
      `${movie.title} (${movie.year})` : 
      movie.title;
    
    return {
      folder_path: path.join(this.moviesDir, folderName),
      file_name: path.basename(movie.file_path),
      full_path: movie.file_path
    };
  }
}