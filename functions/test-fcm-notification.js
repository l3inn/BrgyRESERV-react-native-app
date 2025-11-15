// Test FCM notification sending manually
// Run with: node test-fcm-notification.js

const admin = require('firebase-admin');

// Initialize Firebase Admin (uses GOOGLE_APPLICATION_CREDENTIALS env var)
if (!admin.apps.length) {
  admin.initializeApp();
}

async function testFCMNotification() {
  try {
    console.log('🧪 Testing FCM Notification...\n');
    
    // Get a user with FCM token
    const usersSnapshot = await admin.firestore()
      .collection('users')
      .where('role', '==', 'personal')
      .where('fcmToken', '!=', null)
      .limit(1)
      .get();
    
    if (usersSnapshot.empty) {
      console.log('❌ No users found with FCM tokens!');
      console.log('Make sure a personal user is logged in to the mobile app.');
      return;
    }
    
    const userDoc = usersSnapshot.docs[0];
    const userData = userDoc.data();
    const fcmToken = userData.fcmToken;
    
    console.log(`👤 Found user: ${userDoc.id}`);
    console.log(`📱 FCM Token: ${fcmToken.substring(0, 20)}...`);
    console.log('');
    
    // Create test message
    const message = {
      token: fcmToken,
      notification: {
        title: '🧪 Test Notification',
        body: 'This is a test notification from Firebase Cloud Functions'
      },
      data: {
        type: 'test',
        timestamp: new Date().toISOString()
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'high-priority',
          sound: 'default',
          color: '#3B82F6',
          priority: 'high',
          defaultSound: true,
          defaultVibrateTimings: true,
        },
      },
    };
    
    console.log('📤 Sending test notification...');
    const messageId = await admin.messaging().send(message);
    
    console.log(`✅ SUCCESS! Message sent successfully!`);
    console.log(`📧 Message ID: ${messageId}`);
    console.log('');
    console.log('Check your Android device notification tray!');
    
  } catch (error) {
    console.error('❌ ERROR:', error.code, error.message);
    console.error('Full error:', error);
  } finally {
    process.exit(0);
  }
}

testFCMNotification();
