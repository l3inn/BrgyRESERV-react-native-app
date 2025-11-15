import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

// Initialize Firebase Admin before importing modules that use it
admin.initializeApp();

import { sweepNoShows, sweepNoShowReminders } from './noShowScheduler';
import {
  sendCancellationRequestNotificationToUser,
  sendCancellationRequestNotificationToStaff,
  sendCancellationResultNotificationToUser,
  sendAutoCancellationNotificationToUser,
} from './cancellationNotifications';
import {
  sendBlockedDateNotificationToUsers,
  sendBlockedDateConfirmationToStaff,
} from './blockedDateNotifications';

export const noShowSweep = functions.pubsub
  .schedule('every 5 minutes')
  .timeZone('Asia/Manila')
  .onRun(async () => {
    await sweepNoShows();
  });

export const noShowReminderSweep = functions.pubsub
  .schedule('every 5 minutes')
  .timeZone('Asia/Manila')
  .onRun(async () => {
    await sweepNoShowReminders();
  });

/**
 * Trigger when a new cancellation request is created
 */
export const onCancellationRequestCreated = functions.firestore
  .document('cancellation_requests/{requestId}')
  .onCreate(async (snapshot, context) => {
    const requestData = snapshot.data();
    const requestId = context.params.requestId;

    try {
      // Send notification to user confirming submission
      await sendCancellationRequestNotificationToUser(requestData.userId, {
        bookingId: requestData.bookingId,
        gymName: requestData.gymName,
        bookingDate: requestData.bookingDate,
        bookingTime: requestData.bookingTime,
      });

      // Send notification to staff about new request
      await sendCancellationRequestNotificationToStaff(requestData.gymId, {
        requestId: requestId,
        bookingId: requestData.bookingId,
        userName: requestData.userName || requestData.userEmail || 'User',
        gymName: requestData.gymName,
        bookingDate: requestData.bookingDate,
        bookingTime: requestData.bookingTime,
        reason: requestData.reason,
      });

      console.log('Cancellation request notifications sent for:', requestId);
    } catch (error) {
      console.error('Error sending cancellation request notifications:', error);
    }
  });

/**
 * Trigger when a cancellation request is updated (approved/rejected)
 */
export const onCancellationRequestUpdated = functions.firestore
  .document('cancellation_requests/{requestId}')
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const requestId = context.params.requestId;

    // Check if status changed from pending to approved/rejected
    if (beforeData.status === 'pending' && (afterData.status === 'approved' || afterData.status === 'rejected')) {
      try {
        await sendCancellationResultNotificationToUser(afterData.userId, {
          requestId: requestId,
          bookingId: afterData.bookingId,
          gymName: afterData.gymName,
          bookingDate: afterData.bookingDate,
          bookingTime: afterData.bookingTime,
          status: afterData.status,
          staffNotes: afterData.staffNotes,
          refundAmount: afterData.refundAmount,
        });

        console.log(`Cancellation ${afterData.status} notification sent for:`, requestId);
      } catch (error) {
        console.error('Error sending cancellation result notification:', error);
      }
    }
  });

/**
 * Trigger when a booking is cancelled (for auto-cancellations)
 */
export const onBookingCancelled = functions.firestore
  .document('bookings/{bookingId}')
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const bookingId = context.params.bookingId;

    // Check if booking was just cancelled and it's an auto-cancellation (no payment)
    if (beforeData.status !== 'cancelled' && afterData.status === 'cancelled') {
      // Check if it's an auto-cancellation (payment was pending or cash on site)
      const isAutoCancellation = 
        afterData.paymentStatus === 'pending' || 
        afterData.payment?.status === 'pending' ||
        afterData.payment?.method === 'cash_on_site';

      if (isAutoCancellation) {
        try {
          await sendAutoCancellationNotificationToUser(afterData.userId, {
            bookingId: bookingId,
            gymName: afterData.gymName,
            bookingDate: afterData.date || '',
            bookingTime: afterData.startTime || '',
            reason: afterData.cancellationReason || 'Booking cancelled',
          });

          console.log('Auto-cancellation notification sent for booking:', bookingId);
        } catch (error) {
          console.error('Error sending auto-cancellation notification:', error);
        }
      }
    }
  });

/**
 * Trigger when a blocked date is created in a gym's blockedDates subcollection
 * This sends real-time notifications to all personal users
 */
export const onBlockedDateCreated = functions.firestore
  .document('gyms/{gymId}/blockedDates/{blockedDateId}')
  .onCreate(async (snapshot, context) => {
    const blockedDateData = snapshot.data();
    const gymId = context.params.gymId;
    const blockedDateId = context.params.blockedDateId;

    try {
      console.log('📅 New blocked date created:', blockedDateId, 'for gym:', gymId);

      // Get gym information
      const gymRef = admin.firestore().collection('gyms').doc(gymId);
      const gymSnap = await gymRef.get();

      if (!gymSnap.exists) {
        console.error('Gym not found:', gymId);
        return;
      }

      const gymData = gymSnap.data();
      const gymName = gymData?.name || 'Unknown Gym';
      const barangayName = gymData?.barangay || blockedDateData.barangay || 'Unknown Barangay';

      // Send notifications to all personal users
      await sendBlockedDateNotificationToUsers(
        gymId,
        gymName,
        barangayName,
        blockedDateData.date,
        blockedDateData.reason || 'Date temporarily unavailable',
        blockedDateData.blockedBy || 'Admin'
      );

      // Send confirmation to the staff member who blocked the date (non-blocking)
      if (blockedDateData.blockedByEmail) {
        try {
          // Find staff user by email
          const staffQuery = await admin.firestore()
            .collection('users')
            .where('email', '==', blockedDateData.blockedByEmail)
            .limit(1)
            .get();

          if (!staffQuery.empty) {
            const staffUserId = staffQuery.docs[0].id;
            await sendBlockedDateConfirmationToStaff(
              staffUserId,
              gymName,
              blockedDateData.date,
              blockedDateData.reason || 'Date temporarily unavailable'
            );
          } else {
            console.log('⚠️ Staff user not found for email:', blockedDateData.blockedByEmail);
          }
        } catch (staffError: any) {
          // Staff notification is non-critical, just log and continue
          console.error('⚠️ Staff confirmation failed (non-critical):', staffError.message);
        }
      }

      console.log('✅ Blocked date notifications sent successfully for:', blockedDateId);
    } catch (error) {
      console.error('❌ Error sending blocked date notifications:', error);
    }
  });

/**
 * Enforce chat rate limits for personal users:
 * 1. Per-message cooldown (default 10 seconds)
 * 2. Hourly message limit (default 15 messages per hour)
 * 
 * If a personal user violates these limits, the message is marked as blocked
 * and a chat_violation record is created for admin review.
 */
export const enforceChatRateLimit = functions.firestore
  .document('chat_messages/{messageId}')
  .onCreate(async (snapshot, context) => {
    const data = snapshot.data();
    const senderId = data.senderId as string | undefined;
    const senderRole = (data.senderRole as string | undefined) || 'personal';
    const chatId = data.chatId as string | undefined;

    if (!senderId) {
      console.log('Skipping rate limit check: missing senderId');
      return null;
    }

    // Only apply rate limiting to personal users
    if (senderRole !== 'personal') {
      return null;
    }

    try {
      const now = admin.firestore.Timestamp.now();
      const nowDate = now.toDate();
      
      // Get chat configuration (with defaults)
      let personalUserCooldown = 10; // Default 10 seconds
      let maxMessagesPerHour = 15; // Default 15 messages per hour
      
      try {
        const configDoc = await admin.firestore()
          .collection('chat_configuration')
          .doc('default')
          .get();
          
        if (configDoc.exists) {
          const config = configDoc.data();
          personalUserCooldown = config?.personalUserCooldown || 10;
          maxMessagesPerHour = config?.maxMessagesPerHour || 15;
        }
      } catch (configError) {
        console.warn('Could not load chat configuration, using defaults:', configError);
      }

      // Check 1: Per-message cooldown
      const cooldownAgo = new Date(nowDate.getTime() - personalUserCooldown * 1000);
      
      const recentCooldownMessagesSnap = await admin
        .firestore()
        .collection('chat_messages')
        .where('senderId', '==', senderId)
        .where('chatId', '==', chatId || '')
        .where('timestamp', '>=', admin.firestore.Timestamp.fromDate(cooldownAgo))
        .where('blocked', '!=', true) // Only count non-blocked messages
        .orderBy('blocked')
        .orderBy('timestamp', 'desc')
        .limit(2) // Current message + potential previous message
        .get();

      // If there are 2 or more messages within cooldown window, block the new one
      if (recentCooldownMessagesSnap.size >= 2) {
        const messages = recentCooldownMessagesSnap.docs;
        const previousMessage = messages[1]; // The message before current
        
        console.log(
          `Cooldown violation for user ${senderId}. Messages within ${personalUserCooldown}s: ${messages.length}`
        );

        await snapshot.ref.update({
          blocked: true,
          rateLimitExceeded: true,
          blockedAt: admin.firestore.FieldValue.serverTimestamp(),
          blockReason: 'cooldown_violation',
        });

        await admin.firestore().collection('chat_violations').add({
          senderId,
          senderRole,
          chatId: chatId || null,
          messageId: snapshot.id,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          windowSeconds: personalUserCooldown,
          messageCount: messages.length,
          reason: 'cooldown_violation',
          details: `Messages sent within ${personalUserCooldown} seconds`,
        });

        return null;
      }

      // Check 2: Hourly message limit
      const oneHourAgo = new Date(nowDate.getTime() - 3600 * 1000);
      
      const hourlyMessagesSnap = await admin
        .firestore()
        .collection('chat_messages')
        .where('senderId', '==', senderId)
        .where('chatId', '==', chatId || '')
        .where('timestamp', '>=', admin.firestore.Timestamp.fromDate(oneHourAgo))
        .where('blocked', '!=', true) // Only count non-blocked messages
        .orderBy('blocked')
        .orderBy('timestamp', 'desc')
        .get();

      const hourlyMessageCount = hourlyMessagesSnap.size;

      if (hourlyMessageCount > maxMessagesPerHour) {
        console.log(
          `Hourly limit exceeded for user ${senderId}. Messages in last hour: ${hourlyMessageCount}/${maxMessagesPerHour}`
        );

        await snapshot.ref.update({
          blocked: true,
          rateLimitExceeded: true,
          blockedAt: admin.firestore.FieldValue.serverTimestamp(),
          blockReason: 'hourly_limit_exceeded',
        });

        await admin.firestore().collection('chat_violations').add({
          senderId,
          senderRole,
          chatId: chatId || null,
          messageId: snapshot.id,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          windowSeconds: 3600,
          messageCount: hourlyMessageCount,
          reason: 'hourly_limit_exceeded',
          details: `${hourlyMessageCount} messages sent in last hour (limit: ${maxMessagesPerHour})`,
        });

        return null;
      }

      console.log(
        `Rate limit check passed for user ${senderId}. Hourly: ${hourlyMessageCount}/${maxMessagesPerHour}`
      );
    } catch (error) {
      console.error('Error enforcing chat rate limit:', error);
    }

    return null;
  });

