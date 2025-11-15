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
exports.sendCancellationRequestNotificationToUser = sendCancellationRequestNotificationToUser;
exports.sendCancellationRequestNotificationToStaff = sendCancellationRequestNotificationToStaff;
exports.sendCancellationResultNotificationToUser = sendCancellationResultNotificationToUser;
exports.sendAutoCancellationNotificationToUser = sendAutoCancellationNotificationToUser;
const admin = __importStar(require("firebase-admin"));
const FCM_OPTIONS = { priority: 'high' };
function extractUniqueTokens(userData) {
    const tokens = new Set();
    if (!userData) {
        return [];
    }
    const primaryToken = userData.fcmToken;
    if (typeof primaryToken === 'string' && primaryToken.trim().length > 0) {
        tokens.add(primaryToken.trim());
    }
    const tokenArray = userData.fcmTokens;
    if (Array.isArray(tokenArray)) {
        tokenArray.forEach((rawToken) => {
            if (typeof rawToken === 'string' && rawToken.trim().length > 0) {
                tokens.add(rawToken.trim());
            }
        });
    }
    return Array.from(tokens);
}
async function dispatchToTokens(recipientLabel, tokens, payload) {
    if (tokens.length === 0) {
        console.log(`🔕 Skipping FCM send for ${recipientLabel} - no tokens available`);
        return;
    }
    try {
        const response = await admin.messaging().sendToDevice(tokens, payload, FCM_OPTIONS);
        const { successCount, failureCount, results } = response;
        console.log(`📬 FCM dispatch (${recipientLabel}) → success: ${successCount}, failure: ${failureCount}`);
        if (failureCount > 0 && results) {
            results.forEach((result, index) => {
                if (result.error) {
                    const tokenPreview = `${tokens[index].slice(0, 12)}…`;
                    console.warn(`⚠️ FCM failure (${recipientLabel}) token ${tokenPreview}:`, result.error.message);
                }
            });
        }
    }
    catch (error) {
        console.error(`❌ FCM dispatch failed (${recipientLabel}):`, error);
    }
}
/**
 * Send FCM notification to user about cancellation request
 */
async function sendCancellationRequestNotificationToUser(userId, data) {
    try {
        const userRef = admin.firestore().collection('users').doc(userId);
        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            console.log('User not found:', userId);
            return;
        }
        const userData = userSnap.data();
        const tokens = extractUniqueTokens(userData);
        if (tokens.length === 0) {
            console.log('No FCM tokens for user:', userId);
            return;
        }
        const payload = {
            notification: {
                title: 'Cancellation Request Submitted',
                body: `Your cancellation request for ${data.gymName} on ${data.bookingDate} at ${data.bookingTime} has been submitted and is pending staff review.`,
            },
            data: {
                type: 'cancellation_request_submitted',
                bookingId: data.bookingId,
                gymName: data.gymName,
                bookingDate: data.bookingDate,
                bookingTime: data.bookingTime,
                action: 'view_bookings',
            },
        };
        await dispatchToTokens(`user:${userId}:request_submitted`, tokens, payload);
    }
    catch (error) {
        console.error('Error sending cancellation request notification to user:', userId, error);
    }
}
/**
 * Send FCM notification to staff about new cancellation request
 */
async function sendCancellationRequestNotificationToStaff(gymId, data) {
    try {
        const gymRef = admin.firestore().collection('gyms').doc(gymId);
        const gymSnap = await gymRef.get();
        const gymData = gymSnap.data();
        const gymBarangayId = gymData?.barangayId || gymData?.barangay?.id || null;
        // Get all staff assigned to this gym AND all admins
        const usersRef = admin.firestore().collection('users');
        const staffQuery = await usersRef
            .where('role', 'in', ['barangay_staff', 'barangay_clerk', 'admin'])
            .get();
        const notifications = [];
        const firestoreNotifications = [];
        const globalTokenSet = new Set();
        let targetedStaffCount = 0;
        for (const doc of staffQuery.docs) {
            const staffData = doc.data();
            const staffId = doc.id;
            // Admins can see all requests, staff only see their assigned gyms
            const isAdmin = staffData.role === 'admin';
            const assignedGym = staffData.assignedGym;
            const assignedGyms = staffData.assignedGyms;
            const isAssignedToGym = assignedGym === gymId ||
                (Array.isArray(assignedGym) && assignedGym.includes(gymId)) ||
                (Array.isArray(assignedGyms) && assignedGyms.includes(gymId)) ||
                (assignedGyms && typeof assignedGyms === 'object' && gymId in assignedGyms);
            const isSameBarangay = gymBarangayId != null &&
                (staffData.barangayId === gymBarangayId ||
                    (Array.isArray(staffData.barangayIds) && staffData.barangayIds.includes(gymBarangayId)));
            // Include if admin OR assigned to this gym
            if (!isAdmin && !isAssignedToGym && !isSameBarangay) {
                continue;
            }
            const tokens = extractUniqueTokens(staffData).filter((token) => {
                if (globalTokenSet.has(token)) {
                    return false;
                }
                globalTokenSet.add(token);
                return true;
            });
            if (tokens.length === 0) {
                console.log('No FCM tokens for staff:', staffId);
                continue;
            }
            const payload = {
                notification: {
                    title: 'New Cancellation Request',
                    body: `${data.userName} has requested to cancel their booking for ${data.gymName} on ${data.bookingDate} at ${data.bookingTime}. Reason: ${data.reason}`,
                },
                data: {
                    type: 'cancellation_request_new',
                    requestId: data.requestId,
                    bookingId: data.bookingId,
                    gymId: gymId,
                    gymName: data.gymName,
                    action: 'view_cancellation_requests',
                },
            };
            targetedStaffCount += 1;
            notifications.push(dispatchToTokens(`staff:${staffId}:request_new`, tokens, payload));
            firestoreNotifications.push(admin
                .firestore()
                .collection('notifications')
                .add({
                userId: staffId,
                title: 'New Cancellation Request',
                message: `${data.userName} requested cancellation for ${data.gymName} on ${data.bookingDate} at ${data.bookingTime}.`,
                type: 'booking',
                read: false,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                data: {
                    requestId: data.requestId,
                    bookingId: data.bookingId,
                    gymId,
                    gymName: data.gymName,
                    action: 'view_cancellation_requests',
                },
            })
                .then(() => console.log(`📥 Notification document created for staff/admin: ${staffId}`))
                .catch((error) => console.error('Error creating staff notification document:', staffId, error)));
        }
        await Promise.all([...notifications, ...firestoreNotifications]);
        console.log(`Sent cancellation request notifications to ${targetedStaffCount} staff members`);
    }
    catch (error) {
        console.error('Error sending cancellation request notifications to staff:', error);
    }
}
/**
 * Send FCM notification to user about cancellation request approval/rejection
 */
async function sendCancellationResultNotificationToUser(userId, data) {
    try {
        const userRef = admin.firestore().collection('users').doc(userId);
        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            console.log('User not found:', userId);
            return;
        }
        const userData = userSnap.data();
        const tokens = extractUniqueTokens(userData);
        if (tokens.length === 0) {
            console.log('No FCM tokens for user:', userId);
            return;
        }
        const isApproved = data.status === 'approved';
        const title = isApproved ? 'Cancellation Request Approved' : 'Cancellation Request Rejected';
        let body = isApproved
            ? `Your cancellation request for ${data.gymName} on ${data.bookingDate} at ${data.bookingTime} has been approved.`
            : `Your cancellation request for ${data.gymName} on ${data.bookingDate} at ${data.bookingTime} has been rejected.`;
        if (data.staffNotes) {
            body += ` Staff note: ${data.staffNotes}`;
        }
        if (isApproved && data.refundAmount && data.refundAmount > 0) {
            body += ` Refund amount: ₱${data.refundAmount.toFixed(2)}`;
        }
        const payload = {
            notification: {
                title: title,
                body: body,
            },
            data: {
                type: isApproved ? 'cancellation_request_approved' : 'cancellation_request_rejected',
                requestId: data.requestId,
                bookingId: data.bookingId,
                gymName: data.gymName,
                status: data.status,
                action: 'view_bookings',
            },
        };
        await dispatchToTokens(`user:${userId}:${data.status}`, tokens, payload);
    }
    catch (error) {
        console.error('Error sending cancellation result notification to user:', userId, error);
    }
}
/**
 * Send FCM notification to user about auto-cancelled booking (pending/cash payment)
 */
async function sendAutoCancellationNotificationToUser(userId, data) {
    try {
        const userRef = admin.firestore().collection('users').doc(userId);
        const userSnap = await userRef.get();
        if (!userSnap.exists) {
            console.log('User not found:', userId);
            return;
        }
        const userData = userSnap.data();
        const tokens = extractUniqueTokens(userData);
        if (tokens.length === 0) {
            console.log('No FCM tokens for user:', userId);
            return;
        }
        const payload = {
            notification: {
                title: 'Booking Cancelled',
                body: `Your booking for ${data.gymName} on ${data.bookingDate} at ${data.bookingTime} has been cancelled. No payment was processed.`,
            },
            data: {
                type: 'booking_cancelled',
                bookingId: data.bookingId,
                gymName: data.gymName,
                reason: data.reason,
                action: 'view_bookings',
            },
        };
        await dispatchToTokens(`user:${userId}:auto_cancelled`, tokens, payload);
    }
    catch (error) {
        console.error('Error sending auto-cancellation notification to user:', userId, error);
    }
}
//# sourceMappingURL=cancellationNotifications.js.map