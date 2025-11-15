import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  Modal,
  ScrollView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { doc, getDoc } from 'firebase/firestore';
import { launchImageLibrary, launchCamera, ImagePickerResponse, MediaType } from 'react-native-image-picker';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { db, COLLECTIONS, storage } from '../../config/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const { width } = Dimensions.get('window');

interface Attachment {
  uri: string;
  type: 'image' | 'file';
  name?: string;
  size?: number;
  mimeType?: string;
  uploading?: boolean;
  url?: string; // Firebase Storage URL after upload
}

interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: Date;
  isSent: boolean;
  attachments?: Attachment[];
  // Delete-related fields
  isDeleted?: boolean;
  deletedAt?: Date | string;
  deletedBy?: string;
  deletedFor?: string[];
  deletedForEveryone?: boolean;
}

const ChatScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [messagesThisHour, setMessagesThisHour] = useState<number>(0);
  const [chatDetails, setChatDetails] = useState<any>(null); // Store chat document details
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showAttachmentOptions, setShowAttachmentOptions] = useState<boolean>(false);
  const [uploadingAttachments, setUploadingAttachments] = useState<boolean>(false);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [showDeleteMenu, setShowDeleteMenu] = useState<boolean>(false);
  const flatListRef = useRef<FlatList>(null);
  const cooldownTimerRef = useRef<any>(null);

  const isPersonalUser = currentUser?.role === 'personal';
  
  // Get gym context, topic, or chatId from route params
  // Can navigate from: GymDetailsScreen (gymId/topicId), ChatListScreen (chatId), or directly
  const routeParams = route.params as { 
    chatId?: string; // If coming from ChatListScreen
    gymId?: string; 
    gymName?: string; 
    barangayId?: string; 
    barangay?: string;
    topicId?: string;
    topicName?: string;
  } | undefined;
  
  // Debug: Log route params on mount
  useEffect(() => {
    console.log('📱 ChatScreen route params received:', routeParams);
    console.log('📱 ChatScreen route object:', {
      name: route.name,
      key: route.key,
      params: route.params
    });
  }, []);
  
  // Memoize gymContext to prevent infinite re-renders
  const gymContext = useMemo(() => {
    if (!routeParams?.gymId) return null;
    return {
      gymId: routeParams.gymId,
      gymName: routeParams.gymName || 'Gymnasium',
      barangayId: routeParams.barangayId,
      barangay: routeParams.barangay,
    };
  }, [routeParams?.gymId, routeParams?.gymName, routeParams?.barangayId, routeParams?.barangay]);
    
  // Memoize topicInfo to prevent infinite re-renders
  const topicInfo = useMemo(() => {
    if (!routeParams?.topicId) return null;
    return {
      topicId: routeParams.topicId,
      topicName: routeParams.topicName || 'Chat Topic',
    };
  }, [routeParams?.topicId, routeParams?.topicName]);

  // Initialize support chat and subscribe to real-time messages
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let isMounted = true;

    const initChat = async () => {
      if (!currentUser?.id) {
        if (isMounted) {
          setLoading(false);
        }
        return;
      }

      try {
        if (isMounted) {
          setLoading(true);
        }
        
        // First, try to find existing chat from chats collection
        console.log('🔍 ChatScreen - Looking for chat with context:', {
          userId: currentUser.id,
          chatId: routeParams?.chatId,
          gymId: gymContext?.gymId,
          gymName: gymContext?.gymName,
          topicId: topicInfo?.topicId,
          topicName: topicInfo?.topicName,
          routeParams: routeParams
        });
        
        let id: string | null = null;
        
        // PRIORITY 1: If chatId is provided (from ChatListScreen), use it directly
        if (routeParams?.chatId) {
          id = routeParams.chatId;
          console.log('✅ Using chatId from route params:', id);
          
          // Fetch chat details from chats collection to get title, gym name, topic, etc.
          try {
            const chatDocRef = doc(db, COLLECTIONS.CHATS, id);
            const chatDoc = await getDoc(chatDocRef);
            if (chatDoc.exists()) {
              const chatData = chatDoc.data();
              setChatDetails({
                id: chatDoc.id,
                ...chatData,
                gymId: chatData.gymId || routeParams.gymId,
                gymName: chatData.gymName || routeParams.gymName,
                topicId: chatData.topicId || routeParams.topicId,
                topicName: chatData.topicName || routeParams.topicName,
                barangayId: chatData.barangayId || routeParams.barangayId,
                barangay: chatData.barangay || routeParams.barangay,
              });
              console.log('📋 Chat details loaded:', {
                id: chatDoc.id,
                gymName: chatData.gymName,
                topicName: chatData.topicName,
              });
            }
          } catch (error) {
            console.error('Error loading chat details:', error);
          }
        } else if (gymContext && gymContext.gymId) {
          // PRIORITY 2: If we have gym context (from GymDetailsScreen), find specific chat
          id = await firebaseService.findChatByContext(
            currentUser.id,
            gymContext.gymId,
            topicInfo?.topicId
          );
        } else {
          // PRIORITY 3: No gym context or chatId - redirect to ChatList to let user choose
          console.log('⚠️ No chat context provided, redirecting to ChatList');
          if (isMounted) {
            setLoading(false);
            (navigation as any).replace('ChatList');
          }
          return;
        }
        
        console.log('🔍 ChatScreen - Found chatId:', id);
        
        // If chat not found in database, create/get one
        if (!id) {
          if (gymContext) {
            id = await firebaseService.getOrCreateGymChat(
              currentUser.id,
              gymContext.gymId,
              gymContext.gymName,
              topicInfo?.topicId,
              topicInfo?.topicName,
              gymContext.barangayId,
              gymContext.barangay
            );
            console.log('🏋️ Created new gym chat:', id);
          } else {
            id = await firebaseService.getOrCreateSupportChatForUser(currentUser.id);
            console.log('💬 Created new support chat:', id);
          }
        } else {
          console.log('✅ Found existing chat from database:', id);
        }
        
        if (isMounted) {
          console.log('✅ Setting chatId to:', id);
          setChatId(id);

          // Mark chat as read when user opens it
          try {
            await firebaseService.markChatAsRead(id, currentUser.id);
            console.log('📖 Chat marked as read for user:', currentUser.id);
          } catch (error) {
            console.warn('Failed to mark chat as read:', error);
          }

          // First, load existing messages explicitly (in case subscription has issues)
          try {
            const initialMessages = await firebaseService.getChatMessages(id);
            console.log('📨 Initially loaded messages:', initialMessages.length);
            if (initialMessages.length > 0 && isMounted) {
              const mappedInitial: ChatMessage[] = initialMessages
                .filter((m: any) => {
                  // Be more lenient - only filter out messages without ID
                  return m && m.id;
                })
                .map((m: any): ChatMessage | null => {
                  // Support both 'content' and 'text' fields, and handle system messages
                  const messageText = m.content || m.text || m.message || '';
                  const senderId = m.senderId || '';
                  let senderName = m.senderName || m.sender?.name || 'Unknown';
                  
                  // Handle system messages specially
                  if (senderId === 'system' || m.messageType === 'system') {
                    senderName = 'System';
                  }
                  
                  const timestamp = m.timestamp instanceof Date 
                    ? m.timestamp 
                    : m.timestamp 
                      ? new Date(m.timestamp)
                      : new Date();
                  
                  // Check if message is deleted for this user
                  const deletedFor = m.deletedFor || [];
                  const isDeletedForUser = m.isDeleted && deletedFor.includes(currentUser.id);
                  const isDeletedForEveryone = m.isDeleted && m.deletedForEveryone;
                  const isAdmin = currentUser.role === 'admin';
                  
                  // Show deleted message content only to admin
                  const shouldShowContent = !m.isDeleted || (isAdmin && (m.originalContent || m.content));
                  
                  // Filter out messages deleted for this user (unless admin or system message)
                  if (isDeletedForUser && !isAdmin && senderId !== 'system') {
                    return null;
                  }
                  
                  return {
                    id: m.id,
                    text: shouldShowContent 
                      ? (messageText || (senderId === 'system' ? 'Chat started' : ''))
                      : '',
                    senderId: senderId,
                    senderName: senderName,
                    timestamp: timestamp,
                    isSent: senderId === currentUser.id,
                    attachments: shouldShowContent ? (m.attachments || undefined) : undefined,
                    isDeleted: m.isDeleted || false,
                    deletedAt: m.deletedAt,
                    deletedBy: m.deletedBy,
                    deletedFor: deletedFor,
                    deletedForEveryone: isDeletedForEveryone || false,
                  };
                })
                .filter((m): m is ChatMessage => {
                  // Filter out null messages (deleted for user)
                  if (!m) return false;
                  // Final check - ensure we have some text, attachments, or it's a system message
                  return !!(m.text || (m.attachments && m.attachments.length > 0) || m.senderId === 'system');
                })
                .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
              
              console.log('📨 Mapped initial messages:', mappedInitial.length);
              setMessages(mappedInitial);
              
              setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: false });
              }, 100);
            }
          } catch (initialError) {
            console.error('⚠️ Error loading initial messages (will try subscription):', initialError);
          }

          // Subscribe to real-time message updates
          unsubscribe = firebaseService.subscribeToChatMessages(id, (rawMessages: any[]) => {
            if (isMounted) {
              console.log('📨 Received messages for chat:', id, 'Total messages:', rawMessages.length);
              console.log('📨 Raw messages sample:', rawMessages.slice(0, 3).map(m => ({
                id: m.id,
                senderId: m.senderId,
                senderName: m.senderName,
                content: m.content?.substring(0, 30) + '...'
              })));
              
              // Map all messages (both sent and received) - NO FILTERING BY SENDER
              // First, log all raw messages to see what we're working with
              console.log('📨 ALL RAW MESSAGES:', rawMessages.map(m => ({
                id: m.id,
                senderId: m.senderId,
                senderName: m.senderName,
                content: m.content,
                text: m.text,
                messageType: m.messageType,
                timestamp: m.timestamp,
                hasContent: !!(m.content || m.text),
                allKeys: Object.keys(m)
              })));
              
              const mapped: ChatMessage[] = rawMessages
                .filter((m: any) => {
                  // Be more lenient - only filter out messages without ID
                  const isValid = m && m.id;
                  if (!isValid) {
                    console.warn('⚠️ Filtering out invalid message:', m);
                  } else if (!(m.content || m.text)) {
                    console.warn('⚠️ Message has no content or text:', {
                      id: m.id,
                      senderId: m.senderId,
                      messageType: m.messageType,
                      keys: Object.keys(m)
                    });
                    // Still include it, but with empty text
                  }
                  return isValid;
                })
                .map((m: any): ChatMessage | null => {
                  // Support both 'content' and 'text' fields, and handle system messages
                  const messageText = m.content || m.text || m.message || '';
                  const senderId = m.senderId || '';
                  let senderName = m.senderName || m.sender?.name || 'Unknown';
                  
                  // Handle system messages specially
                  if (senderId === 'system' || m.messageType === 'system') {
                    senderName = 'System';
                  }
                  
                  const timestamp = m.timestamp instanceof Date 
                    ? m.timestamp 
                    : m.timestamp 
                      ? new Date(m.timestamp)
                      : new Date();
                  
                  // Check if message is deleted for this user
                  const deletedFor = m.deletedFor || [];
                  const isDeletedForUser = m.isDeleted && deletedFor.includes(currentUser.id);
                  const isDeletedForEveryone = m.isDeleted && m.deletedForEveryone;
                  const isAdmin = currentUser.role === 'admin';
                  
                  // Show deleted message content only to admin
                  const shouldShowContent = !m.isDeleted || (isAdmin && (m.originalContent || m.content));
                  
                  // Filter out messages deleted for this user (unless admin or system message)
                  if (isDeletedForUser && !isAdmin && senderId !== 'system') {
                    return null;
                  }
                  
                  return {
                    id: m.id,
                    text: shouldShowContent 
                      ? (messageText || (senderId === 'system' ? 'Chat started' : ''))
                      : '',
                    senderId: senderId,
                    senderName: senderName,
                    timestamp: timestamp,
                    isSent: senderId === currentUser.id,
                    attachments: shouldShowContent ? (m.attachments || undefined) : undefined,
                    isDeleted: m.isDeleted || false,
                    deletedAt: m.deletedAt,
                    deletedBy: m.deletedBy,
                    deletedFor: deletedFor,
                    deletedForEveryone: isDeletedForEveryone || false,
                  };
                })
                .filter((m): m is ChatMessage => {
                  // Filter out null messages (deleted for user)
                  if (!m) return false;
                  // Final check - ensure we have some text, attachments, or it's a system message
                  return !!(m.text || (m.attachments && m.attachments.length > 0) || m.senderId === 'system');
                })
                .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()); // Ensure chronological order
              
              console.log('📨 Mapped messages:', mapped.length);
              console.log('📨 Your messages:', mapped.filter(m => m.isSent).length);
              console.log('📨 Other messages:', mapped.filter(m => !m.isSent).length);
              
              if (mapped.length === 0 && rawMessages.length > 0) {
                console.warn('⚠️ Warning: Messages were received but none were mapped. Raw messages:', rawMessages);
              }
              
              setMessages(mapped);
              
              // Auto-scroll to bottom when messages load
              setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: false });
              }, 100);
            }
          }, (error: any) => {
            // Error callback for subscription errors
            console.error('❌ Error subscribing to chat messages:', error);
            if (error.code === 'failed-precondition') {
              console.error('⚠️ Firestore index required! Please create a composite index for chat_messages collection with fields: chatId (Ascending) and timestamp (Ascending)');
              Alert.alert(
                'Index Required',
                'A Firestore index is required for chat messages. Please contact support.',
                [{ text: 'OK' }]
              );
            } else if (error.code === 'permission-denied') {
              console.error('⚠️ Permission denied when reading chat messages');
              Alert.alert(
                'Permission Denied',
                'You do not have permission to view chat messages. Please check your account permissions.',
                [{ text: 'OK' }]
              );
            }
            if (isMounted) {
              setLoading(false);
            }
          });
        }
      } catch (error) {
        console.error('Error initializing support chat:', error);
        if (isMounted) {
          Alert.alert('Error', 'Failed to load chat. Please try again later.');
          setLoading(false);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initChat();

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
      if (cooldownTimerRef.current) {
        clearInterval(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, [currentUser?.id, gymContext?.gymId, topicInfo?.topicId]);

  const startCooldownTimer = (initialSeconds: number) => {
    setCooldownRemaining(initialSeconds);

    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }

    cooldownTimerRef.current = setInterval(() => {
      setCooldownRemaining((prev) => {
        if (prev <= 1) {
          if (cooldownTimerRef.current) {
            clearInterval(cooldownTimerRef.current);
            cooldownTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Handle image selection
  const handlePickImage = () => {
    setShowAttachmentOptions(false);
    Alert.alert(
      'Select Image',
      'Choose an option',
      [
        { text: 'Camera', onPress: () => openCamera() },
        { text: 'Photo Library', onPress: () => openImageLibrary() },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const openCamera = () => {
    const options: any = {
      mediaType: 'photo' as MediaType,
      quality: 0.8,
      maxWidth: 2048,
      maxHeight: 2048,
    };

    launchCamera(options, (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorCode || response.errorMessage) {
        if (response.errorMessage) {
          Alert.alert('Error', response.errorMessage);
        }
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        const newAttachment: Attachment = {
          uri: asset.uri || '',
          type: 'image',
          name: asset.fileName || `image_${Date.now()}.jpg`,
          size: asset.fileSize,
          mimeType: asset.type,
        };
        setAttachments((prev) => [...prev, newAttachment]);
      }
    });
  };

  const openImageLibrary = () => {
    const options: any = {
      mediaType: 'photo' as MediaType,
      quality: 0.8,
      maxWidth: 2048,
      maxHeight: 2048,
      selectionLimit: 5, // Allow multiple images
    };

    launchImageLibrary(options, (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorCode || response.errorMessage) {
        if (response.errorMessage) {
          Alert.alert('Error', response.errorMessage);
        }
        return;
      }

      if (response.assets && response.assets.length > 0) {
        const newAttachments: Attachment[] = response.assets.map((asset) => ({
          uri: asset.uri || '',
          type: 'image',
          name: asset.fileName || `image_${Date.now()}.jpg`,
          size: asset.fileSize,
          mimeType: asset.type,
        }));
        setAttachments((prev) => [...prev, ...newAttachments]);
      }
    });
  };

  // Remove attachment
  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Upload attachment to Firebase Storage
  const uploadAttachment = async (attachment: Attachment): Promise<string> => {
    try {
      if (!chatId) {
        throw new Error('Chat ID is required');
      }

      // Convert local URI to blob for React Native
      const response = await fetch(attachment.uri);
      const blob = await response.blob();
      
      // Create unique filename
      const timestamp = Date.now();
      const fileName = `${chatId}/${timestamp}_${attachment.name || 'file'}`;
      const storageRef = ref(storage, `chat_attachments/${fileName}`);
      
      // Upload to Firebase Storage
      await uploadBytes(storageRef, blob);
      
      // Get download URL
      const downloadURL = await getDownloadURL(storageRef);
      
      console.log('✅ Attachment uploaded:', downloadURL);
      return downloadURL;
    } catch (error) {
      console.error('❌ Error uploading attachment:', error);
      throw error;
    }
  };

  const handleSendMessage = async () => {
    // Allow sending if there's text OR attachments
    if (!messageText.trim() && attachments.length === 0) return;
    if (!currentUser?.id || !chatId) {
      Alert.alert('Error', 'You must be logged in to send messages.');
      return;
    }

    try {
      // Upload attachments first
      setUploadingAttachments(true);
      const uploadedAttachments: any[] = [];
      
      for (const attachment of attachments) {
        try {
          const url = await uploadAttachment(attachment);
          uploadedAttachments.push({
            type: attachment.type,
            url,
            name: attachment.name,
            size: attachment.size,
            mimeType: attachment.mimeType,
          });
        } catch (error) {
          console.error('Error uploading attachment:', error);
          Alert.alert('Error', `Failed to upload ${attachment.name || 'attachment'}. Please try again.`);
          setUploadingAttachments(false);
          return;
        }
      }

      // Check rate limit with new system
      const rateLimitCheck = await firebaseService.checkMessageRateLimit(
        currentUser.id,
        chatId,
        currentUser.role || 'personal'
      );

      if (!rateLimitCheck.allowed) {
        if (rateLimitCheck.reason === 'cooldown') {
          startCooldownTimer(rateLimitCheck.remainingSeconds || 10);
          Alert.alert(
            'Please wait',
            `You need to wait ${rateLimitCheck.remainingSeconds} seconds before sending another message.`
          );
        } else if (rateLimitCheck.reason === 'hourly_limit') {
          Alert.alert(
            'Message limit reached',
            `You've reached the maximum of ${rateLimitCheck.messagesThisHour} messages per hour. Please try again later.`
          );
        }
        setUploadingAttachments(false);
        return;
      }

      // Update hourly message count
      if (rateLimitCheck.messagesThisHour !== undefined) {
        setMessagesThisHour(rateLimitCheck.messagesThisHour + 1);
      }

      // Don't auto-merge if there are attachments
      const shouldAutoMerge = uploadedAttachments.length === 0;

      const senderName =
        (currentUser?.firstName && currentUser?.lastName
          ? `${currentUser.firstName} ${currentUser.lastName}`
          : currentUser?.name) || 'You';

      const messageContent = messageText.trim() || (uploadedAttachments.length > 0 ? '📎 Attachment' : '');

      if (shouldAutoMerge) {
        const mergeCheck = await firebaseService.shouldAutoMergeMessage(
          currentUser.id,
          chatId
        );

        if (mergeCheck.shouldMerge && mergeCheck.lastMessageId) {
          // Auto-merge with last message (only if no attachments)
          await firebaseService.mergeMessageContent(
            mergeCheck.lastMessageId,
            messageContent
          );
          setUploadingAttachments(false);
          setMessageText('');
          setAttachments([]);
          return;
        }
      }

      // Send as new message
      console.log('📤 Sending message with chatId:', chatId, 'attachments:', uploadedAttachments.length);
      await firebaseService.sendChatMessage({
        chatId,
        content: messageContent,
        senderId: currentUser.id,
        senderName,
        senderRole: currentUser.role || 'personal',
        messageType: isPersonalUser ? 'user' : 'staff',
        attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
        // Include gym and topic metadata for admin tracking
        ...(gymContext && {
          metadata: {
            gymId: gymContext.gymId,
            gymName: gymContext.gymName,
            barangayId: gymContext.barangayId,
            barangay: gymContext.barangay,
            topicId: topicInfo?.topicId,
            topicName: topicInfo?.topicName,
          },
        }),
      });
      console.log('✅ Message sent successfully with chatId:', chatId);

      // Start cooldown timer based on role
      const cooldownSeconds = isPersonalUser ? 10 : 5;
      startCooldownTimer(cooldownSeconds);

      setMessageText('');
      setAttachments([]);
      setUploadingAttachments(false);

      // Scroll to bottom after sending
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      console.error('Error sending chat message:', error);
      setUploadingAttachments(false);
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
              <Icon name="support-agent" size={20} color="#3B82F6" />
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
                    onPress={() => setPreviewAttachment({
                      ...attachment,
                      uri: attachment.url || attachment.uri
                    })}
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
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {chatDetails?.topicName || topicInfo?.topicName || 
               (chatDetails?.gymName || gymContext?.gymName) 
                 ? (chatDetails?.topicName || topicInfo?.topicName || `Chat about ${chatDetails?.gymName || gymContext?.gymName}`)
                 : 'Support Chat'}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {(chatDetails?.gymName || gymContext?.gymName)
                ? `${chatDetails?.gymName || gymContext?.gymName}${(chatDetails?.barangay || gymContext?.barangay) ? ` (${chatDetails?.barangay || gymContext?.barangay})` : ''}`
                : chatDetails?.lastMessage || "We're here to help you"}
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
                Start a conversation with our support team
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
          {/* Attachment Preview - Inside input container */}
          {attachments.length > 0 && (
            <View
              style={[
                styles.attachmentPreviewContainer,
                { backgroundColor: darkMode ? '#374151' : '#FFFFFF' },
              ]}
            >
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                style={styles.attachmentPreviewScroll}
              >
                {attachments.map((attachment, index) => (
                  <View key={index} style={styles.attachmentPreviewItem}>
                    {attachment.type === 'image' ? (
                      <Image
                        source={{ uri: attachment.uri }}
                        style={styles.attachmentPreviewImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.attachmentPreviewFile}>
                        <Icon name="insert-drive-file" size={24} color="#3B82F6" />
                        <Text style={styles.attachmentPreviewFileName} numberOfLines={1}>
                          {attachment.name || 'File'}
                        </Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.removeAttachmentButton}
                      onPress={() => removeAttachment(index)}
                    >
                      <Icon name="close" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}
          
          {/* Input Row */}
          <View style={styles.inputRow}>
            <TouchableOpacity
              style={[
                styles.attachButton,
                { backgroundColor: darkMode ? '#4B5563' : '#F3F4F6' },
              ]}
              onPress={handlePickImage}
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
              placeholder="Type your message..."
              placeholderTextColor={darkMode ? '#9CA3AF' : '#9CA3AF'}
              value={messageText}
              onChangeText={setMessageText}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                (messageText.trim() || attachments.length > 0) && cooldownRemaining === 0 && !uploadingAttachments
                  ? { backgroundColor: '#3B82F6' }
                  : { backgroundColor: darkMode ? '#4B5563' : '#E5E7EB' },
              ]}
              onPress={handleSendMessage}
              disabled={(!messageText.trim() && attachments.length === 0) || cooldownRemaining > 0 || uploadingAttachments}
            >
              {uploadingAttachments ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Icon
                  name="send"
                  size={24}
                  color={
                    (messageText.trim() || attachments.length > 0) && cooldownRemaining === 0 && !uploadingAttachments
                      ? '#FFFFFF'
                      : darkMode
                      ? '#6B7280'
                      : '#9CA3AF'
                  }
                />
              )}
            </TouchableOpacity>
          </View>
        </View>
        
        {cooldownRemaining > 0 && (
          <View
            style={{
              paddingHorizontal: 16,
              paddingBottom: Platform.OS === 'ios' ? 24 : 12,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: darkMode ? '#FBBF24' : '#B45309',
                textAlign: 'center',
              }}
            >
              ⏳ Wait {cooldownRemaining} second{cooldownRemaining === 1 ? '' : 's'} before sending another message.
            </Text>
          </View>
        )}
        {isPersonalUser && messagesThisHour > 0 && (
          <View
            style={{
              paddingHorizontal: 16,
              paddingBottom: Platform.OS === 'ios' ? 24 : 12,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: darkMode ? '#9CA3AF' : '#6B7280',
                textAlign: 'center',
              }}
            >
              Messages this hour: {messagesThisHour}
            </Text>
          </View>
        )}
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

      {/* Image Preview Modal */}
      <Modal
        visible={!!previewAttachment}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPreviewAttachment(null)}
      >
        <View style={styles.previewModalContainer}>
          <TouchableOpacity
            style={styles.previewModalBackdrop}
            activeOpacity={1}
            onPress={() => setPreviewAttachment(null)}
          >
            {previewAttachment && previewAttachment.type === 'image' && (
              <Image
                source={{ uri: previewAttachment.uri || previewAttachment.url }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.previewModalClose}
            onPress={() => setPreviewAttachment(null)}
          >
            <Icon name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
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
  messageCounterSmall: {
    fontSize: 10,
    marginBottom: 2,
    marginLeft: 16,
  },
  attachmentPreviewContainer: {
    paddingBottom: 8,
  },
  attachmentPreviewScroll: {
    maxHeight: 100,
  },
  attachmentPreviewItem: {
    width: 80,
    height: 80,
    marginRight: 8,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  attachmentPreviewImage: {
    width: '100%',
    height: '100%',
  },
  attachmentPreviewFile: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  attachmentPreviewFileName: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  removeAttachmentButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  previewModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewModalBackdrop: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: width * 0.9,
    height: width * 0.9,
  },
  previewModalClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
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

export default ChatScreen;


