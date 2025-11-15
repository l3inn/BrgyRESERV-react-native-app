import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Dimensions,
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  Modal,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { Unsubscribe } from 'firebase/firestore';

const { width } = Dimensions.get('window');

interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: Date;
  isSent: boolean;
  attachments?: any[];
  // Delete-related fields
  isDeleted?: boolean;
  deletedAt?: Date | string;
  deletedBy?: string;
  deletedFor?: string[];
  deletedForEveryone?: boolean;
}

interface ChatItem {
  id: string;
  gymId?: string;
  gymName?: string;
  topicId?: string;
  topicName?: string;
  userId?: string;
  lastMessage?: string;
  lastMessageAt: Date | string;
  isActive: boolean;
  unreadCount: number;
  participants: any[];
  chatType?: string;
}

const StaffChatScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();

  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [showChatList, setShowChatList] = useState<boolean>(true);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [selectedChat, setSelectedChat] = useState<ChatItem | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [showDeleteMenu, setShowDeleteMenu] = useState<boolean>(false);

  const flatListRef = useRef<FlatList>(null);
  const cooldownTimerRef = useRef<any>(null);
  const chatsUnsubscribeRef = useRef<Unsubscribe | null>(null);

  const targetUserId: string | null =
    (route?.params as any)?.chatUserId || (route?.params as any)?.chatId || null;
  const targetUserName: string =
    (route?.params as any)?.userName || 'User';

  // Check if we should show chat list or specific chat
  const shouldShowChatList = !targetUserId && showChatList;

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

  // Load chat list for staff
  useEffect(() => {
    if (!currentUser?.id || !shouldShowChatList) return;

    const loadChats = async () => {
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
        console.error('Error loading staff chats:', error);
      } finally {
        setLoading(false);
      }
    };

    loadChats();

    // Subscribe to real-time updates
    const unsubscribe = firebaseService.subscribeToAllChatsForUser(currentUser.id, async (updatedChats: any[]) => {
      // Filter out chats where all messages are deleted for the user
      const visibleChats = await Promise.all(
        updatedChats.map(async (chat) => {
          const shouldShow = await shouldShowChat(chat);
          return shouldShow ? chat : null;
        })
      );
      
      const filteredChats = visibleChats.filter((chat): chat is ChatItem => chat !== null);
      console.log(`📚 Real-time update: ${filteredChats.length} visible chats from ${updatedChats.length} total`);
      setChats(filteredChats);
    });
    chatsUnsubscribeRef.current = unsubscribe;

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [currentUser?.id, shouldShowChatList]);

  // Initialize chat for the selected user and subscribe to messages
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const initChat = async () => {
      if (!chatId || shouldShowChatList) {
        return;
      }

      try {
        setLoading(true);
        
        // Mark chat as read when user opens it
        if (currentUser?.id) {
          try {
            await firebaseService.markChatAsRead(chatId, currentUser.id);
            console.log('📖 Chat marked as read for staff user:', currentUser.id);
          } catch (error) {
            console.warn('Failed to mark chat as read:', error);
          }
        }
        
        // Load initial messages
        const initialMessages = await firebaseService.getChatMessages(chatId);
        const mappedInitial: ChatMessage[] = initialMessages
          .map((m: any): ChatMessage | null => {
            // Check if message is deleted for this user
            const deletedFor = m.deletedFor || [];
            const isDeletedForUser = m.isDeleted && deletedFor.includes(currentUser?.id);
            const isDeletedForEveryone = m.isDeleted && m.deletedForEveryone;
            const isAdmin = currentUser?.role === 'admin';
            
            // Show deleted message content only to admin
            const shouldShowContent = !m.isDeleted || (isAdmin && (m.originalContent || m.content));
            
            // Filter out messages deleted for this user (unless admin or system message)
            if (isDeletedForUser && !isAdmin && m.senderId !== 'system') {
              return null;
            }
            
            return {
              id: m.id,
              text: shouldShowContent ? (m.content || m.text || '') : '',
              senderId: m.senderId,
              senderName: m.senderName,
              timestamp: m.timestamp instanceof Date ? m.timestamp : new Date(m.timestamp),
              isSent: m.senderId === currentUser?.id,
              attachments: shouldShowContent ? (m.attachments || undefined) : undefined,
              isDeleted: m.isDeleted || false,
              deletedAt: m.deletedAt,
              deletedBy: m.deletedBy,
              deletedFor: deletedFor,
              deletedForEveryone: isDeletedForEveryone || false,
            };
          })
          .filter((m): m is ChatMessage => {
            if (!m) return false;
            return !!(m.text || (m.attachments && m.attachments.length > 0) || m.senderId === 'system');
          })
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
        setMessages(mappedInitial);

        // Subscribe to real-time updates
        unsubscribe = firebaseService.subscribeToChatMessages(chatId, (rawMessages: any[]) => {
          const mapped: ChatMessage[] = rawMessages
            .map((m: any): ChatMessage | null => {
              // Check if message is deleted for this user
              const deletedFor = m.deletedFor || [];
              const isDeletedForUser = m.isDeleted && deletedFor.includes(currentUser?.id);
              const isDeletedForEveryone = m.isDeleted && m.deletedForEveryone;
              const isAdmin = currentUser?.role === 'admin';
              
              // Show deleted message content only to admin
              const shouldShowContent = !m.isDeleted || (isAdmin && (m.originalContent || m.content));
              
              // Filter out messages deleted for this user (unless admin or system message)
              if (isDeletedForUser && !isAdmin && m.senderId !== 'system') {
                return null;
              }
              
              return {
                id: m.id,
                text: shouldShowContent ? (m.content || m.text || '') : '',
                senderId: m.senderId,
                senderName: m.senderName,
                timestamp: m.timestamp instanceof Date ? m.timestamp : new Date(m.timestamp),
                isSent: m.senderId === currentUser?.id,
                attachments: shouldShowContent ? (m.attachments || undefined) : undefined,
                isDeleted: m.isDeleted || false,
                deletedAt: m.deletedAt,
                deletedBy: m.deletedBy,
                deletedFor: deletedFor,
                deletedForEveryone: isDeletedForEveryone || false,
              };
            })
            .filter((m): m is ChatMessage => {
              if (!m) return false;
              return !!(m.text || (m.attachments && m.attachments.length > 0) || m.senderId === 'system');
            })
            .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
          setMessages(mapped);
        });
      } catch (error) {
        console.error('Error initializing staff chat:', error);
        Alert.alert('Error', 'Failed to load chat. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    initChat();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      if (cooldownTimerRef.current) {
        clearInterval(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, [chatId, currentUser?.id, shouldShowChatList]);

  // Initialize chat when targetUserId is provided
  useEffect(() => {
    if (targetUserId && !chatId) {
      const initChatFromParams = async () => {
        try {
          const id = await firebaseService.getOrCreateSupportChatForUser(targetUserId);
          setChatId(id);
          setShowChatList(false);
        } catch (error) {
          console.error('Error initializing chat from params:', error);
        }
      };
      initChatFromParams();
    }
  }, [targetUserId]);

  const handleChatSelect = (chat: ChatItem) => {
    setSelectedChat(chat);
    setChatId(chat.id);
    setShowChatList(false);
  };

  const handleBackToChatList = () => {
    setShowChatList(true);
    setSelectedChat(null);
    setChatId(null);
    setMessages([]);
    setMessageText('');
  };

  const onRefresh = async () => {
    if (!currentUser?.id) return;
    setRefreshing(true);
    const userChats = await firebaseService.getUserChats(currentUser.id);
    
    // Filter out chats where all messages are deleted for the user
    const visibleChats = await Promise.all(
      userChats.map(async (chat) => {
        const shouldShow = await shouldShowChat(chat);
        return shouldShow ? chat : null;
      })
    );
    
    const filteredChats = visibleChats.filter((chat): chat is ChatItem => chat !== null);
    setChats(filteredChats);
    setRefreshing(false);
  };

  const startCooldownTimer = (initialSeconds: number) => {
    setCooldownRemaining(initialSeconds);

    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }

    cooldownTimerRef.current = setInterval(() => {
      setCooldownRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownTimerRef.current);
          cooldownTimerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleSendMessage = async () => {
    if (!messageText.trim()) return;

    if (!currentUser?.id) {
      Alert.alert('Error', 'You must be logged in as staff to send messages.');
      return;
    }

    if (!chatId) {
      Alert.alert('No chat selected', 'Open a specific user conversation to start chatting.');
      return;
    }

    try {
      // Check rate limit (5 second cooldown for staff)
      const rateLimitCheck = await firebaseService.checkMessageRateLimit(
        currentUser.id,
        chatId,
        currentUser.role || 'barangay_staff'
      );

      if (!rateLimitCheck.allowed && rateLimitCheck.reason === 'cooldown') {
        startCooldownTimer(rateLimitCheck.remainingSeconds || 5);
        Alert.alert(
          'Please wait',
          `You need to wait ${rateLimitCheck.remainingSeconds} seconds before sending another message.`
        );
        return;
      }

      const senderName =
        (currentUser.firstName && currentUser.lastName
          ? `${currentUser.firstName} ${currentUser.lastName}`
          : currentUser.name) || 'Staff';

      await firebaseService.sendChatMessage({
        chatId,
        content: messageText.trim(),
        senderId: currentUser.id,
        senderName,
        senderRole: currentUser.role || 'barangay_staff',
        messageType: 'staff',
      });

      // Start 5-second cooldown for staff
      startCooldownTimer(5);

      setMessageText('');

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('Error sending staff chat message:', error);
      Alert.alert('Error', 'Failed to send message. Please try again.');
    }
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const formatDate = (date: Date) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  // Delete message handlers
  const handleDeleteMessage = (message: ChatMessage) => {
    setSelectedMessage(message);
    setShowDeleteMenu(true);
  };

  const handleDeleteForMe = async () => {
    if (!selectedMessage || !currentUser?.id) return;

    try {
      await firebaseService.deleteMessageForMe(selectedMessage.id, currentUser.id);
      setShowDeleteMenu(false);
      setSelectedMessage(null);
    } catch (error) {
      console.error('Error deleting message for me:', error);
      Alert.alert('Error', 'Failed to delete message. Please try again.');
    }
  };

  const handleDeleteForEveryone = async () => {
    if (!selectedMessage || !currentUser?.id) return;

    // Check if user is the sender
    if (selectedMessage.senderId !== currentUser.id) {
      Alert.alert('Error', 'You can only delete your own messages for everyone.');
      return;
    }

    Alert.alert(
      'Delete for Everyone?',
      'This message will be deleted for all participants. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await firebaseService.deleteMessageForEveryone(selectedMessage.id, currentUser.id);
              setShowDeleteMenu(false);
              setSelectedMessage(null);
            } catch (error: any) {
              console.error('Error deleting message for everyone:', error);
              Alert.alert('Error', error.message || 'Failed to delete message. Please try again.');
            }
          },
        },
      ]
    );
  };

  const renderMessage = ({ item, index }: { item: ChatMessage; index: number }) => {
    const showDateSeparator =
      index === 0 || formatDate(item.timestamp) !== formatDate(messages[index - 1].timestamp);

    return (
      <View>
        {showDateSeparator && (
          <View style={styles.dateSeparatorContainer}>
            <View
              style={[
                styles.dateSeparatorLine,
                { backgroundColor: darkMode ? '#4B5563' : '#E5E7EB' },
              ]}
            />
            <Text
              style={[
                styles.dateSeparatorText,
                { color: darkMode ? '#9CA3AF' : '#6B7280' },
              ]}
            >
              {formatDate(item.timestamp)}
            </Text>
            <View
              style={[
                styles.dateSeparatorLine,
                { backgroundColor: darkMode ? '#4B5563' : '#E5E7EB' },
              ]}
            />
          </View>
        )}

        <View
          style={[
            styles.messageContainer,
            item.isSent ? styles.sentMessageContainer : styles.receivedMessageContainer,
          ]}
        >
          {!item.isSent && (
            <View
              style={[
                styles.avatarContainer,
                { backgroundColor: darkMode ? '#4B5563' : '#E5E7EB' },
              ]}
            >
              <Icon name="person" size={20} color={darkMode ? '#D1D5DB' : '#6B7280'} />
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.messageBubble,
              item.isSent
                ? [styles.sentMessageBubble, { backgroundColor: '#3B82F6' }]
                : [
                    styles.receivedMessageBubble,
                    { backgroundColor: darkMode ? '#374151' : '#F3F4F6' },
                  ],
            ]}
            onLongPress={() => {
              // Don't allow deleting system messages
              if (item.senderId !== 'system' && !item.isDeleted) {
                handleDeleteMessage(item);
              }
            }}
            activeOpacity={0.9}
          >
            {!item.isSent && (
              <Text
                style={[
                  styles.senderName,
                  { color: darkMode ? '#9CA3AF' : '#6B7280' },
                ]}
              >
                {item.senderName}
              </Text>
            )}
            {/* Display attachments */}
            {item.attachments && item.attachments.length > 0 && (
              <View style={styles.attachmentsContainer}>
                {item.attachments.map((attachment: any, idx: number) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.attachmentItem}
                    onPress={() => {
                      // TODO: Open image preview modal
                    }}
                  >
                    {attachment.type === 'image' ? (
                      <Image
                        source={{ uri: attachment.url || attachment.uri }}
                        style={styles.attachmentImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.attachmentFile}>
                        <Icon name="insert-drive-file" size={32} color="#3B82F6" />
                        <Text style={styles.attachmentFileName} numberOfLines={1}>
                          {attachment.name || 'File'}
                        </Text>
                        {attachment.size && (
                          <Text style={styles.attachmentFileSize}>
                            {(attachment.size / 1024).toFixed(1)} KB
                          </Text>
                        )}
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {/* Show deleted message indicator */}
            {item.isDeleted && (!currentUser || currentUser?.role !== 'admin') ? (
              <View style={styles.deletedMessageContainer}>
                <Icon 
                  name="delete-outline" 
                  size={16} 
                  color={item.isSent 
                    ? 'rgba(255, 255, 255, 0.7)' 
                    : darkMode 
                    ? '#9CA3AF' 
                    : '#6B7280'} 
                />
                <Text
                  style={[
                    styles.deletedMessageText,
                    {
                      color: item.isSent
                        ? 'rgba(255, 255, 255, 0.7)'
                        : darkMode
                        ? '#9CA3AF'
                        : '#6B7280',
                      fontStyle: 'italic',
                      marginLeft: 6,
                    },
                  ]}
                >
                  {item.deletedForEveryone
                    ? item.isSent
                      ? "You've deleted a message."
                      : `${item.senderName} deleted a message.`
                    : item.isSent
                    ? "You've deleted a message."
                    : `${item.senderName} deleted a message.`}
                </Text>
              </View>
            ) : (
              <>
                {/* Show original content for admin */}
                {item.isDeleted && currentUser?.role === 'admin' && (
                  <View style={styles.adminDeletedIndicator}>
                    <Icon name="info-outline" size={14} color="#F59E0B" />
                    <Text style={styles.adminDeletedText}>Deleted message (Admin view)</Text>
                  </View>
                )}
                {item.text && item.text !== '📎 Attachment' && (
                  <Text
                    style={[
                      styles.messageText,
                      {
                        color: item.isSent
                          ? '#FFFFFF'
                          : darkMode
                          ? '#F9FAFB'
                          : '#1F2937',
                      },
                    ]}
                  >
                    {item.text}
                  </Text>
                )}
              </>
            )}
            <Text
              style={[
                styles.messageTime,
                {
                  color: item.isSent
                    ? 'rgba(255, 255, 255, 0.7)'
                    : darkMode
                    ? '#9CA3AF'
                    : '#6B7280',
                },
              ]}
            >
              {formatTime(item.timestamp)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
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
        <Text style={{ marginTop: 12, color: darkMode ? '#D1D5DB' : '#4B5563' }}>
          Loading chat...
        </Text>
      </View>
    );
  }

  // Chat list helper functions
  const getChatTitle = (chat: ChatItem) => {
    if (chat.topicName) {
      return chat.topicName;
    }
    if (chat.gymName) {
      return chat.gymName;
    }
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

  const getInitials = (name: string) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getChatTime = (timestamp: Date | string) => {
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
      return date.toLocaleDateString('en-US', { weekday: 'short' });
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    }
  };

  const renderChatItem = ({ item }: { item: ChatItem }) => {
    const title = getChatTitle(item);
    const subtitle = getChatSubtitle(item);
    const initials = getInitials(title);
    const time = getChatTime(item.lastMessageAt);
    const hasUnread = item.unreadCount > 0;

    return (
      <TouchableOpacity
        style={[
          styles.chatItem,
          { backgroundColor: darkMode ? '#374151' : '#FFFFFF' },
          darkMode && styles.chatItemDark,
        ]}
        onPress={() => handleChatSelect(item)}
        activeOpacity={0.7}
      >
        <View
          style={[
            styles.chatAvatar,
            {
              backgroundColor: darkMode ? '#4B5563' : '#3B82F6',
            },
          ]}
        >
          <Text style={styles.chatAvatarText}>{initials}</Text>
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

  // Show chat list if no specific chat is selected
  if (shouldShowChatList) {
    return (
      <View style={[styles.container, darkMode && styles.containerDark]}>
        <LinearGradient
          colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#1D4ED8']}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Icon name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle}>Staff Chat</Text>
              <Text style={styles.headerSubtitle}>
                Conversations with users
              </Text>
            </View>
          </View>
        </LinearGradient>

        {loading ? (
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
        ) : (
          <FlatList
            data={chats}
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
                  Start conversations with users from the gymnasium booking system
                </Text>
              </View>
            }
          />
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, darkMode && styles.containerDark]}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#1D4ED8']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={handleBackToChatList}
            style={styles.backButton}
          >
            <Icon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {selectedChat?.topicName || selectedChat?.gymName || targetUserName || 'Staff Chat'}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {selectedChat?.gymName 
                ? `${selectedChat.gymName}${selectedChat.topicName ? ` - ${selectedChat.topicName}` : ''}`
                : `Chat with ${targetUserName || 'User'}`}
            </Text>
          </View>
          <TouchableOpacity style={styles.moreButton}>
            <Icon name="more-vert" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          inverted={false}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            flatListRef.current?.scrollToEnd({ animated: false });
          }}
          ListHeaderComponent={
            <View style={[styles.monitoringNotice, { backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.1)' : 'rgba(59, 130, 246, 0.05)' }]}>
              <Icon name="security" size={16} color="#3B82F6" />
              <Text style={[styles.monitoringNoticeText, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
                This chat is being monitored for safety and compliance purposes.
              </Text>
            </View>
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
                No messages yet
              </Text>
              <Text
                style={[
                  styles.emptySubtext,
                  { color: darkMode ? '#6B7280' : '#9CA3AF' },
                ]}
              >
                Start a conversation with the user
              </Text>
            </View>
          }
        />

        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: darkMode ? '#374151' : '#FFFFFF',
              borderTopColor: darkMode ? '#4B5563' : '#E5E7EB',
            },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.attachButton,
              { backgroundColor: darkMode ? '#4B5563' : '#F3F4F6' },
            ]}
          >
            <Icon
              name="attach-file"
              size={24}
              color={darkMode ? '#D1D5DB' : '#6B7280'}
            />
          </TouchableOpacity>
          <TextInput
            style={[
              styles.textInput,
              {
                backgroundColor: darkMode ? '#4B5563' : '#F9FAFB',
                color: darkMode ? '#F9FAFB' : '#1F2937',
                borderColor: darkMode ? '#6B7280' : '#E5E7EB',
              },
            ]}
            placeholder={cooldownRemaining > 0 ? `Wait ${cooldownRemaining}s...` : "Type a message..."}
            placeholderTextColor={darkMode ? '#9CA3AF' : '#9CA3AF'}
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={1000}
            editable={cooldownRemaining === 0}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              messageText.trim() && cooldownRemaining === 0
                ? { backgroundColor: '#3B82F6' }
                : { backgroundColor: darkMode ? '#4B5563' : '#E5E7EB' },
            ]}
            onPress={handleSendMessage}
            disabled={!messageText.trim() || cooldownRemaining > 0}
          >
            <Icon
              name="send"
              size={24}
              color={
                messageText.trim()
                  ? '#FFFFFF'
                  : darkMode
                  ? '#6B7280'
                  : '#9CA3AF'
              }
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Delete Menu Modal */}
      <Modal
        visible={showDeleteMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDeleteMenu(false)}
      >
        <TouchableOpacity
          style={styles.deleteMenuBackdrop}
          activeOpacity={1}
          onPress={() => setShowDeleteMenu(false)}
        >
          <View style={[styles.deleteMenu, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}>
            <Text style={[styles.deleteMenuTitle, { color: darkMode ? '#F9FAFB' : '#1F2937' }]}>
              Delete Message
            </Text>
            {selectedMessage?.isSent && (
              <TouchableOpacity
                style={styles.deleteMenuOption}
                onPress={handleDeleteForEveryone}
              >
                <Icon name="delete-forever" size={24} color="#EF4444" />
                <View style={styles.deleteMenuOptionText}>
                  <Text style={[styles.deleteMenuOptionTitle, { color: darkMode ? '#F9FAFB' : '#1F2937' }]}>
                    Delete for Everyone
                  </Text>
                  <Text style={[styles.deleteMenuOptionSubtitle, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
                    This will delete the message for all participants
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.deleteMenuOption}
              onPress={handleDeleteForMe}
            >
              <Icon name="delete-outline" size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <View style={styles.deleteMenuOptionText}>
                <Text style={[styles.deleteMenuOptionTitle, { color: darkMode ? '#F9FAFB' : '#1F2937' }]}>
                  Delete for Me
                </Text>
                <Text style={[styles.deleteMenuOptionSubtitle, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
                  Remove this message from your chat history
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.deleteMenuCancel, { backgroundColor: darkMode ? '#4B5563' : '#F3F4F6' }]}
              onPress={() => {
                setShowDeleteMenu(false);
                setSelectedMessage(null);
              }}
            >
              <Text style={[styles.deleteMenuCancelText, { color: darkMode ? '#F9FAFB' : '#1F2937' }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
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
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#E5E7EB',
    marginTop: 2,
  },
  moreButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyboardView: {
    flex: 1,
  },
  messagesList: {
    padding: 16,
    paddingBottom: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 8,
  },
  dateSeparatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dateSeparatorLine: {
    flex: 1,
    height: 1,
  },
  dateSeparatorText: {
    fontSize: 12,
    fontWeight: '500',
    marginHorizontal: 12,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  sentMessageContainer: {
    justifyContent: 'flex-end',
  },
  receivedMessageContainer: {
    justifyContent: 'flex-start',
  },
  avatarContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginBottom: 4,
  },
  messageBubble: {
    maxWidth: width * 0.75,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
  },
  sentMessageBubble: {
    borderBottomRightRadius: 4,
    alignSelf: 'flex-end',
  },
  receivedMessageBubble: {
    borderBottomLeftRadius: 4,
    alignSelf: 'flex-start',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 4,
  },
  messageTime: {
    fontSize: 11,
    alignSelf: 'flex-end',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: 1,
    textAlignVertical: 'center',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  // Chat list styles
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
  chatAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  chatAvatarText: {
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
  // Attachment styles
  attachmentsContainer: {
    marginBottom: 8,
    gap: 8,
  },
  attachmentItem: {
    marginBottom: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  attachmentImage: {
    width: 200,
    height: 200,
    borderRadius: 8,
  },
  attachmentFile: {
    padding: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 8,
    alignItems: 'center',
  },
  attachmentFileName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
    marginTop: 4,
  },
  attachmentFileSize: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  // Delete menu styles
  deleteMenuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  deleteMenu: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
  },
  deleteMenuTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 20,
    textAlign: 'center',
  },
  deleteMenuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  deleteMenuOptionText: {
    flex: 1,
    marginLeft: 12,
  },
  deleteMenuOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  deleteMenuOptionSubtitle: {
    fontSize: 14,
  },
  deleteMenuCancel: {
    marginTop: 12,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteMenuCancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  // Deleted message styles
  deletedMessageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  deletedMessageText: {
    fontSize: 14,
    fontStyle: 'italic',
  },
  adminDeletedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  adminDeletedText: {
    fontSize: 12,
    color: '#F59E0B',
    marginLeft: 4,
    fontWeight: '500',
  },
  // Monitoring notice styles
  monitoringNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  monitoringNoticeText: {
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
    lineHeight: 16,
  },
});

export default StaffChatScreen;


