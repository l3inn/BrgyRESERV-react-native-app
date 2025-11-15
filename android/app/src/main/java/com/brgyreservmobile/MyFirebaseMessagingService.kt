package com.brgyreservmobile

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import android.util.Log

class MyFirebaseMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        Log.d(TAG, "📬 FCM Message received!")
        Log.d(TAG, "📬 From: ${remoteMessage.from}")
        Log.d(TAG, "📬 Message ID: ${remoteMessage.messageId}")
        
        // Log all data
        if (remoteMessage.data.isNotEmpty()) {
            Log.d(TAG, "📦 Data payload received:")
            remoteMessage.data.forEach { (key, value) ->
                Log.d(TAG, "   $key: $value")
            }
            
            // Extract title and body from data payload
            val title = remoteMessage.data["title"] ?: "BrgyRESRV Notification"
            val body = remoteMessage.data["body"] ?: "You have a new notification"
            
            Log.d(TAG, "📧 Extracted Title: $title")
            Log.d(TAG, "📧 Extracted Body: $body")
            
            // Display notification
            sendNotification(title, body, remoteMessage.data)
        } else {
            Log.w(TAG, "⚠️ No data payload in FCM message")
        }

        // Check if message contains a notification payload (shouldn't happen with data-only)
        remoteMessage.notification?.let {
            Log.d(TAG, "📧 Notification payload also present (unexpected)")
            Log.d(TAG, "   Title: ${it.title}")
            Log.d(TAG, "   Body: ${it.body}")
        }
    }

    override fun onNewToken(token: String) {
        Log.d(TAG, "🔄 Refreshed FCM token: $token")
        // Token is automatically handled by React Native Firebase
    }

    private fun sendNotification(title: String, messageBody: String, data: Map<String, String>) {
        Log.d(TAG, "🔔 Creating notification...")
        Log.d(TAG, "   Title: $title")
        Log.d(TAG, "   Body: $messageBody")
        
        try {
            val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channelId = "high-priority"
            
            // CRITICAL: Ensure notification channel exists BEFORE creating notification
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                // Check if channel already exists
                var channel = notificationManager.getNotificationChannel(channelId)
                
                if (channel == null) {
                    Log.d(TAG, "📱 Creating new notification channel: $channelId")
                    channel = NotificationChannel(
                        channelId,
                        "High Priority Notifications",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Notifications for blocked dates and important updates"
                        enableVibration(true)
                        enableLights(true)
                        setShowBadge(true)
                        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                    }
                    notificationManager.createNotificationChannel(channel)
                    Log.d(TAG, "✅ Notification channel created")
                } else {
                    Log.d(TAG, "📱 Using existing notification channel: ${channel.name}")
                    Log.d(TAG, "   Channel importance: ${channel.importance}")
                    Log.d(TAG, "   Notifications enabled: ${channel.importance != NotificationManager.IMPORTANCE_NONE}")
                }
                
                // Verify channel is not blocked
                if (channel.importance == NotificationManager.IMPORTANCE_NONE) {
                    Log.e(TAG, "⚠️ WARNING: Notification channel is BLOCKED by user!")
                    Log.e(TAG, "⚠️ User must manually enable notifications in Android Settings")
                }
            }
            
            val intent = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                // Add all data to the intent
                data.forEach { (key, value) ->
                    putExtra(key, value)
                }
            }
            
            val pendingIntent = PendingIntent.getActivity(
                this, 
                System.currentTimeMillis().toInt(), // Use unique request code
                intent,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )
            
            // Create notification with ALL possible settings to ensure visibility
            val notificationBuilder = NotificationCompat.Builder(this, channelId)
                .setSmallIcon(android.R.drawable.ic_dialog_info) // Use system icon to ensure it works
                .setContentTitle(title)
                .setContentText(messageBody)
                .setStyle(NotificationCompat.BigTextStyle().bigText(messageBody))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_MAX) // Changed to MAX for testing
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setContentIntent(pendingIntent)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(false) // Always alert
                .setTimeoutAfter(0) // Never timeout
                .setColorized(true)
            
            val notification = notificationBuilder.build()
            val notificationId = System.currentTimeMillis().toInt() // Use unique ID
            
            Log.d(TAG, "📤 Attempting to show notification with ID: $notificationId")
            Log.d(TAG, "   Channel ID: $channelId")
            Log.d(TAG, "   Priority: MAX")
            Log.d(TAG, "   Flags: ${notification.flags}")
            
            notificationManager.notify(notificationId, notification)
            
            Log.d(TAG, "✅ Notification.notify() called successfully!")
            Log.d(TAG, "   If you don't see the notification, check:")
            Log.d(TAG, "   1. Settings > Apps > BrgyRESRV > Notifications > Enabled?")
            Log.d(TAG, "   2. Settings > Apps > BrgyRESRV > Notifications > High Priority channel > Enabled?")
            Log.d(TAG, "   3. Do Not Disturb mode disabled?")
            
        } catch (e: Exception) {
            Log.e(TAG, "❌ CRITICAL ERROR displaying notification: ${e.message}", e)
            e.printStackTrace()
        }
    }

    companion object {
        private const val TAG = "FCMService"
    }
}
