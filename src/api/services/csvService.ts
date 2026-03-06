import Papa from 'papaparse';
import { PlaylistTrack, PlaylistData, CSVRow } from '../../types';
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

export const parseCSV = (file: File): Promise<PlaylistData> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          reject(new Error(`CSV parsing errors: ${results.errors.map(e => e.message).join(', ')}`));
          return;
        }

        const headers = results.meta.fields || [];
        const rows = results.data as CSVRow[];

        // Validate required columns
        const requiredColumns = ['Track Name', 'Artist Name(s)', 'Album Name', 'Duration (ms)', 'Release Date'];
        const missingColumns = requiredColumns.filter(col => !headers.includes(col));
        
        if (missingColumns.length > 0) {
          reject(new Error(`Missing required columns: ${missingColumns.join(', ')}`));
          return;
        }

        // Transform CSV data to PlaylistTrack format
        const tracks: PlaylistTrack[] = rows.map((row, index) => ({
          id: `track_${index}_${Date.now()}`,
          track_name: row['Track Name'] || '',
          artist_name: row['Artist Name(s)'] || '',
          album_name: row['Album Name'] || '',
          duration_ms: parseInt(row['Duration (ms)']) || 0,
          release_date: row['Release Date'] || '',
          spotify_uri: row['Spotify URI'] || '',
        }));

        // Filter out tracks with empty essential fields
        const validTracks = tracks.filter(track => 
          track.track_name.trim() !== '' && 
          track.artist_name.trim() !== ''
        );

        resolve({
          tracks: validTracks,
          headers,
          originalFilename: file.name,
        });
      },
      error: (error) => {
        reject(new Error(`Failed to parse CSV: ${error.message}`));
      },
    });
  });
};

export const exportCSV = (data: PlaylistTrack[], filename: string): void => {
  const csv = Papa.unparse(data.map(track => ({
    'Spotify URI': track.spotify_uri,
    'Track Name': track.track_name,
    'Artist Name(s)': track.artist_name,
    'Album Name': track.album_name,
    'Duration (ms)': track.duration_ms,
    'Release Date': track.release_date,
  })));

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const formatDuration = (durationMs: number): string => {
  const minutes = Math.floor(durationMs / 60000);
  const seconds = Math.floor((durationMs % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

export const formatTotalDuration = (tracks: PlaylistTrack[]): string => {
  const totalMs = tracks.reduce((sum, track) => sum + track.duration_ms, 0);
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

export const processTracks = async (tracks: PlaylistTrack[], options?: {
  generateM3U?: boolean;
  playlistName?: string;
  allTracks?: PlaylistTrack[]; // Complete playlist for M3U generation
}) => {
  const payload = {
    tracks: tracks.map(t => ({
      track_name: t.track_name,
      artist_name: t.artist_name,
      album_name: t.album_name,
    })),
    generateM3U: options?.generateM3U || false,
    playlistName: options?.playlistName || 'Downloaded Playlist',
    allTracks: options?.allTracks?.map(t => ({
      track_name: t.track_name,
      artist_name: t.artist_name,
      album_name: t.album_name,
      duration_ms: t.duration_ms,
    })) || undefined,
  };
  const resp = await fetch(`${API_BASE_URL}/csv/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return resp.json();
};

export const exportToCSV = async (format: 'spotify' | 'simple' = 'simple', filters?: {
  artist?: string;
  album?: string;
  title?: string;
}): Promise<void> => {
  const params = new URLSearchParams();
  params.append('format', format);
  
  if (filters?.artist) params.append('artist', filters.artist);
  if (filters?.album) params.append('album', filters.album);
  if (filters?.title) params.append('title', filters.title);

  const response = await fetch(`${API_BASE_URL}/csv/export?${params.toString()}`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Export failed');
  }

  const blob = await response.blob();
  const filename = response.headers.get('Content-Disposition')
    ?.split('filename=')[1]
    ?.replace(/"/g, '') || 'export.csv';

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadTemplate = async (): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/csv/export-template`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Template download failed');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'playlist_template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};