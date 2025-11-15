import { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { CancellationRequest } from '../services/CancellationService';

/**
 * Custom hook to listen to real-time cancellation request updates
 * and show notifications when status changes
 */
export const useCancellationRequestListener = () => {
  const { user } = useAuth();
  const [cancellationRequests, setCancellationRequests] = useState<CancellationRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setCancellationRequests([]);
      setLoading(false);
      return;
    }

    // Query for user's cancellation requests
    const q = query(
      collection(db, 'cancellation_requests'),
      where('userId', '==', user.id),
      orderBy('createdAt', 'desc')
    );

    // Set up real-time listener
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const requests: CancellationRequest[] = [];
        
        snapshot.forEach((doc) => {
          const data = doc.data();
          requests.push({
            id: doc.id,
            ...data,
            requestDate: data.requestDate?.toDate?.() || data.requestDate,
            createdAt: data.createdAt?.toDate?.() || data.createdAt,
            updatedAt: data.updatedAt?.toDate?.() || data.updatedAt,
            processedAt: data.processedAt?.toDate?.() || data.processedAt,
          } as CancellationRequest);
        });

        // Check for status changes (notification will be handled by FCM cloud function)
        // This is just for updating the UI
        setCancellationRequests(requests);
        setLoading(false);

        console.log(`📋 Cancellation requests updated: ${requests.length} requests`);
      },
      (error) => {
        console.error('Error listening to cancellation requests:', error);
        setLoading(false);
      }
    );

    // Cleanup listener on unmount
    return () => {
      unsubscribe();
    };
  }, [user?.id]);

  return {
    cancellationRequests,
    loading,
    pendingRequests: cancellationRequests.filter(r => r.status === 'pending'),
    approvedRequests: cancellationRequests.filter(r => r.status === 'approved'),
    rejectedRequests: cancellationRequests.filter(r => r.status === 'rejected'),
  };
};

/**
 * Custom hook to listen to a specific cancellation request
 */
export const useCancellationRequest = (requestId: string | null) => {
  const [request, setRequest] = useState<CancellationRequest | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!requestId) {
      setRequest(null);
      setLoading(false);
      return;
    }

    const requestRef = collection(db, 'cancellation_requests');
    const q = query(requestRef, where('__name__', '==', requestId));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const doc = snapshot.docs[0];
          const data = doc.data();
          setRequest({
            id: doc.id,
            ...data,
            requestDate: data.requestDate?.toDate?.() || data.requestDate,
            createdAt: data.createdAt?.toDate?.() || data.createdAt,
            updatedAt: data.updatedAt?.toDate?.() || data.updatedAt,
            processedAt: data.processedAt?.toDate?.() || data.processedAt,
          } as CancellationRequest);
        } else {
          setRequest(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error listening to cancellation request:', error);
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [requestId]);

  return { request, loading };
};
