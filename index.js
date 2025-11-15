/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// NOTE: Background message handler removed - handled by native MyFirebaseMessagingService.kt
// This ensures notifications appear in Android system tray when app is closed/background

AppRegistry.registerComponent(appName, () => App);
