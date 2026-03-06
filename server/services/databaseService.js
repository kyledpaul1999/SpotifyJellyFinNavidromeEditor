// Simple database service for tracking uploads
// For local network setup, we'll use in-memory storage with file-based persistence
import fs from 'fs/promises';
import path from 'path';

export class DatabaseService {
  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.dbFile = path.join(dataDir, 'uploads.json');
    this.data = {
      uploads: [],
      songs: [],
      jobs: {},
      settings: {},
      csv_uploads: [],
      csv_tracks: [],
      downloaded_songs: [],
      download_attempts: []
    };
    this.initialized = false;
  }

  /**
   * Initialize database
   */
  async initialize() {
    try {
      // Ensure data directory exists
      await fs.mkdir(this.dataDir, { recursive: true });
      
      // Load existing data
      await this.loadData();
      
      this.initialized = true;
      console.log('✅ Database initialized');
    } catch (error) {
      console.error('❌ Failed to initialize database:', error);
      throw error;
    }
  }

  /**
   * Load data from file
   */
  async loadData() {
    try {
      const data = await fs.readFile(this.dbFile, 'utf8');
      this.data = JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, create it with default data
        await this.saveData();
      } else {
        console.warn('Failed to load database, using defaults:', error.message);
      }
    }
  }

  /**
   * Save data to file
   */
  async saveData() {
    try {
      await fs.writeFile(this.dbFile, JSON.stringify(this.data, null, 2));
    } catch (error) {
      console.error('Failed to save database:', error);
      throw error;
    }
  }

  /**
   * Add upload record
   */
  async addUpload(uploadData) {
    const upload = {
      id: uploadData.id || this.generateId(),
      ...uploadData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.uploads.push(upload);
    await this.saveData();
    return upload;
  }

  /**
   * Add or update song record
   */
  async upsertSong(song) {
    const key = this._songKey(song.artist, song.title);
    const existingIndex = this.data.songs.findIndex(s => s.key === key);
    const record = {
      key,
      artist: song.artist,
      title: song.title,
      album: song.album,
      filePath: song.filePath,
      fileHash: song.fileHash,
      duration: song.duration,
      addedAt: new Date().toISOString(),
    };
    if (existingIndex >= 0) {
      this.data.songs[existingIndex] = { ...this.data.songs[existingIndex], ...record };
    } else {
      this.data.songs.push(record);
    }
    await this.saveData();
    return record;
  }

  /**
   * Find song by artist and title
   */
  async findSong(artist, title) {
    const key = this._songKey(artist, title);
    return this.data.songs.find(s => s.key === key) || null;
  }

  _songKey(artist, title) {
    return `${(artist || '').trim().toLowerCase()}::${(title || '').trim().toLowerCase()}`;
  }

  /**
   * Get upload by ID
   */
  async getUpload(id) {
    return this.data.uploads.find(upload => upload.id === id);
  }

  /**
   * Get all uploads
   */
  async getUploads(limit = 100) {
    return this.data.uploads.slice(-limit);
  }

  /**
   * Update upload status
   */
  async updateUploadStatus(id, status, metadata = {}) {
    const upload = this.data.uploads.find(u => u.id === id);
    if (upload) {
      upload.status = status;
      upload.metadata = { ...upload.metadata, ...metadata };
      upload.updatedAt = new Date().toISOString();
      await this.saveData();
      return upload;
    }
    return null;
  }

  /**
   * Add job record
   */
  async addJob(jobData) {
    const job = {
      id: jobData.id || this.generateId(),
      ...jobData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.jobs[job.id] = job;
    await this.saveData();
    return job;
  }

  /**
   * Get job by ID
   */
  async getJob(id) {
    return this.data.jobs[id];
  }

  /**
   * Update job status
   */
  async updateJobStatus(id, status, progress = null, metadata = {}) {
    const job = this.data.jobs[id];
    if (job) {
      job.status = status;
      if (progress !== null) job.progress = progress;
      job.metadata = { ...job.metadata, ...metadata };
      job.updatedAt = new Date().toISOString();
      await this.saveData();
      return job;
    }
    return null;
  }

  /**
   * Get settings
   */
  async getSettings() {
    return this.data.settings;
  }

  /**
   * Update settings
   */
  async updateSettings(newSettings) {
    this.data.settings = { ...this.data.settings, ...newSettings };
    await this.saveData();
    return this.data.settings;
  }

  /**
   * Generate unique ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Get all songs for export
   */
  async getAllSongs() {
    return this.data.songs.map(song => ({
      artist: song.artist,
      title: song.title,
      album: song.album,
      filePath: song.filePath,
      duration: song.duration,
      addedAt: song.addedAt
    }));
  }

  /**
   * Get songs by filter criteria
   */
  async getSongsByFilter(filter = {}) {
    let songs = this.data.songs;
    
    if (filter.artist) {
      songs = songs.filter(s => s.artist.toLowerCase().includes(filter.artist.toLowerCase()));
    }
    
    if (filter.album) {
      songs = songs.filter(s => s.album.toLowerCase().includes(filter.album.toLowerCase()));
    }
    
    if (filter.title) {
      songs = songs.filter(s => s.title.toLowerCase().includes(filter.title.toLowerCase()));
    }
    
    return songs.map(song => ({
      artist: song.artist,
      title: song.title,
      album: song.album,
      filePath: song.filePath,
      duration: song.duration,
      addedAt: song.addedAt
    }));
  }

  /**
   * Get statistics
   */
  async getStats() {
    const uploads = this.data.uploads;
    const jobs = Object.values(this.data.jobs);
    
    return {
      totalUploads: uploads.length,
      successfulUploads: uploads.filter(u => u.status === 'completed').length,
      failedUploads: uploads.filter(u => u.status === 'failed').length,
      totalJobs: jobs.length,
      activeJobs: jobs.filter(j => j.status === 'processing').length,
      completedJobs: jobs.filter(j => j.status === 'completed').length,
      failedJobs: jobs.filter(j => j.status === 'failed').length,
      totalSongs: this.data.songs.length,
      totalCSVUploads: this.data.csv_uploads?.length || 0,
      totalCSVTracks: this.data.csv_tracks?.length || 0,
      totalDownloadedSongs: this.data.downloaded_songs?.length || 0
    };
  }

  /**
   * CSV Upload Management (for ExpressJS endpoints)
   */
  async createCSVUpload(uploadData) {
    const upload = {
      id: uploadData.id || this.generateId(),
      filename: uploadData.filename,
      total_tracks: uploadData.total_tracks,
      status: uploadData.status || 'pending',
      processed_tracks: uploadData.processed_tracks || 0,
      metadata: uploadData.metadata || {},
      created_at: uploadData.created_at || new Date().toISOString(),
      updated_at: uploadData.updated_at || new Date().toISOString()
    };

    if (!this.data.csv_uploads) {
      this.data.csv_uploads = [];
    }
    this.data.csv_uploads.push(upload);
    await this.saveData();
    return upload;
  }

  async getCSVUpload(id) {
    if (!this.data.csv_uploads) {
      this.data.csv_uploads = [];
    }
    return this.data.csv_uploads.find(upload => upload.id === id) || null;
  }

  async updateCSVUpload(id, updates) {
    if (!this.data.csv_uploads) {
      this.data.csv_uploads = [];
    }
    
    const index = this.data.csv_uploads.findIndex(upload => upload.id === id);
    if (index >= 0) {
      this.data.csv_uploads[index] = {
        ...this.data.csv_uploads[index],
        ...updates,
        updated_at: new Date().toISOString()
      };
      await this.saveData();
      return this.data.csv_uploads[index];
    }
    return null;
  }

  async createCSVTracks(csvUploadId, tracks) {
    if (!this.data.csv_tracks) {
      this.data.csv_tracks = [];
    }

    const csvTracks = tracks.map((track, index) => ({
      id: track.id || this.generateId(),
      csv_upload_id: csvUploadId,
      track_name: track.track_name,
      artist_name: track.artist_name,
      album_name: track.album_name,
      duration_ms: track.duration_ms,
      release_date: track.release_date,
      spotify_uri: track.spotify_uri,
      track_position: track.track_position !== undefined ? track.track_position : index,
      created_at: track.created_at || new Date().toISOString(),
      updated_at: track.updated_at || new Date().toISOString()
    }));

    this.data.csv_tracks.push(...csvTracks);
    await this.saveData();
    return csvTracks;
  }

  async getCSVTracksByUpload(csvUploadId) {
    if (!this.data.csv_tracks) {
      this.data.csv_tracks = [];
    }
    return this.data.csv_tracks
      .filter(track => track.csv_upload_id === csvUploadId)
      .sort((a, b) => a.track_position - b.track_position);
  }

  async createDownloadedSong(songData) {
    if (!this.data.downloaded_songs) {
      this.data.downloaded_songs = [];
    }

    const song = {
      id: songData.id || this.generateId(),
      title: songData.title,
      artist: songData.artist,
      album: songData.album,
      file_path: songData.filePath || songData.file_path,
      file_hash: songData.fileHash || songData.file_hash,
      duration_seconds: songData.duration || songData.duration_seconds,
      navidrome_id: songData.navidromeId || songData.navidrome_id,
      metadata: songData.metadata || {},
      created_at: songData.created_at || new Date().toISOString(),
      updated_at: songData.updated_at || new Date().toISOString()
    };

    this.data.downloaded_songs.push(song);
    await this.saveData();
    return song;
  }

  async getDownloadedSongByHash(fileHash) {
    if (!this.data.downloaded_songs) {
      this.data.downloaded_songs = [];
    }
    return this.data.downloaded_songs.find(song => song.file_hash === fileHash) || null;
  }

  async getDownloadedSongByNavidromeId(navidromeId) {
    if (!this.data.downloaded_songs) {
      this.data.downloaded_songs = [];
    }
    return this.data.downloaded_songs.find(song => song.navidrome_id === navidromeId) || null;
  }

  async updateDownloadedSong(id, updates) {
    if (!this.data.downloaded_songs) {
      this.data.downloaded_songs = [];
    }
    
    const index = this.data.downloaded_songs.findIndex(song => song.id === id);
    if (index >= 0) {
      this.data.downloaded_songs[index] = {
        ...this.data.downloaded_songs[index],
        ...updates,
        updated_at: new Date().toISOString()
      };
      await this.saveData();
      return this.data.downloaded_songs[index];
    }
    return null;
  }
}