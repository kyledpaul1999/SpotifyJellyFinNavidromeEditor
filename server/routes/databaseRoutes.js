// ExpressJS routes for database operations (replacing Supabase)
import express from 'express';
import { DatabaseService } from '../services/databaseService.js';
import crypto from 'crypto';

const router = express.Router();

// Initialize database service
const dbService = new DatabaseService('./data');

// Initialize database on startup
let dbInitialized = false;
const initializeDatabase = async () => {
  if (!dbInitialized) {
    await dbService.initialize();
    dbInitialized = true;
  }
};

/**
 * GET /api/database/health
 * Health check for database
 */
router.get('/health', async (req, res) => {
  try {
    await initializeDatabase();
    const stats = await dbService.getStats();
    res.json({
      success: true,
      data: {
        healthy: true,
        message: 'Database connection healthy',
        stats
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: `Database health check failed: ${error.message}`
      }
    });
  }
});

/**
 * POST /api/database/csv-uploads
 * Create a new CSV upload record
 */
router.post('/csv-uploads', async (req, res) => {
  try {
    await initializeDatabase();
    const { filename, total_tracks, metadata } = req.body;
    
    if (!filename || total_tracks === undefined) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMETERS',
          message: 'filename and total_tracks are required'
        }
      });
    }

    const upload = await dbService.addUpload({
      id: crypto.randomUUID(),
      filename,
      total_tracks,
      status: 'pending',
      processed_tracks: 0,
      metadata: metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    res.json({
      success: true,
      data: upload
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CREATE_UPLOAD_ERROR',
        message: `Failed to create CSV upload: ${error.message}`
      }
    });
  }
});

/**
 * GET /api/database/csv-uploads
 * Get all CSV uploads
 */
router.get('/csv-uploads', async (req, res) => {
  try {
    await initializeDatabase();
    const uploads = await dbService.getUploads();
    
    res.json({
      success: true,
      data: uploads
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'GET_UPLOADS_ERROR',
        message: `Failed to get CSV uploads: ${error.message}`
      }
    });
  }
});

/**
 * GET /api/database/csv-uploads/:id
 * Get CSV upload by ID
 */
router.get('/csv-uploads/:id', async (req, res) => {
  try {
    await initializeDatabase();
    const { id } = req.params;
    
    const upload = await dbService.getUpload(id);
    
    if (!upload) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'UPLOAD_NOT_FOUND',
          message: 'CSV upload not found'
        }
      });
    }

    res.json({
      success: true,
      data: upload
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'GET_UPLOAD_ERROR',
        message: `Failed to get CSV upload: ${error.message}`
      }
    });
  }
});

/**
 * PATCH /api/database/csv-uploads/:id
 * Update CSV upload status
 */
router.patch('/csv-uploads/:id', async (req, res) => {
  try {
    await initializeDatabase();
    const { id } = req.params;
    const { status, processed_tracks, metadata } = req.body;
    
    const upload = await dbService.getUpload(id);
    
    if (!upload) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'UPLOAD_NOT_FOUND',
          message: 'CSV upload not found'
        }
      });
    }

    // Update the upload
    const updatedUpload = {
      ...upload,
      status: status || upload.status,
      processed_tracks: processed_tracks !== undefined ? processed_tracks : upload.processed_tracks,
      metadata: { ...upload.metadata, ...(metadata || {}) },
      updated_at: new Date().toISOString()
    };

    // Update in database
    const uploads = await dbService.getUploads();
    const index = uploads.findIndex(u => u.id === id);
    if (index >= 0) {
      uploads[index] = updatedUpload;
      await dbService.saveData();
    }

    res.json({
      success: true,
      data: updatedUpload
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'UPDATE_UPLOAD_ERROR',
        message: `Failed to update CSV upload: ${error.message}`
      }
    });
  }
});

/**
 * POST /api/database/csv-tracks
 * Create multiple CSV tracks
 */
router.post('/csv-tracks', async (req, res) => {
  try {
    await initializeDatabase();
    const { csv_upload_id, tracks } = req.body;
    
    if (!csv_upload_id || !tracks || !Array.isArray(tracks)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMETERS',
          message: 'csv_upload_id and tracks array are required'
        }
      });
    }

    const csvTracks = tracks.map((track, index) => ({
      id: crypto.randomUUID(),
      csv_upload_id,
      track_name: track.track_name,
      artist_name: track.artist_name,
      album_name: track.album_name,
      duration_ms: track.duration_ms,
      release_date: track.release_date,
      spotify_uri: track.spotify_uri,
      track_position: index,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }));

    // Store tracks in database (we'll extend the database service to handle tracks)
    const currentData = await dbService.getUploads();
    const upload = currentData.find(u => u.id === csv_upload_id);
    
    if (!upload) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'UPLOAD_NOT_FOUND',
          message: 'CSV upload not found'
        }
      });
    }

    // Add tracks to upload metadata
    if (!upload.tracks) {
      upload.tracks = [];
    }
    upload.tracks.push(...csvTracks);
    
    // Save updated data
    await dbService.saveData();

    res.json({
      success: true,
      data: csvTracks
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CREATE_TRACKS_ERROR',
        message: `Failed to create CSV tracks: ${error.message}`
      }
    });
  }
});

/**
 * GET /api/database/csv-tracks
 * Get CSV tracks by upload ID
 */
router.get('/csv-tracks', async (req, res) => {
  try {
    await initializeDatabase();
    const { csv_upload_id } = req.query;
    
    if (!csv_upload_id) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMETERS',
          message: 'csv_upload_id is required'
        }
      });
    }

    const uploads = await dbService.getUploads();
    const upload = uploads.find(u => u.id === csv_upload_id);
    
    if (!upload) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'UPLOAD_NOT_FOUND',
          message: 'CSV upload not found'
        }
      });
    }

    const tracks = upload.tracks || [];

    res.json({
      success: true,
      data: tracks
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'GET_TRACKS_ERROR',
        message: `Failed to get CSV tracks: ${error.message}`
      }
    });
  }
});

/**
 * POST /api/database/downloaded-songs
 * Create a downloaded song record
 */
router.post('/downloaded-songs', async (req, res) => {
  try {
    await initializeDatabase();
    const { title, artist, album, file_path, file_hash, duration_seconds, navidrome_id, metadata } = req.body;
    
    if (!title || !artist || !file_path) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PARAMETERS',
          message: 'title, artist, and file_path are required'
        }
      });
    }

    const song = await dbService.upsertSong({
      title,
      artist,
      album,
      filePath: file_path,
      fileHash: file_hash,
      duration: duration_seconds,
      navidromeId: navidrome_id,
      metadata: metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    res.json({
      success: true,
      data: song
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'CREATE_SONG_ERROR',
        message: `Failed to create downloaded song: ${error.message}`
      }
    });
  }
});

/**
 * GET /api/database/downloaded-songs
 * Search downloaded songs
 */
router.get('/downloaded-songs', async (req, res) => {
  try {
    await initializeDatabase();
    const { title, artist, album, file_hash, navidrome_id } = req.query;
    
    let songs = await dbService.getSongsByFilter({});
    
    // Filter by parameters if provided
    if (title) {
      songs = songs.filter(s => s.title.toLowerCase().includes(title.toLowerCase()));
    }
    if (artist) {
      songs = songs.filter(s => s.artist.toLowerCase().includes(artist.toLowerCase()));
    }
    if (album) {
      songs = songs.filter(s => s.album.toLowerCase().includes(album.toLowerCase()));
    }
    if (file_hash) {
      songs = songs.filter(s => s.fileHash === file_hash);
    }
    if (navidrome_id) {
      songs = songs.filter(s => s.navidromeId === navidrome_id);
    }

    res.json({
      success: true,
      data: songs
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SEARCH_SONGS_ERROR',
        message: `Failed to search downloaded songs: ${error.message}`
      }
    });
  }
});

/**
 * GET /api/database/downloaded-songs/:id
 * Get downloaded song by ID
 */
router.get('/downloaded-songs/:id', async (req, res) => {
  try {
    await initializeDatabase();
    const { id } = req.params;
    
    // Since we don't have a direct get by ID method, we'll search by title/artist
    // This is a simplified implementation - in a real system you'd have proper IDs
    const songs = await dbService.getSongsByFilter({});
    const song = songs.find(s => s.title === id || s.fileHash === id);
    
    if (!song) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SONG_NOT_FOUND',
          message: 'Downloaded song not found'
        }
      });
    }

    res.json({
      success: true,
      data: song
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'GET_SONG_ERROR',
        message: `Failed to get downloaded song: ${error.message}`
      }
    });
  }
});

/**
 * PATCH /api/database/downloaded-songs/:id
 * Update downloaded song
 */
router.patch('/downloaded-songs/:id', async (req, res) => {
  try {
    await initializeDatabase();
    const { id } = req.params;
    const updates = req.body;
    
    // Find the song by title/artist (simplified implementation)
    const songs = await dbService.getSongsByFilter({});
    const songIndex = songs.findIndex(s => s.title === id || s.fileHash === id);
    
    if (songIndex === -1) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SONG_NOT_FOUND',
          message: 'Downloaded song not found'
        }
      });
    }

    // Update the song
    const updatedSong = {
      ...songs[songIndex],
      ...updates,
      updated_at: new Date().toISOString()
    };

    // Save back to database
    const allSongs = await dbService.getSongsByFilter({});
    allSongs[songIndex] = updatedSong;
    
    // Update the data structure
    const currentData = await dbService.getUploads();
    currentData.songs = allSongs;
    await dbService.saveData();

    res.json({
      success: true,
      data: updatedSong
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'UPDATE_SONG_ERROR',
        message: `Failed to update downloaded song: ${error.message}`
      }
    });
  }
});

/**
 * GET /api/database/statistics
 * Get database statistics
 */
router.get('/statistics', async (req, res) => {
  try {
    await initializeDatabase();
    const stats = await dbService.getStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        code: 'STATISTICS_ERROR',
        message: `Failed to get statistics: ${error.message}`
      }
    });
  }
});

export default router;