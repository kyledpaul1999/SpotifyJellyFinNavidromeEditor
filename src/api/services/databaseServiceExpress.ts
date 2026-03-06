// Frontend database service using ExpressJS API endpoints (replacing Supabase)
import {
  CSVUpload,
  CSVTrack,
  DownloadedSong,
  CSVTrackDownload,
  DownloadAttempt,
  CSVTrackStatus,
  DownloadStatistics,
} from '../../types/database';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3005/api';

export class DatabaseService {
  private apiUrl: string;

  constructor() {
    this.apiUrl = `${API_BASE_URL}/database`;
  }

  /**
   * Helper method for API calls
   */
  private async apiCall(endpoint: string, options: RequestInit = {}): Promise<any> {
    const response = await fetch(`${this.apiUrl}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `API call failed: ${response.statusText}`);
    }

    const result = await response.json();
    return result.data;
  }

  /**
   * CSV Upload Management
   */
  async createCSVUpload(filename: string, totalTracks: number, metadata?: Record<string, any>): Promise<CSVUpload> {
    return this.apiCall('/csv-uploads', {
      method: 'POST',
      body: JSON.stringify({
        filename,
        total_tracks: totalTracks,
        metadata,
      }),
    });
  }

  async getCSVUpload(id: string): Promise<CSVUpload | null> {
    try {
      return await this.apiCall(`/csv-uploads/${id}`);
    } catch (error) {
      if (error.message.includes('not found')) {
        return null;
      }
      throw error;
    }
  }

  async updateCSVUploadStatus(id: string, status: string, processedTracks?: number): Promise<void> {
    const updateData: any = { status };
    if (processedTracks !== undefined) {
      updateData.processed_tracks = processedTracks;
    }

    await this.apiCall(`/csv-uploads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updateData),
    });
  }

  /**
   * CSV Track Management
   */
  async createCSVTracks(csvUploadId: string, tracks: any[]): Promise<CSVTrack[]> {
    return this.apiCall('/csv-tracks', {
      method: 'POST',
      body: JSON.stringify({
        csv_upload_id: csvUploadId,
        tracks: tracks.map((track, index) => ({
          track_name: track.track_name,
          artist_name: track.artist_name,
          album_name: track.album_name,
          duration_ms: track.duration_ms,
          release_date: track.release_date,
          spotify_uri: track.spotify_uri,
        })),
      }),
    });
  }

  async getCSVTracksByUpload(csvUploadId: string): Promise<CSVTrack[]> {
    return this.apiCall(`/csv-tracks?csv_upload_id=${csvUploadId}`);
  }

  async getCSVTrack(id: string): Promise<CSVTrack | null> {
    try {
      // This is a simplified implementation - in a real system you'd have proper track IDs
      return await this.apiCall(`/csv-tracks/${id}`);
    } catch (error) {
      if (error.message.includes('not found')) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Downloaded Songs Management
   */
  async createDownloadedSong(song: Omit<DownloadedSong, 'id' | 'created_at' | 'updated_at'>): Promise<DownloadedSong> {
    return this.apiCall('/downloaded-songs', {
      method: 'POST',
      body: JSON.stringify({
        title: song.title,
        artist: song.artist,
        album: song.album,
        file_path: song.file_path,
        file_hash: song.file_hash,
        duration_seconds: song.duration_seconds,
        navidrome_id: song.navidrome_id,
        metadata: song.metadata,
      }),
    });
  }

  async getDownloadedSong(id: string): Promise<DownloadedSong | null> {
    try {
      return await this.apiCall(`/downloaded-songs/${id}`);
    } catch (error) {
      if (error.message.includes('not found')) {
        return null;
      }
      throw error;
    }
  }

  async getDownloadedSongByHash(fileHash: string): Promise<DownloadedSong | null> {
    try {
      const songs = await this.apiCall(`/downloaded-songs?file_hash=${fileHash}`);
      return songs.length > 0 ? songs[0] : null;
    } catch (error) {
      return null;
    }
  }

  async getDownloadedSongByNavidromeId(navidromeId: string): Promise<DownloadedSong | null> {
    try {
      const songs = await this.apiCall(`/downloaded-songs?navidrome_id=${navidromeId}`);
      return songs.length > 0 ? songs[0] : null;
    } catch (error) {
      return null;
    }
  }

  async updateDownloadedSong(id: string, updates: Partial<DownloadedSong>): Promise<void> {
    await this.apiCall(`/downloaded-songs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  /**
   * CSV Track Downloads (Matching)
   */
  async createCSVTrackDownload(
    csvTrackId: string,
    downloadedSongId: string,
    matchConfidence: number,
    matchMethod: string
  ): Promise<CSVTrackDownload> {
    // This is a simplified implementation - in a real system you'd have a separate table
    // For now, we'll store this in the song metadata
    const song = await this.getDownloadedSong(downloadedSongId);
    if (!song) {
      throw new Error('Downloaded song not found');
    }

    const updatedMetadata = {
      ...song.metadata,
      csv_track_download: {
        csv_track_id: csvTrackId,
        match_confidence: matchConfidence,
        match_method: matchMethod,
        created_at: new Date().toISOString(),
      },
    };

    await this.updateDownloadedSong(downloadedSongId, { metadata: updatedMetadata });
    
    return {
      csv_track_id: csvTrackId,
      downloaded_song_id: downloadedSongId,
      match_confidence: matchConfidence,
      match_method: matchMethod,
    } as CSVTrackDownload;
  }

  async getCSVTrackDownload(csvTrackId: string): Promise<CSVTrackDownload | null> {
    try {
      const songs = await this.apiCall(`/downloaded-songs`);
      const song = songs.find((s: DownloadedSong) => 
        s.metadata?.csv_track_download?.csv_track_id === csvTrackId
      );
      
      return song?.metadata?.csv_track_download || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Download Attempts Management
   */
  async createDownloadAttempt(attempt: Omit<DownloadAttempt, 'id' | 'created_at'>): Promise<DownloadAttempt> {
    // This is a simplified implementation - stored in upload metadata
    const upload = await this.getCSVUpload(attempt.csv_track_id);
    if (!upload) {
      throw new Error('CSV upload not found');
    }

    const updatedMetadata = {
      ...upload.metadata,
      download_attempts: [
        ...(upload.metadata?.download_attempts || []),
        {
          ...attempt,
          id: crypto.randomUUID(),
          created_at: new Date().toISOString(),
        },
      ],
    };

    await this.updateCSVUploadStatus(attempt.csv_track_id, upload.status);
    
    // Update upload with new metadata
    await this.apiCall(`/csv-uploads/${attempt.csv_track_id}`, {
      method: 'PATCH',
      body: JSON.stringify({ metadata: updatedMetadata }),
    });

    return {
      id: crypto.randomUUID(),
      ...attempt,
      created_at: new Date().toISOString(),
    } as DownloadAttempt;
  }

  async updateDownloadAttempt(id: string, updates: Partial<DownloadAttempt>): Promise<void> {
    // This is a simplified implementation
    // In a real system, you'd have proper download attempt tracking
    console.warn('Update download attempt not fully implemented for:', id);
  }

  async getLatestDownloadAttempt(csvTrackId: string): Promise<DownloadAttempt | null> {
    try {
      const upload = await this.getCSVUpload(csvTrackId);
      if (!upload || !upload.metadata?.download_attempts) {
        return null;
      }

      const attempts = upload.metadata.download_attempts;
      return attempts.length > 0 ? attempts[attempts.length - 1] : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Matching and Search Functions
   */
  async findPotentialMatches(
    trackName: string,
    artistName: string,
    albumName?: string,
    minSimilarity: number = 0.7
  ): Promise<Array<{
    downloaded_song_id: string;
    similarity_score: number;
    match_details: Record<string, any>;
  }>> {
    try {
      const songs = await this.apiCall('/downloaded-songs');
      const matches = [];

      for (const song of songs) {
        const titleSimilarity = this.calculateSimilarity(trackName, song.title);
        const artistSimilarity = this.calculateSimilarity(artistName, song.artist);
        
        let albumSimilarity = 1;
        if (albumName && song.album) {
          albumSimilarity = this.calculateSimilarity(albumName, song.album);
        }

        const overallSimilarity = (titleSimilarity + artistSimilarity + albumSimilarity) / 3;

        if (overallSimilarity >= minSimilarity) {
          matches.push({
            downloaded_song_id: song.title, // Using title as ID in simplified implementation
            similarity_score: overallSimilarity,
            match_details: {
              title_similarity: titleSimilarity,
              artist_similarity: artistSimilarity,
              album_similarity: albumSimilarity,
            },
          });
        }
      }

      return matches.sort((a, b) => b.similarity_score - a.similarity_score);
    } catch (error) {
      return [];
    }
  }

  async findExactMatch(
    trackName: string,
    artistName: string,
    durationMs?: number
  ): Promise<DownloadedSong | null> {
    try {
      const songs = await this.apiCall(`/downloaded-songs?title=${encodeURIComponent(trackName)}&artist=${encodeURIComponent(artistName)}`);
      
      if (songs.length === 0) {
        return null;
      }

      const song = songs[0];

      // If duration is provided, check if it matches
      if (durationMs && song.duration_seconds) {
        const expectedSeconds = Math.round(durationMs / 1000);
        const actualSeconds = song.duration_seconds;
        const durationDiff = Math.abs(expectedSeconds - actualSeconds);
        
        // Allow 5 seconds difference
        if (durationDiff > 5) {
          return null;
        }
      }

      return song;
    } catch (error) {
      return null;
    }
  }

  /**
   * Statistics and Reporting
   */
  async getDownloadStatistics(csvUploadId?: string): Promise<DownloadStatistics[]> {
    // This is a simplified implementation
    // In a real system, you'd aggregate statistics from the database
    return [];
  }

  async getCSVTrackStatus(csvUploadId?: string): Promise<CSVTrackStatus[]> {
    // This is a simplified implementation
    // In a real system, you'd aggregate track status from the database
    return [];
  }

  /**
   * Bulk Operations
   */
  async createDownloadAttempts(attempts: Omit<DownloadAttempt, 'id' | 'created_at'>[]): Promise<DownloadAttempt[]> {
    const results = [];
    for (const attempt of attempts) {
      try {
        const result = await this.createDownloadAttempt(attempt);
        results.push(result);
      } catch (error) {
        console.error('Failed to create download attempt:', error);
      }
    }
    return results;
  }

  /**
   * Cleanup Functions
   */
  async cleanupOldCache(): Promise<number> {
    // This is a simplified implementation
    // In a real system, you'd clean up old cached data
    return 0;
  }

  /**
   * Health Check
   */
  async healthCheck(): Promise<{ healthy: boolean; message: string }> {
    try {
      await this.apiCall('/health');
      return { healthy: true, message: 'Database connection healthy' };
    } catch (error) {
      return { healthy: false, message: `Database connection failed: ${error.message}` };
    }
  }

  /**
   * Utility Methods
   */
  private calculateSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    
    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();
    
    if (s1 === s2) return 1;
    
    // Simple Levenshtein-like similarity
    const longer = s1.length > s2.length ? s1 : s2;
    const shorter = s1.length > s2.length ? s2 : s1;
    
    if (longer.length === 0) return 1.0;
    
    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }
}

// Create and export singleton instance
export const databaseService = new DatabaseService();
export default databaseService;