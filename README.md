# BrgyRESRV Mobile App

A React Native mobile application for the BrgyRESRV gymnasium booking system, designed for Ormoc City residents to discover and book gymnasium facilities.

## Features

- **User Authentication**: Secure login and registration
- **Gym Discovery**: Browse and search gymnasium facilities across Ormoc City
- **Booking Management**: Create, view, and manage gymnasium bookings
- **Favorites**: Save favorite gymnasiums for quick access
- **Real-time Updates**: Live updates on gym availability and booking status
- **Dark Mode**: Toggle between light and dark themes
- **Offline Support**: Basic offline functionality for viewing saved data

## Screens

### Main Navigation
- **Home**: Dashboard with featured gyms and quick access
- **Explore**: Browse all available gymnasiums with filters
- **My Bookings**: View and manage your reservations
- **Profile**: User settings and account management

### Additional Screens
- **Gym Details**: Detailed information about specific gymnasiums
- **Booking Form**: Create new gymnasium reservations
- **Favorites**: Manage your favorite gymnasiums
- **Chat**: Support and communication with staff

## Technology Stack

- **React Native**: Cross-platform mobile development
- **TypeScript**: Type-safe development
- **Firebase**: Backend services (Authentication, Firestore, Storage)
- **React Navigation**: Navigation between screens
- **React Native Vector Icons**: Icon library
- **React Native Linear Gradient**: Gradient backgrounds
- **React Native Paper**: Material Design components

## Installation

1. **Prerequisites**
   - Node.js (v16 or higher)
   - React Native CLI
   - Android Studio (for Android development)
   - Xcode (for iOS development)

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **iOS Setup**
   ```bash
   cd ios && pod install && cd ..
   ```

4. **Run the App**
   ```bash
   # Android
   npm run android
   
   # iOS
   npm run ios
   ```

## Project Structure

```
src/
├── components/          # Reusable UI components
├── context/            # React Context providers
├── navigation/         # Navigation configuration
├── screens/           # App screens
├── services/          # API and Firebase services
├── types/             # TypeScript type definitions
└── config/            # Configuration files
```

## Key Components

### Authentication
- Secure user authentication with Firebase
- Role-based access control (Personal, Company, Staff)
- User profile management

### Gym Management
- Real-time gym data synchronization
- Advanced filtering and search
- Image galleries and detailed information
- Operating hours and availability

### Booking System
- Date and time selection
- Duration-based pricing
- Payment integration
- Booking confirmation and management

### User Experience
- Intuitive navigation
- Responsive design
- Dark mode support
- Offline capabilities

## Firebase Configuration

The app uses Firebase for:
- **Authentication**: User login and registration
- **Firestore**: Real-time database for gyms, bookings, and user data
- **Storage**: Image and document storage
- **Cloud Functions**: Server-side logic

## Development

### Code Style
- TypeScript for type safety
- ESLint for code quality
- Prettier for code formatting

### Testing
- Jest for unit testing
- React Native Testing Library for component testing

## Deployment

### Android
1. Generate signed APK
2. Upload to Google Play Store

### iOS
1. Archive the app in Xcode
2. Upload to App Store Connect

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please contact the development team or create an issue in the repository.