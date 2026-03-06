# Spotify Playlist Editor

## Features

- 📁 **CSV Upload**: Drag-and-drop or browse to upload Exportify CSV files
- 🔍 **Data Preview**: Display first 5 rows to confirm correct parsing
- 📊 **Sortable Table**: Click column headers to sort by track name, artist, album, or duration
- 🔎 **Search & Filter**: Real-time search across all columns
- ✏️ **Individual Editing**: Edit track details inline with save/cancel functionality
- 🗑️ **Individual Deletion**: Delete single songs with confirmation
- 📦 **Bulk Operations**: Delete by artist name, album name, or selected songs
- 📈 **Statistics**: Display total songs, unique artists count, and total duration
- 💾 **CSV Export**: Download modified playlist as CSV file
- 📱 **Responsive Design**: Mobile-friendly interface with touch-friendly controls
- 🎨 **Spotify Theme**: Dark theme with Spotify's signature green color scheme

## Backend Functionality (Jellyfin/Navidrome Integration)

The project includes an Express.js backend that provides a REST API for database operations and media management. A key feature of the backend is its direct file system manipulation, designed for seamless integration with media servers like Jellyfin and Navidrome.

- **Express.js API**: A robust backend handling data persistence and business logic, replacing the initial Supabase implementation.
- **File-Based Media Management**: The server writes media files (songs, movies, etc.) directly to the file system in an organized manner. This allows media servers like Jellyfin to automatically detect and catalogue the content without needing complex database integrations.
- **MP3 Batch Upload & Processing**: The application supports batch uploading of MP3 files. The backend service processes these files, extracts metadata, and organizes them into a directory structure based on artist and album, which is ideal for music libraries.
- **Future-Proof Design**: While currently using a file-based system for persistence, the backend is architected to easily switch to a PostgreSQL database for production environments without altering the core file management functionality required for Jellyfin.

## Technology Stack

- **Frontend**: React 18 + TypeScript
- **Styling**: Tailwind CSS with custom Spotify color palette
- **CSV Processing**: Papa Parse library
- **State Management**: React Context with useReducer
- **Build Tool**: Vite
- **Icons**: Lucide React

## Getting Started

### Prerequisites

- Node.js (v22.20.0 or higher)
- npm

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd SpotifyPlaylistEditor
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

### Build for Production

```bash
npm run build
```

## Usage

### 1. Upload CSV File

- Drag and drop your Exportify CSV file onto the upload area, or click "Browse Files" to select a file
- The application will validate the CSV format and display a preview of the first 5 rows
- Click "Proceed to Editor" to continue

### 2. Edit Playlist

- **Search**: Use the search bar to find specific tracks, artists, or albums
- **Sort**: Click on column headers to sort the data
- **Edit**: Click the edit icon next to any track to modify its details
- **Delete**: Click the trash icon to delete individual tracks
- **Select**: Check the boxes to select multiple tracks for bulk operations
- **Bulk Delete**: Use the bulk action buttons to delete by artist, album, or selected tracks

### 3. Export Modified Playlist

- Click "Export Playlist" to navigate to the export page
- Customize the filename if desired
- Click "Download CSV File" to save your modified playlist

## CSV File Format

The application expects CSV files with the following columns (as exported by Exportify):

- Spotify URI
- Track Name
- Artist Name
- Album Name
- Duration (ms)
- Added Date
- Added By
- Removed Date
- Removed By
- Playlist Name
- Playlist URI
- Playlist Description
- Playlist Owner
- Playlist Followers
- Playlist Tracks
- Playlist Duration

## Data Models

### PlaylistTrack
```typescript
interface PlaylistTrack {
  id: string;
  track_name: string;
  artist_name: string;
  album_name: string;
  duration_ms: number;
  added_date: string;
  spotify_uri: string;
}
```

### PlaylistData
```typescript
interface PlaylistData {
  tracks: PlaylistTrack[];
  headers: string[];
  originalFilename: string;
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.