export interface PlaylistTrack {
  id: string;
  track_name: string;
  artist_name: string;
  album_name: string;
  duration_ms: number;
  release_date: string;
  spotify_uri: string;
}

export interface PlaylistData {
  tracks: PlaylistTrack[];
  headers: string[];
  originalFilename: string;
}

export interface AppState {
  currentData: PlaylistData | null;
  filteredData: PlaylistTrack[];
  sortConfig: {
    key: keyof PlaylistTrack;
    direction: 'asc' | 'desc';
  } | null;
  searchTerm: string;
  selectedTracks: string[];
  artistFilter: string[];
  albumFilter: string[];
  m3uPath: string | null;
}

export interface CSVRow {
  [key: string]: string;
}

export interface ParsedCSVData {
  data: CSVRow[];
  headers: string[];
  errors: any[];
}