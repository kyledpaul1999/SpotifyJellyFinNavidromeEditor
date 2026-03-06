import express from 'express';
import { DownloaderService } from '../services/downloaderService.js';
import { DatabaseService } from '../services/databaseService.js';
import { M3UPlaylistService } from '../services/m3uPlaylistService.js';
import Papa from 'papaparse';

const router = express.Router();

/**
 * POST /api/csv/process
 * Body: { 
 *   tracks: Array<{ track_name, artist_name, album_name }>, 
 *   generateM3U?: boolean, 
 *   playlistName?: string,
 *   allTracks?: Array<{ track_name, artist_name, album_name, duration_ms }> // Complete playlist for M3U
 * }
 */
router.post('/process', async (req, res) => {
  try {
    const { tracks, generateM3U = false, playlistName = 'Downloaded Playlist', allTracks } = req.body;
    if (!Array.isArray(tracks) || tracks.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'NO_TRACKS', message: 'No tracks provided' } });
    }

    const downloader = new DownloaderService();
    await downloader.initialize();

    const depsOk = await downloader.ensureDependencies();
    if (!depsOk) {
      return res.status(400).json({ success: false, error: { code: 'DEPENDENCIES_MISSING', message: 'FFmpeg/ffprobe not available' } });
    }

    const results = [];
    const downloadedSongs = [];
    const allProcessedSongs = []; // For complete M3U playlist
    
    for (const track of tracks) {
      try {
        const r = await downloader.searchAndDownload(track);
        results.push({
          track: { title: track.track_name, artist: track.artist_name },
          status: r.status,
          song: r.song,
        });
        
        // Collect successfully downloaded songs
        if (r.status === 'downloaded' && r.song) {
          downloadedSongs.push({
            artist: r.song.artist || track.artist_name,
            title: r.song.title || track.track_name,
            album: r.song.album || track.album_name,
            filePath: r.song.filePath,
            duration: r.song.duration || 0,
          });
        }
      } catch (err) {
        results.push({
          track: { title: track.track_name, artist: track.artist_name },
          status: 'failed',
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    // Generate M3U playlist if requested
    let m3uPath = null;
    if (generateM3U) {
      try {
        const m3uService = new M3UPlaylistService();
        await m3uService.initialize();
        
        // Build complete playlist with all tracks (both existing and downloaded)
        const completePlaylistTracks = [];
        
        if (allTracks && allTracks.length > 0) {
          // Use the complete playlist data if provided
          for (const track of allTracks) {
            // Check if this track was downloaded
            const downloadedTrack = downloadedSongs.find(song => 
              song.artist === track.artist_name && 
              song.title === track.track_name
            );
            
            if (downloadedTrack) {
              // Use the downloaded file path
              completePlaylistTracks.push({
                artist: downloadedTrack.artist,
                title: downloadedTrack.title,
                album: downloadedTrack.album,
                filePath: downloadedTrack.filePath,
                duration: downloadedTrack.duration,
              });
            } else {
              // For existing tracks, we'll need to find their file paths
              // For now, we'll add them with a placeholder path that can be resolved later
              completePlaylistTracks.push({
                artist: track.artist_name,
                title: track.track_name,
                album: track.album_name,
                filePath: `music/${track.artist_name}/${track.album_name}/${track.track_name}.mp3`,
                duration: Math.floor((track.duration_ms || 0) / 1000),
              });
            }
          }
        } else {
          // Fallback: only include downloaded songs if no complete playlist provided
          completePlaylistTracks.push(...downloadedSongs);
        }
        
        if (completePlaylistTracks.length > 0) {
          m3uPath = await m3uService.createPlaylistFromDownloadedSongs(
            playlistName,
            completePlaylistTracks
          );
        }
      } catch (m3uError) {
        console.error('M3U generation failed:', m3uError);
        // Don't fail the entire request if M3U generation fails
      }
    }

    res.json({ 
      success: true, 
      data: { 
        total: tracks.length, 
        results,
        downloadedCount: downloadedSongs.length,
        m3uPath: m3uPath
      } 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: 'CSV_PROCESS_ERROR', message: error.message } });
  }
});

/**
 * GET /api/csv/export
 * Query params: ?format=spotify|original&artist=filter&album=filter&title=filter
 */
router.get('/export', async (req, res) => {
  try {
    const { format = 'spotify', artist, album, title } = req.query;
    const db = new DatabaseService();
    await db.initialize();

    // Get songs based on filter criteria
    const filter = {};
    if (artist) filter.artist = artist;
    if (album) filter.album = album;
    if (title) filter.title = title;

    const songs = await db.getSongsByFilter(filter);

    if (songs.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: { code: 'NO_SONGS', message: 'No songs found for export' } 
      });
    }

    let csvData;
    let filename;

    if (format === 'original') {
      // Export in original Spotify format
      csvData = songs.map(song => ({
        'Spotify URI': '', // Empty since these are local files
        'Track Name': song.title,
        'Artist Name(s)': song.artist,
        'Album Name': song.album,
        'Duration (ms)': song.duration || 0,
        'Release Date': '', // Not available for local files
      }));
      filename = `exported_playlist_${new Date().toISOString().split('T')[0]}.csv`;
    } else {
      // Export in simple format (default)
      csvData = songs.map(song => ({
        'Track Name': song.title,
        'Artist': song.artist,
        'Album': song.album,
        'Duration (seconds)': song.duration ? Math.floor(song.duration / 1000) : 0,
        'File Path': song.filePath,
        'Added Date': song.addedAt,
      }));
      filename = `music_library_${new Date().toISOString().split('T')[0]}.csv`;
    }

    const csv = Papa.unparse(csvData);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);

  } catch (error) {
    console.error('CSV export error:', error);
    res.status(500).json({ 
      success: false, 
      error: { code: 'EXPORT_ERROR', message: error.message } 
    });
  }
});

/**
 * GET /api/csv/export-template
 * Returns a CSV template for import
 */
router.get('/export-template', async (req, res) => {
  try {
    const templateData = [
      {
        'Spotify URI': 'spotify:track:example',
        'Track Name': 'Song Title',
        'Artist Name(s)': 'Artist Name',
        'Album Name': 'Album Name',
        'Duration (ms)': '180000',
        'Release Date': '2023-01-01'
      }
    ];

    const csv = Papa.unparse(templateData);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="playlist_template.csv"');
    res.send(csv);

  } catch (error) {
    console.error('Template export error:', error);
    res.status(500).json({ 
      success: false, 
      error: { code: 'TEMPLATE_ERROR', message: error.message } 
    });
  }
});

export default router;