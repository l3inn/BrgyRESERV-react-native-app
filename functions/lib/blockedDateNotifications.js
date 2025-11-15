"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleAffectedBookings = handleAffectedBookings;
exports.sendBlockedDateNotificationToUsers = sendBlockedDateNotificationToUsers;
exports.sendBlockedDateConfirmationToStaff = sendBlockedDateConfirmationToStaff;
const admin = __importStar(require("firebase-admin"));
/**
 * Handle affected bookings when a date is blocked
 * - Auto-cancel unpaid bookings
 * - Notify paid users with refund/reschedule options
 */
async function handleAffectedBookings(gymId, blockedDate, blockedDateId, gymName, reason, blockedBy) {
    try {
        console.log(`📋 Checking for affected bookings on ${gymId} for date ${blockedDate}`);
        // Query all active bookings for this gym and date
        const bookingsRef = admin.firestore().collection('bookings');
        const bookingsQuery = await bookingsRef
            .where('gymId', '==', gymId)
            .where('date', '==', blockedDate)
            .get();
        if (bookingsQuery.empty) {
            console.log('✅ No bookings found for this date');
            return;
        }
        console.log(`📊 Found ${bookingsQuery.docs.length} booking(s) to process`);
        const unpaidBookings = [];
        const paidBookings = [];
        // Categorize bookings by payment status
        for (const doc of bookingsQuery.docs) {
            const bookingData = doc.data();
            const booking = { id: doc.id, ...bookingData };
            const status = bookingData.status;
            const paymentStatus = bookingData.paymentStatus;
            // Only process active bookings
            if (['cancelled', 'completed', 'no_show'].includes(status)) {
                console.log(`⏭️ Skipping booking ${doc.id} with status: ${status}`);
                continue;
            }
            if (paymentStatus === 'paid') {
                paidBookings.push(booking);
            }
            else {
                unpaidBookings.push(booking);
            }
        }
        console.log(`💰 Paid bookings: ${paidBookings.length}, 💳 Unpaid bookings: ${unpaidBookings.length}`);
        // Auto-cancel unpaid bookings
        if (unpaidBookings.length > 0) {
            await autoCancelUnpaidBookings(unpaidBookings, blockedDate, reason);
        }
        // Create special notifications for paid bookings
        if (paidBookings.length > 0) {
            await createPaidBookingNotifications(paidBookings, {
                blockedDateId,
                blockedDate,
                gymId,
                gymName,
                reason,
                blockedBy
            });
        }
        console.log('✅ Affected bookings handled successfully');
    }
    catch (error) {
        console.error('❌ Error handling affected bookings:', error);
        throw error;
    }
}
/**
 * Auto-cancel unpaid bookings
 */
async function autoCancelUnpaidBookings(bookings, blockedDate, reason) {
    console.log(`🚫 Auto-cancelling ${bookings.length} unpaid booking(s)`);
    const cancelPromises = bookings.map(async (booking) => {
        try {
            const bookingRef = admin.firestore().collection('bookings').doc(booking.id);
            await bookingRef.update({
                status: 'cancelled',
                cancellationReason: `Date blocked by admin: ${reason}`,
                cancelledAt: admin.firestore.FieldValue.serverTimestamp(),
                cancelledBy: 'system',
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            console.log(`✅ Cancelled unpaid booking: ${booking.id}`);
            // Notify user about auto-cancellation
            await admin.firestore().collection('notifications').add({
                userId: booking.userId,
                title: '🚫 Booking Cancelled',
                message: `Your booking at ${booking.gymName} on ${blockedDate} has been cancelled because the date was blocked. Since payment was not completed, no refund is needed.`,
                type: 'warning',
                priority: 'high',
                isRead: false,
                isVisible: true,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                data: {
                    notificationType: 'booking_auto_cancelled',
                    bookingId: booking.id,
                    gymId: booking.gymId,
                    gymName: booking.gymName,
                    date: blockedDate,
                    reason: reason,
                    action: 'view_bookings',
                }
            });
        }
        catch (error) {
            console.error(`❌ Error cancelling booking ${booking.id}:`, error);
        }
    });
    await Promise.all(cancelPromises);
    console.log(`✅ Processed ${bookings.length} unpaid booking cancellations`);
}
/**
 * Create special notifications for paid bookings with action options
 */
async function createPaidBookingNotifications(bookings, blockedInfo) {
    console.log(`⚠️ Creating notifications for ${bookings.length} paid booking(s)`);
    const notificationPromises = bookings.map(async (booking) => {
        try {
            // Update booking with blocked date info
            const bookingRef = admin.firestore().collection('bookings').doc(booking.id);
            await bookingRef.update({
                affectedByBlockedDate: true,
                blockedDateId: blockedInfo.blockedDateId,
                blockedDateReason: blockedInfo.reason,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            // Create notification with action buttons
            const notificationData = {
                userId: booking.userId,
                title: '⚠️ Your Booking Date is Unavailable',
                message: `${blockedInfo.gymName} is now unavailable on ${blockedInfo.blockedDate}. Reason: ${blockedInfo.reason}. You can request a full refund or reschedule for free.`,
                type: 'warning',
                priority: 'high',
                isRead: false,
                isVisible: true,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                data: {
                    notificationType: 'blocked_date_conflict',
                    bookingId: booking.id,
                    gymId: blockedInfo.gymId,
                    gymName: blockedInfo.gymName,
                    blockedDateId: blockedInfo.blockedDateId,
                    blockedDate: blockedInfo.blockedDate,
                    blockedReason: blockedInfo.reason,
                    blockedBy: blockedInfo.blockedBy,
                    originalDate: booking.date || booking.startDate,
                    originalTime: booking.startTime || '',
                    amount: booking.amount || 0,
                    action: 'handle_blocked_booking',
                    hasActions: true,
                }
            };
            await admin.firestore().collection('notifications').add(notificationData);
            console.log(`✅ Notification created for paid booking: ${booking.id}`);
            // Send FCM if user has token
            const userDoc = await admin.firestore().collection('users').doc(booking.userId).get();
            if (userDoc.exists) {
                const userData = userDoc.data();
                const fcmToken = userData?.fcmToken;
                if (fcmToken) {
                    const message = {
                        token: fcmToken,
                        data: {
                            title: '⚠️ Booking Date Unavailable',
                            body: `Your booking at ${blockedInfo.gymName} on ${blockedInfo.blockedDate} is affected. Tap to request refund or reschedule.`,
                            type: 'blocked_date_conflict',
                            notificationType: 'blocked_date_conflict',
                            bookingId: booking.id,
                            gymId: blockedInfo.gymId,
                            blockedDateId: blockedInfo.blockedDateId,
                            action: 'handle_blocked_booking',
                        },
                        android: {
                            priority: 'high',
                        },
                    };
                    await admin.messaging().send(message);
                    console.log(`📤 FCM sent to user ${booking.userId} for booking ${booking.id}`);
                }
            }
        }
        catch (error) {
            console.error(`❌ Error notifying for booking ${booking.id}:`, error);
        }
    });
    await Promise.all(notificationPromises);
    console.log(`✅ Processed ${bookings.length} paid booking notifications`);
}
/**
 * Send FCM notification to all personal users about a blocked date
 * This notifies users who might have been planning to book the gym
 */
async function sendBlockedDateNotificationToUsers(gymId, gymName, barangayName, blockedDate, reason, blockedBy) {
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
        const targetUserIds = new Set(personalUsersQuery.docs.map(doc => doc.id));
        console.log(`Found ${targetUserIds.size} personal users to notify globally`);
        // Format the date for display
        const dateObj = new Date(blockedDate);
        const formattedDate = dateObj.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        const notifications = [];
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
                notifications.push(admin.firestore().collection('notifications').add(notificationData)
                    .then(() => console.log(`✅ Firestore notification created for user: ${userId}`))
                    .catch((error) => console.error(`❌ Error creating Firestore notification for user ${userId}:`, error)));
                // Send FCM push notification if user has a token
                if (fcmToken) {
                    console.log(`📤 Attempting to send FCM to user ${userId}...`);
                    // IMPORTANT: Send ONLY data payload (no notification field)
                    // This ensures our custom MyFirebaseMessagingService receives and handles
                    // the message in ALL app states (foreground, background, closed)
                    const message = {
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
                    notifications.push(admin.messaging().send(message)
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
                    }));
                }
                else {
                    console.log(`⚠️ User ${userId} has no FCM token, skipping push notification`);
                }
            }
            catch (error) {
                console.error(`Error processing notification for user ${userId}:`, error);
            }
        }
        // Wait for all notifications to be sent
        await Promise.allSettled(notifications);
        console.log(`📤 Sent ${notifications.length} notifications for blocked date`);
    }
    catch (error) {
        console.error('❌ Error sending blocked date notifications:', error);
        throw error;
    }
}
/**
 * Send notification to admin/staff about blocked date creation
 */
async function sendBlockedDateConfirmationToStaff(staffUserId, gymName, blockedDate, reason) {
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
        const message = {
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
        }
        catch (fcmError) {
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
    }
    catch (error) {
        console.error(`❌ Error sending blocked date confirmation to staff: ${staffUserId}`, error.message);
        // Don't throw - staff confirmation is non-critical, shouldn't break user notifications
    }
}
//# sourceMappingURL=blockedDateNotifications.js.map