import * as admin from 'firebase-admin';

/**
 * Send FCM notification to all personal users about a blocked date
 * This notifies users who might have been planning to book the gym
 */
export async function sendBlockedDateNotificationToUsers(
  gymId: string,
  gymName: string,
  barangayName: string,
  blockedDate: string,
  reason: string,
  blockedBy: string
): Promise<void> {
  try {
    console.log(`📅 Sending blocked date notifications for ${gymName} on ${blockedDate}`);
    
    // Get ALL users with role 'personal' - notify everyone globally
    const usersRef = admin.firestore().collection('users');
    const personalUsersQuery = await usersRef
      .where('role', '==', 'personal')
      .get();

    if (personalUsersQuery.empty) {
      console.log('No personal users found to notify');
      return;
    }

    // Get all personal user IDs - notify ALL of them
    const targetUserIds = new Set(
      personalUsersQuery.docs.map(doc => doc.id)
    );

    console.log(`Found ${targetUserIds.size} personal users to notify globally`);

    // Format the date for display
    const dateObj = new Date(blockedDate);
    const formattedDate = dateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const notifications: Promise<any>[] = [];

    for (const userId of targetUserIds) {
      try {
        // Get user document
        const userDoc = await usersRef.doc(userId).get();
        
        if (!userDoc.exists) {
          console.log('User not found:', userId);
          continue;
        }

        const userData = userDoc.data();
        const fcmToken = userData?.fcmToken;

        console.log(`📱 User ${userId} - FCM Token: ${fcmToken ? 'Present ✅' : 'Missing ❌'}`);

        // Create Firestore notification for all users (in-app notification)
        const notificationData = {
          userId: userId,
          title: '🚫 Gymnasium Unavailable',
          message: `${gymName} will be unavailable on ${formattedDate}. Reason: ${reason}`,
          type: 'warning',
          priority: 'high',
          isRead: false,
          isVisible: true,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          data: {
            notificationType: 'date_blocked',
            gymId: gymId,
            gymName: gymName,
            barangay: barangayName,
            date: blockedDate,
            formattedDate: formattedDate,
            reason: reason,
            blockedBy: blockedBy,
            action: 'view_gym_details',
          }
        };

        // Add to notifications collection
        notifications.push(
          admin.firestore().collection('notifications').add(notificationData)
            .then(() => console.log(`✅ Firestore notification created for user: ${userId}`))
            .catch((error) => console.error(`❌ Error creating Firestore notification for user ${userId}:`, error))
        );

        // Send FCM push notification if user has a token
        if (fcmToken) {
          console.log(`📤 Attempting to send FCM to user ${userId}...`);
          
          // IMPORTANT: Send ONLY data payload (no notification field)
          // This ensures our custom MyFirebaseMessagingService receives and handles
          // the message in ALL app states (foreground, background, closed)
          const message: admin.messaging.Message = {
            token: fcmToken,
            data: {
              title: '🚫 Gymnasium Unavailable',
              body: `${gymName} will be unavailable on ${formattedDate}. Reason: ${reason}`,
              type: 'date_blocked',
              notificationType: 'date_blocked',
              gymId: gymId,
              gymName: gymName,
              barangay: barangayName,
              date: blockedDate,
              formattedDate: formattedDate,
              reason: reason,
              blockedBy: blockedBy,
              action: 'view_gym_details',
            },
            android: {
              priority: 'high',
            },
          };

          console.log(`📧 Message payload:`, JSON.stringify(message, null, 2));

          notifications.push(
            admin.messaging().send(message)
              .then((messageId) => {
                console.log(`✅ FCM SUCCESS - User ${userId}, Message ID: ${messageId}`);
              })
              .catch((error) => {
                console.error(`❌ FCM ERROR - User ${userId}:`, error.code, error.message);
                // If token is invalid, remove it from user document
                if (error.code === 'messaging/registration-token-not-registered' || 
                    error.code === 'messaging/invalid-registration-token') {
                  console.log(`🗑️ Removing invalid FCM token for user ${userId}`);
                  return usersRef.doc(userId).update({
                    fcmToken: admin.firestore.FieldValue.delete()
                  });
                }
              })
          );
        } else {
          console.log(`⚠️ User ${userId} has no FCM token, skipping push notification`);
        }
      } catch (error) {
        console.error(`Error processing notification for user ${userId}:`, error);
      }
    }

    // Wait for all notifications to be sent
    await Promise.allSettled(notifications);
    console.log(`📤 Sent ${notifications.length} notifications for blocked date`);
  } catch (error) {
    console.error('❌ Error sending blocked date notifications:', error);
    throw error;
  }
}

/**
 * Send notification to admin/staff about blocked date creation
 */
export async function sendBlockedDateConfirmationToStaff(
  staffUserId: string,
  gymName: string,
  blockedDate: string,
  reason: string
): Promise<void> {
  try {
    console.log(`📧 Sending confirmation to staff: ${staffUserId}`);
    
    const userRef = admin.firestore().collection('users').doc(staffUserId);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      console.log(`❌ Staff user not found: ${staffUserId}`);
      return;
    }

    const userData = userSnap.data();
    const fcmToken = userData?.fcmToken;

    // Format the date for display
    const dateObj = new Date(blockedDate);
    const formattedDate = dateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    // Always create Firestore notification (in-app notification)
    await admin.firestore().collection('notifications').add({
      userId: staffUserId,
      title: '✅ Date Blocked Successfully',
      message: `You have successfully blocked ${gymName} on ${formattedDate}. All relevant users have been notified.`,
      type: 'info',
      priority: 'medium',
      isRead: false,
      isVisible: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      data: {
        notificationType: 'date_blocked_confirmation',
        gymName: gymName,
        date: blockedDate,
        formattedDate: formattedDate,
        reason: reason,
      }
    });
    console.log(`✅ Staff confirmation notification created in Firestore`);

    // Send FCM push notification if token is available
    if (!fcmToken) {
      console.log(`⚠️ No FCM token for staff user: ${staffUserId} (likely web user)`);
      return;
    }

    // Use data-only payload (consistent with user notifications)
    const message: admin.messaging.Message = {
      token: fcmToken,
      data: {
        title: '✅ Date Blocked Successfully',
        body: `${gymName} blocked on ${formattedDate}. Users notified.`,
        notificationType: 'date_blocked_confirmation',
        gymName: gymName,
        date: blockedDate,
        formattedDate: formattedDate,
        reason: reason,
      },
      android: {
        priority: 'high',
      },
    };

    console.log(`📤 Sending FCM to staff with token: ${fcmToken.substring(0, 20)}...`);
    
    try {
      const response = await admin.messaging().send(message);
      console.log(`✅ Staff confirmation FCM sent successfully. Message ID: ${response}`);
    } catch (fcmError: any) {
      console.error(`⚠️ FCM failed for staff (non-critical):`, fcmError.code, fcmError.message);
      // If token is invalid, remove it
      if (fcmError.code === 'messaging/registration-token-not-registered' || 
          fcmError.code === 'messaging/invalid-registration-token') {
        console.log(`🗑️ Removing invalid FCM token for staff ${staffUserId}`);
        await userRef.update({
          fcmToken: admin.firestore.FieldValue.delete()
        });
      }
    }
  } catch (error: any) {
    console.error(`❌ Error sending blocked date confirmation to staff: ${staffUserId}`, error.message);
    // Don't throw - staff confirmation is non-critical, shouldn't break user notifications
  }
}
