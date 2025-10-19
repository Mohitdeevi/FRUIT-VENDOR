// Enhanced Fruit Inventory Scanner with OpenAI Vision API
// Direct image analysis without database - pure AI-powered detection

import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(process.cwd(), 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

app.use(express.static('public'));
app.use(express.json());

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}_${file.originalname}`)
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({ 
  storage, 
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per file
    files: 10 // Maximum 10 files
  }
});

// Initialize OpenAI client
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

// In-memory storage for current session (no persistent database)
let currentInventory = [];

// Upload and analyze images endpoint
app.post('/api/upload', upload.array('images', 10), async (req, res) => {
  try {
    const files = req.files || [];
    
    if (files.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'No files uploaded' 
      });
    }
    
    if (files.length > 10) {
      return res.status(400).json({ 
        success: false, 
        error: 'Maximum 10 files allowed' 
      });
    }
    
    const results = [];
    
    // Process each file with OpenAI Vision API
    for (const file of files) {
      try {
        const analysis = await analyzeImageWithOpenAI(file.path, file.originalname);
        
        const inventoryItem = {
          id: uuidv4(),
          filename: path.basename(file.path),
          originalName: file.originalname,
          path: `/uploads/${path.basename(file.path)}`,
          createdAt: new Date().toISOString(),
          analysis: analysis
        };
        
        // Add to current session inventory
        currentInventory.unshift(inventoryItem);
        results.push(inventoryItem);
        
      } catch (error) {
        console.error(`Error analyzing ${file.originalname}:`, error);
        // Continue with other files even if one fails
        results.push({
          id: uuidv4(),
          filename: path.basename(file.path),
          originalName: file.originalname,
          path: `/uploads/${path.basename(file.path)}`,
          createdAt: new Date().toISOString(),
          analysis: {
            error: 'Analysis failed',
            typeGuess: 'unknown',
            expiryEstimate: { days: 3, reason: 'analysis error' },
            aiSummary: 'Failed to analyze this image. Please try again.'
          }
        });
      }
    }
    
    res.json({ 
      success: true, 
      uploaded: results,
      totalItems: currentInventory.length
    });
    
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Analyze image with OpenAI Vision API
async function analyzeImageWithOpenAI(imagePath, originalName) {
  try {
    // Read and encode image
    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');
    
    // Create OpenAI Vision API request
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // Use GPT-4 with vision capabilities
      messages: [
        {
          role: "system",
          content: `You are an expert fruit vendor assistant with deep knowledge of fruit quality, freshness, and shelf life. 
          
          Analyze the uploaded fruit image and provide a comprehensive assessment including:
          1. Exact fruit type and variety
          2. Freshness level and quality assessment
          3. Estimated days until expiry
          4. Specific vendor recommendations
          5. Confidence level in your assessment
          
          Be specific about fruit varieties (e.g., "Red Delicious Apple", "Green Grapes", "Yellow Banana").
          Consider factors like color, texture, spots, blemishes, and overall appearance.
          Provide realistic shelf life estimates based on current condition.
          Give actionable advice for vendors on pricing, display, and sales strategy.`
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Please analyze this fruit image (${originalName}) and provide a detailed assessment for a fruit vendor.`
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ]
        }
      ],
      max_tokens: 500,
      temperature: 0.3 // Lower temperature for more consistent results
    });
    
    const aiResponse = response.choices[0]?.message?.content || 'Analysis failed';
    
    // Parse the AI response to extract structured information
    const parsedAnalysis = parseAIResponse(aiResponse, originalName);
    
    return parsedAnalysis;
    
  } catch (error) {
    console.error('OpenAI Vision API error:', error);
    throw new Error(`Failed to analyze image: ${error.message}`);
  }
}

// Parse AI response into structured format
function parseAIResponse(aiResponse, originalName) {
  try {
    // Extract fruit type
    const fruitTypeMatch = aiResponse.match(/(?:fruit type|type|variety)[:\s]*([^\n\r]+)/i);
    const fruitType = fruitTypeMatch ? fruitTypeMatch[1].trim() : 'Unknown Fruit';
    
    // Extract expiry days
    const daysMatch = aiResponse.match(/(\d+)\s*(?:days?|day)/i);
    const expiryDays = daysMatch ? parseInt(daysMatch[1]) : 3;
    
    // Extract confidence
    const confidenceMatch = aiResponse.match(/(\d+)%/i);
    const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 85;
    
    // Determine expiry reason based on content
    let expiryReason = 'AI analysis';
    if (aiResponse.toLowerCase().includes('fresh')) {
      expiryReason = 'fresh appearance, good quality';
    } else if (aiResponse.toLowerCase().includes('brown') || aiResponse.toLowerCase().includes('spot')) {
      expiryReason = 'showing signs of aging';
    } else if (aiResponse.toLowerCase().includes('ripe')) {
      expiryReason = 'fully ripe, monitor closely';
    }
    
    return {
      typeGuess: fruitType,
      expiryEstimate: {
        days: expiryDays,
        reason: expiryReason
      },
      aiSummary: aiResponse,
      confidence: confidence,
      analysisMethod: 'OpenAI Vision API'
    };
    
  } catch (error) {
    console.error('Error parsing AI response:', error);
    return {
      typeGuess: 'Unknown Fruit',
      expiryEstimate: {
        days: 3,
        reason: 'analysis parsing error'
      },
      aiSummary: aiResponse,
      confidence: 50,
      analysisMethod: 'OpenAI Vision API (Parsing Error)'
    };
  }
}

// Get current inventory (session-based)
app.get('/api/inventory', (req, res) => {
  try {
    res.json(currentInventory);
  } catch (error) {
    console.error('Error getting inventory:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get inventory' 
    });
  }
});

// Get single item
app.get('/api/inventory/:id', (req, res) => {
  try {
    const { id } = req.params;
    const item = currentInventory.find(item => item.id === id);
    
    if (!item) {
      return res.status(404).json({ 
        success: false, 
        error: 'Item not found' 
      });
    }
    
    res.json(item);
  } catch (error) {
    console.error('Error getting item:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get item' 
    });
  }
});

// Remove item from inventory
app.post('/api/mark-sold', (req, res) => {
  try {
    const { id } = req.body;
    
    if (!id) {
      return res.status(400).json({ 
        success: false, 
        error: 'Item ID is required' 
      });
    }
    
    const itemIndex = currentInventory.findIndex(item => item.id === id);
    
    if (itemIndex === -1) {
      return res.status(404).json({ 
        success: false, 
        error: 'Item not found' 
      });
    }
    
    const removedItem = currentInventory.splice(itemIndex, 1)[0];
    
    // Delete the file from uploads directory
    const filePath = path.join(UPLOAD_DIR, removedItem.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    res.json({ 
      success: true, 
      message: 'Item removed successfully',
      remainingItems: currentInventory.length
    });
    
  } catch (error) {
    console.error('Error removing item:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to remove item' 
    });
  }
});

// Bulk delete items
app.post('/api/bulk-delete', (req, res) => {
  try {
    const { ids } = req.body;
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Item IDs are required' 
      });
    }
    
    const removedItems = [];
    const remainingItems = currentInventory.filter(item => {
      if (ids.includes(item.id)) {
        removedItems.push(item);
        // Delete file
        const filePath = path.join(UPLOAD_DIR, item.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        return false;
      }
      return true;
    });
    
    currentInventory = remainingItems;
    
    res.json({ 
      success: true, 
      message: `Successfully deleted ${removedItems.length} item(s)`,
      deletedCount: removedItems.length,
      remainingItems: currentInventory.length
    });
    
  } catch (error) {
    console.error('Error bulk deleting items:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete items' 
    });
  }
});

// Clear all inventory (reset session)
app.post('/api/clear-all', (req, res) => {
  try {
    // Delete all files
    currentInventory.forEach(item => {
      const filePath = path.join(UPLOAD_DIR, item.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });
    
    const clearedCount = currentInventory.length;
    currentInventory = [];
    
    res.json({ 
      success: true, 
      message: `Cleared ${clearedCount} items from inventory`,
      clearedCount: clearedCount
    });
    
  } catch (error) {
    console.error('Error clearing inventory:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to clear inventory' 
    });
  }
});

// Export inventory as CSV
app.get('/api/export', (req, res) => {
  try {
    const csvContent = generateCSV(currentInventory);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="fruit-inventory-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csvContent);
  } catch (error) {
    console.error('Error exporting inventory:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to export inventory' 
    });
  }
});

// Get statistics
app.get('/api/stats', (req, res) => {
  try {
    const stats = {
      total: currentInventory.length,
      expiringSoon: currentInventory.filter(item => item.analysis.expiryEstimate.days <= 2).length,
      fresh: currentInventory.filter(item => item.analysis.expiryEstimate.days > 3).length,
      fruitTypes: [...new Set(currentInventory.map(item => item.analysis.typeGuess))].length,
      averageExpiry: currentInventory.length > 0 ? 
        Math.round(currentInventory.reduce((sum, item) => sum + item.analysis.expiryEstimate.days, 0) / currentInventory.length) : 0
    };
    
    res.json(stats);
  } catch (error) {
    console.error('Error getting stats:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get statistics' 
    });
  }
});

// Make uploads accessible
app.use('/uploads', express.static(UPLOAD_DIR));

// Error handling middleware for multer
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        success: false, 
        error: 'File too large. Maximum size is 10MB per file.' 
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        success: false, 
        error: 'Too many files. Maximum 10 files allowed.' 
      });
    }
  }
  if (error.message === 'Only image files are allowed') {
    return res.status(400).json({ 
      success: false, 
      error: 'Only image files are allowed' 
    });
  }
  next(error);
});

// Generate CSV content
function generateCSV(data) {
  const headers = ['ID', 'Original Name', 'Fruit Type', 'Expiry Days', 'Reason', 'AI Summary', 'Confidence', 'Upload Date'];
  const rows = data.map(item => [
    item.id,
    item.originalName,
    item.analysis.typeGuess,
    item.analysis.expiryEstimate.days,
    item.analysis.expiryEstimate.reason,
    (item.analysis.aiSummary || '').replace(/\n/g, ' ').replace(/,/g, ';'),
    item.analysis.confidence || 'N/A',
    new Date(item.createdAt).toLocaleString()
  ]);
  
  return [headers, ...rows].map(row => 
    row.map(field => `"${field}"`).join(',')
  ).join('\n');
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    inventoryCount: currentInventory.length,
    openaiConfigured: !!process.env.OPENAI_API_KEY
  });
});

app.listen(PORT, () => {
  console.log(`🍎 Fruit Inventory Scanner running at http://localhost:${PORT}`);
  console.log(`📊 OpenAI Vision API: ${process.env.OPENAI_API_KEY ? '✅ Configured' : '❌ Not configured'}`);
  console.log(`📁 Upload directory: ${UPLOAD_DIR}`);
});