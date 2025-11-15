# Payment Webhook Setup Guide

## 🎯 **Overview**
This guide explains how to set up automatic payment redirects from Xendit to your React Native app using webhooks and deep linking.

## 🔄 **How It Works**

### **Payment Flow:**
1. **User initiates payment** in React Native app
2. **App redirects to Xendit** payment gateway
3. **User completes payment** on Xendit
4. **Xendit redirects to webhook** with success/failure status
5. **Webhook shows success page** and redirects to React Native app
6. **App receives deep link** and navigates to PaymentSuccessScreen

### **Architecture:**
```
React Native App → Xendit → Webhook Handler → Deep Link → React Native App
```

## 🚀 **Setup Instructions**

### **Step 1: Deploy Webhook Handler**

#### **Option A: Deploy to Vercel (Recommended)**
```bash
# Make the deployment script executable
chmod +x deploy-webhook.sh

# Run the deployment script
./deploy-webhook.sh
```

#### **Option B: Deploy to Your Own Server**
```bash
# Install dependencies
npm install express cors

# Start the webhook handler
node payment-webhook-handler.js
```

### **Step 2: Update XenditService Configuration**

Update the webhook URL in `src/services/XenditService.ts`:

```typescript
getRedirectUrls(bookingId: string): { successUrl: string; failureUrl: string } {
  // Replace with your deployed webhook URL
  const webhookUrl = 'https://your-webhook-domain.vercel.app';
  
  return {
    successUrl: `${webhookUrl}/payment-success?booking_id=${bookingId}&platform=mobile&redirect=brgyresrv://payment-success?booking_id=${bookingId}`,
    failureUrl: `${webhookUrl}/payment-failed?booking_id=${bookingId}&platform=mobile&redirect=brgyresrv://payment-failed?booking_id=${bookingId}`
  };
}
```

### **Step 3: Configure Xendit Webhook Settings**

1. **Login to Xendit Dashboard**
2. **Go to Settings → Webhooks**
3. **Add new webhook endpoint:**
   - **URL:** `https://your-webhook-domain.vercel.app/webhook/xendit`
   - **Events:** Select `invoice.paid`, `invoice.expired`, `invoice.failed`
4. **Save the webhook configuration**

### **Step 4: Configure Deep Linking (Android)**

Add to `android/app/src/main/AndroidManifest.xml`:

```xml
<activity
  android:name=".MainActivity"
  android:exported="true"
  android:launchMode="singleTask">
  
  <!-- Existing intent filters -->
  
  <!-- Deep link intent filter -->
  <intent-filter android:autoVerify="true">
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="brgyresrv" />
  </intent-filter>
</activity>
```

### **Step 5: Configure Deep Linking (iOS)**

Add to `ios/BrgyRESERVMobile/Info.plist`:

```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLName</key>
    <string>brgyresrv</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>brgyresrv</string>
    </array>
  </dict>
</array>
```

## 🧪 **Testing the Implementation**

### **Test Deep Links Manually:**

#### **Android:**
```bash
adb shell am start \
  -W -a android.intent.action.VIEW \
  -d "brgyresrv://payment-success?booking_id=test123" \
  com.brgyreservmobile
```

#### **iOS Simulator:**
```bash
xcrun simctl openurl booted "brgyresrv://payment-success?booking_id=test123"
```

### **Test Payment Flow:**
1. **Start a test payment** in the app
2. **Complete payment** on Xendit
3. **Verify redirect** to success page
4. **Check deep link** redirects to app
5. **Confirm navigation** to PaymentSuccessScreen

## 🔧 **Webhook Handler Features**

### **Success Page Features:**
- ✅ **Beautiful UI** with success animation
- ✅ **Payment details** display
- ✅ **Automatic redirect** to app after 5 seconds
- ✅ **Manual redirect** button
- ✅ **Mobile-optimized** design

### **Failure Page Features:**
- ❌ **Error message** display
- ❌ **Retry instructions**
- ❌ **Automatic redirect** to app
- ❌ **Support contact** information

### **Webhook Endpoints:**
- `GET /payment-success` - Success redirect page
- `GET /payment-failed` - Failure redirect page
- `POST /webhook/xendit` - Xendit webhook receiver
- `GET /health` - Health check endpoint

## 🛠 **Customization Options**

### **Customize Success Page:**
Edit the HTML template in `payment-webhook-handler.js`:

```javascript
// Customize the success message
<h1>Payment Successful!</h1>
<p>Your custom success message here.</p>

// Customize the redirect timer
let timeLeft = 5; // Change to desired seconds
```

### **Customize Deep Link Scheme:**
Change the scheme from `brgyresrv://` to your preferred scheme:

```typescript
// In XenditService.ts
successUrl: `${webhookUrl}/payment-success?booking_id=${bookingId}&platform=mobile&redirect=yourapp://payment-success?booking_id=${bookingId}`

// In BookingFormScreen.tsx
if (urlObj.protocol === 'yourapp:') {
  // Handle your custom scheme
}
```

## 🔒 **Security Considerations**

### **Webhook Security:**
1. **Validate webhook signatures** from Xendit
2. **Use HTTPS** for all webhook endpoints
3. **Implement rate limiting** to prevent abuse
4. **Log all webhook events** for monitoring

### **Deep Link Security:**
1. **Validate booking IDs** before navigation
2. **Check user permissions** for booking access
3. **Sanitize URL parameters** to prevent injection
4. **Implement timeout** for deep link handling

## 📊 **Monitoring and Logging**

### **Webhook Logs:**
The webhook handler logs all events:
- ✅ Payment success events
- ❌ Payment failure events
- 🔔 Webhook received events
- 📱 Deep link redirects

### **App Logs:**
The React Native app logs:
- 🔗 Deep link received events
- 📱 Navigation events
- ⚠️ Error handling events

## 🚨 **Troubleshooting**

### **Common Issues:**

#### **Deep Links Not Working:**
1. **Check URL scheme** configuration
2. **Verify intent filters** (Android)
3. **Check Info.plist** (iOS)
4. **Test with manual commands**

#### **Webhook Not Receiving Events:**
1. **Check Xendit webhook** configuration
2. **Verify webhook URL** is accessible
3. **Check webhook signature** validation
4. **Monitor webhook logs**

#### **Payment Success Page Not Showing:**
1. **Check webhook deployment**
2. **Verify redirect URLs** in XenditService
3. **Test webhook endpoints** manually
4. **Check browser console** for errors

### **Debug Commands:**

#### **Test Webhook Endpoints:**
```bash
# Test success endpoint
curl "https://your-webhook-domain.vercel.app/payment-success?booking_id=test123&platform=mobile&redirect=brgyresrv://payment-success?booking_id=test123"

# Test health endpoint
curl "https://your-webhook-domain.vercel.app/health"
```

#### **Test Deep Links:**
```bash
# Android
adb shell am start -W -a android.intent.action.VIEW -d "brgyresrv://payment-success?booking_id=test123" com.brgyreservmobile

# iOS
xcrun simctl openurl booted "brgyresrv://payment-success?booking_id=test123"
```

## 🎉 **Result**

After setup, your payment flow will:

1. ✅ **Automatically redirect** users back to the app after payment
2. ✅ **Show beautiful success page** during redirect
3. ✅ **Navigate to PaymentSuccessScreen** in the app
4. ✅ **Handle payment failures** gracefully
5. ✅ **Work on both iOS and Android**
6. ✅ **Provide smooth user experience**

The webhook system ensures users never get stuck on external payment pages and always return to your app with the appropriate success or failure feedback! 🚀

