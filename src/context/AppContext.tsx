import React, { createContext, useContext, useState, ReactNode } from 'react';
import { AppContextType, User } from '../types';

const AppContext = createContext<AppContextType | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(false);

  const toggleDarkMode = () => {
    setDarkMode(prev => !prev);
  };

  const value: AppContextType = {
    currentUser,
    setCurrentUser,
    darkMode,
    isDarkMode: darkMode, // Alias for backward compatibility
    toggleDarkMode,
    setDarkMode,
    loading,
    setLoading
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (context === undefined) {
    // Return a default context instead of throwing an error
    // This prevents hooks order issues during app initialization
    return {
      currentUser: null,
      setCurrentUser: () => {},
      darkMode: false,
      isDarkMode: false,
      toggleDarkMode: () => {},
      setDarkMode: () => {},
      loading: false,
      setLoading: () => {}
    };
  }
  return context;
};

// Alias for backward compatibility
export const useAppContext = useApp;

