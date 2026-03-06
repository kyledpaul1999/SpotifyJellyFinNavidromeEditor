import React, { useState, useEffect } from 'react';
import { Film, Tv, Upload, Folder, Search, Plus, Settings, Play, Trash2, Edit3, Music } from 'lucide-react';

interface MediaFile {
  id: number;
  title: string;
  year?: number;
  file_path: string;
  file_name: string;
  resolution?: string;
  duration_seconds?: number;
  created_at: string;
}

interface TVShow {
  id: number;
  title: string;
  year?: number;
  total_seasons: number;
  total_episodes: number;
  status: string;
  created_at: string;
  seasons?: Season[];
}

interface Season {
  id: number;
  season_number: number;
  season_name: string;
  episode_count: number;
  episodes?: Episode[];
}

interface Episode {
  id: number;
  episode_number: number;
  title: string;
  file_path: string;
  file_name: string;
  season_number: number;
}

interface MediaManagementProps {
  onNavigateBack?: () => void;
  onNavigateToEditor?: () => void;
}

const MediaManagement: React.FC<MediaManagementProps> = ({ onNavigateBack, onNavigateToEditor }) => {
  const [activeTab, setActiveTab] = useState<'movies' | 'tvshows'>('movies');
  const [movies, setMovies] = useState<MediaFile[]>([]);
  const [tvShows, setTvShows] = useState<TVShow[]>([]);
  const [selectedShow, setSelectedShow] = useState<TVShow | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<Season | null>(null);
  const [showEpisodes, setShowEpisodes] = useState<Episode[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadType, setUploadType] = useState<'movie' | 'tv_show'>('movie');
  const [uploadTitle, setUploadTitle] = useState('');

  // Fetch movies
  const fetchMovies = async () => {
    try {
      const response = await fetch('/api/media/movies');
      const data = await response.json();
      if (data.success) {
        setMovies(data.data.movies);
      }
    } catch (error) {
      console.error('Failed to fetch movies:', error);
    }
  };

  // Fetch TV shows
  const fetchTVShows = async () => {
    try {
      const response = await fetch('/api/media/tv-shows');
      const data = await response.json();
      if (data.success) {
        setTvShows(data.data.shows);
      }
    } catch (error) {
      console.error('Failed to fetch TV shows:', error);
    }
  };

  // Delete movie
  const deleteMovie = async (movieId: number) => {
    try {
      const response = await fetch(`/api/media/movies/${movieId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        fetchMovies();
      }
    } catch (error) {
      console.error('Failed to delete movie:', error);
    }
  };

  // Delete episode
  const deleteEpisode = async (episodeId: number) => {
    try {
      const response = await fetch(`/api/media/episodes/${episodeId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        if (selectedShow && selectedSeason) {
          fetchEpisodes(selectedShow.id, selectedSeason.id);
        }
      }
    } catch (error) {
      console.error('Failed to delete episode:', error);
    }
  };

  // Fetch seasons for a TV show
  const fetchSeasons = async (showId: number) => {
    try {
      const response = await fetch(`/api/media/tv-shows/${showId}/seasons`);
      const data = await response.json();
      if (data.success) {
        // Update the selected show with seasons data
        setSelectedShow(prev => prev ? {...prev, seasons: data.data.seasons} : null);
      }
    } catch (error) {
      console.error('Failed to fetch seasons:', error);
    }
  };

  // Fetch episodes for a season
  const fetchEpisodes = async (showId: number, seasonId: number) => {
    try {
      const response = await fetch(`/api/media/tv-shows/${showId}/seasons/${seasonId}/episodes`);
      const data = await response.json();
      if (data.success) {
        setShowEpisodes(data.data.episodes);
      }
    } catch (error) {
      console.error('Failed to fetch episodes:', error);
    }
  };

  useEffect(() => {
    if (activeTab === 'movies') {
      fetchMovies();
    } else {
      fetchTVShows();
    }
  }, [activeTab]);

  useEffect(() => {
    if (selectedShow) {
      fetchSeasons(selectedShow.id);
    }
  }, [selectedShow]);

  useEffect(() => {
    if (selectedShow && selectedSeason) {
      fetchEpisodes(selectedShow.id, selectedSeason.id);
    }
  }, [selectedShow, selectedSeason]);

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }
    formData.append('mediaType', uploadType);
    formData.append('title', uploadTitle || 'New Media');

    try {
      const response = await fetch('/api/media/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (data.success) {
        // Refresh data
        if (activeTab === 'movies') {
          fetchMovies();
        } else {
          fetchTVShows();
        }
        closeUploadModal();
      }
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  // Close upload modal and reset state
  const closeUploadModal = () => {
    setShowUploadModal(false);
    setUploadTitle('');
    setUploadType('movie');
    setIsUploading(false);
    setUploadProgress(0);
  };

  // Filter content based on search
  const filteredMovies = movies.filter(movie =>
    movie.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredTVShows = tvShows.filter(show =>
    show.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-spotify-dark p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold text-spotify-white mb-4">
              Media Management
            </h1>
            <p className="text-gray-300">
              Organize your movies and TV shows for Jellyfin integration
            </p>
          </div>
          {onNavigateToEditor && (
            <button
              onClick={onNavigateToEditor}
              className="bg-spotify-green hover:bg-green-600 text-spotify-dark px-4 py-2 rounded-lg font-semibold transition-colors flex items-center"
            >
              <Music className="w-4 h-4 mr-2" />
              Back to Editor
            </button>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap gap-4 mb-8">
          {/* Search */}
          <div className="flex-1 min-w-64">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search movies or TV shows..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-spotify-light border border-gray-600 rounded-lg text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
              />
            </div>
          </div>

          {/* Upload Button */}
          <button
            onClick={() => setShowUploadModal(true)}
            className="bg-spotify-green hover:bg-green-600 text-spotify-dark px-6 py-2 rounded-lg font-semibold transition-colors flex items-center"
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload Media
          </button>
        </div>

        {/* Tabs */}
        <div className="flex mb-6 border-b border-gray-700">
          <button
            onClick={() => setActiveTab('movies')}
            className={`px-6 py-3 font-semibold transition-colors flex items-center ${
              activeTab === 'movies'
                ? 'text-spotify-green border-b-2 border-spotify-green'
                : 'text-gray-400 hover:text-spotify-white'
            }`}
          >
            <Film className="w-5 h-5 mr-2" />
            Movies ({movies.length})
          </button>
          <button
            onClick={() => setActiveTab('tvshows')}
            className={`px-6 py-3 font-semibold transition-colors flex items-center ${
              activeTab === 'tvshows'
                ? 'text-spotify-green border-b-2 border-spotify-green'
                : 'text-gray-400 hover:text-spotify-white'
            }`}
          >
            <Tv className="w-5 h-5 mr-2" />
            TV Shows ({tvShows.length})
          </button>
        </div>

        {/* Content */}
        {activeTab === 'movies' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredMovies.map((movie) => (
              <div key={movie.id} className="bg-spotify-light rounded-lg p-4 hover:bg-spotify-lighter transition-colors">
                <div className="flex items-start justify-between mb-3">
                  <Film className="w-8 h-8 text-spotify-green" />
                  <div className="flex gap-2">
                    <button className="text-gray-400 hover:text-spotify-green">
                      <Play className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMovie(movie.id);
                      }}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <h3 className="text-spotify-white font-semibold mb-2 line-clamp-2">
                  {movie.title}
                </h3>
                {movie.year && (
                  <p className="text-gray-400 text-sm mb-2">{movie.year}</p>
                )}
                <div className="text-xs text-gray-500 space-y-1">
                  {movie.resolution && <p>Resolution: {movie.resolution}</p>}
                  {movie.duration_seconds && (
                    <p>Duration: {Math.floor(movie.duration_seconds / 60)} min</p>
                  )}
                  <p>Added: {new Date(movie.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'tvshows' && (
          <div className="space-y-6">
            {/* TV Shows List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTVShows.map((show) => (
                <div
                  key={show.id}
                  className="bg-spotify-light rounded-lg p-4 hover:bg-spotify-lighter transition-colors cursor-pointer"
                  onClick={() => setSelectedShow(show)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <Tv className="w-8 h-8 text-spotify-green" />
                    <div className="flex gap-2">
                      <span className="bg-spotify-green text-spotify-dark px-2 py-1 rounded text-xs font-semibold">
                        {show.total_seasons} Seasons
                      </span>
                    </div>
                  </div>
                  <h3 className="text-spotify-white font-semibold mb-2">
                    {show.title}
                  </h3>
                  {show.year && (
                    <p className="text-gray-400 text-sm mb-2">{show.year}</p>
                  )}
                  <div className="text-xs text-gray-500 space-y-1">
                    <p>{show.total_episodes} Episodes</p>
                    <p>Status: {show.status}</p>
                    <p>Added: {new Date(show.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Selected Show Details */}
            {selectedShow && (
              <div className="bg-spotify-lighter rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-bold text-spotify-white">
                    {selectedShow.title}
                  </h2>
                  <button
                    onClick={() => setSelectedShow(null)}
                    className="text-gray-400 hover:text-spotify-white"
                  >
                    ✕
                  </button>
                </div>

                {/* Seasons */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tvShows.find(show => show.id === selectedShow.id)?.seasons?.map((season) => (
                    <div
                      key={season.id}
                      className="bg-spotify-light rounded-lg p-4 cursor-pointer hover:bg-spotify-dark transition-colors"
                      onClick={() => setSelectedSeason(season)}
                    >
                      <h3 className="text-spotify-white font-semibold mb-2">
                        {season.season_name}
                      </h3>
                      <p className="text-gray-400 text-sm">
                        {season.episode_count} Episodes
                      </p>
                    </div>
                  )) || (
                    <div className="text-gray-400">
                      No seasons found. Upload episodes to create seasons.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Selected Season Episodes */}
            {selectedSeason && (
              <div className="bg-spotify-lighter rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-spotify-white">
                    {selectedSeason.season_name} - Episodes
                  </h3>
                  <button
                    onClick={() => setSelectedSeason(null)}
                    className="text-gray-400 hover:text-spotify-white"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2">
                  {showEpisodes.map((episode) => (
                    <div key={episode.id} className="flex items-center justify-between bg-spotify-light rounded p-3">
                      <div className="flex items-center">
                        <Play className="w-4 h-4 text-spotify-green mr-3" />
                        <div>
                          <p className="text-spotify-white font-medium">
                            Episode {episode.episode_number}: {episode.title}
                          </p>
                          <p className="text-gray-400 text-sm">
                            {episode.file_name}
                          </p>
                        </div>
                      </div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteEpisode(episode.id);
                        }}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Upload Modal */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-spotify-light rounded-lg p-6 max-w-md w-full mx-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-spotify-white">
                  Upload Media
                </h3>
                <button
                  onClick={closeUploadModal}
                  className="text-gray-400 hover:text-spotify-white"
                >
                  ✕
                </button>
              </div>

              {/* Media Type Selection */}
              <div className="mb-4">
                <label className="block text-gray-300 mb-2">Media Type</label>
                <div className="flex gap-4">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value="movie"
                      checked={uploadType === 'movie'}
                      onChange={(e) => setUploadType(e.target.value as 'movie' | 'tv_show')}
                      className="mr-2"
                    />
                    <span className="text-spotify-white">Movie</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value="tv_show"
                      checked={uploadType === 'tv_show'}
                      onChange={(e) => setUploadType(e.target.value as 'movie' | 'tv_show')}
                      className="mr-2"
                    />
                    <span className="text-spotify-white">TV Show</span>
                  </label>
                </div>
              </div>

              {/* Title Input */}
              <div className="mb-4">
                <label className="block text-gray-300 mb-2">Title</label>
                <input
                  type="text"
                  placeholder="Enter movie/show title..."
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-4 py-2 bg-spotify-dark border border-gray-600 rounded-lg text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
                />
              </div>

              {/* File Input */}
              <div className="mb-4">
                <label className="block text-gray-300 mb-2">Select Files</label>
                <input
                  type="file"
                  multiple
                  accept=".mp4,.mkv,.avi,.mov,.wmv,.flv,.m4v,.webm,.srt,.vtt,.ass,.ssa,.sub"
                  onChange={handleFileUpload}
                  disabled={isUploading}
                  className="w-full text-spotify-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-spotify-green file:text-spotify-dark hover:file:bg-green-600"
                />
              </div>

              {isUploading && (
                <div className="mb-4">
                  <div className="bg-spotify-dark rounded-lg p-3">
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-spotify-green mr-3"></div>
                      <span className="text-spotify-white">Uploading and processing files...</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="text-sm text-gray-400">
                <p>Supported formats: MP4, MKV, AVI, MOV, WMV, FLV, M4V, WEBM</p>
                <p>Subtitles: SRT, VTT, ASS, SSA, SUB</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MediaManagement;