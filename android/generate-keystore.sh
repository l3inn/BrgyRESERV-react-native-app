#!/bin/bash
# Bash script to generate Android release keystore
# Usage: Run this script from the android/app directory

echo "========================================"
echo "Android Release Keystore Generator"
echo "========================================"
echo ""
echo "This script will generate a release keystore for your Android app."
echo ""
echo "IMPORTANT:"
echo "- Keep your keystore file and passwords safe!"
echo "- You cannot update your app on Play Store without this keystore"
echo "- Back up the keystore file in a secure location"
echo ""
read -p "Press Enter to continue..."

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

if [ ! -f "release.keystore" ]; then
    echo "Generating release keystore..."
    echo ""
    echo "You will be prompted for:"
    echo "- Keystore password (choose a strong password)"
    echo "- Key password (can be same as keystore password)"
    echo "- Your details (name, organization, etc.)"
    echo ""
    
    keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias brgyreserv-key -keyalg RSA -keysize 2048 -validity 10000
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "========================================"
        echo "Keystore generated successfully!"
        echo "========================================"
        echo ""
        echo "Next steps:"
        echo "1. Add keystore credentials to android/gradle.properties"
        echo "2. Add the following to android/gradle.properties:"
        echo ""
        echo "MYAPP_RELEASE_STORE_FILE=release.keystore"
        echo "MYAPP_RELEASE_KEY_ALIAS=brgyreserv-key"
        echo "MYAPP_RELEASE_STORE_PASSWORD=your-password-here"
        echo "MYAPP_RELEASE_KEY_PASSWORD=your-password-here"
        echo ""
        echo "3. BACKUP the release.keystore file to a secure location!"
        echo ""
    else
        echo ""
        echo "ERROR: Failed to generate keystore"
        echo "Make sure Java JDK is installed and keytool is in PATH"
    fi
else
    echo ""
    echo "WARNING: release.keystore already exists!"
    echo "If you want to generate a new one, delete the existing file first."
    echo ""
fi

