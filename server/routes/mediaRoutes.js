// Media API Routes for Movies and TV Shows
import express from 'express';
import multer from 'multer';
import path from 'path';
import { MediaProcessingService } from '../services/mediaProcessingService.js';
import { MovieService } from '../services/movieService.js';
import { TVShowService } from '../services/tvShowService.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './uploads/media/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 * 1024 }, // 50GB limit for large video files
  fileFilter: function (req, file, cb) {
    // Accept video files and common subtitle formats
    const allowedExtensions = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.m4v', '.webm', '.srt', '.vtt', '.ass', '.ssa', '.sub'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only video and subtitle files are allowed'), false);
    }
  }
});

// Initialize services
const mediaProcessingService = new MediaProcessingService();
const movieService = new MovieService();
const tvShowService = new TVShowService();

// Initialize services on startup
Promise.all([
  mediaProcessingService.initialize(),
  movieService.initialize(),
  tvShowService.initialize()
]).catch(err => console.error('Failed to initialize media services:', err));

/**
 * POST /api/media/upload
 * Upload and process media files
 * Body: multipart/form-data with files and metadata
 */
router.post('/upload', upload.array('files'), async (req, res) => {
  try {
    const { mediaType, title, year, imdb_id, tmdb_id } = req.body;
    
    if (!mediaType || !title) {
      return res.status(400).json({ 
        success: false, 
        error: { code: 'MISSING_METADATA', message: 'Media type and title are required' } 
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: { code: 'NO_FILES', message: 'No files uploaded' } 
      });
    }

    const metadata = {
      title,
      year: year ? parseInt(year) : null,
      imdb_id,
      tmdb_id: tmdb_id ? parseInt(tmdb_id) : null
    };

    const results = [];

    // Process each uploaded file
    for (const file of req.files) {
      try {
        let result;
        
        if (mediaType === 'movie') {
          result = await movieService.processMovie(file.path, metadata);
        } else if (mediaType === 'tv_show') {
          // For TV shows, we need season and episode info
          const { season_number, episode_number, episode_title } = req.body;
          
          if (!season_number || !episode_number) {
            results.push({
              file: file.originalname,
              success: false,
              error: 'Season number and episode number are required for TV shows'
            });
            continue;
          }

          const episodeMetadata = {
            title: episode_title || `Episode ${episode_number}`,
            season_number: parseInt(season_number),
            episode_number: parseInt(episode_number),
            ...metadata
          };

          const episodeResults = await tvShowService.processTVShow(
            file.path,
            metadata,
            episodeMetadata,
            false
          );
          
          result = episodeResults[0]; // Get first (and only) result
        } else {
          results.push({
            file: file.originalname,
            success: false,
            error: 'Invalid media type. Must be "movie" or "tv_show"'
          });
          continue;
        }

        results.push({
          file: file.originalname,
          success: result.success,
          title: result.title,
          file_path: result.file_path,
          error: result.error
        });

      } catch (fileError) {
        results.push({
          file: file.originalname,
          success: false,
          error: fileError.message
        });
      }
    }

    res.json({
      success: true,
      data: {
        total_files: req.files.length,
        processed_files: results.length,
        successful_files: results.filter(r => r.success).length,
        results: results
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'UPLOAD_PROCESS_ERROR', message: error.message }
    });
  }
});

/**
 * POST /api/media/process-folder
 * Process a folder containing media files
 * Body: { folderPath, mediaType, metadata }
 */
router.post('/process-folder', async (req, res) => {
  try {
    const { folderPath, mediaType, metadata } = req.body;
    
    if (!folderPath || !mediaType || !metadata?.title) {
      return res.status(400).json({ 
        success: false, 
        error: { code: 'MISSING_PARAMETERS', message: 'Folder path, media type, and title are required' } 
      });
    }

    const result = await mediaProcessingService.processMediaFolder(folderPath, mediaType, metadata);
    
    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'FOLDER_PROCESS_ERROR', message: error.message }
    });
  }
});

/**
 * GET /api/media/movies
 * Get all movies
 */
router.get('/movies', async (req, res) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    
    let movies;
    if (search) {
      movies = await movieService.searchMovies(search);
    } else {
      movies = await movieService.getAllMovies();
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedMovies = movies.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        movies: paginatedMovies,
        total: movies.length,
        page: parseInt(page),
        total_pages: Math.ceil(movies.length / limit)
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'MOVIES_FETCH_ERROR', message: error.message }
    });
  }
});

/**
 * GET /api/media/movies/:id
 * Get movie by ID
 */
router.get('/movies/:id', async (req, res) => {
  try {
    const movie = await movieService.getMovieById(parseInt(req.params.id));
    
    if (!movie) {
      return res.status(404).json({
        success: false,
        error: { code: 'MOVIE_NOT_FOUND', message: 'Movie not found' }
      });
    }

    res.json({
      success: true,
      data: { movie }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'MOVIE_FETCH_ERROR', message: error.message }
    });
  }
});

/**
 * DELETE /api/media/movies/:id
 * Delete a movie
 */
router.delete('/movies/:id', async (req, res) => {
  try {
    const result = await movieService.deleteMovie(parseInt(req.params.id));
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'DELETE_FAILED', message: result.error }
      });
    }

    res.json({
      success: true,
      message: 'Movie deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'DELETE_ERROR', message: error.message }
    });
  }
});

/**
 * GET /api/media/tv-shows
 * Get all TV shows
 */
router.get('/tv-shows', async (req, res) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    
    let shows;
    if (search) {
      shows = await tvShowService.searchShows(search);
    } else {
      shows = await tvShowService.getAllShows();
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedShows = shows.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        shows: paginatedShows,
        total: shows.length,
        page: parseInt(page),
        total_pages: Math.ceil(shows.length / limit)
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'TV_SHOWS_FETCH_ERROR', message: error.message }
    });
  }
});

/**
 * GET /api/media/tv-shows/:id
 * Get TV show with episodes
 */
router.get('/tv-shows/:id', async (req, res) => {
  try {
    const show = await tvShowService.getShowWithEpisodes(parseInt(req.params.id));
    
    if (!show) {
      return res.status(404).json({
        success: false,
        error: { code: 'TV_SHOW_NOT_FOUND', message: 'TV show not found' }
      });
    }

    res.json({
      success: true,
      data: { show }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'TV_SHOW_FETCH_ERROR', message: error.message }
    });
  }
});

/**
 * DELETE /api/media/tv-shows/episodes/:id
 * Delete a TV episode
 */
router.delete('/tv-shows/episodes/:id', async (req, res) => {
  try {
    const result = await tvShowService.deleteEpisode(parseInt(req.params.id));
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'DELETE_FAILED', message: result.error }
      });
    }

    res.json({
      success: true,
      message: 'Episode deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'DELETE_ERROR', message: error.message }
    });
  }
});

/**
 * GET /api/media/jellyfin-structure
 * Get Jellyfin-compatible folder structure
 */
router.get('/jellyfin-structure', async (req, res) => {
  try {
    const movies = await movieService.getAllMovies();
    const shows = await tvShowService.getAllShows();

    // Group by first letter for better organization
    const movieStructure = {};
    movies.forEach(movie => {
      const firstLetter = movie.title.charAt(0).toUpperCase();
      if (!movieStructure[firstLetter]) {
        movieStructure[firstLetter] = [];
      }
      movieStructure[firstLetter].push({
        title: movie.title,
        year: movie.year,
        folder: movieService.getJellyfinMovieStructure(movie).folder_path,
        file_path: movie.file_path
      });
    });

    const tvStructure = {};
    for (const show of shows) {
      const showWithEpisodes = await tvShowService.getShowWithEpisodes(show.id);
      tvStructure[show.title] = {
        folder_path: path.join('./media/tvshows', show.title),
        seasons: showWithEpisodes.seasons.map(season => ({
          season_number: season.season_number,
          folder_path: season.folder_path,
          episode_count: season.episodes.length
        }))
      };
    }

    res.json({
      success: true,
      data: {
        movies: movieStructure,
        tv_shows: tvStructure,
        total_movies: movies.length,
        total_tv_shows: shows.length
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'STRUCTURE_FETCH_ERROR', message: error.message }
    });
  }
});

export default router;