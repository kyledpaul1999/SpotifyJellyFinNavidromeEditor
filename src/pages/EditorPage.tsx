import React, { useState, useMemo, useEffect, memo } from 'react';
import { Search, Trash2, Edit3, Check, X, Music, Clock, User, Calendar, Filter } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PlaylistTrack } from '../types';
import { formatDuration } from '../api/services/csvService';
import FilterPopup from '../components/FilterPopup';

interface EditorPageProps {
  onNavigateToExport: () => void;
  workflowType: 'edit-only' | 'download-missing' | null;
}

const EditorPage: React.FC<EditorPageProps> = ({ onNavigateToExport, workflowType }) => {
  const { state, dispatch } = useApp();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<PlaylistTrack>>({});
  const [showArtistFilter, setShowArtistFilter] = useState(false);
  const [showAlbumFilter, setShowAlbumFilter] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [localSearchTerm, setLocalSearchTerm] = useState(state.searchTerm);

  // Filter and sort logic
  const filteredAndSortedData = useMemo(() => {
    if (!state.currentData) return [];

    let filtered = state.currentData.tracks;

    // Apply search filter
    if (state.searchTerm) {
      const searchLower = state.searchTerm.toLowerCase();
      filtered = filtered.filter(track => 
        track.track_name.toLowerCase().includes(searchLower) ||
        track.artist_name.toLowerCase().includes(searchLower) ||
        track.album_name.toLowerCase().includes(searchLower)
      );
    }

    // Apply artist filter
    // Note: artist/album filters are applied only on current page below

    // Apply sorting
    if (state.sortConfig) {
      filtered = [...filtered].sort((a, b) => {
        const aValue = a[state.sortConfig!.key];
        const bValue = b[state.sortConfig!.key];
        
        if (aValue < bValue) return state.sortConfig!.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return state.sortConfig!.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [state.currentData, state.searchTerm, state.sortConfig, state.artistFilter, state.albumFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      dispatch({ type: 'SET_SEARCH_TERM', payload: localSearchTerm });
    }, 250);
    return () => clearTimeout(t);
  }, [localSearchTerm, dispatch]);

  useEffect(() => {
    dispatch({ type: 'SET_FILTERED_DATA', payload: filteredAndSortedData });
  }, [filteredAndSortedData, dispatch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [state.searchTerm, state.artistFilter, state.albumFilter, state.sortConfig]);

  const handleSort = (key: keyof PlaylistTrack) => {
    const direction = 
      state.sortConfig?.key === key && state.sortConfig.direction === 'asc' ? 'desc' : 'asc';
    dispatch({ type: 'SET_SORT_CONFIG', payload: { key, direction } });
  };

  const handleSearchInput = (term: string) => {
    setLocalSearchTerm(term);
  };

  // Handle filter popups
  const handleArtistFilterClick = () => {
    setShowArtistFilter(true);
  };

  const handleAlbumFilterClick = () => {
    setShowAlbumFilter(true);
  };

  const handleArtistFilterApply = (selectedArtists: string[]) => {
    dispatch({ type: 'SET_ARTIST_FILTER', payload: selectedArtists });
  };

  const handleAlbumFilterApply = (selectedAlbums: string[]) => {
    dispatch({ type: 'SET_ALBUM_FILTER', payload: selectedAlbums });
  };

  const clearArtistFilter = () => {
    dispatch({ type: 'SET_ARTIST_FILTER', payload: [] });
  };

  const clearAlbumFilter = () => {
    dispatch({ type: 'SET_ALBUM_FILTER', payload: [] });
  };

  const handleEdit = (track: PlaylistTrack) => {
    setEditingId(track.id);
    setEditValues({
      track_name: track.track_name,
      artist_name: track.artist_name,
      album_name: track.album_name,
    });
  };

  const handleSaveEdit = () => {
    if (editingId) {
      dispatch({ type: 'UPDATE_TRACK', payload: { id: editingId, updates: editValues } });
      setEditingId(null);
      setEditValues({});
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const handleDelete = (id: string) => {
    dispatch({ type: 'DELETE_TRACK', payload: id });
  };

  const handleSelectTrack = (id: string) => {
    if (state.selectedTracks.includes(id)) {
      dispatch({ type: 'REMOVE_SELECTED_TRACK', payload: id });
    } else {
      dispatch({ type: 'ADD_SELECTED_TRACK', payload: id });
    }
  };

  // Pagination- and page-scoped selection helpers
  const totalItems = filteredAndSortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const pageItems = filteredAndSortedData.slice(startIndex, startIndex + pageSize);

  // Prune filters when their items no longer exist after deletions
  useEffect(() => {
    const currentPageArtists = new Set(pageItems.map(t => t.artist_name));
    const prunedArtist = state.artistFilter.filter(a => currentPageArtists.has(a));
    if (prunedArtist.length !== state.artistFilter.length) {
      dispatch({ type: 'SET_ARTIST_FILTER', payload: prunedArtist });
    }

    const currentPageAlbums = new Set(pageItems.map(t => t.album_name));
    const prunedAlbum = state.albumFilter.filter(a => currentPageAlbums.has(a));
    if (prunedAlbum.length !== state.albumFilter.length) {
      dispatch({ type: 'SET_ALBUM_FILTER', payload: prunedAlbum });
    }
  }, [currentPage, pageItems, state.artistFilter, state.albumFilter, dispatch]);

  const pageFilteredItems = useMemo(() => {
    let items = pageItems;
    if (state.artistFilter.length > 0) {
      items = items.filter(t => state.artistFilter.includes(t.artist_name));
    }
    if (state.albumFilter.length > 0) {
      items = items.filter(t => state.albumFilter.includes(t.album_name));
    }
    return items;
  }, [pageItems, state.artistFilter, state.albumFilter]);

  // Get unique artists and albums
  const uniqueArtistsList = useMemo(() => {
    const artists = [...new Set(pageItems.map(track => track.artist_name))];
    return artists.sort();
  }, [pageItems]);

  const uniqueAlbumsList = useMemo(() => {
    const albums = [...new Set(pageItems.map(track => track.album_name))];
    return albums.sort();
  }, [pageItems]);

  // Prune filters when their items no longer exist after deletions
  useEffect(() => {
    if (!state.currentData) return;
    const validArtists = new Set(state.currentData.tracks.map(t => t.artist_name));
    const prunedArtists = state.artistFilter.filter(a => validArtists.has(a));
    if (prunedArtists.length !== state.artistFilter.length) {
      dispatch({ type: 'SET_ARTIST_FILTER', payload: prunedArtists });
    }

    const validAlbums = new Set(state.currentData.tracks.map(t => t.album_name));
    const prunedAlbums = state.albumFilter.filter(a => validAlbums.has(a));
    if (prunedAlbums.length !== state.albumFilter.length) {
      dispatch({ type: 'SET_ALBUM_FILTER', payload: prunedAlbums });
    }
  }, [state.currentData, state.artistFilter, state.albumFilter, dispatch]);

  const handleSelectAllPage = () => {
    const pageIds = pageFilteredItems.map(t => t.id);
    const allSelected = pageIds.every(id => state.selectedTracks.includes(id));
    if (allSelected) {
      const remaining = state.selectedTracks.filter(id => !pageIds.includes(id));
      dispatch({ type: 'SET_SELECTED_TRACKS', payload: remaining });
    } else {
      const merged = Array.from(new Set([...state.selectedTracks, ...pageIds]));
      dispatch({ type: 'SET_SELECTED_TRACKS', payload: merged });
    }
  };

  const goPrev = () => setCurrentPage(p => Math.max(1, p - 1));
  const goNext = () => setCurrentPage(p => Math.min(totalPages, p + 1));

  const handleBulkDeleteByArtist = () => {
    const artistsToDelete = [...new Set(state.selectedTracks.map(id => 
      state.currentData?.tracks.find(track => track.id === id)?.artist_name
    ).filter(Boolean))];
    
    const tracksToDelete = state.currentData?.tracks.filter(track => 
      artistsToDelete.includes(track.artist_name)
    ).map(track => track.id) || [];
    
    dispatch({ type: 'DELETE_TRACKS', payload: tracksToDelete });
    dispatch({ type: 'CLEAR_SELECTED_TRACKS' });
  };

  const handleBulkDeleteByAlbum = () => {
    const albumsToDelete = [...new Set(state.selectedTracks.map(id => 
      state.currentData?.tracks.find(track => track.id === id)?.album_name
    ).filter(Boolean))];
    
    const tracksToDelete = state.currentData?.tracks.filter(track => 
      albumsToDelete.includes(track.album_name)
    ).map(track => track.id) || [];
    
    dispatch({ type: 'DELETE_TRACKS', payload: tracksToDelete });
    dispatch({ type: 'CLEAR_SELECTED_TRACKS' });
  };

  const handleBulkDeleteBySong = () => {
    dispatch({ type: 'DELETE_TRACKS', payload: state.selectedTracks });
    dispatch({ type: 'CLEAR_SELECTED_TRACKS' });
  };

  // Statistics
  const totalSongs = state.currentData?.tracks.length || 0;
  const uniqueArtists = new Set(state.currentData?.tracks.map(track => track.artist_name)).size;
  const totalDuration = state.currentData?.tracks.reduce((sum, track) => sum + track.duration_ms, 0) || 0;

  // M3U playlist info
  const hasM3U = state.m3uPath && workflowType === 'download-missing';

  if (!state.currentData) {
    return (
      <div className="min-h-screen bg-spotify-dark flex items-center justify-center">
        <p className="text-gray-400">No data available. Please upload a CSV file first.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-spotify-dark p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-spotify-white mb-2">Playlist Editor</h1>
              <p className="text-gray-300">Edit and manage your Spotify playlist</p>
            </div>
            {workflowType && (
              <div className="bg-spotify-lighter px-4 py-2 rounded-lg">
                <span className="text-spotify-green text-sm font-medium">
                  {workflowType === 'edit-only' ? '📝 Edit Only' : '🎵 Download & Edit'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-spotify-light rounded-lg p-4 flex items-center">
            <Music className="w-8 h-8 text-spotify-green mr-3" />
            <div>
              <p className="text-2xl font-bold text-spotify-white">{totalSongs}</p>
              <p className="text-gray-300">Total Songs</p>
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
            <Clock className="w-8 h-8 text-spotify-green mr-3" />
            <div>
              <p className="text-2xl font-bold text-spotify-white">
                {Math.floor(totalDuration / 60000)}m
              </p>
              <p className="text-gray-300">Total Duration</p>
            </div>
          </div>
        </div>

        {/* M3U Playlist Info */}
        {hasM3U && (
          <div className="bg-green-900/20 border border-green-700 rounded-lg p-4 mb-6">
            <div className="flex items-center">
              <Music className="w-5 h-5 text-green-500 mr-3" />
              <div>
                <h3 className="text-green-400 font-semibold">M3U Playlist Created</h3>
                <p className="text-green-300 text-sm">
                  Navidrome-compatible playlist generated at: <code className="bg-green-800 px-2 py-1 rounded">{state.m3uPath}</code>
                </p>
                <p className="text-green-300 text-xs mt-1">
                  Navidrome will automatically detect and import this playlist
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="mb-6 flex flex-wrap gap-4 items-center">
          <div className="flex-1 min-w-64">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search tracks, artists, or albums..."
                value={localSearchTerm}
                onChange={(e) => handleSearchInput(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-spotify-light border border-gray-600 rounded-lg text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-gray-300 text-sm">Showing {pageFilteredItems.length} of {totalItems}</span>
            <label className="text-gray-300 text-sm">Page size</label>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(parseInt(e.target.value)); setCurrentPage(1); }}
              className="bg-spotify-light border border-gray-600 rounded px-2 py-1 text-sm text-spotify-white"
            >
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
            </select>
            <button onClick={goPrev} className="px-2 py-1 bg-spotify-light border border-gray-600 rounded text-gray-200 disabled:opacity-50" disabled={currentPage === 1}>Prev</button>
            <span className="text-gray-300 text-sm">Page {currentPage} / {totalPages}</span>
            <button onClick={goNext} className="px-2 py-1 bg-spotify-light border border-gray-600 rounded text-gray-200 disabled:opacity-50" disabled={currentPage >= totalPages}>Next</button>
          </div>
          
          {state.selectedTracks.length > 0 && (
            <div className="flex gap-2">
              <button
                onClick={handleBulkDeleteByArtist}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Delete by Artist ({state.selectedTracks.length})
              </button>
              <button
                onClick={handleBulkDeleteByAlbum}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Delete by Album ({state.selectedTracks.length})
              </button>
              <button
                onClick={handleBulkDeleteBySong}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Delete Selected ({state.selectedTracks.length})
              </button>
            </div>
          )}
          
          <button
            onClick={onNavigateToExport}
            className="px-6 py-2 bg-spotify-green hover:bg-green-600 text-spotify-dark rounded-lg font-semibold transition-colors"
          >
            Export Playlist
          </button>
        </div>

        {/* Table */}
        <div className="bg-spotify-light rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-spotify-lighter">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={pageFilteredItems.length > 0 && pageFilteredItems.every(t => state.selectedTracks.includes(t.id))}
                      onChange={handleSelectAllPage}
                      className="rounded"
                    />
                  </th>
                  <th 
                    className="px-4 py-3 text-left text-sm font-semibold text-gray-200 cursor-pointer hover:text-spotify-white transition-colors"
                    onClick={() => handleSort('track_name')}
                  >
                    Track Name {state.sortConfig?.key === 'track_name' && (state.sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th className="px-4 py-3 text-left">
                    <div className="flex items-center gap-2">
                      <span 
                        className="text-sm font-semibold text-gray-200 cursor-pointer hover:text-spotify-white transition-colors"
                        onClick={() => handleSort('artist_name')}
                      >
                        Artist Name(s) {state.sortConfig?.key === 'artist_name' && (state.sortConfig.direction === 'asc' ? '↑' : '↓')}
                      </span>
                      <button
                        onClick={handleArtistFilterClick}
                        className={`p-1 rounded hover:bg-spotify-dark transition-colors ${
                          state.artistFilter.length > 0 ? 'text-spotify-green' : 'text-gray-400'
                        }`}
                        title="Filter by artist"
                      >
                        <Filter size={14} />
                      </button>
                    </div>
                  </th>
                  <th className="px-4 py-3 text-left">
                    <div className="flex items-center gap-2">
                      <span 
                        className="text-sm font-semibold text-gray-200 cursor-pointer hover:text-spotify-white transition-colors"
                        onClick={() => handleSort('album_name')}
                      >
                        Album {state.sortConfig?.key === 'album_name' && (state.sortConfig.direction === 'asc' ? '↑' : '↓')}
                      </span>
                      <button
                        onClick={handleAlbumFilterClick}
                        className={`p-1 rounded hover:bg-spotify-dark transition-colors ${
                          state.albumFilter.length > 0 ? 'text-spotify-green' : 'text-gray-400'
                        }`}
                        title="Filter by album"
                      >
                        <Filter size={14} />
                      </button>
                    </div>
                  </th>
                  <th 
                    className="px-4 py-3 text-left text-sm font-semibold text-gray-200 cursor-pointer hover:text-spotify-white transition-colors"
                    onClick={() => handleSort('duration_ms')}
                  >
                    Duration {state.sortConfig?.key === 'duration_ms' && (state.sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-200">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageFilteredItems.map((track, index) => (
                  <tr key={track.id} className={index % 2 === 0 ? 'bg-spotify-light' : 'bg-spotify-lighter'}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={state.selectedTracks.includes(track.id)}
                        onChange={() => handleSelectTrack(track.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="px-4 py-3">
                      {editingId === track.id ? (
                        <input
                          type="text"
                          value={editValues.track_name || ''}
                          onChange={(e) => setEditValues({ ...editValues, track_name: e.target.value })}
                          className="bg-spotify-dark border border-gray-600 rounded px-2 py-1 text-sm w-full"
                        />
                      ) : (
                        <span className="text-gray-200">{track.track_name}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {editingId === track.id ? (
                        <input
                          type="text"
                          value={editValues.artist_name || ''}
                          onChange={(e) => setEditValues({ ...editValues, artist_name: e.target.value })}
                          className="bg-spotify-dark border border-gray-600 rounded px-2 py-1 text-sm w-full"
                        />
                      ) : (
                        <span className="text-gray-200">{track.artist_name}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {editingId === track.id ? (
                        <input
                          type="text"
                          value={editValues.album_name || ''}
                          onChange={(e) => setEditValues({ ...editValues, album_name: e.target.value })}
                          className="bg-spotify-dark border border-gray-600 rounded px-2 py-1 text-sm w-full"
                        />
                      ) : (
                        <span className="text-gray-200">{track.album_name}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-sm">
                      {formatDuration(track.duration_ms)}
                    </td>
                    <td className="px-4 py-3">
                      {editingId === track.id ? (
                        <div className="flex gap-2">
                          <button
                            onClick={handleSaveEdit}
                            className="p-1 text-green-500 hover:text-green-400"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="p-1 text-red-500 hover:text-red-400"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(track)}
                            className="p-1 text-gray-400 hover:text-spotify-white transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(track.id)}
                            className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {filteredAndSortedData.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-400">No tracks found matching your search criteria.</p>
          </div>
        )}

        {/* Active Filters Display */}
        {(state.artistFilter.length > 0 || state.albumFilter.length > 0) && (
          <div className="mt-4 p-4 bg-spotify-lighter rounded-lg">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-gray-300 text-sm">Active filters:</span>
              {state.artistFilter.length > 0 && (
                <div className="flex items-center gap-2 bg-spotify-dark px-3 py-1 rounded-full">
                  <span className="text-spotify-white text-sm">
                    Artists ({state.artistFilter.length})
                  </span>
                  <button
                    onClick={clearArtistFilter}
                    className="text-gray-400 hover:text-spotify-white transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              {state.albumFilter.length > 0 && (
                <div className="flex items-center gap-2 bg-spotify-dark px-3 py-1 rounded-full">
                  <span className="text-spotify-white text-sm">
                    Albums ({state.albumFilter.length})
                  </span>
                  <button
                    onClick={clearAlbumFilter}
                    className="text-gray-400 hover:text-spotify-white transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              {(state.artistFilter.length > 0 || state.albumFilter.length > 0) && (
                <button
                  onClick={() => {
                    clearArtistFilter();
                    clearAlbumFilter();
                  }}
                  className="text-gray-400 hover:text-spotify-white text-sm transition-colors"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>
        )}

        {/* Filter Popups */}
        <FilterPopup
          isOpen={showArtistFilter}
          onClose={() => setShowArtistFilter(false)}
          title="Filter by Artist"
          items={uniqueArtistsList}
          selectedItems={state.artistFilter}
          onApply={handleArtistFilterApply}
        />

        <FilterPopup
          isOpen={showAlbumFilter}
          onClose={() => setShowAlbumFilter(false)}
          title="Filter by Album"
          items={uniqueAlbumsList}
          selectedItems={state.albumFilter}
          onApply={handleAlbumFilterApply}
        />
      </div>
    </div>
  );
};

export default EditorPage;