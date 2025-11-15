import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Dimensions,
  RefreshControl,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { Unsubscribe } from 'firebase/firestore';

const { width } = Dimensions.get('window');

interface ChatItem {
  id: string;
  gymId?: string;
  gymName?: string;
  topicId?: string;
  topicName?: string;
  userId?: string;
  barangayId?: string;
  barangay?: string;
  lastMessage?: string;
  lastMessageAt: Date | string;
  isActive: boolean;
  unreadCount: number;
  participants: any[];
  chatType?: string;
  priority?: string;
}

const ChatListScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const unsubscribeRef = useRef<Unsubscribe | null>(null);

  useEffect(() => {
    if (!currentUser?.id) {
      setLoading(false);
      return;
    }

    loadChats();

    // Subscribe to real-time updates
    const unsubscribe = subscribeToChats();
    unsubscribeRef.current = unsubscribe;

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [currentUser?.id]);

  // Check if a chat should be visible (not all messages deleted for user)
  const shouldShowChat = async (chat: ChatItem): Promise<boolean> => {
    if (!currentUser?.id) return true;
    
    try {
      // Get messages for this chat
      const messages = await firebaseService.getChatMessages(chat.id);
      
      // Filter out messages deleted for this user
      const visibleMessages = messages.filter((m: any) => {
        const deletedFor = m.deletedFor || [];
        const isDeletedForUser = m.isDeleted && deletedFor.includes(currentUser.id);
        const isAdmin = currentUser.role === 'admin';
        // Show system messages and messages not deleted for user (or admin)
        return m.senderId === 'system' || !isDeletedForUser || isAdmin;
      });
      
      // If there are no visible messages (except system), hide the chat
      const hasVisibleContent = visibleMessages.some((m: any) => 
        (m.content || m.text) && m.senderId !== 'system'
      );
      
      // Always show chats with system messages or if user is admin
      const hasSystemMessage = visibleMessages.some((m: any) => m.senderId === 'system');
      const isAdmin = currentUser.role === 'admin';
      
      return hasVisibleContent || hasSystemMessage || isAdmin;
    } catch (error) {
      console.error('Error checking chat visibility:', error);
      // On error, show the chat to be safe
      return true;
    }
  };

  const loadChats = async () => {
    if (!currentUser?.id) return;

    try {
      setLoading(true);
      const userChats = await firebaseService.getUserChats(currentUser.id);
      
      // Filter out chats where all messages are deleted for the user
      const visibleChats = await Promise.all(
        userChats.map(async (chat) => {
          const shouldShow = await shouldShowChat(chat);
          return shouldShow ? chat : null;
        })
      );
      
      const filteredChats = visibleChats.filter((chat): chat is ChatItem => chat !== null);
      console.log(`📚 Filtered ${filteredChats.length} visible chats from ${userChats.length} total`);
      setChats(filteredChats);
    } catch (error) {
      console.error('Error loading chats:', error);
    } finally {
      setLoading(false);
    }
  };

  const subscribeToChats = (): Unsubscribe | null => {
    if (!currentUser?.id) return null;

    try {
      // Subscribe to real-time updates
      const unsubscribe = firebaseService.subscribeToAllChatsForUser(currentUser.id, async (updatedChats: any[]) => {
        // Filter to only show chats where user is a participant (already filtered by query, but double-check)
        const userChats = updatedChats.filter(chat => 
          chat.participantIds?.includes(currentUser.id) || 
          chat.participants?.some((p: any) => p.userId === currentUser.id)
        );
        
        // Filter out chats where all messages are deleted for the user
        const visibleChats = await Promise.all(
          userChats.map(async (chat) => {
            const shouldShow = await shouldShowChat(chat);
            return shouldShow ? chat : null;
          })
        );
        
        const filteredChats = visibleChats.filter((chat): chat is ChatItem => chat !== null);
        console.log(`📚 Real-time update: ${filteredChats.length} visible chats from ${userChats.length} total`);
        setChats(filteredChats);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error subscribing to chats:', error);
      return null;
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadChats();
    setRefreshing(false);
  };

  const handleChatPress = (chat: ChatItem) => {
    // Navigate to ChatScreen with chat details
    (navigation as any).navigate('Chat', {
      chatId: chat.id,
      gymId: chat.gymId,
      gymName: chat.gymName,
      barangayId: chat.barangayId,
      barangay: chat.barangay,
      topicId: chat.topicId,
      topicName: chat.topicName,
    });
  };

  const getInitials = (name: string) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTime = (timestamp: Date | string) => {
    const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } else if (diffInHours < 168) {
      // Within a week
      return date.toLocaleDateString('en-US', { weekday: 'short' });
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    }
  };

  const getChatTitle = (chat: ChatItem) => {
    if (chat.topicName) {
      return chat.topicName;
    }
    if (chat.gymName) {
      return chat.gymName;
    }
    // Get participant name (not current user)
    const otherParticipant = chat.participants?.find(
      (p: any) => p.userId !== currentUser?.id
    );
    return otherParticipant?.userName || 'Support Chat';
  };

  const getChatSubtitle = (chat: ChatItem) => {
    if (chat.gymName && chat.topicName) {
      return `${chat.topicName} - ${chat.gymName}`;
    }
    if (chat.gymName) {
      return chat.gymName;
    }
    return chat.lastMessage || 'No messages yet';
  };

  const filteredChats = chats.filter(chat => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    const title = getChatTitle(chat).toLowerCase();
    const subtitle = getChatSubtitle(chat).toLowerCase();
    const lastMessage = (chat.lastMessage || '').toLowerCase();
    return title.includes(searchLower) || subtitle.includes(searchLower) || lastMessage.includes(searchLower);
  });

  const renderChatItem = ({ item }: { item: ChatItem }) => {
    const title = getChatTitle(item);
    const subtitle = getChatSubtitle(item);
    const initials = getInitials(title);
    const time = formatTime(item.lastMessageAt);
    const hasUnread = item.unreadCount > 0;

    return (
      <TouchableOpacity
        style={[
          styles.chatItem,
          { backgroundColor: darkMode ? '#374151' : '#FFFFFF' },
          darkMode && styles.chatItemDark,
        ]}
        onPress={() => handleChatPress(item)}
        activeOpacity={0.7}
      >
        <View
          style={[
            styles.avatar,
            {
              backgroundColor: darkMode ? '#4B5563' : '#3B82F6',
            },
          ]}
        >
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <View style={styles.chatContent}>
          <View style={styles.chatHeader}>
            <Text
              style={[
                styles.chatTitle,
                { color: darkMode ? '#F9FAFB' : '#1F2937' },
                hasUnread && styles.chatTitleBold,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            <Text
              style={[
                styles.chatTime,
                { color: darkMode ? '#9CA3AF' : '#6B7280' },
              ]}
            >
              {time}
            </Text>
          </View>

          <View style={styles.chatFooter}>
            <Text
              style={[
                styles.chatSubtitle,
                { color: darkMode ? '#9CA3AF' : '#6B7280' },
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
            {hasUnread && (
              <View
                style={[
                  styles.unreadBadge,
                  { backgroundColor: '#3B82F6' },
                ]}
              >
                <Text style={styles.unreadText}>
                  {item.unreadCount > 99 ? '99+' : item.unreadCount}
                </Text>
              </View>
            )}
          </View>

          {item.topicName && (
            <View style={styles.topicBadge}>
              <Icon name="label" size={12} color="#3B82F6" />
              <Text style={styles.topicText}>{item.topicName}</Text>
            </View>
          )}

          {item.gymName && !item.topicName && (
            <View style={styles.gymBadge}>
              <Icon name="sports-gymnastics" size={12} color="#10B981" />
              <Text style={styles.gymText}>{item.gymName}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          darkMode && styles.containerDark,
          { justifyContent: 'center', alignItems: 'center' },
        ]}
      >
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text
          style={{
            marginTop: 12,
            color: darkMode ? '#D1D5DB' : '#4B5563',
          }}
        >
          Loading chats...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, darkMode && styles.containerDark]}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#2563EB']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Icon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chats</Text>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => {
              // Toggle search or navigate to new chat
            }}
          >
            <Icon name="search" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Icon
            name="search"
            size={20}
            color={darkMode ? '#9CA3AF' : '#6B7280'}
            style={styles.searchIcon}
          />
          <TextInput
            style={[
              styles.searchInput,
              {
                backgroundColor: darkMode ? '#374151' : '#FFFFFF',
                color: darkMode ? '#F9FAFB' : '#1F2937',
              },
            ]}
            placeholder="Search chats..."
            placeholderTextColor={darkMode ? '#9CA3AF' : '#9CA3AF'}
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchTerm('')}
              style={styles.clearButton}
            >
              <Icon
                name="close"
                size={20}
                color={darkMode ? '#9CA3AF' : '#6B7280'}
              />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      <FlatList
        data={filteredChats}
        renderItem={renderChatItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.chatList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#3B82F6"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Icon
              name="chat-bubble-outline"
              size={64}
              color={darkMode ? '#4B5563' : '#D1D5DB'}
            />
            <Text
              style={[
                styles.emptyText,
                { color: darkMode ? '#9CA3AF' : '#6B7280' },
              ]}
            >
              No chats yet
            </Text>
            <Text
              style={[
                styles.emptySubtext,
                { color: darkMode ? '#6B7280' : '#9CA3AF' },
              ]}
            >
              Start a conversation from a gymnasium or contact support
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  containerDark: {
    backgroundColor: '#1F2937',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  headerTitle: {
    flex: 1,
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  searchButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 4,
  },
  clearButton: {
    padding: 4,
  },
  chatList: {
    paddingBottom: 16,
  },
  chatItem: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  chatItemDark: {
    borderBottomColor: '#374151',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  chatContent: {
    flex: 1,
    justifyContent: 'center',
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatTitle: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  chatTitleBold: {
    fontWeight: '700',
  },
  chatTime: {
    fontSize: 12,
  },
  chatFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chatSubtitle: {
    fontSize: 14,
    flex: 1,
    marginRight: 8,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  topicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  topicText: {
    fontSize: 10,
    color: '#3B82F6',
    marginLeft: 4,
    fontWeight: '500',
  },
  gymBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gymText: {
    fontSize: 10,
    color: '#10B981',
    marginLeft: 4,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
});

export default ChatListScreen;

