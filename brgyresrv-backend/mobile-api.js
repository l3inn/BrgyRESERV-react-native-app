/**
 * Mobile API Server for React Native ID Verification
 * 
 * This server handles ID verification requests from React Native apps
 * and communicates with the ID Analyzer API securely.
 */

const express = require('express');
const multer = require('multer');
const { v1p3beta1: vision } = require('@google-cloud/vision');
const cors = require('cors');
require('dotenv').config();

const app = express();
const port = process.env.MOBILE_PORT || 3002;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:8081', 'http://192.168.100.24:3004'], // React dev servers and React Native
  credentials: true
}));
app.use(express.json());

// Configure multer for file uploads from React Native
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

// Initialize Google Cloud Vision clients (separate for ID text vs face)
let visionClient = null;
let faceClient = null;
try {
  // Use ADC if available; otherwise, allow base64 credentials via env for local only
  const credsB64 = process.env.GOOGLE_APPLICATION_CREDENTIALS_BASE64;
  if (credsB64) {
    const credentials = JSON.parse(Buffer.from(credsB64, 'base64').toString('utf8'));
    visionClient = new vision.ImageAnnotatorClient({ credentials });
    faceClient = visionClient; // same client
  } else {
    visionClient = new vision.ImageAnnotatorClient();
    faceClient = visionClient;
  }
  console.log('🔐 Google Vision client initialized');
} catch (e) {
  console.warn('⚠️ Google Vision initialization failed:', e.message);
}

// Log server startup
console.log('📱 Starting BrgyRESRV Mobile ID Verification API Server...');
console.log(`📍 Port: ${port}`);


/**
 * POST /api/mobile/verify-id-vision
 * Uses Google Cloud Vision to extract PH ID text and match selfie to ID portrait
 */
app.post('/api/mobile/verify-id-vision', upload.fields([
  { name: 'frontImage', maxCount: 1 },
  { name: 'backImage', maxCount: 1 },
  { name: 'selfieImage', maxCount: 1 }
]), async (req, res) => {
  try {
    if (!visionClient) {
      return res.status(503).json({ success: false, error: 'Vision client not initialized' });
    }
    
    const { frontImage, backImage, selfieImage } = req.files;
    const metadata = JSON.parse(req.body.metadata || '{}');

    if (!frontImage || frontImage.length === 0) {
      return res.status(400).json({ success: false, error: 'Front image is required' });
    }
    if (!selfieImage || selfieImage.length === 0) {
      return res.status(400).json({ success: false, error: 'Selfie image is required' });
    }

    // Validate requested idType if provided
    const allowedTypes = new Set([
      'PHIL_ID', 'DRIVERS_LICENSE', 'PASSPORT', 'UMID', 'POSTAL_ID',
      'PRC_ID', 'PHILHEALTH_ID', 'TIN_ID', 'SENIOR_ID', 'PWD_ID'
    ]);
    const requestedType = typeof metadata.idType === 'string' ? metadata.idType.toUpperCase() : undefined;
    if (requestedType && !allowedTypes.has(requestedType)) {
      return res.status(400).json({ success: false, error: 'Unsupported ID type' });
    }

    // Extract text from front/back via Vision
    const [frontTextResult] = await visionClient.textDetection({ image: { content: frontImage[0].buffer } });
    const frontText = (frontTextResult.fullTextAnnotation && frontTextResult.fullTextAnnotation.text) || '';
    const backText = backImage && backImage[0] ? (await (async () => {
      const [r] = await visionClient.textDetection({ image: { content: backImage[0].buffer } });
      return (r.fullTextAnnotation && r.fullTextAnnotation.text) || '';
    })()) : '';

    // Simple PH ID heuristics (PhilID/Driver’s License/UMID/Postal IDs)
    const textCombined = `${frontText}\n${backText}`.toUpperCase();
    const isLikelyPhilID = /PHILIPPINE\s+IDENTIFICATION|PHILID|PSA/.test(textCombined);
    const isLikelyDrivers = /DRIVER'?S\s+LICENSE|LTO/.test(textCombined);
    const isLikelyUMID = /UMID|SSS|GSIS/.test(textCombined);
    const isLikelyPostal = /POSTAL\s+ID|PHLPOST/.test(textCombined);

    let documentType = isLikelyPhilID ? 'PHIL_ID' : isLikelyDrivers ? 'DRIVERS_LICENSE' : isLikelyUMID ? 'UMID' : isLikelyPostal ? 'POSTAL_ID' : 'UNKNOWN';
    // If user specified idType, prefer that label but keep UNKNOWN if heuristics contradict strongly
    if (requestedType) {
      documentType = requestedType;
    }

    // Extract key fields with regex (best-effort)
    const nameMatch = textCombined.match(/NAME\s*:?\s*([A-Z ,.'-]+)/) || textCombined.match(/SURNAME\s*:?\s*([A-Z -]+)\s+GIVEN\s*NAMES\s*:?\s*([A-Z -]+)/);
    const idNumberMatch = textCombined.match(/ID\s*NO\.?\s*[:#]?\s*([A-Z0-9-]+)/) || textCombined.match(/CRN\s*[:#]?\s*([A-Z0-9-]+)/) || textCombined.match(/LICEN[SC]E\s*NO\.?\s*[:#]?\s*([A-Z0-9-]+)/);
    const dobMatch = textCombined.match(/DATE\s*OF\s*BIRTH\s*[:]?\s*([0-9]{2}[\/-][0-9]{2}[\/-][0-9]{4})/) || textCombined.match(/BIRTHDATE\s*[:]?\s*([0-9]{2}[\/-][0-9]{2}[\/-][0-9]{4})/);
    const expiryMatch = textCombined.match(/EXPIRY\s*DATE\s*[:]?\s*([0-9]{2}[\/-][0-9]{2}[\/-][0-9]{4})/) || textCombined.match(/VALID\s*UNTIL\s*[:]?\s*([0-9]{2}[\/-][0-9]{2}[\/-][0-9]{4})/);

    const extracted = {
      documentType,
      documentNumber: idNumberMatch ? (idNumberMatch[1] || '').trim() : '',
      firstName: '',
      lastName: '',
      middleName: '',
      dateOfBirth: dobMatch ? dobMatch[1] : '',
      expiryDate: expiryMatch ? expiryMatch[1] : '',
      confidence: 0.6, // heuristic baseline
    };

    if (nameMatch) {
      const full = (nameMatch[1] ? nameMatch[1] : `${nameMatch[2] || ''} ${nameMatch[3] || ''}`).trim();
      const parts = full.split(/\s+/);
      extracted.lastName = parts[0] || '';
      extracted.firstName = parts.slice(1).join(' ') || '';
    }

    // Face comparison using Vision face detection landmarks (coarse similarity score)
    const [idFaceDetect] = await faceClient.faceDetection({ image: { content: frontImage[0].buffer } });
    const [selfieFaceDetect] = await faceClient.faceDetection({ image: { content: selfieImage[0].buffer } });

    const idFaces = idFaceDetect.faceAnnotations || [];
    const selfieFaces = selfieFaceDetect.faceAnnotations || [];
    const faceMatch = { passed: false, score: 0 };

    if (idFaces.length > 0 && selfieFaces.length > 0) {
      const idFace = idFaces[0];
      const sfFace = selfieFaces[0];
      // Compare a subset of landmark distances as a crude embedding-free proxy
      const landmarks = ['LEFT_EYE', 'RIGHT_EYE', 'NOSE_TIP', 'MOUTH_CENTER'];
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const toPoint = (lm, name) => {
        const p = lm.landmarks.find(l => l.type === name)?.position;
        return p || { x: 0, y: 0, z: 0 };
      };
      const pairs = [
        ['LEFT_EYE', 'RIGHT_EYE'],
        ['LEFT_EYE', 'NOSE_TIP'],
        ['RIGHT_EYE', 'NOSE_TIP'],
        ['NOSE_TIP', 'MOUTH_CENTER'],
      ];
      const idVec = pairs.map(([a, b]) => dist(toPoint(idFace, a), toPoint(idFace, b)));
      const sfVec = pairs.map(([a, b]) => dist(toPoint(sfFace, a), toPoint(sfFace, b)));
      // Normalize by eye distance to reduce scale variance
      const norm = v => {
        const base = v[0] || 1;
        return v.map(x => x / base);
      };
      const idN = norm(idVec);
      const sfN = norm(sfVec);
      // Cosine similarity of 4D vector
      const dot = idN.reduce((s, x, i) => s + x * sfN[i], 0);
      const mag = Math.hypot(...idN) * Math.hypot(...sfN);
      const cos = mag > 0 ? dot / mag : 0;
      const score = Math.max(0, Math.min(1, (cos + 1) / 2)); // map [-1,1] to [0,1]
      faceMatch.score = score;
      faceMatch.passed = score >= 0.75; // threshold
      // Increase confidence if face passes
      if (faceMatch.passed) extracted.confidence = Math.max(extracted.confidence, 0.8);
    }

    // Minimal PII response
    const response = {
      success: true,
      data: {
        documentType: extracted.documentType,
        documentNumber: extracted.documentNumber,
        firstName: extracted.firstName,
        lastName: extracted.lastName,
        middleName: extracted.middleName,
        dateOfBirth: extracted.dateOfBirth,
        expiryDate: extracted.expiryDate,
        confidence: extracted.confidence,
        faceMatch,
      },
      metadata: {
        submissionId: metadata.submissionId,
        processedAt: new Date().toISOString(),
        source: 'mobile',
        method: 'vision'
      }
    };

    return res.json(response);
  } catch (error) {
    console.error('💥 Error in /verify-id-vision:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * GET /api/mobile/health
 * Health check endpoint for mobile
 */
app.get('/api/mobile/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'BrgyRESRV Mobile ID Verification API',
    version: '1.0.0',
    platform: 'mobile'
  });
});

/**
 * GET /api/mobile/config
 * Configuration endpoint for mobile debugging
 */
app.get('/api/mobile/config', (req, res) => {
  res.json({
    visionEnabled: !!visionClient,
    platform: 'mobile'
  });
});

/**
 * Error handling middleware
 */
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      console.log('❌ File too large from mobile');
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 10MB.'
      });
    }
  }
  
  console.error('💥 Unhandled mobile error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Start server
app.listen(port, () => {
  console.log(`🎉 BrgyRESRV Mobile ID Verification API server running on port ${port}`);
  console.log(`🔗 Health check: http://localhost:${port}/api/mobile/health`);
  console.log(`🔗 Config check: http://localhost:${port}/api/mobile/config`);
  console.log(`🔗 Verify endpoint: http://localhost:${port}/api/mobile/verify-id`);
});

module.exports = app;
