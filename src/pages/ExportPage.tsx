import React, { useState } from 'react';
import { Download, FileText, ArrowLeft, Filter, Music, User, Disc } from 'lucide-react';
import { exportToCSV, downloadTemplate } from '../api/services/csvService';
import { useApp } from '../contexts/AppContext';

interface ExportPageProps {
  onNavigateBack: () => void;
}

const ExportPage: React.FC<ExportPageProps> = ({ onNavigateBack }) => {
  const { state } = useApp();
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'spotify' | 'simple'>('simple');
  const [filters, setFilters] = useState({
    artist: '',
    album: '',
    title: ''
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleExport = async () => {
    setIsExporting(true);
    setError(null);
    setSuccess(null);

    try {
      const activeFilters = {
        artist: filters.artist || undefined,
        album: filters.album || undefined,
        title: filters.title || undefined
      };

      await exportToCSV(exportFormat, activeFilters);
      setSuccess(`Successfully exported playlist in ${exportFormat} format!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await downloadTemplate();
      setSuccess('Template downloaded successfully!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Template download failed');
    }
  };

  const handleFilterChange = (field: keyof typeof filters, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const clearFilters = () => {
    setFilters({ artist: '', album: '', title: '' });
  };

  const hasActiveFilters = filters.artist || filters.album || filters.title;

  if (!state.currentData) {
    return (
      <div className="min-h-screen bg-spotify-dark flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400 mb-4">No playlist data available.</p>
          <button
            onClick={onNavigateBack}
            className="bg-spotify-green hover:bg-green-600 text-spotify-dark px-6 py-2 rounded-lg font-semibold transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const totalTracks = state.currentData.tracks.length;
  const uniqueArtists = new Set(state.currentData.tracks.map(track => track.artist_name)).size;
  const uniqueAlbums = new Set(state.currentData.tracks.map(track => track.album_name)).size;

  return (
    <div className="min-h-screen bg-spotify-dark p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <button
              onClick={onNavigateBack}
              className="mr-4 p-2 text-gray-400 hover:text-spotify-white transition-colors"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-spotify-white">Export Playlist</h1>
              <p className="text-gray-300">Export your edited playlist to CSV format</p>
            </div>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-spotify-light rounded-lg p-4 flex items-center">
            <Music className="w-8 h-8 text-spotify-green mr-3" />
            <div>
              <p className="text-2xl font-bold text-spotify-white">{totalTracks}</p>
              <p className="text-gray-300">Total Tracks</p>
            </div>
          </div>
          <div className="bg-spotify-light rounded-lg p-4 flex items-center">
            <User className="w-8 h-8 text-spotify-green mr-3" />
            <div>
              <p className="text-2xl font-bold text-spotify-white">{uniqueArtists}</p>
              <p className="text-gray-300">Unique Artists</p>
            </div>
          </div>
          <div className="bg-spotify-light rounded-lg p-4 flex items-center">
            <Disc className="w-8 h-8 text-spotify-green mr-3" />
            <div>
              <p className="text-2xl font-bold text-spotify-white">{uniqueAlbums}</p>
              <p className="text-gray-300">Unique Albums</p>
            </div>
          </div>
        </div>

        {/* Export Options */}
        <div className="bg-spotify-light rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold text-spotify-white mb-4">Export Options</h2>
          
          {/* Format Selection */}
          <div className="mb-6">
            <label className="block text-gray-300 mb-3">Export Format</label>
            <div className="flex gap-4">
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="simple"
                  checked={exportFormat === 'simple'}
                  onChange={(e) => setExportFormat(e.target.value as 'simple')}
                  className="mr-2"
                />
                <span className="text-gray-200">Simple Format</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="spotify"
                  checked={exportFormat === 'spotify'}
                  onChange={(e) => setExportFormat(e.target.value as 'spotify')}
                  className="mr-2"
                />
                <span className="text-gray-200">Spotify Format</span>
              </label>
            </div>
            <p className="text-sm text-gray-400 mt-2">
              {exportFormat === 'simple' 
                ? 'Basic format with track info, file paths, and dates'
                : 'Spotify-compatible format with URI, duration in ms, and release dates'
              }
            </p>
          </div>

          {/* Filters */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <label className="block text-gray-300">Filters (Optional)</label>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-sm text-spotify-green hover:text-green-400 transition-colors"
                >
                  Clear Filters
                </button>
              )}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Artist</label>
                <input
                  type="text"
                  placeholder="Filter by artist..."
                  value={filters.artist}
                  onChange={(e) => handleFilterChange('artist', e.target.value)}
                  className="w-full px-3 py-2 bg-spotify-dark border border-gray-600 rounded text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Album</label>
                <input
                  type="text"
                  placeholder="Filter by album..."
                  value={filters.album}
                  onChange={(e) => handleFilterChange('album', e.target.value)}
                  className="w-full px-3 py-2 bg-spotify-dark border border-gray-600 rounded text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Track</label>
                <input
                  type="text"
                  placeholder="Filter by track..."
                  value={filters.title}
                  onChange={(e) => handleFilterChange('title', e.target.value)}
                  className="w-full px-3 py-2 bg-spotify-dark border border-gray-600 rounded text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
                />
              </div>
            </div>
          </div>

          {/* Export Button */}
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="w-full md:w-auto bg-spotify-green hover:bg-green-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-spotify-dark px-8 py-3 rounded-lg font-semibold transition-colors flex items-center justify-center"
          >
            {isExporting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-spotify-dark mr-2"></div>
                Exporting...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Export Playlist
              </>
            )}
          </button>
        </div>

        {/* Template Download */}
        <div className="bg-spotify-light rounded-lg p-6">
          <h2 className="text-xl font-semibold text-spotify-white mb-4">Need a Template?</h2>
          <p className="text-gray-300 mb-4">
            Download a CSV template to create new playlists in the correct format for import.
          </p>
          <button
            onClick={handleDownloadTemplate}
            className="bg-spotify-dark hover:bg-gray-700 text-spotify-white px-6 py-2 rounded-lg font-semibold transition-colors flex items-center"
          >
            <FileText className="w-4 h-4 mr-2" />
            Download Template
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div className="mt-4 p-4 bg-red-900/50 border border-red-500 rounded-lg flex items-center">
            <div className="text-red-200">{error}</div>
          </div>
        )}

        {success && (
          <div className="mt-4 p-4 bg-green-900/50 border border-green-500 rounded-lg flex items-center">
            <div className="text-green-200">{success}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExportPage;