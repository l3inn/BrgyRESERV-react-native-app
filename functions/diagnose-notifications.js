// Diagnostic Script to Test Blocked Date Notifications
// Run this in Firebase Console → Firestore → Run in Cloud Functions Shell
// Or create as a temporary HTTP function

const admin = require('firebase-admin');

async function diagnoseBlockedDateNotifications() {
  const userId = 'uI7mKOLTUhNsT39uy9nTRaVnQdo2'; // The logged-in user
  
  console.log('🔍 Diagnosing blocked date notifications for user:', userId);
  
  // 1. Check user document
  const userDoc = await admin.firestore().collection('users').doc(userId).get();
  const userData = userDoc.data();
  
  console.log('\n📋 User Data:');
  console.log('  Role:', userData.role);
  console.log('  FCM Token:', userData.fcmToken ? 'Present' : 'Missing');
  console.log('  Barangay:', userData.barangay);
  console.log('  Address:', userData.address);
  
  // 2. Check user's favorites
  const favoritesQuery = await admin.firestore()
    .collection('favorites')
    .where('userId', '==', userId)
    .get();
  
  console.log('\n⭐ Favorited Gyms:');
  if (favoritesQuery.empty) {
    console.log('  ❌ User has not favorited any gyms!');
  } else {
    for (const doc of favoritesQuery.docs) {
      const favData = doc.data();
      console.log(`  ✅ Gym ID: ${favData.gymId}`);
      
      // Get gym details
      const gymDoc = await admin.firestore().collection('gyms').doc(favData.gymId).get();
      if (gymDoc.exists) {
        const gymData = gymDoc.data();
        console.log(`     Gym Name: ${gymData.name}`);
        console.log(`     Barangay: ${gymData.barangay}`);
      }
    }
  }
  
  // 3. Check recent blocked dates
  console.log('\n📅 Recent Blocked Dates:');
  const gymsSnapshot = await admin.firestore().collection('gyms').get();
  
  let foundBlockedDates = 0;
  for (const gymDoc of gymsSnapshot.docs) {
    const blockedDatesQuery = await admin.firestore()
      .collection('gyms')
      .doc(gymDoc.id)
      .collection('blockedDates')
      .orderBy('createdAt', 'desc')
      .limit(3)
      .get();
    
    for (const blockedDateDoc of blockedDatesQuery.docs) {
      foundBlockedDates++;
      const blockedDateData = blockedDateDoc.data();
      const gymData = gymDoc.data();
      
      console.log(`\n  Blocked Date ${foundBlockedDates}:`);
      console.log(`    Gym: ${gymData.name} (${gymDoc.id})`);
      console.log(`    Barangay: ${gymData.barangay}`);
      console.log(`    Date: ${blockedDateData.date}`);
      console.log(`    Reason: ${blockedDateData.reason}`);
      console.log(`    Created: ${blockedDateData.createdAt?.toDate()}`);
      
      // Check if user would be notified
      const isFavorited = favoritesQuery.docs.some(doc => doc.data().gymId === gymDoc.id);
      const matchesBarangay = 
        userData.barangay === gymData.barangay ||
        userData.address?.includes(gymData.barangay);
      
      console.log(`    Would notify user?`);
      console.log(`      - Favorited: ${isFavorited ? '✅' : '❌'}`);
      console.log(`      - Barangay match: ${matchesBarangay ? '✅' : '❌'}`);
      console.log(`      - Overall: ${(isFavorited || matchesBarangay) ? '✅ YES' : '❌ NO'}`);
    }
  }
  
  if (foundBlockedDates === 0) {
    console.log('  No blocked dates found in any gym');
  }
  
  // 4. Check recent notifications
  console.log('\n🔔 Recent Notifications for User:');
  const notificationsQuery = await admin.firestore()
    .collection('notifications')
    .where('userId', '==', userId)
    .orderBy('createdAt', 'desc')
    .limit(5)
    .get();
  
  if (notificationsQuery.empty) {
    console.log('  No notifications found');
  } else {
    notificationsQuery.docs.forEach((doc, index) => {
      const notifData = doc.data();
      console.log(`\n  Notification ${index + 1}:`);
      console.log(`    Type: ${notifData.data?.notificationType || notifData.type}`);
      console.log(`    Title: ${notifData.title}`);
      console.log(`    Message: ${notifData.message}`);
      console.log(`    Created: ${notifData.createdAt?.toDate()}`);
    });
  }
  
  console.log('\n✅ Diagnosis complete!');
}

// Run the diagnosis
diagnoseBlockedDateNotifications()
  .then(() => console.log('\n🎉 Script completed successfully'))
  .catch(error => console.error('\n❌ Error:', error));
