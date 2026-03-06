// Simplified MP3 upload component for file-system-only organization
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { 
  Upload, 
  Music, 
  FileAudio, 
  AlertCircle, 
  CheckCircle, 
  Loader2, 
  Settings,
  Folder,
  BarChart3,
  Clock
} from 'lucide-react';
import mp3UploadService, { ScrapedMP3File, BatchUploadResult } from '../api/services/mp3UploadService';

interface MP3BatchUploadProps {
  onUploadComplete: (result: BatchUploadResult) => void;
}

interface UploadSettings {
  organizeByArtist: boolean;
  organizeByAlbum: boolean;
  enhanceMetadata: boolean;
  skipDuplicates: boolean;
}

const MP3BatchUpload: React.FC<MP3BatchUploadProps> = ({ onUploadComplete }) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [scrapedFiles, setScrapedFiles] = useState<ScrapedMP3File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadResult, setUploadResult] = useState<BatchUploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<UploadSettings>({
    organizeByArtist: true,
    organizeByAlbum: true,
    enhanceMetadata: true,
    skipDuplicates: true,
  });
  const [activeTab, setActiveTab] = useState<'upload' | 'progress' | 'history'>('upload');
  const [musicFolder, setMusicFolder] = useState<string>('');
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check server status on mount
  useEffect(() => {
    checkServerStatus();
    loadFolderStatus();
  }, []);

  const checkServerStatus = async () => {
    const isHealthy = await mp3UploadService.checkHealth();
    setServerStatus(isHealthy ? 'online' : 'offline');
  };

  const loadFolderStatus = async () => {
    const result = await mp3UploadService.getFolderStatus();
    if (result.success && result.data) {
      setMusicFolder(result.data.musicFolder);
    }
  };

  const isValidAudioFile = (file: File): boolean => {
    const validExtensions = ['.mp3', '.m4a', '.flac', '.ogg', '.opus', '.wma', '.aac'];
    const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    return validExtensions.includes(extension);
  };

  const processFiles = useCallback(async (files: File[]) => {
    if (serverStatus !== 'online') {
      setError('Server is offline. Please ensure the backend is running.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setActiveTab('progress');

    try {
      // Step 1: Upload files to server
      const uploadResult = await mp3UploadService.uploadFiles(files);
      
      if (!uploadResult.success) {
        throw new Error(uploadResult.error?.message || 'Upload failed');
      }

      const processedFiles = uploadResult.data!.files.filter((f: ScrapedMP3File) => f.processingStatus === 'completed');
      setScrapedFiles(processedFiles);

      // Step 2: Process and organize files
      const processResult = await mp3UploadService.processAndOrganize(processedFiles, settings);
      
      if (!processResult.success) {
        throw new Error(processResult.error?.message || 'Processing failed');
      }

      setUploadResult(processResult.data!);
      setIsProcessing(false);
      
      // Call completion callback
      onUploadComplete(processResult.data!);
      
      // Switch to history tab
      setActiveTab('history');
      
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to process files');
      setIsProcessing(false);
    }
  }, [serverStatus, settings, onUploadComplete]);

  const handleFileSelect = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const fileArray = Array.from(files);
      await processFiles(fileArray);
    }
  }, [processFiles]);

  const handleDrop = useCallback(async (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
    
    const items = event.dataTransfer.items;
    const files: File[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file && isValidAudioFile(file)) {
          files.push(file);
        }
      }
    }

    if (files.length > 0) {
      await processFiles(files);
    }
  }, [processFiles]);

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const formatDuration = (seconds?: number): string => {
    if (!seconds) return 'Unknown';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const SettingsPanel = () => (
    <div className="bg-spotify-light rounded-lg p-6 mb-6">
      <h3 className="text-lg font-semibold text-spotify-white mb-4 flex items-center">
        <Settings className="w-5 h-5 mr-2" />
        Upload Settings
      </h3>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Organization Settings */}
        <div>
          <h4 className="text-md font-medium text-gray-300 mb-3">File Organization</h4>
          <div className="space-y-3">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.organizeByArtist}
                onChange={(e) => setSettings(prev => ({ ...prev, organizeByArtist: e.target.checked }))}
                className="mr-3"
              />
              <span className="text-gray-200">Organize by Artist</span>
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.organizeByAlbum}
                onChange={(e) => setSettings(prev => ({ ...prev, organizeByAlbum: e.target.checked }))}
                className="mr-3"
              />
              <span className="text-gray-200">Organize by Album</span>
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.enhanceMetadata}
                onChange={(e) => setSettings(prev => ({ ...prev, enhanceMetadata: e.target.checked }))}
                className="mr-3"
              />
              <span className="text-gray-200">Enhance metadata from filename</span>
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={settings.skipDuplicates}
                onChange={(e) => setSettings(prev => ({ ...prev, skipDuplicates: e.target.checked }))}
                className="mr-3"
              />
              <span className="text-gray-200">Skip duplicate files</span>
            </label>
          </div>
        </div>

        {/* Server Status */}
        <div>
          <h4 className="text-md font-medium text-gray-300 mb-3">Server Status</h4>
          <div className="flex items-center p-3 bg-spotify-lighter rounded">
            <div className={`w-3 h-3 rounded-full mr-2 ${
              serverStatus === 'online' ? 'bg-green-400' : 
              serverStatus === 'checking' ? 'bg-yellow-400' : 'bg-red-400'
            }`} />
            <span className="text-gray-200 text-sm">
              {serverStatus === 'checking' ? 'Checking...' :
               serverStatus === 'online' ? 'Backend Online' : 'Backend Offline'}
            </span>
          </div>
          {musicFolder && (
            <div className="mt-3 p-3 bg-spotify-lighter rounded">
              <div className="flex items-center">
                <Folder className="w-4 h-4 text-gray-400 mr-2" />
                <span className="text-gray-200 text-sm truncate">{musicFolder}</span>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                Files will be organized in this folder. Navidrome will automatically detect new files.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const ProgressPanel = () => (
    <div className="space-y-6">
      {isProcessing && (
        <div className="bg-spotify-light rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-spotify-white">Processing Files</h3>
            <span className="text-gray-400">
              {scrapedFiles.length} files ready
            </span>
          </div>
          
          <div className="mb-4">
            <div className="bg-spotify-lighter rounded-full h-2 mb-2">
              <div 
                className="bg-spotify-green h-2 rounded-full transition-all duration-300 animate-pulse"
                style={{ width: '100%' }}
              />
            </div>
            <div className="flex justify-between text-sm text-gray-400">
              <span>Organizing files...</span>
              <span>This may take a moment</span>
            </div>
          </div>

          <div className="flex items-center text-sm text-gray-300">
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
            Processing and organizing files in music folder...
          </div>
        </div>
      )}

      {scrapedFiles.length > 0 && (
        <div className="bg-spotify-light rounded-lg p-6">
          <h4 className="text-md font-semibold text-spotify-white mb-4">Files Ready</h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {scrapedFiles.map((file, index) => (
              <div key={index} className="flex items-center justify-between p-2 bg-spotify-lighter rounded">
                <div className="flex items-center min-w-0">
                  <FileAudio className="w-4 h-4 text-gray-400 mr-2 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-white text-sm truncate">
                      {file.metadata?.title || file.originalFilename}
                    </p>
                    <p className="text-gray-400 text-xs truncate">
                      {file.metadata?.artist} • {formatDuration(file.metadata?.duration)}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-gray-400">
                  {formatFileSize(file.fileSize)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const HistoryPanel = () => (
    <div className="bg-spotify-light rounded-lg p-6">
      <h3 className="text-lg font-semibold text-spotify-white mb-4 flex items-center">
        <BarChart3 className="w-5 h-5 mr-2" />
        Upload Results
      </h3>
      
      {uploadResult ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-spotify-lighter rounded p-3 text-center">
              <div className="text-2xl font-bold text-spotify-green">{uploadResult.totalFiles}</div>
              <div className="text-xs text-gray-400">Total Files</div>
            </div>
            <div className="bg-spotify-lighter rounded p-3 text-center">
              <div className="text-2xl font-bold text-green-400">{uploadResult.successfulFiles}</div>
              <div className="text-xs text-gray-400">Successful</div>
            </div>
            <div className="bg-spotify-lighter rounded p-3 text-center">
              <div className="text-2xl font-bold text-yellow-400">{uploadResult.duplicateFiles}</div>
              <div className="text-xs text-gray-400">Duplicates</div>
            </div>
            <div className="bg-spotify-lighter rounded p-3 text-center">
              <div className="text-2xl font-bold text-red-400">{uploadResult.failedFiles}</div>
              <div className="text-xs text-gray-400">Failed</div>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm text-gray-400">
            <div className="flex items-center">
              <Clock className="w-4 h-4 mr-1" />
              Processing time: {Math.round(uploadResult.processingTime / 1000)}s
            </div>
          </div>

          <div className="bg-spotify-lighter border border-spotify-green/30 rounded p-4">
            <div className="flex items-center text-green-400 mb-2">
              <CheckCircle className="w-4 h-4 mr-2" />
              <span className="font-medium">Navidrome Integration</span>
            </div>
            <p className="text-gray-300 text-sm">
              Files have been organized in your music folder. Navidrome will automatically detect these files during its next scan.
            </p>
          </div>

          {uploadResult.results.filter(r => r.status === 'failed').length > 0 && (
            <div className="bg-red-900/20 border border-red-500/30 rounded p-4">
              <h4 className="text-red-400 font-medium mb-2">Failed Files</h4>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {uploadResult.results
                  .filter(r => r.status === 'failed')
                  .map((result, index) => (
                    <div key={index} className="text-sm text-red-300">
                      <span className="font-medium">{result.originalFilename}</span>
                      {result.error && <span className="ml-2 text-red-400">({result.error})</span>}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8">
          <BarChart3 className="w-12 h-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">No upload results available</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-spotify-dark p-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-spotify-white mb-4">
            MP3 Batch Upload
          </h1>
          <p className="text-gray-300 text-lg">
            Upload multiple MP3 files and organize them in your music folder
          </p>
        </div>

        {/* Server Status */}
        {serverStatus === 'offline' && (
          <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-lg flex items-center">
            <AlertCircle className="w-5 h-5 text-red-500 mr-3" />
            <span className="text-red-200">
              Backend server is offline. Please ensure the server is running on port 3001.
            </span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex justify-center mb-6">
          <div className="bg-spotify-light rounded-lg p-1 flex">
            {[
              { key: 'upload', label: 'Upload', icon: Upload },
              { key: 'progress', label: 'Progress', icon: Clock },
              { key: 'history', label: 'Results', icon: BarChart3 },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key as any)}
                className={`px-4 py-2 rounded-md flex items-center transition-colors ${
                  activeTab === key
                    ? 'bg-spotify-green text-spotify-dark'
                    : 'text-gray-300 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 mr-2" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Settings Toggle */}
        <div className="flex justify-between items-center mb-6">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center text-gray-300 hover:text-white"
          >
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </button>
          <div className="text-sm text-green-400 flex items-center">
            <CheckCircle className="w-4 h-4 mr-1" />
            File System Mode
          </div>
        </div>

        {/* Settings Panel */}
        {showSettings && <SettingsPanel />}

        {/* Tab Content */}
        {activeTab === 'upload' && (
          <>
            {/* Upload Area */}
            <div
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors mb-8 ${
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
                {isDragOver ? 'Drop your MP3 files here' : 'Drag and drop MP3 files here'}
              </h3>
              <p className="text-gray-400 mb-6">or</p>
              <label className="cursor-pointer">
                <span className="bg-spotify-green hover:bg-green-600 text-spotify-dark px-6 py-3 rounded-full font-semibold transition-colors inline-block">
                  Browse Files
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={isProcessing || serverStatus !== 'online'}
                />
              </label>
            </div>

            {/* Error Message */}
            {error && (
              <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-lg flex items-center">
                <AlertCircle className="w-5 h-5 text-red-500 mr-3" />
                <span className="text-red-200">{error}</span>
              </div>
            )}

            {/* Loading */}
            {isProcessing && (
              <div className="mb-6 p-4 bg-spotify-light rounded-lg text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-spotify-green mx-auto mb-2"></div>
                <p className="text-gray-300">Processing your MP3 files...</p>
              </div>
            )}
          </>
        )}

        {activeTab === 'progress' && <ProgressPanel />}
        {activeTab === 'history' && <HistoryPanel />}
      </div>
    </div>
  );
};

export default MP3BatchUpload;