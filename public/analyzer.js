// Enhanced Fruit Analyzer with Advanced Color Detection
// Improved algorithms for better fruit type identification and freshness estimation

import sharp from 'sharp';

/**
 * Convert RGB to HSV with improved accuracy
 */
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s;
  const v = max;
  const d = max - min;
  s = max === 0 ? 0 : d / max;
  
  if (max === min) {
    h = 0;
  } else {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), v: Math.round(v * 100) };
}

/**
 * Enhanced image analysis with better color detection
 */
export async function analyzeImage(filePath) {
  // Resize to optimal size for analysis
  const img = sharp(filePath).resize(300, 300, { fit: 'inside' }).removeAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });

  const pixels = info.width * info.height;
  let rSum = 0, gSum = 0, bSum = 0;
  
  // Enhanced color detection counters
  let brownCount = 0, darkCount = 0, greenCount = 0, yellowCount = 0, redCount = 0;
  let orangeCount = 0, purpleCount = 0, pinkCount = 0, whiteCount = 0;
  
  // Additional quality indicators
  let brightCount = 0, dullCount = 0, spotCount = 0;

  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    rSum += r; gSum += g; bSum += b;

    const hsv = rgbToHsv(r, g, b);
    
    // Enhanced color classification
    classifyPixel(hsv, r, g, b);
  }

  function classifyPixel(hsv, r, g, b) {
    const { h, s, v } = hsv;
    
    // Brightness classification
    if (v > 80) brightCount++;
    if (v < 30) darkCount++;
    if (v < 50) dullCount++;
    
    // Enhanced color detection with better ranges
    if (h >= 30 && h <= 90 && s > 30 && v > 40) greenCount++;
    if (h >= 20 && h <= 60 && s > 40 && v > 50) yellowCount++;
    if ((h >= 340 || h <= 20) && s > 40 && v > 30) redCount++;
    if (h >= 10 && h <= 40 && s > 50 && v > 40) orangeCount++;
    if (h >= 250 && h <= 320 && s > 30 && v > 30) purpleCount++;
    if (h >= 320 && h <= 340 && s > 20 && v > 50) pinkCount++;
    if (s < 20 && v > 70) whiteCount++;
    
    // Enhanced brown detection
    if (h >= 15 && h <= 45 && v < 80 && s < 70 && s > 10) brownCount++;
    
    // Spot detection (dark areas that could be bruises/spots)
    if (v < 40 && s > 20) spotCount++;
  }

  const avgR = Math.round(rSum / pixels);
  const avgG = Math.round(gSum / pixels);
  const avgB = Math.round(bSum / pixels);
  const avgHsv = rgbToHsv(avgR, avgG, avgB);

  const stats = {
    avgRgb: { r: avgR, g: avgG, b: avgB },
    avgHsv,
    counts: {
      brownPercent: Math.round((brownCount / pixels) * 100),
      darkPercent: Math.round((darkCount / pixels) * 100),
      greenPercent: Math.round((greenCount / pixels) * 100),
      yellowPercent: Math.round((yellowCount / pixels) * 100),
      redPercent: Math.round((redCount / pixels) * 100),
      orangePercent: Math.round((orangeCount / pixels) * 100),
      purplePercent: Math.round((purpleCount / pixels) * 100),
      pinkPercent: Math.round((pinkCount / pixels) * 100),
      whitePercent: Math.round((whiteCount / pixels) * 100),
      brightPercent: Math.round((brightCount / pixels) * 100),
      dullPercent: Math.round((dullCount / pixels) * 100),
      spotPercent: Math.round((spotCount / pixels) * 100)
    }
  };

  // Enhanced fruit type detection
  const typeGuess = guessFruitType(stats.counts, avgHsv);
  
  // Improved freshness estimation
  const expiryEstimate = estimateExpiry(typeGuess, stats.counts, avgHsv);

  return { stats, typeGuess, expiryEstimate };
}

/**
 * Enhanced fruit type detection with more fruits and better logic
 */
function guessFruitType(counts, avgHsv) {
  const { h, s, v } = avgHsv;
  
  // Banana detection (improved)
  if (counts.yellowPercent > 25 && counts.greenPercent < 30 && counts.redPercent < 15) {
    if (counts.greenPercent > 20) return 'banana (unripe/green)';
    if (counts.brownPercent > 5) return 'banana (overripe)';
    return 'banana (ripe/yellow)';
  }
  
  // Apple detection
  if (counts.redPercent > 30 && counts.greenPercent < 25 && counts.yellowPercent < 20) {
    if (counts.greenPercent > 15) return 'apple (red/green)';
    return 'apple (red)';
  }
  if (counts.greenPercent > 25 && counts.redPercent < 20) return 'apple (green)';
  
  // Orange detection
  if (counts.orangePercent > 20 || (h >= 15 && h <= 45 && s > 40 && v > 50)) {
    return 'orange';
  }
  
  // Grape detection (improved)
  if (counts.purplePercent > 15 || counts.greenPercent > 20) {
    if (counts.purplePercent > counts.greenPercent) return 'grapes (purple)';
    return 'grapes (green)';
  }
  if (counts.redPercent > 20 && counts.greenPercent > 10) return 'grapes (red)';
  
  // Cherry detection (improved)
  if (counts.redPercent > 40 && counts.greenPercent < 10 && counts.yellowPercent < 5) {
    return 'cherries';
  }
  
  // Strawberry detection
  if (counts.redPercent > 35 && counts.greenPercent > 5 && counts.greenPercent < 20) {
    return 'strawberries';
  }
  
  // Lemon detection
  if (counts.yellowPercent > 40 && counts.greenPercent < 15 && h >= 50 && h <= 70) {
    return 'lemon';
  }
  
  // Peach detection
  if (counts.orangePercent > 15 && counts.pinkPercent > 10) {
    return 'peach';
  }
  
  // Pear detection
  if (counts.greenPercent > 20 && counts.yellowPercent > 15 && counts.redPercent < 10) {
    return 'pear';
  }
  
  // Kiwi detection
  if (counts.greenPercent > 30 && counts.brownPercent > 5 && counts.yellowPercent < 10) {
    return 'kiwi';
  }
  
  // Blueberry detection
  if (counts.purplePercent > 25 && counts.bluePercent > 10) {
    return 'blueberries';
  }
  
  // Mango detection
  if (counts.orangePercent > 20 && counts.yellowPercent > 15) {
    return 'mango';
  }
  
  // Pineapple detection
  if (counts.yellowPercent > 30 && counts.greenPercent > 10 && counts.brownPercent > 5) {
    return 'pineapple';
  }
  
  // Watermelon detection
  if (counts.greenPercent > 25 && counts.redPercent > 20) {
    return 'watermelon';
  }
  
  // Avocado detection
  if (counts.greenPercent > 40 && counts.brownPercent > 5 && counts.yellowPercent < 10) {
    return 'avocado';
  }
  
  return 'unknown';
}

/**
 * Enhanced freshness estimation with better logic
 */
function estimateExpiry(typeStr, counts, avgHsv) {
  const { v: brightness } = avgHsv;
  const brown = counts.brownPercent;
  const dark = counts.darkPercent;
  const spots = counts.spotPercent;
  
  // Banana freshness
  if (typeStr.includes('banana')) {
    if (typeStr.includes('unripe')) {
      return { days: 6, reason: 'green bananas, longer shelf life' };
    }
    if (typeStr.includes('overripe')) {
      return { days: 0, reason: 'heavily spotted, immediate use only' };
    }
    if (brown > 15) return { days: 1, reason: 'many brown spots, needs quick sale' };
    if (brown > 8) return { days: 2, reason: 'showing brown spots, sell soon' };
    return { days: 4, reason: 'good quality, normal ripeness' };
  }
  
  // Apple freshness
  if (typeStr.includes('apple')) {
    if (spots > 10 || dark > 15) return { days: 2, reason: 'bruising or soft spots' };
    if (brown > 8) return { days: 3, reason: 'some browning, monitor closely' };
    return { days: 7, reason: 'firm texture, good storage life' };
  }
  
  // Orange freshness
  if (typeStr.includes('orange')) {
    if (brown > 10) return { days: 3, reason: 'skin blemishes, check for mold' };
    if (brightness < 60) return { days: 5, reason: 'dull appearance, aging' };
    return { days: 10, reason: 'excellent citrus shelf life' };
  }
  
  // Grape freshness
  if (typeStr.includes('grapes')) {
    if (dark > 20) return { days: 1, reason: 'many soft/dark grapes' };
    if (spots > 15) return { days: 2, reason: 'visible spots, check for mold' };
    if (brown > 5) return { days: 3, reason: 'some browning, monitor quality' };
    return { days: 5, reason: 'firm texture, good quality' };
  }
  
  // Cherry freshness
  if (typeStr.includes('cherries')) {
    if (dark > 15 || spots > 10) return { days: 1, reason: 'soft spots, immediate use' };
    if (brown > 8) return { days: 2, reason: 'some browning, sell quickly' };
    return { days: 4, reason: 'firm texture, good quality' };
  }
  
  // Strawberry freshness
  if (typeStr.includes('strawberries')) {
    if (dark > 20 || spots > 15) return { days: 0, reason: 'mold or soft spots' };
    if (brown > 10) return { days: 1, reason: 'browning, immediate use' };
    return { days: 3, reason: 'fresh appearance, good quality' };
  }
  
  // Lemon freshness
  if (typeStr.includes('lemon')) {
    if (brown > 15) return { days: 5, reason: 'skin blemishes' };
    return { days: 14, reason: 'excellent citrus storage life' };
  }
  
  // Peach freshness
  if (typeStr.includes('peach')) {
    if (spots > 10) return { days: 1, reason: 'bruising, immediate use' };
    if (brown > 8) return { days: 2, reason: 'browning, sell quickly' };
    return { days: 4, reason: 'firm texture, good quality' };
  }
  
  // Pear freshness
  if (typeStr.includes('pear')) {
    if (spots > 8) return { days: 2, reason: 'bruising, monitor closely' };
    if (brown > 6) return { days: 3, reason: 'some browning' };
    return { days: 6, reason: 'firm texture, good storage' };
  }
  
  // Kiwi freshness
  if (typeStr.includes('kiwi')) {
    if (spots > 15) return { days: 2, reason: 'soft spots, check for mold' };
    if (brown > 10) return { days: 3, reason: 'skin blemishes' };
    return { days: 7, reason: 'firm texture, good quality' };
  }
  
  // Blueberry freshness
  if (typeStr.includes('blueberries')) {
    if (dark > 20) return { days: 1, reason: 'many soft berries' };
    if (spots > 10) return { days: 2, reason: 'visible spots' };
    return { days: 5, reason: 'firm texture, good quality' };
  }
  
  // Mango freshness
  if (typeStr.includes('mango')) {
    if (spots > 10) return { days: 2, reason: 'bruising, immediate use' };
    if (brown > 8) return { days: 3, reason: 'skin blemishes' };
    return { days: 5, reason: 'good color, firm texture' };
  }
  
  // Pineapple freshness
  if (typeStr.includes('pineapple')) {
    if (brown > 15) return { days: 2, reason: 'browning, check for mold' };
    if (brightness < 50) return { days: 3, reason: 'dull appearance' };
    return { days: 6, reason: 'good color, firm texture' };
  }
  
  // Watermelon freshness
  if (typeStr.includes('watermelon')) {
    if (spots > 15) return { days: 2, reason: 'soft spots, check for mold' };
    if (dark > 10) return { days: 3, reason: 'dull appearance' };
    return { days: 7, reason: 'good color, firm texture' };
  }
  
  // Avocado freshness
  if (typeStr.includes('avocado')) {
    if (brown > 20) return { days: 1, reason: 'heavily browning, immediate use' };
    if (brown > 10) return { days: 2, reason: 'browning, use soon' };
    if (brightness < 40) return { days: 3, reason: 'dark appearance, monitor' };
    return { days: 5, reason: 'good color, firm texture' };
  }
  
  // Unknown fruit fallback
  if (brown > 15 || dark > 20) return { days: 1, reason: 'significant deterioration' };
  if (brown > 8 || dark > 10) return { days: 2, reason: 'showing age, monitor closely' };
  if (brightness < 50) return { days: 3, reason: 'dull appearance, aging' };
  return { days: 4, reason: 'unknown type, conservative estimate' };
}