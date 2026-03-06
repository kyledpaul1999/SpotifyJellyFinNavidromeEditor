// M3U Playlist Generator Service
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * @typedef {Object} M3UTrack
 * @property {string} filePath - Path to the audio file
 * @property {string} title - Track title
 * @property {string} artist - Artist name
 * @property {string} album - Album name
 * @property {number} duration - Duration in seconds
 */

/**
 * @typedef {Object} M3UPlaylist
 * @property {string} name - Playlist name
 * @property {M3UTrack[]} tracks - Array of tracks
 * @property {string} createdAt - Creation timestamp
 */

export class M3UPlaylistService {
  constructor(playlistsDir = './playlists') {
    this.playlistsDir = playlistsDir;
  }

  /**
   * Initialize the playlists directory
   * @returns {Promise<void>}
   */
  async initialize() {
    await fs.mkdir(this.playlistsDir, { recursive: true });
  }

  /**
   * Generate M3U playlist content
   * @param {M3UPlaylist} playlist - The playlist to generate
   * @param {Object} options - Generation options
   * @param {boolean} options.extendedFormat - Use extended M3U format
   * @param {boolean} options.relativePaths - Use relative paths
   * @param {string} options.basePath - Base path for relative paths
   * @returns {string} M3U content
   */
  generateM3UContent(playlist, options = {}) {
    const { extendedFormat = true, relativePaths = false, basePath = '' } = options;
    
    let content = '';
    
    // Add M3U header
    if (extendedFormat) {
      content += '#EXTM3U\n';
      content += `#PLAYLIST:${playlist.name}\n`;
      content += `#CREATED:${playlist.createdAt}\n\n`;
    }

    // Add tracks
    for (const track of playlist.tracks) {
      if (extendedFormat) {
        // Extended M3U format with metadata
        const duration = track.duration || -1;
        const displayName = `${track.artist} - ${track.title}`;
        content += `#EXTINF:${duration},${displayName}\n`;
        content += `#EXTART:${track.artist}\n`;
        content += `#EXTALB:${track.album}\n`;
      }
      
      // File path
      let filePath = track.filePath;
      if (relativePaths && basePath) {
        filePath = path.relative(basePath, track.filePath);
      }
      
      content += `${filePath}\n\n`;
    }

    return content;
  }

  /**
   * Create M3U playlist from tracks
   * @param {string} name - Playlist name
   * @param {M3UTrack[]} tracks - Array of tracks
   * @param {Object} options - Generation options
   * @returns {Promise<string>} Path to created playlist file
   */
  async createPlaylist(name, tracks, options = {}) {
    const playlist = {
      name,
      tracks,
      createdAt: new Date().toISOString(),
    };

    const content = this.generateM3UContent(playlist, options);
    const filename = this.sanitizeFilename(name) + '.m3u';
    const filepath = path.join(this.playlistsDir, filename);

    await fs.writeFile(filepath, content, 'utf-8');
    return filepath;
  }

  /**
   * Create M3U playlist from downloaded songs (for CSV processing)
   * @param {string} playlistName - Playlist name
   * @param {Array} downloadedSongs - Array of downloaded song objects
   * @returns {Promise<string>} Path to created playlist file
   */
  async createPlaylistFromDownloadedSongs(playlistName, downloadedSongs) {
    const tracks = downloadedSongs.map(song => ({
      filePath: song.filePath,
      title: song.title,
      artist: song.artist,
      album: song.album,
      duration: song.duration || 0,
    }));

    return this.createPlaylist(playlistName, tracks, {
      extendedFormat: true,
      relativePaths: false,
    });
  }

  /**
   * Update existing playlist
   * @param {string} name - Playlist name
   * @param {M3UTrack[]} tracks - Array of tracks
   * @param {Object} options - Generation options
   * @returns {Promise<string>} Path to updated playlist file
   */
  async updatePlaylist(name, tracks, options = {}) {
    return this.createPlaylist(name, tracks, options);
  }

  /**
   * Delete playlist file
   * @param {string} name - Playlist name
   * @returns {Promise<void>}
   */
  async deletePlaylist(name) {
    const filename = this.sanitizeFilename(name) + '.m3u';
    const filepath = path.join(this.playlistsDir, filename);
    
    try {
      await fs.unlink(filepath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  /**
   * List all playlists
   * @returns {Promise<string[]>} Array of playlist names
   */
  async listPlaylists() {
    try {
      const files = await fs.readdir(this.playlistsDir);
      return files
        .filter(file => file.endsWith('.m3u'))
        .map(file => path.basename(file, '.m3u'));
    } catch (error) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  /**
   * Read playlist content
   * @param {string} name - Playlist name
   * @returns {Promise<string>} Playlist content
   */
  async readPlaylist(name) {
    const filename = this.sanitizeFilename(name) + '.m3u';
    const filepath = path.join(this.playlistsDir, filename);
    
    return await fs.readFile(filepath, 'utf-8');
  }

  /**
   * Sanitize filename for filesystem
   * @param {string} name - Original name
   * @returns {string} Sanitized name
   */
  sanitizeFilename(name) {
    return name
      .replace(/[^a-zA-Z0-9\-_\s]/g, '')
      .replace(/\s+/g, '_')
      .trim()
      .slice(0, 100); // Limit length
  }
}