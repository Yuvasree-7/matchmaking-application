require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');

const app = express();

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY,
  {
    auth: { persistSession: false },
    global: {
      fetch: (url, options = {}) => {
        return fetch(url, {
          ...options,
          retry: 0,
          timeout: 5000,
          ...(options.headers || {})
        });
      }
    }
  }
);

// =====================================================
// CORS CONFIGURATION - ALLOW ALL ORIGINS
// =====================================================
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false
}));

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Matchmaking API is running',
    timestamp: new Date().toISOString()
  });
});

// =====================================================
// TAG NORMALIZATION
// =====================================================
function normalizeTags(tags) {
  const seen = new Set();
  const cleaned = [];

  tags.forEach(tag => {
    if (!tag || typeof tag !== 'string') return;
    
    const normalized = tag
      .trim()
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    
    if (!normalized || normalized.length < 2 || seen.has(normalized)) return;
    
    seen.add(normalized);
    
    const display = normalized
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    
    cleaned.push(display);
  });

  return cleaned;
}

// =====================================================
// SYNONYM EXPANSION
// =====================================================
const SYNONYMS = {
  'js': ['javascript'],
  'javascript': ['js', 'ecmascript'],
  'react': ['reactjs', 'react.js'],
  'reactjs': ['react'],
  'node': ['nodejs', 'node.js'],
  'nodejs': ['node'],
  'python': ['py'],
  'py': ['python'],
  'ml': ['machine learning'],
  'ai': ['artificial intelligence'],
  'fullstack': ['full-stack', 'full stack'],
  'frontend': ['front-end', 'front end'],
  'backend': ['back-end', 'back end'],
  'db': ['database'],
  'sql': ['mysql', 'postgresql', 'database'],
  'aws': ['amazon web services', 'cloud'],
  'gcp': ['google cloud platform', 'cloud'],
  'azure': ['microsoft azure', 'cloud']
};

function expandWithSynonyms(tag) {
  const lower = tag.toLowerCase();
  return SYNONYMS[lower] || [];
}

// =====================================================
// TAG EXTRACTION WITH LLM
// =====================================================
async function extractTagsWithLLM(text) {
  try {
    const prompt = `You are a professional tag extraction AI. Extract tags from the job description below and categorize them.

RULES:
1. Extract ALL mentioned skills, technologies, roles, and locations
2. Each tag must be 2-30 characters
3. Use full words (NO abbreviations unless in original text)
4. Keep original spelling (e.g., "landchain" even if it seems like a typo)
5. Separate compound terms (e.g., "java developer" → ["java", "developer"])
6. Return lowercase tags only

EXAMPLES:
Input: "I am a java developer, blockchain, python"
Output: {"roles": ["developer"], "skills": ["java", "blockchain", "python"], "locations": []}

Input: "React frontend engineer in bangalore with 3 years experience"
Output: {"roles": ["frontend engineer", "engineer"], "skills": ["react"], "locations": ["bangalore"]}

Input: "Senior ML engineer, tensorflow, pytorch, remote"
Output: {"roles": ["ml engineer", "engineer"], "skills": ["tensorflow", "pytorch"], "locations": ["remote"]}

NOW EXTRACT FROM THIS TEXT:
"${text}"

Return ONLY valid JSON with this exact structure:
{"roles": [], "skills": [], "locations": []}`;

    const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.NVIDIA_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "meta/llama-3.1-70b-instruct",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.1,
        max_tokens: 500,
        response_format: { type: "json_object" }
      })
    });

    const rawText = await response.text();
    
    if (!response.ok) {
      throw new Error(`LLM request failed: ${response.status} - ${rawText}`);
    }

    const data = JSON.parse(rawText);
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("Empty response from LLM");
    }

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in response");
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    const result = {
      roles: [],
      skills: [],
      locations: []
    };

    ['roles', 'skills', 'locations'].forEach(category => {
      const source = parsed[category];
      if (Array.isArray(source)) {
        result[category] = source
          .map(tag => String(tag).toLowerCase().trim())
          .filter(tag => tag.length >= 2 && tag.length <= 30);
      }
    });

    const inputTerms = text.toLowerCase()
      .split(/[,\n\/&+]/)
      .map(t => t.trim())
      .filter(t => t.length >= 2);
    
    const totalExtracted = result.roles.length + result.skills.length + result.locations.length;
    
    if (totalExtracted < inputTerms.length * 0.5) {
      console.warn('LLM under-extracted, using fallback');
      
      const fallbackSkills = inputTerms
        .filter(term => !result.skills.includes(term) && 
                       !result.roles.includes(term) && 
                       !result.locations.includes(term));
      
      result.skills = [...new Set([...result.skills, ...fallbackSkills])];
    }

    result.roles = normalizeTags(result.roles);
    result.skills = normalizeTags(result.skills);
    result.locations = normalizeTags(result.locations);

    console.log('✅ Extracted tags:', result);
    return result;

  } catch (err) {
    console.error("❌ LLM extraction error:", err);
    
    const terms = text
      .toLowerCase()
      .split(/[,\n\/&+]/)
      .map(t => t.trim())
      .filter(t => t.length >= 2 && t.length <= 30);
    
    return { 
      roles: [], 
      skills: normalizeTags(terms),
      locations: [] 
    };
  }
}

// =====================================================
// API ENDPOINTS
// =====================================================

// Generate tags endpoint
app.post('/api/generate-tags', async (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Text is required and cannot be empty' 
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({ 
        success: false, 
        error: 'Text is too long (max 5000 characters)' 
      });
    }

    const tags = await extractTagsWithLLM(text);
    
    const totalTags = tags.roles.length + tags.skills.length + tags.locations.length;
    
    if (totalTags === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Could not extract any valid tags. Please provide a more detailed description.' 
      });
    }

    res.json({ 
      success: true, 
      ...tags,
      total: totalTags
    });
    
  } catch (error) {
    console.error('❌ Tag generation error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to generate tags: ' + error.message 
    });
  }
});

// Save profile endpoint
app.post('/api/save-profile', async (req, res) => {
  try {
    const { name, skills, location, description, tags } = req.body;
    
    if (!name || !skills || !location || !description) {
      return res.status(400).json({ 
        success: false, 
        error: 'All fields are required' 
      });
    }
    
    const skillsArray = Array.isArray(skills) 
      ? skills 
      : skills.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    
    const tagsArray = Array.isArray(tags) 
      ? tags 
      : tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
    
    const uniqueSkills = [...new Set(skillsArray)];
    const uniqueTags = [...new Set(tagsArray)];
    
    const { data, error } = await supabase
      .from('profiles')
      .insert([{ 
        name: name.trim(), 
        skills: uniqueSkills,
        location: location.trim().toLowerCase(),
        description: description.trim(),
        tags: uniqueTags,
        created_at: new Date()
      }])
      .select();
      
    if (error) {
      console.error('❌ Database error:', error);
      return res.status(500).json({ 
        success: false, 
        error: 'Failed to save profile: ' + error.message 
      });
    }
    
    console.log('✅ Profile saved:', data[0]);
    
    res.json({ 
      success: true, 
      data: data[0]
    });
    
  } catch (error) {
    console.error('❌ Save profile error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Server error: ' + error.message 
    });
  }
});

// Search endpoint
app.get('/api/search', async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');

  try {
    const { q, page = 1, limit = 30 } = req.query;
    const offset = (page - 1) * limit;
    
    if (!q || q.trim().length === 0) {
      return res.json({ 
        success: true, 
        results: [],
        total: 0
      });
    }

    const query = q.trim().toLowerCase();
    
    const searchTerms = query
      .split(/[\s,]+/)
      .map(t => t.trim())
      .filter(t => t.length >= 2);
    
    if (searchTerms.length === 0) {
      return res.json({ 
        success: true, 
        results: [],
        total: 0
      });
    }

    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const scoredProfiles = profiles.map(profile => {
      let score = 0;
      const matchedTags = new Set();
      
      const name = (profile.name || '').toLowerCase();
      const location = (profile.location || '').toLowerCase();
      const description = (profile.description || '').toLowerCase();
      const skills = (profile.skills || []).map(s => s.toLowerCase());
      const tags = (profile.tags || []).map(t => t.toLowerCase());
      
      searchTerms.forEach(term => {
        if (name.includes(term)) {
          score += 40;
          matchedTags.add(name);
        }
        
        const matchedSkills = skills.filter(s => s === term || s.includes(term));
        if (matchedSkills.length > 0) {
          score += 30 * matchedSkills.length;
          matchedSkills.forEach(s => matchedTags.add(s));
        }
        
        if (location.includes(term)) {
          score += 25;
          matchedTags.add(location);
        }
        
        const matchedTagsList = tags.filter(t => t === term || t.includes(term));
        if (matchedTagsList.length > 0) {
          score += 20 * matchedTagsList.length;
          matchedTagsList.forEach(t => matchedTags.add(t));
        }
        
        if (description.includes(term)) {
          score += 10;
        }
        
        const synonyms = expandWithSynonyms(term);
        synonyms.forEach(syn => {
          if (skills.some(s => s.includes(syn))) score += 15;
          if (tags.some(t => t.includes(syn))) score += 10;
          if (description.includes(syn)) score += 5;
        });
      });
      
      if (matchedTags.size > 1) {
        score += (matchedTags.size - 1) * 10;
      }
      
      return {
        ...profile,
        matchScore: Math.min(100, score),
        matchedTags: Array.from(matchedTags)
      };
    });

    const results = scoredProfiles
      .filter(p => p.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(offset, offset + limit);

    console.log(`🔍 Search for "${q}" found ${results.length} results`);

    res.json({ 
      success: true, 
      results,
      total: scoredProfiles.filter(p => p.matchScore > 0).length,
      page: parseInt(page)
    });
    
  } catch (error) {
    console.error('❌ Search error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Search failed: ' + error.message
    });
  }
});

// =====================================================
// START SERVER
// =====================================================
const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
  console.log('\n🚀 =============================================');
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Local URL: http://localhost:${PORT}`);
  console.log(`📊 Supabase: ${process.env.SUPABASE_URL ? '✅ Connected' : '❌ Not configured'}`);
  console.log(`🤖 NVIDIA API: ${process.env.NVIDIA_API_KEY ? '✅ Connected' : '❌ Not configured'}`);
  console.log('🚀 =============================================\n');
});

// Error handling
process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled Rejection:", err);
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  process.exit(1);
});

module.exports = app;
