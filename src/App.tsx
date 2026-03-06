import React, { useState } from 'react';
import { Music, Film } from 'lucide-react';
import { AppProvider } from './contexts/AppContext';
import UploadPage from './pages/UploadPage';
import EditorPage from './pages/EditorPage';
import ExportPage from './pages/ExportPage';
import MediaManagement from './pages/MediaManagement';

function App() {
  const [activeTab, setActiveTab] = useState<'music' | 'media'>('music');
  const [currentMusicPage, setCurrentMusicPage] = useState<'upload' | 'editor' | 'export'>('upload');
  const [workflowType, setWorkflowType] = useState<'edit-only' | 'download-missing' | null>(null);

  const handleUploadComplete = (workflow: 'edit-only' | 'download-missing') => {
    setWorkflowType(workflow);
    setCurrentMusicPage('editor');
  };

  const handleNavigateToExport = () => {
    setCurrentMusicPage('export');
  };

  const handleNavigateBack = () => {
    setCurrentMusicPage('editor');
  };

  const handleNavigateFromMedia = () => {
    setCurrentMusicPage('upload');
  };

  return (
    <AppProvider>
      <div className="min-h-screen bg-spotify-dark">
        {/* Tab Navigation */}
        <div className="bg-spotify-light border-b border-gray-700">
          <div className="max-w-7xl mx-auto px-8">
            <div className="flex">
              <button
                onClick={() => setActiveTab('music')}
                className={`px-6 py-4 font-semibold transition-colors flex items-center border-b-2 ${
                  activeTab === 'music'
                    ? 'text-spotify-green border-spotify-green'
                    : 'text-gray-400 hover:text-spotify-white border-transparent'
                }`}
              >
                <Music className="w-5 h-5 mr-2" />
                Music
              </button>
              <button
                onClick={() => setActiveTab('media')}
                className={`px-6 py-4 font-semibold transition-colors flex items-center border-b-2 ${
                  activeTab === 'media'
                    ? 'text-spotify-green border-spotify-green'
                    : 'text-gray-400 hover:text-spotify-white border-transparent'
                }`}
              >
                <Film className="w-5 h-5 mr-2" />
                Media
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        {activeTab === 'music' && (
          <div>
            {currentMusicPage === 'upload' && (
              <UploadPage onUploadComplete={handleUploadComplete} />
            )}
            {currentMusicPage === 'editor' && (
              <EditorPage onNavigateToExport={handleNavigateToExport} workflowType={workflowType} />
            )}
            {currentMusicPage === 'export' && (
              <ExportPage onNavigateBack={handleNavigateBack} />
            )}
          </div>
        )}

        {activeTab === 'media' && (
          <MediaManagement 
            onNavigateBack={() => setActiveTab('music')} 
            onNavigateToEditor={() => {
              setActiveTab('music');
              setCurrentMusicPage('editor');
            }}
          />
        )}
      </div>
    </AppProvider>
  );
}

export default App;
