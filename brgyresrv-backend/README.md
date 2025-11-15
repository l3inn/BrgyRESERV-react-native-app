# BrgyRESRV Mobile Backend

This is the backend API server for the BrgyRESRV mobile application, specifically handling ID verification using the ID Analyzer API.

## Features

- ID document verification using ID Analyzer API
- Secure API key management
- File upload handling for images
- Mobile-optimized endpoints
- Comprehensive logging and error handling

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Create a `.env` file with the following variables:

```env
# ID Analyzer Configuration
ID_ANALYZER_API_KEY=gitqR1WPA0T2PUqnIRn9EmstMNcqiDnX
ID_ANALYZER_REGION=US
ID_ANALYZER_AUTH_LEVEL=2
ID_ANALYZER_ENABLE_FACE_MATCH=true
ID_ANALYZER_ENABLE_IMAGE_QUALITY=true

# Server Configuration
PORT=3001
MOBILE_PORT=3002
NODE_ENV=development
```

### 3. Start the Servers

#### Main API Server (for web app)
```bash
npm start
# or
node server.js
```

#### Mobile API Server (for React Native app)
```bash
npm run mobile
# or
node mobile-api.js
```

#### Development Mode (with auto-restart)
```bash
npm run dev        # Main API
npm run mobile-dev # Mobile API
```

## API Endpoints

### Main API (Port 3001)

- `GET /api/health` - Health check
- `GET /api/config` - Configuration info
- `POST /api/verify-id` - ID verification

### Mobile API (Port 3002)

- `GET /api/mobile/health` - Mobile health check
- `GET /api/mobile/config` - Mobile configuration info
- `POST /api/mobile/verify-id` - Mobile ID verification

## Testing

### Health Check
```bash
curl http://localhost:3001/api/health
curl http://localhost:3002/api/mobile/health
```

### Configuration Check
```bash
curl http://localhost:3001/api/config
curl http://localhost:3002/api/mobile/config
```

## Security

- API keys are stored securely in environment variables
- File uploads are validated and size-limited
- CORS is properly configured
- Comprehensive error handling prevents information leakage

## Logging

The server provides detailed logging for:
- Request processing
- ID Analyzer API calls
- Error handling
- Performance metrics

## Support

For issues or questions, please refer to the main project documentation or contact the development team.
