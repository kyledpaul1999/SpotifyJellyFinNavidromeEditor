import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { AppState, PlaylistData, PlaylistTrack } from '../types';

type AppAction = 
  | { type: 'SET_DATA'; payload: PlaylistData }
  | { type: 'SET_FILTERED_DATA'; payload: PlaylistTrack[] }
  | { type: 'SET_SORT_CONFIG'; payload: { key: keyof PlaylistTrack; direction: 'asc' | 'desc' } | null }
  | { type: 'SET_SEARCH_TERM'; payload: string }
  | { type: 'SET_SELECTED_TRACKS'; payload: string[] }
  | { type: 'ADD_SELECTED_TRACK'; payload: string }
  | { type: 'REMOVE_SELECTED_TRACK'; payload: string }
  | { type: 'CLEAR_SELECTED_TRACKS' }
  | { type: 'DELETE_TRACK'; payload: string }
  | { type: 'DELETE_TRACKS'; payload: string[] }
  | { type: 'UPDATE_TRACK'; payload: { id: string; updates: Partial<PlaylistTrack> } }
  | { type: 'SET_ARTIST_FILTER'; payload: string[] }
  | { type: 'SET_ALBUM_FILTER'; payload: string[] }
  | { type: 'SET_M3U_PATH'; payload: string | null }
  | { type: 'RESET_STATE' };

const initialState: AppState = {
  currentData: null,
  filteredData: [],
  sortConfig: null,
  searchTerm: '',
  selectedTracks: [],
  artistFilter: [],
  albumFilter: [],
  m3uPath: null,
};

const appReducer = (state: AppState, action: AppAction): AppState => {
  switch (action.type) {
    case 'SET_DATA':
      return {
        ...state,
        currentData: action.payload,
        filteredData: action.payload.tracks,
      };
    case 'SET_FILTERED_DATA':
      return {
        ...state,
        filteredData: action.payload,
      };
    case 'SET_SORT_CONFIG':
      return {
        ...state,
        sortConfig: action.payload,
      };
    case 'SET_SEARCH_TERM':
      return {
        ...state,
        searchTerm: action.payload,
      };
    case 'SET_SELECTED_TRACKS':
      return {
        ...state,
        selectedTracks: action.payload,
      };
    case 'ADD_SELECTED_TRACK':
      return {
        ...state,
        selectedTracks: [...state.selectedTracks, action.payload],
      };
    case 'REMOVE_SELECTED_TRACK':
      return {
        ...state,
        selectedTracks: state.selectedTracks.filter(id => id !== action.payload),
      };
    case 'CLEAR_SELECTED_TRACKS':
      return {
        ...state,
        selectedTracks: [],
      };
    case 'DELETE_TRACK':
      if (!state.currentData) return state;
      const updatedTracks = state.currentData.tracks.filter(track => track.id !== action.payload);
      const updatedFilteredData = state.filteredData.filter(track => track.id !== action.payload);
      return {
        ...state,
        currentData: {
          ...state.currentData,
          tracks: updatedTracks,
        },
        filteredData: updatedFilteredData,
        selectedTracks: state.selectedTracks.filter(id => id !== action.payload),
      };
    case 'DELETE_TRACKS':
      if (!state.currentData) return state;
      const updatedTracksBulk = state.currentData.tracks.filter(track => !action.payload.includes(track.id));
      const updatedFilteredDataBulk = state.filteredData.filter(track => !action.payload.includes(track.id));
      return {
        ...state,
        currentData: {
          ...state.currentData,
          tracks: updatedTracksBulk,
        },
        filteredData: updatedFilteredDataBulk,
        selectedTracks: state.selectedTracks.filter(id => !action.payload.includes(id)),
      };
    case 'UPDATE_TRACK':
      if (!state.currentData) return state;
      const updatedTracksUpdate = state.currentData.tracks.map(track => 
        track.id === action.payload.id ? { ...track, ...action.payload.updates } : track
      );
      const updatedFilteredDataUpdate = state.filteredData.map(track => 
        track.id === action.payload.id ? { ...track, ...action.payload.updates } : track
      );
      return {
        ...state,
        currentData: {
          ...state.currentData,
          tracks: updatedTracksUpdate,
        },
        filteredData: updatedFilteredDataUpdate,
      };
    case 'SET_ARTIST_FILTER':
      return {
        ...state,
        artistFilter: action.payload,
      };
    case 'SET_ALBUM_FILTER':
      return {
        ...state,
        albumFilter: action.payload,
      };
    case 'SET_M3U_PATH':
      return {
        ...state,
        m3uPath: action.payload,
      };
    case 'RESET_STATE':
      return initialState;
    default:
      return state;
  }
};

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};