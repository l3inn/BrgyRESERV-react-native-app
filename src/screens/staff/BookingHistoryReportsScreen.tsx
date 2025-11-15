import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService, BookingData } from '../../services/FirebaseService';
import { Unsubscribe } from 'firebase/firestore';

type StatusFilter = 'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled';
type DateFilter = 'all' | 'today' | 'week' | 'month';

const BookingHistoryReportsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<BookingData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const unsubscribeRef = useRef<Unsubscribe | null>(null);

  useEffect(() => {
    if (currentUser?.assignedGyms && currentUser.assignedGyms.length > 0) {
      setupRealtimeSubscription();
    }

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [currentUser]);

  useEffect(() => {
    applyFilters();
  }, [bookings, statusFilter, dateFilter, searchTerm]);

  const setupRealtimeSubscription = () => {
    if (!currentUser?.assignedGyms || currentUser.assignedGyms.length === 0) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }

      unsubscribeRef.current = firebaseService.subscribeToBookingsByGymIds(
        currentUser.assignedGyms,
        (bookingsData) => {
          console.log('📋 Bookings updated for staff:', bookingsData.length, 'items');
          setBookings(bookingsData);
          setLoading(false);
        },
        (error) => {
          console.error('Error in real-time subscription:', error);
          Alert.alert('Error', 'Failed to load bookings. Please try again.');
          setLoading(false);
        }
      );
    } catch (error) {
      console.error('Error setting up real-time subscription:', error);
      Alert.alert('Error', 'Failed to set up real-time updates. Please try again.');
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setupRealtimeSubscription();
    setTimeout(() => setRefreshing(false), 1000);
  };

  const applyFilters = () => {
    let filtered = [...bookings];

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(booking => {
        if (statusFilter === 'pending') {
          return booking.status === 'pending' || 
                 booking.status === 'pending_approval' || 
                 booking.status === 'pending_payment' ||
                 booking.status === 'pending_cash_payment';
        }
        return booking.status === statusFilter;
      });
    }

    // Date filter
    if (dateFilter !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      filtered = filtered.filter(booking => {
        const bookingDate = booking.date || booking.startDate || booking.startDateTime;
        if (!bookingDate) return false;
        
        const date = new Date(bookingDate);
        if (isNaN(date.getTime())) return false;

        switch (dateFilter) {
          case 'today':
            return date >= today && date < new Date(today.getTime() + 24 * 60 * 60 * 1000);
          case 'week':
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            return date >= weekAgo;
          case 'month':
            const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            return date >= monthAgo;
          default:
            return true;
        }
      });
    }

    // Search filter
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(booking => 
        booking.userName?.toLowerCase().includes(search) ||
        booking.userEmail?.toLowerCase().includes(search) ||
        booking.gymName?.toLowerCase().includes(search) ||
        booking.id?.toLowerCase().includes(search)
      );
    }

    setFilteredBookings(filtered);
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return '#10B981';
      case 'completed':
        return '#3B82F6';
      case 'pending':
      case 'pending_approval':
      case 'pending_payment':
      case 'pending_cash_payment':
        return '#F59E0B';
      case 'cancelled':
        return '#EF4444';
      default:
        return '#6B7280';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return 'check-circle';
      case 'completed':
        return 'done-all';
      case 'pending':
      case 'pending_approval':
      case 'pending_payment':
      case 'pending_cash_payment':
        return 'schedule';
      case 'cancelled':
        return 'cancel';
      default:
        return 'help';
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'N/A';
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'N/A';
    }
  };

  const formatTime = (timeString?: string) => {
    if (!timeString) return 'N/A';
    try {
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours, 10);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour % 12 || 12;
      return `${displayHour}:${minutes} ${ampm}`;
    } catch {
      return timeString;
    }
  };

  const formatPrice = (amount?: number) => {
    if (!amount) return '₱0.00';
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const isScanned = (booking: BookingData) => {
    return booking.status === 'completed' || !!booking.checkInAt;
  };

  const renderBookingItem = ({ item }: { item: BookingData }) => {
    const scanned = isScanned(item);
    const statusColor = getStatusColor(item.status || '');
    
    return (
      <TouchableOpacity
        style={[styles.bookingCard, darkMode && styles.bookingCardDark]}
        onPress={() => {
          navigation.navigate('ScannedBookingDetails' as never, {
            booking: item,
            user: {
              firstName: item.userName?.split(' ')[0] || '',
              lastName: item.userName?.split(' ').slice(1).join(' ') || '',
              email: item.userEmail || '',
              phone: item.userPhone || '',
            },
          });
        }}
      >
        <View style={styles.bookingHeader}>
          <View style={styles.bookingHeaderLeft}>
            {scanned && (
              <View style={styles.scannedBadge}>
                <Icon name="qr-code-scanner" size={14} color="#FFFFFF" />
                <Text style={styles.scannedBadgeText}>Scanned</Text>
              </View>
            )}
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
              <Icon name={getStatusIcon(item.status || '')} size={16} color={statusColor} />
              <Text style={[styles.statusText, { color: statusColor }]}>
                {item.status?.charAt(0).toUpperCase() + item.status?.slice(1) || 'Unknown'}
              </Text>
            </View>
          </View>
          <Text style={[styles.bookingId, darkMode && styles.bookingIdDark]}>
            #{item.id?.substring(0, 8)}
          </Text>
        </View>

        <View style={styles.bookingBody}>
          <View style={styles.infoRow}>
            <Icon name="person" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoText, darkMode && styles.infoTextDark]}>
              {item.userName || 'Unknown User'}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="sports-gymnastics" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoText, darkMode && styles.infoTextDark]} numberOfLines={1}>
              {item.gymName || 'Unknown Gym'}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="calendar-today" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoText, darkMode && styles.infoTextDark]}>
              {formatDate(item.date || item.startDate || item.startDateTime)}
            </Text>
          </View>

          {item.startTime && item.endTime && (
            <View style={styles.infoRow}>
              <Icon name="access-time" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.infoText, darkMode && styles.infoTextDark]}>
                {formatTime(item.startTime)} - {formatTime(item.endTime)}
              </Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Icon name="attach-money" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoText, darkMode && styles.infoTextDark]}>
              {formatPrice(item.amount)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderFilters = () => (
    <View style={styles.filtersContainer}>
      {/* Search Input */}
      <View style={[styles.searchContainer, darkMode && styles.searchContainerDark]}>
        <Icon name="search" size={20} color={darkMode ? '#9CA3AF' : '#6B7280'} />
        <TextInput
          style={[styles.searchInput, darkMode && styles.searchInputDark]}
          placeholder="Search by name, email, or booking ID..."
          placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
        {searchTerm.length > 0 && (
          <TouchableOpacity onPress={() => setSearchTerm('')}>
            <Icon name="clear" size={20} color={darkMode ? '#9CA3AF' : '#6B7280'} />
          </TouchableOpacity>
        )}
      </View>

      {/* Status Filters */}
      <View style={styles.filterRow}>
        <Text style={[styles.filterLabel, darkMode && styles.filterLabelDark]}>Status:</Text>
        <View style={styles.filterButtons}>
          {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as StatusFilter[]).map((status) => (
            <TouchableOpacity
              key={status}
              style={[
                styles.filterButton,
                statusFilter === status && styles.filterButtonActive,
                darkMode && styles.filterButtonDark,
                statusFilter === status && darkMode && styles.filterButtonActiveDark,
              ]}
              onPress={() => setStatusFilter(status)}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  statusFilter === status && styles.filterButtonTextActive,
                  darkMode && styles.filterButtonTextDark,
                  statusFilter === status && darkMode && styles.filterButtonTextActiveDark,
                ]}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Date Filters */}
      <View style={styles.filterRow}>
        <Text style={[styles.filterLabel, darkMode && styles.filterLabelDark]}>Date:</Text>
        <View style={styles.filterButtons}>
          {(['all', 'today', 'week', 'month'] as DateFilter[]).map((date) => (
            <TouchableOpacity
              key={date}
              style={[
                styles.filterButton,
                dateFilter === date && styles.filterButtonActive,
                darkMode && styles.filterButtonDark,
                dateFilter === date && darkMode && styles.filterButtonActiveDark,
              ]}
              onPress={() => setDateFilter(date)}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  dateFilter === date && styles.filterButtonTextActive,
                  darkMode && styles.filterButtonTextDark,
                  dateFilter === date && darkMode && styles.filterButtonTextActiveDark,
                ]}
              >
                {date.charAt(0).toUpperCase() + date.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.containerDark]} edges={['top']}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#2563EB']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Booking Reports</Text>
          <Text style={styles.headerSubtitle}>
            {filteredBookings.length} {filteredBookings.length === 1 ? 'booking' : 'bookings'}
          </Text>
        </View>
      </LinearGradient>

      {renderFilters()}

      {loading && bookings.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={darkMode ? '#60A5FA' : '#3B82F6'} />
          <Text style={[styles.loadingText, darkMode && styles.loadingTextDark]}>
            Loading bookings...
          </Text>
        </View>
      ) : filteredBookings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="inbox" size={64} color={darkMode ? '#4B5563' : '#9CA3AF'} />
          <Text style={[styles.emptyText, darkMode && styles.emptyTextDark]}>
            No bookings found
          </Text>
          <Text style={[styles.emptySubtext, darkMode && styles.emptySubtextDark]}>
            {searchTerm || statusFilter !== 'all' || dateFilter !== 'all'
              ? 'Try adjusting your filters'
              : 'Bookings will appear here once users make reservations'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredBookings}
          renderItem={renderBookingItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={darkMode ? '#60A5FA' : '#3B82F6'}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  containerDark: {
    backgroundColor: '#111827',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 50,
  },
  headerContent: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#E5E7EB',
    fontWeight: '500',
  },
  filtersContainer: {
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  searchContainerDark: {
    backgroundColor: '#374151',
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1F2937',
  },
  searchInputDark: {
    color: '#FFFFFF',
  },
  filterRow: {
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  filterLabelDark: {
    color: '#FFFFFF',
  },
  filterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  filterButtonDark: {
    backgroundColor: '#374151',
    borderColor: '#4B5563',
  },
  filterButtonActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  filterButtonActiveDark: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
  },
  filterButtonTextDark: {
    color: '#D1D5DB',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  filterButtonTextActiveDark: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
  },
  bookingCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bookingCardDark: {
    backgroundColor: '#1F2937',
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  bookingHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scannedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 4,
  },
  scannedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bookingId: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  bookingIdDark: {
    color: '#9CA3AF',
  },
  bookingBody: {
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#1F2937',
    flex: 1,
  },
  infoTextDark: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  loadingTextDark: {
    color: '#9CA3AF',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
  },
  emptyTextDark: {
    color: '#FFFFFF',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
  },
  emptySubtextDark: {
    color: '#9CA3AF',
  },
});

export default BookingHistoryReportsScreen;

