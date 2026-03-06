import React, { useState, useCallback } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Download, Music, Settings, Edit3, Film } from 'lucide-react';
import { parseCSV, processTracks } from '../api/services/csvService';
import { useApp } from '../contexts/AppContext';
import { PlaylistData } from '../types';

interface UploadPageProps {
  onUploadComplete: (workflow: 'edit-only' | 'download-missing') => void;
  onNavigateToMedia?: () => void;
}

const UploadPage: React.FC<UploadPageProps> = ({ onUploadComplete, onNavigateToMedia }) => {
  const { dispatch } = useApp();
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<PlaylistData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workflowChoice, setWorkflowChoice] = useState<'edit-only' | 'download-missing' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [generateM3U, setGenerateM3U] = useState(true);
  const [playlistName, setPlaylistName] = useState('');

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please upload a CSV file');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const data = await parseCSV(file);
      setPreview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse CSV file');
      setPreview(null);
    } finally {
      setIsUploading(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFile(files[0]);
    }
  }, [handleFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleConfirmUpload = async () => {
    if (preview && workflowChoice) {
      setIsProcessing(true);
      dispatch({ type: 'SET_DATA', payload: preview });
      
      try {
        if (workflowChoice === 'download-missing') {
          // Trigger backend CSV processing to fetch missing songs
          const m3uOptions = generateM3U ? {
            generateM3U: true,
            playlistName: playlistName || preview.originalFilename?.replace('.csv', '') || 'Downloaded Playlist',
            allTracks: preview.tracks // Pass complete playlist for M3U generation
          } : undefined;
          
          const result = await processTracks(preview.tracks, m3uOptions);
          
          // Store M3U result in state if successful
          if (result.success && result.data?.m3uPath) {
            dispatch({ 
              type: 'SET_M3U_PATH', 
              payload: result.data.m3uPath 
            });
          }
        }
        // For 'edit-only', we just proceed to editor without downloading
        onUploadComplete(workflowChoice);
      } catch (error) {
        console.error('Processing failed:', error);
        // Still proceed to editor even if download fails
        onUploadComplete(workflowChoice);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-spotify-dark p-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-spotify-white mb-4">
            Spotify Playlist Editor
          </h1>
          <p className="text-gray-300 text-lg mb-6">
            Upload your Exportify CSV file to start editing your playlist
          </p>
          {onNavigateToMedia && (
            <button
              onClick={onNavigateToMedia}
              className="bg-spotify-green hover:bg-green-600 text-spotify-dark px-6 py-3 rounded-full font-semibold transition-colors flex items-center justify-center mx-auto"
            >
              <Film className="w-5 h-5 mr-2" />
              Media Management
            </button>
          )}
        </div>

        {/* Upload Area */}
        <div
          className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
            isDragOver
              ? 'border-spotify-green bg-spotify-green/10'
              : 'border-gray-600 hover:border-gray-500'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <Upload className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-spotify-white mb-2">
            {isDragOver ? 'Drop your file here' : 'Drag and drop your CSV file here'}
          </h3>
          <p className="text-gray-400 mb-6">or</p>
          <label className="cursor-pointer">
            <span className="bg-spotify-green hover:bg-green-600 text-spotify-dark px-6 py-3 rounded-full font-semibold transition-colors">
              Browse Files
            </span>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileInput}
              className="hidden"
              disabled={isUploading}
            />
          </label>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-4 p-4 bg-red-900/50 border border-red-500 rounded-lg flex items-center">
            <AlertCircle className="w-5 h-5 text-red-500 mr-3" />
            <span className="text-red-200">{error}</span>
          </div>
        )}

        {/* Loading */}
        {isUploading && (
          <div className="mt-4 p-4 bg-spotify-light rounded-lg text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-spotify-green mx-auto mb-2"></div>
            <p className="text-gray-300">Processing your CSV file...</p>
          </div>
        )}

        {/* Preview */}
        {preview && !isUploading && (
          <div className="mt-8">
            <div className="flex items-center mb-4">
              <CheckCircle className="w-6 h-6 text-green-500 mr-2" />
              <h3 className="text-xl font-semibold text-spotify-white">
                File Preview - First 5 rows
              </h3>
            </div>
            
            <div className="bg-spotify-light rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-spotify-lighter">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-200">Track Name</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-200">Artist</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-200">Album</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-200">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.tracks.slice(0, 5).map((track, index) => (
                      <tr key={track.id} className={index % 2 === 0 ? 'bg-spotify-light' : 'bg-spotify-lighter'}>
                        <td className="px-4 py-3 text-sm text-gray-200">{track.track_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-200">{track.artist_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-200">{track.album_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-200">
                          {Math.floor(track.duration_ms / 60000)}:{((track.duration_ms % 60000) / 1000).toFixed(0).padStart(2, '0')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-gray-300 text-center mb-6">
                Found {preview.tracks.length} tracks in your playlist
              </p>
              
              {/* Workflow Selection */}
              <div className="bg-spotify-lighter rounded-lg p-6 mb-6">
                <h3 className="text-lg font-semibold text-spotify-white mb-4 flex items-center">
                  <Settings className="w-5 h-5 mr-2" />
                  Choose Your Workflow
                </h3>
                
                <div className="space-y-4">
                  <label className="flex items-start cursor-pointer">
                    <input
                      type="radio"
                      name="workflow"
                      value="edit-only"
                      checked={workflowChoice === 'edit-only'}
                      onChange={(e) => setWorkflowChoice(e.target.value as 'edit-only' | 'download-missing')}
                      className="mt-1 mr-3"
                    />
                    <div className="flex-1">
                      <div className="flex items-center mb-1">
                        <Edit3 className="w-4 h-4 text-spotify-green mr-2" />
                        <span className="text-spotify-white font-medium">Edit Only</span>
                      </div>
                      <p className="text-gray-400 text-sm">
                        Import your CSV for editing and export. No song downloading will occur.
                      </p>
                    </div>
                  </label>
                  
                  <label className="flex items-start cursor-pointer">
                    <input
                      type="radio"
                      name="workflow"
                      value="download-missing"
                      checked={workflowChoice === 'download-missing'}
                      onChange={(e) => setWorkflowChoice(e.target.value as 'edit-only' | 'download-missing')}
                      className="mt-1 mr-3"
                    />
                    <div className="flex-1">
                      <div className="flex items-center mb-1">
                        <Download className="w-4 h-4 text-spotify-green mr-2" />
                        <span className="text-spotify-white font-medium">Download Missing Songs</span>
                      </div>
                      <p className="text-gray-400 text-sm">
                        Edit your playlist AND automatically download missing songs using yt-dlp and FFmpeg.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* M3U Options (only show for download-missing workflow) */}
              {workflowChoice === 'download-missing' && (
                <div className="bg-spotify-lighter rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-spotify-white mb-4 flex items-center">
                    <Music className="w-5 h-5 mr-2" />
                    Playlist Options
                  </h3>
                  
                  <div className="space-y-4">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={generateM3U}
                        onChange={(e) => setGenerateM3U(e.target.checked)}
                        className="mr-3"
                      />
                      <div className="flex-1">
                        <span className="text-spotify-white font-medium">Create M3U Playlist</span>
                        <p className="text-gray-400 text-sm mt-1">
                          Generate an M3U playlist file for Navidrome import
                        </p>
                      </div>
                    </label>
                    
                    {generateM3U && (
                      <div className="ml-6">
                        <label className="block text-gray-300 mb-2">Playlist Name</label>
                        <input
                          type="text"
                          placeholder="Enter playlist name..."
                          value={playlistName}
                          onChange={(e) => setPlaylistName(e.target.value)}
                          className="w-full px-3 py-2 bg-spotify-dark border border-gray-600 rounded text-spotify-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-spotify-green"
                        />
                        {!playlistName && (
                          <p className="text-gray-400 text-xs mt-1">
                            Default: "Downloaded Playlist"
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Action Buttons */}
              <div className="text-center">
                <button
                  onClick={handleConfirmUpload}
                  disabled={!workflowChoice || isProcessing}
                  className="bg-spotify-green hover:bg-green-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-spotify-dark px-8 py-3 rounded-full font-semibold transition-colors flex items-center justify-center mx-auto"
                >
                  {isProcessing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-spotify-dark mr-2"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      {workflowChoice === 'edit-only' ? (
                        <>
                          <Edit3 className="w-4 h-4 mr-2" />
                          Proceed to Editor
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4 mr-2" />
                          Download & Edit
                        </>
                      )}
                    </>
                  )}
                </button>
                
                {workflowChoice && !isProcessing && (
                  <p className="text-gray-400 text-sm mt-2">
                    {workflowChoice === 'edit-only' 
                      ? 'You\'ll be taken directly to the editor'
                      : 'Missing songs will be downloaded before editing'
                    }
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadPage;