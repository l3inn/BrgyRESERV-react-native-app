import { Platform, Vibration } from 'react-native';
import Sound from 'react-native-sound';

/**
 * Service to play barcode scanner beep sound effects
 * Uses real audio beep sounds + vibration for complete feedback
 */
class ScanSoundService {
  private static instance: ScanSoundService;
  private beepSound: Sound | null = null;

  private constructor() {
    // Initialize sound category
    Sound.setCategory('Playback', true);
  }

  public static getInstance(): ScanSoundService {
    if (!ScanSoundService.instance) {
      ScanSoundService.instance = new ScanSoundService();
    }
    return ScanSoundService.instance;
  }

  /**
   * Play barcode scanner beep sound
   * Uses real audio beep + vibration for best experience
   */
  public playScanSound() {
    try {
      // Immediate haptic feedback
      Vibration.vibrate([0, 60, 50, 60], false);

      // Play audio beep
      this.playBeepSound();
    } catch (error) {
      console.log('Error playing scan sound:', error);
      // Fallback to vibration only
      try {
        Vibration.vibrate(100);
      } catch (fallbackError) {
        console.log('Vibration not available');
      }
    }
  }

  /**
   * Play actual beep sound using react-native-sound
   */
  private playBeepSound() {
    try {
      // Create beep sound if not already created
      if (!this.beepSound) {
        // For Android: react-native-sound needs the resource name without extension
        // For iOS: needs the filename with extension
        let soundPath: string;
        if (Platform.OS === 'ios') {
          soundPath = 'beep.wav';
        } else {
          // Android: Try 'beep' first (resource name), then 'beep.mp3'
          soundPath = 'beep';
        }
        
        this.beepSound = new Sound(soundPath, Sound.MAIN_BUNDLE, (error) => {
          if (error || !this.beepSound) {
            // Try alternative path for Android
            if (Platform.OS === 'android') {
              console.log('Trying alternative Android beep path...');
              const altSound = new Sound('beep.mp3', Sound.MAIN_BUNDLE, (altError) => {
                if (altError || !altSound) {
                  console.log('Beep sound file not found, using vibration only');
                  console.log('To enable beep sound:');
                  console.log('  Android: Add beep.mp3 (or file named "beep") to android/app/src/main/res/raw/');
                  console.log('  iOS: Add beep.wav to Xcode project');
                  return;
                }
                
                // Alternative sound loaded, use it
                altSound.setVolume(0.9);
                altSound.play((success) => {
                  if (success) {
                    console.log('✅ Beep sound played successfully!');
                  }
                });
              });
              return;
            }
            
            console.log('Beep sound file not found, using vibration only');
            console.log('To enable beep sound:');
            console.log('  iOS: Add beep.wav to Xcode project');
            console.log('  Android: Add beep.mp3 (or file named "beep") to android/app/src/main/res/raw/');
            this.beepSound = null;
            return;
          }

          // Play the sound
          this.beepSound.setVolume(0.9);
          this.beepSound.play((success) => {
            if (success) {
              console.log('✅ Beep sound played successfully!');
            } else {
              console.log('Failed to play beep sound');
            }
            // Don't release - keep it loaded for next time
          });
        });
      } else {
        // Sound already loaded, just play it
        this.beepSound.setCurrentTime(0); // Reset to start
        this.beepSound.play((success) => {
          if (success) {
            console.log('✅ Beep sound played successfully!');
          }
        });
      }
    } catch (error) {
      console.log('Error playing beep sound:', error);
      // Vibration already played, that's fine
    }
  }

  /**
   * Cleanup sound when done
   */
  public cleanup() {
    if (this.beepSound) {
      this.beepSound.release();
      this.beepSound = null;
    }
  }

  /**
   * Play error sound (optional)
   */
  public playErrorSound() {
    try {
      // Single longer vibration for error
      Vibration.vibrate(200);
    } catch (error) {
      console.log('Error playing error sound:', error);
    }
  }
}

export default ScanSoundService;

