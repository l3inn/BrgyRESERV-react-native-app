#!/usr/bin/env node

/**
 * Manual Test Script for Blocked Date Notifications
 * 
 * This script simulates creating a blocked date and triggering the notification system.
 * Use this to test the Firebase Function without using the admin panel.
 * 
 * Usage:
 *   node test-blocked-date-notification.js <gymId> <date> <reason>
 * 
 * Example:
 *   node test-blocked-date-notification.js "gym123" "2024-12-25" "Emergency maintenance"
 */

const admin = require('firebase-admin');
const readline = require('readline');

// Initialize Firebase Admin (if not already initialized)
try {
  admin.initializeApp();
} catch (e) {
  // Already initialized
}

const db = admin.firestore();

// Get command line arguments
const args = process.argv.slice(2);
const gymId = args[0];
const date = args[1] || new Date(Date.now() + 86400000).toISOString().split('T')[0]; // Tomorrow by default
const reason = args[2] || 'Testing blocked date notifications';

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(color, emoji, message) {
  console.log(`${colors[color]}${emoji} ${message}${colors.reset}`);
}

async function listGyms() {
  log('cyan', '🏢', 'Available Gymnasiums:');
  const gymsSnapshot = await db.collection('gyms').get();
  
  if (gymsSnapshot.empty) {
    log('red', '❌', 'No gymnasiums found in database');
    return [];
  }
  
  const gyms = [];
  gymsSnapshot.forEach(doc => {
    const data = doc.data();
    gyms.push({
      id: doc.id,
      name: data.name,
      barangay: data.barangay
    });
    console.log(`   ${colors.blue}${doc.id}${colors.reset}: ${data.name} (${data.barangay})`);
  });
  
  return gyms;
}

async function getGymInfo(gymId) {
  const gymDoc = await db.collection('gyms').doc(gymId).get();
  
  if (!gymDoc.exists) {
    log('red', '❌', `Gymnasium not found: ${gymId}`);
    return null;
  }
  
  return {
    id: gymDoc.id,
    ...gymDoc.data()
  };
}

async function countPersonalUsers() {
  const usersSnapshot = await db.collection('users')
    .where('role', '==', 'personal')
    .get();
  
  log('cyan', '👥', `Found ${usersSnapshot.size} personal users in database`);
  
  // Count how many have FCM tokens
  let usersWithToken = 0;
  usersSnapshot.forEach(doc => {
    if (doc.data().fcmToken) {
      usersWithToken++;
    }
  });
  
  log('cyan', '📱', `${usersWithToken} users have FCM tokens (will receive push notifications)`);
  log('yellow', '⚠️', `${usersSnapshot.size - usersWithToken} users missing FCM tokens (will only see in-app notification)`);
  
  return {
    total: usersSnapshot.size,
    withToken: usersWithToken
  };
}

async function createBlockedDate(gymId, gymInfo, date, reason) {
  log('blue', '📅', 'Creating blocked date...');
  
  const blockedDateData = {
    date: date,
    reason: reason,
    gymId: gymId,
    gymName: gymInfo.name,
    barangay: gymInfo.barangay || 'Unknown',
    blockedBy: 'Test Script',
    blockedByEmail: 'test@example.com',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };
  
  console.log(`   Gym: ${colors.green}${gymInfo.name}${colors.reset}`);
  console.log(`   Date: ${colors.green}${date}${colors.reset}`);
  console.log(`   Reason: ${colors.green}${reason}${colors.reset}`);
  
  const docRef = await db.collection('gyms')
    .doc(gymId)
    .collection('blockedDates')
    .add(blockedDateData);
  
  log('green', '✅', `Blocked date created with ID: ${docRef.id}`);
  log('blue', '🚀', 'Firebase Function "onBlockedDateCreated" should trigger automatically...');
  
  return docRef.id;
}

async function waitForNotifications(blockedDateId) {
  log('yellow', '⏳', 'Waiting for notifications to be created (10 seconds)...');
  
  // Wait for Firebase Function to execute
  await new Promise(resolve => setTimeout(resolve, 10000));
  
  // Check if notifications were created
  const notificationsSnapshot = await db.collection('notifications')
    .where('data.notificationType', '==', 'date_blocked')
    .orderBy('createdAt', 'desc')
    .limit(10)
    .get();
  
  if (notificationsSnapshot.empty) {
    log('red', '❌', 'No notifications found in Firestore');
    log('yellow', '⚠️', 'This could mean:');
    console.log('   - Firebase Function not deployed');
    console.log('   - Function execution failed (check logs)');
    console.log('   - No users with role = "personal"');
    return;
  }
  
  log('green', '✅', `Found ${notificationsSnapshot.size} notification(s) in Firestore`);
  
  // Show sample notifications
  notificationsSnapshot.forEach((doc, index) => {
    if (index < 3) { // Show first 3
      const data = doc.data();
      console.log(`\n   ${colors.magenta}Notification ${index + 1}:${colors.reset}`);
      console.log(`   - User ID: ${data.userId}`);
      console.log(`   - Title: ${data.title}`);
      console.log(`   - Message: ${data.message.substring(0, 60)}...`);
      console.log(`   - Created: ${data.createdAt?.toDate().toLocaleString() || 'Just now'}`);
    }
  });
}

async function checkFirebaseFunctionLogs() {
  log('yellow', '📋', 'To view Firebase Function logs, run:');
  console.log(`   ${colors.cyan}firebase functions:log --only onBlockedDateCreated --limit 20${colors.reset}`);
  console.log('');
  log('yellow', '🔍', 'Look for these messages in logs:');
  console.log('   ✅ "Blocked date notifications sent successfully"');
  console.log('   📱 "FCM SUCCESS - User [userId]"');
  console.log('   ✅ "Firestore notification created for user"');
}

async function promptUser(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  console.log('');
  log('cyan', '🧪', '=== Blocked Date Notification Test ===');
  console.log('');
  
  try {
    // Step 1: List available gyms if no gymId provided
    if (!gymId) {
      log('yellow', '⚠️', 'No gym ID provided');
      await listGyms();
      console.log('');
      log('yellow', '💡', 'Usage: node test-blocked-date-notification.js <gymId> [date] [reason]');
      process.exit(1);
    }
    
    // Step 2: Get gym information
    const gymInfo = await getGymInfo(gymId);
    if (!gymInfo) {
      await listGyms();
      process.exit(1);
    }
    
    log('green', '✅', `Found gym: ${gymInfo.name} (${gymInfo.barangay})`);
    console.log('');
    
    // Step 3: Count users who will receive notification
    const userStats = await countPersonalUsers();
    
    if (userStats.total === 0) {
      log('red', '❌', 'No personal users found. Notifications will not be sent.');
      process.exit(1);
    }
    
    console.log('');
    
    // Step 4: Confirm before proceeding
    log('yellow', '⚠️', `This will send notifications to ${userStats.withToken} users!`);
    const answer = await promptUser('Continue? (yes/no): ');
    
    if (answer.toLowerCase() !== 'yes' && answer.toLowerCase() !== 'y') {
      log('yellow', '🚫', 'Test cancelled');
      process.exit(0);
    }
    
    console.log('');
    
    // Step 5: Create blocked date
    const blockedDateId = await createBlockedDate(gymId, gymInfo, date, reason);
    
    console.log('');
    
    // Step 6: Wait and check for notifications
    await waitForNotifications(blockedDateId);
    
    console.log('');
    
    // Step 7: Show next steps
    checkFirebaseFunctionLogs();
    
    console.log('');
    log('green', '✅', 'Test completed!');
    console.log('');
    log('blue', '📱', 'Now check your mobile app for notifications');
    console.log('');
    
  } catch (error) {
    console.error('');
    log('red', '❌', `Error: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
  
  process.exit(0);
}

// Run the test
main();











