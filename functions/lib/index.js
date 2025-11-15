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
exports.onBlockedDateCreated = exports.onBookingCancelled = exports.onCancellationRequestUpdated = exports.onCancellationRequestCreated = exports.noShowReminderSweep = exports.noShowSweep = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
// Initialize Firebase Admin before importing modules that use it
admin.initializeApp();
const noShowScheduler_1 = require("./noShowScheduler");
const cancellationNotifications_1 = require("./cancellationNotifications");
const blockedDateNotifications_1 = require("./blockedDateNotifications");
exports.noShowSweep = functions.pubsub
    .schedule('every 5 minutes')
    .timeZone('Asia/Manila')
    .onRun(async () => {
    await (0, noShowScheduler_1.sweepNoShows)();
});
exports.noShowReminderSweep = functions.pubsub
    .schedule('every 5 minutes')
    .timeZone('Asia/Manila')
    .onRun(async () => {
    await (0, noShowScheduler_1.sweepNoShowReminders)();
});
/**
 * Trigger when a new cancellation request is created
 */
exports.onCancellationRequestCreated = functions.firestore
    .document('cancellation_requests/{requestId}')
    .onCreate(async (snapshot, context) => {
    const requestData = snapshot.data();
    const requestId = context.params.requestId;
    try {
        // Send notification to user confirming submission
        await (0, cancellationNotifications_1.sendCancellationRequestNotificationToUser)(requestData.userId, {
            bookingId: requestData.bookingId,
            gymName: requestData.gymName,
            bookingDate: requestData.bookingDate,
            bookingTime: requestData.bookingTime,
        });
        // Send notification to staff about new request
        await (0, cancellationNotifications_1.sendCancellationRequestNotificationToStaff)(requestData.gymId, {
            requestId: requestId,
            bookingId: requestData.bookingId,
            userName: requestData.userName || requestData.userEmail || 'User',
            gymName: requestData.gymName,
            bookingDate: requestData.bookingDate,
            bookingTime: requestData.bookingTime,
            reason: requestData.reason,
        });
        console.log('Cancellation request notifications sent for:', requestId);
    }
    catch (error) {
        console.error('Error sending cancellation request notifications:', error);
    }
});
/**
 * Trigger when a cancellation request is updated (approved/rejected)
 */
exports.onCancellationRequestUpdated = functions.firestore
    .document('cancellation_requests/{requestId}')
    .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const requestId = context.params.requestId;
    // Check if status changed from pending to approved/rejected
    if (beforeData.status === 'pending' && (afterData.status === 'approved' || afterData.status === 'rejected')) {
        try {
            await (0, cancellationNotifications_1.sendCancellationResultNotificationToUser)(afterData.userId, {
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
        }
        catch (error) {
            console.error('Error sending cancellation result notification:', error);
        }
    }
});
/**
 * Trigger when a booking is cancelled (for auto-cancellations)
 */
exports.onBookingCancelled = functions.firestore
    .document('bookings/{bookingId}')
    .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const bookingId = context.params.bookingId;
    // Check if booking was just cancelled and it's an auto-cancellation (no payment)
    if (beforeData.status !== 'cancelled' && afterData.status === 'cancelled') {
        // Check if it's an auto-cancellation (payment was pending or cash on site)
        const isAutoCancellation = afterData.paymentStatus === 'pending' ||
            afterData.payment?.status === 'pending' ||
            afterData.payment?.method === 'cash_on_site';
        if (isAutoCancellation) {
            try {
                await (0, cancellationNotifications_1.sendAutoCancellationNotificationToUser)(afterData.userId, {
                    bookingId: bookingId,
                    gymName: afterData.gymName,
                    bookingDate: afterData.date || '',
                    bookingTime: afterData.startTime || '',
                    reason: afterData.cancellationReason || 'Booking cancelled',
                });
                console.log('Auto-cancellation notification sent for booking:', bookingId);
            }
            catch (error) {
                console.error('Error sending auto-cancellation notification:', error);
            }
        }
    }
});
/**
 * Trigger when a blocked date is created in a gym's blockedDates subcollection
 * This sends real-time notifications to all personal users
 */
exports.onBlockedDateCreated = functions.firestore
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
        // Handle affected bookings first (auto-cancel unpaid, notify paid users)
        await (0, blockedDateNotifications_1.handleAffectedBookings)(gymId, blockedDateData.date, blockedDateId, gymName, blockedDateData.reason || 'Date temporarily unavailable', blockedDateData.blockedBy || 'Admin');
        // Send notifications to all personal users
        await (0, blockedDateNotifications_1.sendBlockedDateNotificationToUsers)(gymId, gymName, barangayName, blockedDateData.date, blockedDateData.reason || 'Date temporarily unavailable', blockedDateData.blockedBy || 'Admin');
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
                    await (0, blockedDateNotifications_1.sendBlockedDateConfirmationToStaff)(staffUserId, gymName, blockedDateData.date, blockedDateData.reason || 'Date temporarily unavailable');
                }
                else {
                    console.log('⚠️ Staff user not found for email:', blockedDateData.blockedByEmail);
                }
            }
            catch (staffError) {
                // Staff notification is non-critical, just log and continue
                console.error('⚠️ Staff confirmation failed (non-critical):', staffError.message);
            }
        }
        console.log('✅ Blocked date notifications sent successfully for:', blockedDateId);
    }
    catch (error) {
        console.error('❌ Error sending blocked date notifications:', error);
    }
});
//# sourceMappingURL=index.js.map