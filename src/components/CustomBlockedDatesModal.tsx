import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  FlatList,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

export interface BlockedDateInfo {
  id: string;
  date: string;
  reason: string;
  blockedBy: string;
  startTime?: string; // Optional: if provided, blocks from this time onwards. If not provided, blocks entire day.
  createdAt?: Date;
}

interface CustomBlockedDatesModalProps {
  visible: boolean;
  onClose: () => void;
  blockedDates: BlockedDateInfo[];
  gymName?: string;
  darkMode?: boolean;
}

const CustomBlockedDatesModal: React.FC<CustomBlockedDatesModalProps> = ({
  visible,
  onClose,
  blockedDates,
  gymName,
  darkMode = false,
}) => {
  const formatDate = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch (error) {
      return dateString;
    }
  };

  const renderBlockedDateItem = ({ item }: { item: BlockedDateInfo }) => (
    <View style={[styles.blockedDateItem, darkMode && styles.blockedDateItemDark]}>
      <View style={styles.blockedDateIcon}>
        <Icon name="block" size={20} color="#EF4444" />
      </View>
      <View style={styles.blockedDateContent}>
        <Text style={[styles.blockedDateText, darkMode && styles.blockedDateTextDark]}>
          {formatDate(item.date)}
        </Text>
        {item.startTime && (
          <Text style={[styles.blockedDateTime, darkMode && styles.blockedDateTimeDark]}>
            Blocked from {item.startTime} onwards
          </Text>
        )}
        {item.reason && (
          <Text style={[styles.blockedDateReason, darkMode && styles.blockedDateReasonDark]}>
            Reason: {item.reason}
          </Text>
        )}
        {item.blockedBy && (
          <Text style={[styles.blockedDateBy, darkMode && styles.blockedDateByDark]}>
            Blocked by: {item.blockedBy}
          </Text>
        )}
      </View>
    </View>
  );

  const styles = StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContainer: {
      backgroundColor: darkMode ? '#1F2937' : '#FFFFFF',
      borderRadius: 20,
      padding: 24,
      width: '90%',
      maxWidth: 500,
      maxHeight: '80%',
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.25,
      shadowRadius: 3.84,
      elevation: 5,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
    },
    headerIconContainer: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: '#EF444420',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    headerTextContainer: {
      flex: 1,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: darkMode ? '#F9FAFB' : '#111827',
      marginBottom: 4,
    },
    modalSubtitle: {
      fontSize: 14,
      color: darkMode ? '#9CA3AF' : '#6B7280',
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: darkMode ? '#374151' : '#F3F4F6',
      alignItems: 'center',
      justifyContent: 'center',
    },
    blockedDatesList: {
      maxHeight: 400,
      marginBottom: 20,
    },
    emptyContainer: {
      padding: 32,
      alignItems: 'center',
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: darkMode ? '#374151' : '#F3F4F6',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    emptyText: {
      fontSize: 16,
      fontWeight: '500',
      color: darkMode ? '#9CA3AF' : '#6B7280',
      textAlign: 'center',
    },
    blockedDateItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      padding: 12,
      marginBottom: 12,
      backgroundColor: darkMode ? '#374151' : '#F9FAFB',
      borderRadius: 12,
      borderLeftWidth: 4,
      borderLeftColor: '#EF4444',
    },
    blockedDateItemDark: {
      backgroundColor: '#374151',
    },
    blockedDateIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#EF444420',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    blockedDateContent: {
      flex: 1,
    },
    blockedDateText: {
      fontSize: 15,
      fontWeight: '600',
      color: darkMode ? '#F9FAFB' : '#111827',
      marginBottom: 4,
    },
    blockedDateTextDark: {
      color: '#F9FAFB',
    },
    blockedDateReason: {
      fontSize: 13,
      color: darkMode ? '#D1D5DB' : '#6B7280',
      marginBottom: 2,
    },
    blockedDateReasonDark: {
      color: '#D1D5DB',
    },
    blockedDateTime: {
      fontSize: 13,
      color: darkMode ? '#F97316' : '#EA580C',
      fontWeight: '600',
      marginBottom: 2,
    },
    blockedDateTimeDark: {
      color: '#F97316',
    },
    blockedDateBy: {
      fontSize: 12,
      color: darkMode ? '#9CA3AF' : '#9CA3AF',
      fontStyle: 'italic',
    },
    blockedDateByDark: {
      color: '#9CA3AF',
    },
    footerButton: {
      backgroundColor: '#3B82F6',
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 24,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
    },
    footerButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '600',
      marginLeft: 8,
    },
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerIconContainer}>
              <Icon name="block" size={24} color="#EF4444" />
            </View>
            <View style={styles.headerTextContainer}>
              <Text style={styles.modalTitle}>
                {blockedDates.length > 1 ? 'Blocked Dates' : 'Blocked Date'}
              </Text>
              {gymName && (
                <Text style={styles.modalSubtitle}>{gymName}</Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Icon
                name="close"
                size={20}
                color={darkMode ? '#D1D5DB' : '#6B7280'}
              />
            </TouchableOpacity>
          </View>

          {blockedDates.length > 0 ? (
            <ScrollView
              style={styles.blockedDatesList}
              showsVerticalScrollIndicator={false}
            >
              <FlatList
                data={blockedDates}
                renderItem={renderBlockedDateItem}
                keyExtractor={(item) => item.id || item.date}
                scrollEnabled={false}
              />
            </ScrollView>
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}>
                <Icon
                  name="check-circle"
                  size={32}
                  color={darkMode ? '#9CA3AF' : '#6B7280'}
                />
              </View>
              <Text style={styles.emptyText}>No blocked dates found</Text>
            </View>
          )}

          <TouchableOpacity style={styles.footerButton} onPress={onClose}>
            <Icon name="check" size={20} color="#FFFFFF" />
            <Text style={styles.footerButtonText}>I Understand</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default CustomBlockedDatesModal;
