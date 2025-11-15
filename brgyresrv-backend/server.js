/**
 * Backend API Server for ID Analyzer Integration
 * 
 * This server handles ID verification requests from the frontend
 * and communicates with the ID Analyzer API securely.
 */

const express = require('express');
const multer = require('multer');
const IDAnalyzer = require('idanalyzer');
const cors = require('cors');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173'], // React dev servers
  credentials: true
}));
app.use(express.json());

// Configure multer for file uploads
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

// Initialize ID Analyzer Core API
const CoreAPI = new IDAnalyzer.CoreAPI(process.env.ID_ANALYZER_API_KEY, process.env.ID_ANALYZER_REGION || 'US');

// Enable authentication module
CoreAPI.enableAuthentication(true, parseInt(process.env.ID_ANALYZER_AUTH_LEVEL || '2'));

// Log server startup
console.log('🚀 Starting BrgyRESRV ID Verification API Server...');
console.log(`📍 Port: ${port}`);
console.log(`🔑 ID Analyzer Region: ${process.env.ID_ANALYZER_REGION || 'US'}`);
console.log(`🔐 Authentication Level: ${process.env.ID_ANALYZER_AUTH_LEVEL || '2'}`);

/**
 * POST /api/verify-id
 * Endpoint to handle ID verification requests
 */
app.post('/api/verify-id', upload.fields([
  { name: 'frontImage', maxCount: 1 },
  { name: 'backImage', maxCount: 1 }
]), async (req, res) => {
  try {
    console.log('📋 Received ID verification request');
    
    const { frontImage, backImage } = req.files;
    const metadata = JSON.parse(req.body.metadata || '{}');

    // Validate required files
    if (!frontImage || frontImage.length === 0) {
      console.log('❌ No front image provided');
      return res.status(400).json({
        success: false,
        error: 'Front image is required'
      });
    }

    console.log(`📸 Processing images - Front: ${frontImage[0].originalname}, Back: ${backImage ? backImage[0].originalname : 'None'}`);

    // Prepare scan parameters
    const scanParams = {
      document_primary: frontImage[0].buffer
    };

    // Add back image if provided
    if (backImage && backImage.length > 0) {
      scanParams.document_secondary = backImage[0].buffer;
    }

    // Add metadata
    if (metadata.idType) {
      scanParams.document_type = metadata.idType;
    }

    console.log('🔍 Calling ID Analyzer API...');

    // Perform ID scan
    const response = await CoreAPI.scan(scanParams);

    if (response.error) {
      console.error('❌ ID Analyzer API Error:', response.error);
      return res.status(400).json({
        success: false,
        error: response.error.message || 'ID verification failed',
        code: response.error.code
      });
    }

    // Process successful response
    const result = response.result || {};
    
    // Extract relevant data
    const extractedData = {
      documentType: result.document_type || 'Unknown',
      documentNumber: result.document_number || '',
      firstName: result.first_name || '',
      lastName: result.last_name || '',
      middleName: result.middle_name || '',
      dateOfBirth: result.date_of_birth || '',
      gender: result.gender || '',
      nationality: result.nationality || '',
      address: result.address || '',
      issueDate: result.issue_date || '',
      expiryDate: result.expiry_date || '',
      issuingAuthority: result.issuing_authority || '',
      confidence: result.confidence || 0,
      authentication: {
        passed: result.authentication?.passed || false,
        score: result.authentication?.score || 0,
        details: result.authentication?.details || ''
      },
      faceMatch: result.face_match ? {
        passed: result.face_match.passed || false,
        score: result.face_match.score || 0
      } : undefined,
      imageQuality: {
        overall: result.image_quality?.overall || 0,
        brightness: result.image_quality?.brightness || 0,
        sharpness: result.image_quality?.sharpness || 0,
        glare: result.image_quality?.glare || 0
      }
    };

    // Log the verification result
    console.log('✅ ID verification completed:', {
      userId: metadata.userId,
      documentType: extractedData.documentType,
      confidence: extractedData.confidence,
      authenticationPassed: extractedData.authentication.passed
    });

    // Return successful response
    res.json({
      success: true,
      data: extractedData,
      metadata: {
        submissionId: metadata.submissionId,
        processedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('💥 Error processing ID verification:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/health
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'BrgyRESRV ID Verification API',
    version: '1.0.0'
  });
});

/**
 * GET /api/config
 * Configuration endpoint (for debugging)
 */
app.get('/api/config', (req, res) => {
  res.json({
    region: process.env.ID_ANALYZER_REGION || 'US',
    authLevel: process.env.ID_ANALYZER_AUTH_LEVEL || '2',
    hasApiKey: !!process.env.ID_ANALYZER_API_KEY
  });
});

/**
 * Error handling middleware
 */
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      console.log('❌ File too large');
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 10MB.'
      });
    }
  }
  
  console.error('💥 Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Start server
app.listen(port, () => {
  console.log(`🎉 BrgyRESRV ID Verification API server running on port ${port}`);
  console.log(`🔗 Health check: http://localhost:${port}/api/health`);
  console.log(`🔗 Config check: http://localhost:${port}/api/config`);
  console.log(`🔗 Verify endpoint: http://localhost:${port}/api/verify-id`);
});

module.exports = app;
