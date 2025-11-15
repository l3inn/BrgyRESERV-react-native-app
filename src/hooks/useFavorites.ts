import { useState, useEffect, useCallback } from 'react';
import { firebaseService } from '../services/FirebaseService';

export interface Favorite {
  id: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  barangayId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface UseFavoritesReturn {
  favorites: Favorite[];
  isFavorited: (gymId: string) => boolean;
  toggleFavorite: (gymId: string, gymName: string, barangay: string, barangayId: string) => Promise<boolean>;
  loading: boolean;
  error: string | null;
  refreshFavorites: () => Promise<void>;
}

export const useFavorites = (userId: string | null): UseFavoritesReturn => {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFavorites = useCallback(async () => {
    if (!userId) {
      setFavorites([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const userFavorites = await firebaseService.getFavoritesByUser(userId);
      setFavorites(userFavorites);
    } catch (err) {
      console.error('Error loading favorites:', err);
      setError(err instanceof Error ? err.message : 'Failed to load favorites');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const isFavorited = useCallback((gymId: string): boolean => {
    return favorites.some(favorite => favorite.gymId === gymId);
  }, [favorites]);

  const toggleFavorite = useCallback(async (
    gymId: string, 
    gymName: string, 
    barangay: string, 
    barangayId: string
  ): Promise<boolean> => {
    if (!userId) {
      setError('User must be logged in to manage favorites');
      return false;
    }

    try {
      setError(null);
      const isNowFavorited = await firebaseService.toggleFavorite(
        userId, 
        gymId, 
        gymName, 
        barangay, 
        barangayId
      );
      
      // Update local state
      if (isNowFavorited) {
        // Add to favorites
        const newFavorite: Favorite = {
          id: `${userId}_${gymId}`, // Firebase document ID format
          userId,
          gymId,
          gymName,
          barangay,
          barangayId,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        setFavorites(prev => [newFavorite, ...prev]);
      } else {
        // Remove from favorites
        setFavorites(prev => prev.filter(fav => fav.gymId !== gymId));
      }
      
      return isNowFavorited;
    } catch (err) {
      console.error('Error toggling favorite:', err);
      setError(err instanceof Error ? err.message : 'Failed to toggle favorite');
      return false;
    }
  }, [userId]);

  const refreshFavorites = useCallback(async () => {
    await loadFavorites();
  }, [loadFavorites]);

  return {
    favorites,
    isFavorited,
    toggleFavorite,
    loading,
    error,
    refreshFavorites
  };
};

