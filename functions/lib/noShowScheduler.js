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
exports.sweepNoShows = sweepNoShows;
exports.sweepNoShowReminders = sweepNoShowReminders;
const admin = __importStar(require("firebase-admin"));
// Ensure Firebase Admin is initialized
if (!admin.apps.length) {
    admin.initializeApp();
}
async function sweepNoShows(now) {
    // Initialize now if not provided
    if (!now) {
        now = admin.firestore.Timestamp.now();
    }
    const db = admin.firestore();
    const settingsSnap = await db.doc('settings/app').get();
    const cfg = settingsSnap.exists ? settingsSnap.data() : {};
    const graceMin = cfg.noShowGraceMinutes ?? 15;
    const limit = cfg.noShowLimit ?? 3;
    const cutoff = admin.firestore.Timestamp.fromMillis(now.toMillis() - graceMin * 60 * 1000);
    // Query bookings that ended before cutoff and are still approved (not checked in)
    const qSnap = await db.collection('bookings')
        .where('status', 'in', ['approved'])
        .where('endAt', '<=', cutoff)
        .where('noShowProcessed', '!=', true)
        .get();
    const batch = db.batch();
    for (const docSnap of qSnap.docs) {
        const booking = docSnap.data();
        // If already checked in, just mark processed
        if (booking.checkInAt) {
            batch.update(docSnap.ref, { noShowProcessed: true });
            continue;
        }
        batch.update(docSnap.ref, { status: 'no_show', noShowProcessed: true });
        const userRef = db.doc(`users/${booking.userId}`);
        // Warning record
        batch.set(userRef.collection('warnings').doc(docSnap.id), {
            type: 'no_show',
            bookingId: docSnap.id,
            facilityId: booking.gymId ?? booking.facilityId ?? null,
            startAt: booking.startAt ?? null,
            endAt: booking.endAt ?? null,
            createdAt: now
        });
        // Increment count and possibly suspend in transaction
        await db.runTransaction(async (tx) => {
            const uSnap = await tx.get(userRef);
            const current = (uSnap.get('noShowCount') ?? 0);
            const next = current + 1;
            const updates = { noShowCount: next };
            const status = uSnap.get('status') ?? 'active';
            if (next >= limit && status !== 'suspended') {
                updates.status = 'suspended';
                updates.suspendedAt = now;
                updates.suspensionReason = 'no_show';
            }
            tx.set(userRef, updates, { merge: true });
        });
        // Best-effort push notification
        try {
            const u = await userRef.get();
            const tokens = u.get('fcmTokens') || [];
            if (tokens.length) {
                const payload = {
                    notification: {
                        title: 'No-show recorded',
                        body: 'You missed a reservation. Repeated no-shows lead to suspension.'
                    },
                    data: { type: 'NO_SHOW', bookingId: docSnap.id }
                };
                await admin.messaging().sendToDevice(tokens, payload, { priority: 'high' });
            }
        }
        catch (e) {
            console.error('FCM send failed for user', booking.userId, e);
        }
    }
    await batch.commit();
}
// Send reminder after configured minutes from start time if not checked in
async function sweepNoShowReminders(now) {
    if (!now) {
        now = admin.firestore.Timestamp.now();
    }
    const db = admin.firestore();
    const settingsSnap = await db.doc('settings/app').get();
    const cfg = settingsSnap.exists ? settingsSnap.data() : {};
    const reminderMin = cfg.noShowReminderMinutes ?? 30;
    const cutoff = admin.firestore.Timestamp.fromMillis(now.toMillis() - reminderMin * 60 * 1000);
    const qSnap = await db.collection('bookings')
        .where('status', '==', 'approved')
        .where('startAt', '<=', cutoff)
        .where('noShowReminderSent', '!=', true)
        .get();
    const batch = db.batch();
    for (const docSnap of qSnap.docs) {
        const booking = docSnap.data();
        if (booking.checkInAt) {
            batch.update(docSnap.ref, { noShowReminderSent: true });
            continue;
        }
        batch.update(docSnap.ref, { noShowReminderSent: true });
        try {
            const userRef = db.doc(`users/${booking.userId}`);
            const u = await userRef.get();
            const tokens = u.get('fcmTokens') || [];
            if (tokens.length) {
                const startText = booking.startAt?.toDate?.()
                    ? booking.startAt.toDate().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
                    : '';
                const payload = {
                    notification: {
                        title: 'Reminder: Please check in',
                        body: startText
                            ? `Your session started at ${startText}. Check in now to avoid a no-show.`
                            : 'Your session has started. Check in now to avoid a no-show.'
                    },
                    data: { type: 'NO_SHOW_REMINDER', bookingId: docSnap.id }
                };
                await admin.messaging().sendToDevice(tokens, payload, { priority: 'high' });
            }
        }
        catch (e) {
            console.error('FCM reminder send failed for user', booking.userId, e);
        }
    }
    await batch.commit();
}
//# sourceMappingURL=noShowScheduler.js.map