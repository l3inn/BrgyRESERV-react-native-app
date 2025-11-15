import * as admin from 'firebase-admin';

// Ensure Firebase Admin is initialized
if (!admin.apps.length) {
  admin.initializeApp();
}

export async function sweepNoShows(now?: admin.firestore.Timestamp): Promise<void> {
  // Initialize now if not provided
  if (!now) {
    now = admin.firestore.Timestamp.now();
  }
  const db = admin.firestore();
  const settingsSnap = await db.doc('settings/app').get();
  const cfg = settingsSnap.exists ? settingsSnap.data() as any : {};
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
    const booking = docSnap.data() as any;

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
      const current = (uSnap.get('noShowCount') ?? 0) as number;
      const next = current + 1;
      const updates: Record<string, any> = { noShowCount: next };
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
      const tokens: string[] = (u.get('fcmTokens') as string[]) || [];
      if (tokens.length) {
        const payload: admin.messaging.MessagingPayload = {
          notification: {
            title: 'No-show recorded',
            body: 'You missed a reservation. Repeated no-shows lead to suspension.'
          },
          data: { type: 'NO_SHOW', bookingId: docSnap.id }
        } as any;
        await admin.messaging().sendToDevice(tokens, payload, { priority: 'high' });
      }
    } catch (e) {
      console.error('FCM send failed for user', booking.userId, e);
    }
  }

  await batch.commit();
}

// Send reminder after configured minutes from start time if not checked in
export async function sweepNoShowReminders(now?: admin.firestore.Timestamp): Promise<void> {
  if (!now) {
    now = admin.firestore.Timestamp.now();
  }
  const db = admin.firestore();
  const settingsSnap = await db.doc('settings/app').get();
  const cfg = settingsSnap.exists ? settingsSnap.data() as any : {};
  const reminderMin = cfg.noShowReminderMinutes ?? 30;

  const cutoff = admin.firestore.Timestamp.fromMillis(now.toMillis() - reminderMin * 60 * 1000);

  const qSnap = await db.collection('bookings')
    .where('status', '==', 'approved')
    .where('startAt', '<=', cutoff)
    .where('noShowReminderSent', '!=', true)
    .get();

  const batch = db.batch();
  for (const docSnap of qSnap.docs) {
    const booking = docSnap.data() as any;
    if (booking.checkInAt) {
      batch.update(docSnap.ref, { noShowReminderSent: true });
      continue;
    }

    batch.update(docSnap.ref, { noShowReminderSent: true });

    try {
      const userRef = db.doc(`users/${booking.userId}`);
      const u = await userRef.get();
      const tokens: string[] = (u.get('fcmTokens') as string[]) || [];
      if (tokens.length) {
        const startText = booking.startAt?.toDate?.()
          ? booking.startAt.toDate().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
          : '';
        const payload: admin.messaging.MessagingPayload = {
          notification: {
            title: 'Reminder: Please check in',
            body: startText
              ? `Your session started at ${startText}. Check in now to avoid a no-show.`
              : 'Your session has started. Check in now to avoid a no-show.'
          },
          data: { type: 'NO_SHOW_REMINDER', bookingId: docSnap.id }
        } as any;
        await admin.messaging().sendToDevice(tokens, payload, { priority: 'high' });
      }
    } catch (e) {
      console.error('FCM reminder send failed for user', booking.userId, e);
    }
  }

  await batch.commit();
}


