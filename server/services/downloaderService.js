import { exec as execCb } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { FileSystemService } from './fileSystemService.js';
import { MP3MetadataService } from './mp3MetadataService.js';
import { DatabaseService } from './databaseService.js';
import config, { validateConfig } from '../config/config.js';

const exec = promisify(execCb);

export class DownloaderService {
  constructor() {
    this.cfg = validateConfig();
    this.fileSystem = new FileSystemService({
      musicFolder: this.cfg.musicFolder,
      tempFolder: this.cfg.tempFolder,
      organizeByArtist: this.cfg.organizeByArtist,
      organizeByAlbum: this.cfg.organizeByAlbum,
    });
    this.metadata = new MP3MetadataService();
    this.db = new DatabaseService(this.cfg.dataFolder);
  }

  async initialize() {
    await this.fileSystem.initialize();
    await this.db.initialize();
  }

  async ensureDependencies() {
    const deps = await this.metadata.verifyDependencies();
    return deps.ffmpeg && deps.ffprobe;
  }

  async searchAndDownload(track) {
    const artist = track.artist || track.artist_name || '';
    const title = track.title || track.track_name || '';

    const existing = await this.db.findSong(artist, title);
    if (existing) {
      return { status: 'exists', song: existing };
    }

    // Prepare temp paths
    const tempDir = path.join(this.cfg.tempFolder, 'csv-downloads');
    await fs.mkdir(tempDir, { recursive: true });

    // Download best audio using yt-dlp
    const query = `${artist} - ${title}`.trim();
    const outputTemplate = path.join(tempDir, '%(title)s.%(ext)s');
    const ytCmd = `${process.env.YT_DLP_PATH || 'yt-dlp'} "ytsearch1:${query}" --extract-audio --audio-format mp3 -o "${outputTemplate}" --no-playlist --no-warnings`;
    await exec(ytCmd);

    // Find downloaded file
    const files = await fs.readdir(tempDir);
    const audioFile = files.find(f => f.endsWith('.mp3'));
    if (!audioFile) {
      throw new Error('No MP3 file produced by yt-dlp');
    }
    const sourcePath = path.join(tempDir, audioFile);

    // Extract/enhance metadata
    let meta = await this.metadata.extractMetadata(sourcePath);
    meta = await this.metadata.enhanceMetadata(meta, audioFile);
    meta.artist = meta.artist || artist;
    meta.title = meta.title || title;
    meta.album = meta.album || track.album || track.album_name;

    // Move into organized music folder
    const moveResult = await this.fileSystem.moveFileToMusicFolder(sourcePath, meta, {
      organizeByArtist: this.cfg.organizeByArtist,
      organizeByAlbum: this.cfg.organizeByAlbum,
      skipDuplicates: true,
    });

    if (!moveResult.success && moveResult.duplicate) {
      return { status: 'duplicate' };
    }
    if (!moveResult.success) {
      throw new Error(moveResult.error || 'Failed to move file');
    }

    // Record in DB
    const fileHash = await this.fileSystem.calculateFileHash(moveResult.filePath);
    const songRec = await this.db.upsertSong({
      artist,
      title,
      album: meta.album,
      filePath: moveResult.filePath,
      fileHash,
      duration: meta.duration,
    });

    return { status: 'downloaded', song: songRec };
  }
}

export default DownloaderService;