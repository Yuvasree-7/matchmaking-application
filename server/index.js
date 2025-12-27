// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const path = require('path');
// const { createClient } = require('@supabase/supabase-js');
// const fetch = require('node-fetch');
// const natural = require('natural');
// const { WordTokenizer, PorterStemmer } = natural;

// // Configuration for Python tag generation service
// const PYTHON_SERVICE_URL = 'http://localhost:5001/generate-tags';

// /**
//  * Extract tags using Python tag generation service with enhanced error handling
//  * @param {string} text - Input text to generate tags from
//  * @returns {Promise<Object>} - Object containing categorized tags
//  */
// async function extractTagsWithPythonService(text) {
//   if (!text || typeof text !== 'string' || text.trim().length === 0) {
//     console.warn('Empty or invalid text provided to extractTagsWithPythonService');
//     return {
//       skills: [],
//       locations: [],
//       experience: []
//     };
//   }

//   try {
//     console.log('Calling Python service with text length:', text.length);
    
//     const response = await fetch(PYTHON_SERVICE_URL, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         description: text,
//         max_tags: 10
//       }),
//       timeout: 30000 // 30 second timeout
//     });

//     const responseText = await response.text();
//     let data;
    
//     try {
//       data = JSON.parse(responseText);
//     } catch (parseError) {
//       console.error('Failed to parse Python service response:', {
//         status: response.status,
//         statusText: response.statusText,
//         responseText,
//         error: parseError.message
//       });
//       throw new Error(`Invalid JSON response from Python service: ${parseError.message}`);
//     }

//     console.log('Python service response:', {
//       status: response.status,
//       success: data?.success,
//       tagsCount: data?.tags?.length || 0
//     });

//     if (!response.ok) {
//       throw new Error(`Python service error: ${data?.error || response.statusText || 'Unknown error'}`);
//     }

//     // Handle different response formats
//     if (data && typeof data === 'object') {
//       // If the service returns categorized tags
//       if (data.skills || data.locations || data.experience) {
//         return {
//           skills: Array.isArray(data.skills) ? data.skills : [],
//           locations: Array.isArray(data.locations) ? data.locations : [],
//           experience: Array.isArray(data.experience) ? data.experience : []
//         };
//       }
//       // If the service returns a flat array of tags
//       else if (Array.isArray(data.tags)) {
//         // Categorize the tags based on patterns
//         const categorized = {
//           skills: [],
//           locations: [],
//           experience: []
//         };
        
//         data.tags.forEach(tag => {
//           const tagText = tag.tag || tag;
//           if (typeof tagText === 'string') {
//             // Simple categorization logic - can be enhanced
//             if (tagText.match(/\b(years?|experience|exp\.?|internship|project|research)\b/i)) {
//               categorized.experience.push(tagText);
//             } else if (tagText.match(/\b(university|college|school|bachelor|master|phd|b\.?tech|b\.?e|m\.?tech|m\.?s|b\.?sc|m\.?sc)\b/i)) {
//               categorized.experience.push(tagText);
//             } else if (tagText.match(/[A-Z][a-z]+(?:[ -][A-Z][a-z]+)*$/)) {
//               // Basic check for location-like tags
//               categorized.locations.push(tagText);
//             } else {
//               categorized.skills.push(tagText);
//             }
//           }
//         });
        
//         return categorized;
//       }
//     }
    
//     throw new Error('Unexpected response format from Python service');
//   } catch (error) {
//     console.error('Error in extractTagsWithPythonService:', {
//       error: error.message,
//       stack: error.stack,
//       textLength: text?.length
//     });
//     throw error; // Re-throw to trigger the fallback in the calling function
//   }
// }

// const app = express();
// const port = process.env.PORT || 3002;

// // Initialize Supabase client
// const supabase = createClient(
//   process.env.SUPABASE_URL,
//   process.env.SUPABASE_KEY,
//   {
//     auth: {
//       persistSession: false
//     },
//     global: {
//       // Disable retry on network errors for search to be more responsive
//       fetch: (url, options = {}) => {
//         return fetch(url, {
//           ...options,
//           // Don't retry failed requests for search to be more responsive
//           retry: 0,
//           // Set a timeout for requests (5 seconds)
//           timeout: 5000,
//           ...(options.headers || {})
//         });
//       }
//     }
//   }
// );

// // Add RPC functions for database operations
// supabase.rpc('create_extension_if_not_exists', {
//   extension_name: { type: 'text', required: true }
// }).returns('boolean');

// supabase.rpc('create_index_if_not_exists', {
//   table_name: { type: 'text', required: true },
//   index_name: { type: 'text', required: true },
//   columns: { type: 'text', required: true },
//   index_type: { type: 'text', default: 'BTREE' },
//   using: { type: 'text', default: 'BTREE' },
//   opclass: { type: 'text' },
//   condition: { type: 'text', default: '' }
// }).returns('boolean');

// // Middleware
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
// app.use(cors({
//   origin: '*',
//   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'Authorization']
// }));

// // Serve static files from the client directory
// app.use(express.static(path.join(__dirname, '../client')));

// // Serve index.html for the root route
// app.get('/', (req, res) => {
//   res.sendFile(path.join(__dirname, '../client/index.html'));
// });

// // ===== Supabase ====

// // ===== NLP ====
// const tokenizer = new WordTokenizer();
// const STOP_WORDS = new Set([
//   'the','and','with','for','that','this','have','from','your','will','would',
//   'should','they','their','there','what','which','when','where','who','whom',
//   'these','those','are','was','were','been','being','has','had','having','do',
//   'does','did','doing','can','could','shall','must','might','may','let','of'
// ]);

// app.use(cors());
// app.use(express.json());

// // =====================================================
// // NORMALIZE + CLEAN TAGS
// // =====================================================
// function normalizeTags(tags) {
//   const unique = new Set();
//   const cleaned = [];

//   tags.forEach(tag => {
//     if (!tag) return;
//     const t = tag.toLowerCase().trim();
//     if (!unique.has(t)) {
//       unique.add(t);
//       cleaned.push(
//         t.split(" ")
//          .map(w => w.charAt(0).toUpperCase() + w.slice(1))
//          .join(" ")
//       );
//     }
//   });

//   return cleaned;
// }

// // =====================================================
// // TAG EXTRACTION ENDPOINT
// // =====================================================
// app.post('/api/generate-tags', async (req, res) => {
//   try {
//     const { text } = req.body;
//     if (!text || typeof text !== 'string') {
//       return res.status(400).json({ 
//         success: false, 
//         error: 'Invalid input: text is required' 
//       });
//     }

//     const tags = await extractTagsWithLLM(text);
//     res.json({ success: true, ...tags });
//   } catch (error) {
//     console.error('Tag generation error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: 'Failed to generate tags' 
//     });
//   }
// });

// async function extractTagsWithLLM(text) {
//   try {
//     const prompt = `Extract and classify the following information from the text into categories:

// Task:
// Extract and classify professional tags from the description.

// Infer roles from phrases like:
//   "working as an engineer", "ai engineer", "designer"
// - Infer skills from declared skills and technologies
// - Extract locations even if lowercase
// - Accept informal and comma-separated text
// - Do NOT require perfect grammar
// - Use full words (NO stemming)
// - Return ONLY valid JSON:

// {
//   "roles": [],
//   "skills": [],
//   "locations": []
// }

// Description:
// "${text}"
// Return a JSON object with arrays for roles, skills, and locations. Be inclusive and extract all relevant terms.`;

//     const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
//       method: "POST",
//       headers: {
//         "Authorization": `Bearer ${process.env.NVIDIA_API_KEY}`,
//         "Content-Type": "application/json"
//       },
//       body: JSON.stringify({
//         model: "meta/llama3-70b-instruct",
//         messages: [{ role: "user", content: prompt }],
//         temperature: 0.3, // Slightly higher temperature for more diverse outputs
//         response_format: { type: "json_object" }
//       })
//     });

//     if (!response.ok) {
//       const errorData = await response.json().catch(() => ({}));
//       throw new Error(errorData.error?.message || "LLM request failed");
//     }

//     const data = await response.json();
//     console.log('LLM Raw Response:', JSON.stringify(data, null, 2));

//     let tags;
//     try {
//       const content = data.choices?.[0]?.message?.content;
//       if (!content) throw new Error("Empty response from LLM");
      
//       // Clean up the response to handle any non-JSON content
//       const jsonMatch = content.match(/\{[\s\S]*\}/);
//       if (!jsonMatch) throw new Error("No JSON found in response");
      
//       tags = JSON.parse(jsonMatch[0]);
//     } catch (parseError) {
//       console.error('Failed to parse LLM response:', parseError);
//       console.error('Raw content:', data.choices?.[0]?.message?.content);
//       throw new Error("Invalid response format from AI service");
//     }

//     // Process and validate tags
//     const result = {
//       roles: [],
//       skills: [],
//       locations: []
//     };

//     // Process each category with minimal cleaning
//     ['roles', 'skills', 'locations'].forEach(category => {
//       // Handle both direct and nested tags structure
//       const source = tags[category] || (tags.tags && tags.tags[category]);
      
//       if (Array.isArray(source)) {
//         result[category] = source
//           .map(tag => {
//             // Basic cleaning only
//             return String(tag)
//               .trim()
//               .replace(/^[^\w\s-]+|[^\w\s-]+$/g, '') // Remove surrounding non-word characters (keeps spaces and hyphens)
//               .replace(/\s+/g, ' ') // Normalize spaces
//               .trim();
//           })
//           .filter(tag => tag.length > 0 && tag !== 'undefined');
//       }
//     });

//     console.log('Processed tags:', JSON.stringify(result, null, 2));
    
//     // If no tags were found in any category, try to extract simple terms
//     if (result.roles.length === 0 && result.skills.length === 0 && result.locations.length === 0) {
//       console.warn('No tags extracted from response, using fallback extraction');
//       // Simple fallback: split by common separators and clean up
//       const fallbackTerms = text
//         .split(/[,\n\/&+]+/)
//         .map(term => term.trim())
//         .filter(term => term.length > 2);
      
//       if (fallbackTerms.length > 0) {
//         result.skills = [...new Set([...result.skills, ...fallbackTerms])];
//       }
//     }

//     return result;

//   } catch (err) {
//     console.error("LLM extraction error:", err);
//     // Return empty arrays to prevent client-side errors
//     return { 
//       roles: [], 
//       skills: text.split(/[\s,]+/).filter(t => t.length > 3).slice(0, 3), // Basic fallback
//       locations: [] 
//     };
//   }
// }

// // =====================================================
// // API: Save Profile
// // =====================================================
// app.post('/api/save-profile', async (req, res) => {
//   try {
//     const { name, skills, location, description, tags } = req.body;
    
//     // Basic validation
//     if (!name || !skills || !location) {
//       return res.status(400).json({ 
//         success: false, 
//         error: 'Name, skills, and location are required'
//       });
//     }
    
//     // Process skills if it's a string
//     const skillsArray = Array.isArray(skills) ? skills : skills.split(',').map(s => s.trim());
    
//     // Process tags if provided
//     let tagsArray = [];
//     if (tags) {
//       tagsArray = Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim());
//     }
    
//     // Insert into database
//     const { data, error } = await supabase
//       .from('profiles')
//       .insert([{ 
//         name, 
//         skills: skillsArray,
//         location: location.toLowerCase(),
//         description,
//         tags: tagsArray,
//         created_at: new Date()
//       }])
//       .select();
      
//     if (error) {
//       console.error('Database error:', error);
//       return res.status(500).json({ 
//         success: false, 
//         error: 'Database error: ' + error.message 
//       });
//     }
    
//     res.json({ 
//       success: true, 
//       data: data[0]
//     });
    
//   } catch (error) {
//     console.error('Save profile error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: 'Server error: ' + error.message 
//     });
//   }
// });

// // =====================================================
// // API: Search Profiles (Enhanced)
// // =====================================================
// app.get('/api/search', async (req, res) => {
//   // Set cache control headers to prevent caching
//   res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
//   res.set('Pragma', 'no-cache');
//   res.set('Expires', '0');
//   res.set('Surrogate-Control', 'no-store');

//   try {
//     const { q, page = 1, limit = 20 } = req.query;
//     const offset = (page - 1) * limit;
    
//     if (!q || q.trim().length === 0) {
//       return res.json({ 
//         success: true, 
//         results: [],
//         total: 0,
//         page: 1,
//         totalPages: 0
//       });
//     }

//     // Clean and prepare search terms with better tokenization
//     const query = q.trim().toLowerCase();
    
//     // Split by spaces but keep quoted phrases together
//     const tokens = [];
//     let currentToken = '';
//     let inQuotes = false;
    
//     for (let i = 0; i < query.length; i++) {
//       const char = query[i];
      
//       if (char === '"') {
//         if (inQuotes && currentToken) {
//           tokens.push(currentToken);
//           currentToken = '';
//         }
//         inQuotes = !inQuotes;
//       } else if (char === ' ' && !inQuotes) {
//         if (currentToken) {
//           tokens.push(currentToken);
//           currentToken = '';
//         }
//       } else {
//         currentToken += char;
//       }
//     }
    
//     // Add the last token if exists
//     if (currentToken) {
//       tokens.push(currentToken);
//     }
    
//     // Filter out empty tokens and ensure minimum length
//     let searchTerms = tokens
//       .map(t => t.trim())
//       .filter(t => t.length >= 2);
    
//     // If no valid search terms, return empty results
//     if (searchTerms.length === 0) {
//       return res.json({ 
//         success: true, 
//         results: [],
//         total: 0,
//         page: 1,
//         totalPages: 0
//       });
//     }
    
//     // Create a set of unique search terms to avoid duplicates
//     searchTerms = [...new Set(searchTerms)];

//     // Base query
//     let queryBuilder = supabase
//       .from('profiles')
//       .select('*', { count: 'exact' });

//     // Build OR conditions for each search term with case-insensitive contains
//     for (const term of searchTerms) {
//       // For exact phrases in quotes
//       if (term.includes(' ')) {
//         queryBuilder = queryBuilder.or(
//           `description.ilike.%${term}%,` +  // Contains match in description
//           `location.ilike.%${term}%,` +    // Contains match in location
//           `skills.cs.{"${term}"},` +      // Contains in skills array
//           `tags.cs.{"${term}"}`           // Contains in tags array
//         );
//       } else {
//         // For single terms
//         queryBuilder = queryBuilder.or(
//           `name.ilike.%${term}%,` +        // Contains match in name
//           `description.ilike.%${term}%,` +  // Contains match in description
//           `location.ilike.%${term}%,` +    // Contains match in location
//           `skills.cs.{"${term}"},` +      // Contains in skills array
//           `tags.cs.{"${term}"}`           // Contains in tags array
//         );
//       }
//     }

//     // Execute the query with pagination
//     const { data, error, count } = await queryBuilder
//       .order('created_at', { ascending: false })
//       .range(offset, offset + limit - 1);

//     if (error) throw error;

//     const total = count || 0;
//     const totalPages = Math.ceil(total / limit);

//     // If no results, try a more flexible search with exact matches first
//     if (total === 0) {
//       // Try with exact matches in skills/tags first
//       const exactMatchQuery = supabase
//         .from('profiles')
//         .select('*', { count: 'exact' })
//         .or(
//           searchTerms.map(term => 
//             `or(eq(skills,['${term}']),eq(tags,['${term}']))`
//           ).join(',')
//         )
//         .order('created_at', { ascending: false });
        
//       const { data: exactMatches, error: exactError } = await exactMatchQuery;
      
//       if (!exactError && exactMatches && exactMatches.length > 0) {
//         return res.json({
//           success: true,
//           results: exactMatches.slice(0, limit),
//           total: exactMatches.length,
//           page: 1,
//           totalPages: Math.ceil(exactMatches.length / limit)
//         });
//       }
      
//       // If still no results, try a more flexible search with word boundaries
//       const { data: fallbackData, error: fallbackError } = await supabase
//         .rpc('search_profiles', {
//           search_term: searchTerms.join(' & '),  // Use AND operator for all terms
//           result_limit: limit,
//           result_offset: offset
//         });

//       if (!fallbackError && fallbackData && fallbackData.length > 0) {
//         return res.json({ 
//           success: true, 
//           results: fallbackData,
//           total: fallbackData.length,
//           page: parseInt(page),
//           totalPages: 1
//         });
//       }
//     }
    
//     res.json({ 
//       success: true, 
//       results: data || [],
//       total,
//       page: parseInt(page),
//       totalPages
//     });
    
//   } catch (error) {
//     console.error('Search error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: 'Search failed: ' + (error.message || 'Unknown error'),
//       details: process.env.NODE_ENV === 'development' ? error.stack : undefined
//     });
//   }
// });

// // ... (rest of the code remains the same)

// // =====================================================
// // START SERVER
// // Create database indexes if they don't exist
// async function ensureIndexes() {
//   try {
//     // Enable pg_trgm extension for better text search
//     await supabase.rpc('create_extension_if_not_exists', {
//       extension_name: 'pg_trgm'
//     });

//     // Create GIN indexes for faster text search
//     await supabase.rpc('create_index_if_not_exists', {
//       table_name: 'profiles',
//       index_name: 'idx_profiles_search',
//       columns: 'name, location, description',
//       index_type: 'GIN',
//       using: 'GIN',
//       opclass: 'gin_trgm_ops',
//       condition: ''
//     });

//     // Create GIN indexes for array columns
//     await supabase.rpc('create_index_if_not_exists', {
//       table_name: 'profiles',
//       index_name: 'idx_profiles_skills',
//       columns: 'skills',
//       index_type: 'GIN',
//       using: 'GIN',
//       opclass: 'gin__int_ops',
//       condition: ''
//     });

//     await supabase.rpc('create_index_if_not_exists', {
//       table_name: 'profiles',
//       index_name: 'idx_profiles_tags',
//       columns: 'tags',
//       index_type: 'GIN',
//       using: 'GIN',
//       opclass: 'gin__text_ops',
//       condition: ''
//     });

//     console.log('Database indexes verified/created');
//   } catch (error) {
//     console.error('Error ensuring database indexes:', error.message);
//   }
// }

// // Start the server
// const PORT = process.env.PORT || 3001;
// app.listen(PORT, async () => {
//   console.log(`Server running on port ${PORT}`);
  
//   // Ensure database indexes on startup
//   await ensureIndexes();
// });

// // Handle failed promises
// process.on("unhandledRejection", (err) => {
//   console.error("Unhandled Rejection:", err);
//   process.exit(1);
// });

// module.exports = app;


// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const path = require('path');
// const { createClient } = require('@supabase/supabase-js');
// const fetch = require('node-fetch');

// const app = express();
// const port = process.env.PORT || 3002;

// // Initialize Supabase client
// const supabase = createClient(
//   process.env.SUPABASE_URL,
//   process.env.SUPABASE_KEY,
//   {
//     auth: { persistSession: false },
//     global: {
//       fetch: (url, options = {}) => {
//         return fetch(url, {
//           ...options,
//           retry: 0,
//           timeout: 5000,
//           ...(options.headers || {})
//         });
//       }
//     }
//   }
// );

// // Middleware
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
// app.use(cors({
//   origin: '*',
//   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'Authorization']
// }));

// // Serve static files
// app.use(express.static(path.join(__dirname, '../client')));

// app.get('/', (req, res) => {
//   res.sendFile(path.join(__dirname, '../client/index.html'));
// });

// // =====================================================
// // IMPROVED TAG NORMALIZATION
// // =====================================================
// function normalizeTags(tags) {
//   const seen = new Set();
//   const cleaned = [];

//   tags.forEach(tag => {
//     if (!tag || typeof tag !== 'string') return;
    
//     // Clean and normalize
//     const normalized = tag
//       .trim()
//       .toLowerCase()
//       .replace(/[^\w\s-]/g, '') // Remove special chars except spaces and hyphens
//       .replace(/\s+/g, ' ') // Normalize spaces
//       .trim();
    
//     // Skip if empty, too short, or duplicate
//     if (!normalized || normalized.length < 2 || seen.has(normalized)) return;
    
//     seen.add(normalized);
    
//     // Title case for display
//     const display = normalized
//       .split(' ')
//       .map(w => w.charAt(0).toUpperCase() + w.slice(1))
//       .join(' ');
    
//     cleaned.push(display);
//   });

//   return cleaned;
// }

// // =====================================================
// // SYNONYM EXPANSION (for better search matching)
// // =====================================================
// const SYNONYMS = {
//   'js': ['javascript'],
//   'javascript': ['js', 'ecmascript'],
//   'react': ['reactjs', 'react.js'],
//   'reactjs': ['react'],
//   'node': ['nodejs', 'node.js'],
//   'nodejs': ['node'],
//   'python': ['py'],
//   'py': ['python'],
//   'ml': ['machine learning'],
//   'ai': ['artificial intelligence'],
//   'fullstack': ['full-stack', 'full stack'],
//   'frontend': ['front-end', 'front end'],
//   'backend': ['back-end', 'back end'],
//   'db': ['database'],
//   'sql': ['mysql', 'postgresql', 'database'],
//   'aws': ['amazon web services', 'cloud'],
//   'gcp': ['google cloud platform', 'cloud'],
//   'azure': ['microsoft azure', 'cloud']
// };

// function expandWithSynonyms(tag) {
//   const lower = tag.toLowerCase();
//   return SYNONYMS[lower] || [];
// }

// // =====================================================
// // IMPROVED TAG EXTRACTION WITH FALLBACK
// // =====================================================
// async function extractTagsWithLLM(text) {
//   try {
//     // Enhanced prompt with clear examples and constraints
//     const prompt = `You are a professional tag extraction AI. Extract tags from the job description below and categorize them.

// RULES:
// 1. Extract ALL mentioned skills, technologies, roles, and locations
// 2. Each tag must be 2-30 characters
// 3. Use full words (NO abbreviations unless in original text)
// 4. Keep original spelling (e.g., "landchain" even if it seems like a typo)
// 5. Separate compound terms (e.g., "java developer" → ["java", "developer"])
// 6. Return lowercase tags only

// EXAMPLES:
// Input: "I am a java developer, blockchain, python"
// Output: {"roles": ["developer"], "skills": ["java", "blockchain", "python"], "locations": []}

// Input: "React frontend engineer in bangalore with 3 years experience"
// Output: {"roles": ["frontend engineer", "engineer"], "skills": ["react"], "locations": ["bangalore"]}

// Input: "Senior ML engineer, tensorflow, pytorch, remote"
// Output: {"roles": ["ml engineer", "engineer"], "skills": ["tensorflow", "pytorch"], "locations": ["remote"]}

// NOW EXTRACT FROM THIS TEXT:
// "${text}"

// Return ONLY valid JSON with this exact structure:
// {"roles": [], "skills": [], "locations": []}`;

//     const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
//       method: "POST",
//       headers: {
//         "Authorization": `Bearer ${process.env.NVIDIA_API_KEY}`,
//         "Content-Type": "application/json"
//       },
//       body: JSON.stringify({
//         model: "meta/llama-3.1-70b-instruct",
//         messages: [{ role: "user", content: prompt }],
//         temperature: 0.1, // Lower temperature for deterministic output
//         max_tokens: 500,
//         response_format: { type: "json_object" }
//       })
//     });

//     if (!response.ok) {
//       throw new Error(`LLM request failed: ${response.status}`);
//     }

//     const data = await response.json();
//     const content = data.choices?.[0]?.message?.content;
    
//     if (!content) {
//       throw new Error("Empty response from LLM");
//     }

//     // Parse JSON from response
//     const jsonMatch = content.match(/\{[\s\S]*\}/);
//     if (!jsonMatch) {
//       throw new Error("No JSON found in response");
//     }
    
//     const parsed = JSON.parse(jsonMatch[0]);
    
//     // Validate and process tags
//     const result = {
//       roles: [],
//       skills: [],
//       locations: []
//     };

//     ['roles', 'skills', 'locations'].forEach(category => {
//       const source = parsed[category];
//       if (Array.isArray(source)) {
//         result[category] = source
//           .map(tag => String(tag).toLowerCase().trim())
//           .filter(tag => tag.length >= 2 && tag.length <= 30);
//       }
//     });

//     // Fallback: If LLM extracted less than 50% of obvious terms, use simple extraction
//     const inputTerms = text.toLowerCase()
//       .split(/[,\n\/&+]/)
//       .map(t => t.trim())
//       .filter(t => t.length >= 2);
    
//     const totalExtracted = result.roles.length + result.skills.length + result.locations.length;
    
//     if (totalExtracted < inputTerms.length * 0.5) {
//       console.warn('LLM under-extracted, using fallback');
      
//       // Simple fallback: treat all comma-separated terms as skills
//       const fallbackSkills = inputTerms
//         .filter(term => !result.skills.includes(term) && 
//                        !result.roles.includes(term) && 
//                        !result.locations.includes(term));
      
//       result.skills = [...new Set([...result.skills, ...fallbackSkills])];
//     }

//     // Normalize all tags
//     result.roles = normalizeTags(result.roles);
//     result.skills = normalizeTags(result.skills);
//     result.locations = normalizeTags(result.locations);

//     console.log('Extracted tags:', result);
//     return result;

//   } catch (err) {
//     console.error("LLM extraction error:", err);
    
//     // Full fallback: simple comma/newline split
//     const terms = text
//       .toLowerCase()
//       .split(/[,\n\/&+]/)
//       .map(t => t.trim())
//       .filter(t => t.length >= 2 && t.length <= 30);
    
//     return { 
//       roles: [], 
//       skills: normalizeTags(terms),
//       locations: [] 
//     };
//   }
// }

// // =====================================================
// // TAG EXTRACTION ENDPOINT
// // =====================================================
// app.post('/api/generate-tags', async (req, res) => {
//   try {
//     const { text } = req.body;
    
//     if (!text || typeof text !== 'string' || text.trim().length === 0) {
//       return res.status(400).json({ 
//         success: false, 
//         error: 'Text is required and cannot be empty' 
//       });
//     }

//     if (text.length > 5000) {
//       return res.status(400).json({ 
//         success: false, 
//         error: 'Text is too long (max 5000 characters)' 
//       });
//     }

//     const tags = await extractTagsWithLLM(text);
    
//     // Ensure we have at least some tags
//     const totalTags = tags.roles.length + tags.skills.length + tags.locations.length;
    
//     if (totalTags === 0) {
//       return res.status(400).json({ 
//         success: false, 
//         error: 'Could not extract any valid tags. Please provide a more detailed description.' 
//       });
//     }

//     res.json({ 
//       success: true, 
//       ...tags,
//       total: totalTags
//     });
    
//   } catch (error) {
//     console.error('Tag generation error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: 'Failed to generate tags: ' + error.message 
//     });
//   }
// });

// // =====================================================
// // SAVE PROFILE ENDPOINT
// // =====================================================
// app.post('/api/save-profile', async (req, res) => {
//   try {
//     const { name, skills, location, description, tags } = req.body;
    
//     if (!name || !skills || !location || !description) {
//       return res.status(400).json({ 
//         success: false, 
//         error: 'All fields are required' 
//       });
//     }
    
//     // Process arrays
//     const skillsArray = Array.isArray(skills) 
//       ? skills 
//       : skills.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    
//     const tagsArray = Array.isArray(tags) 
//       ? tags 
//       : tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
    
//     // Remove duplicates
//     const uniqueSkills = [...new Set(skillsArray)];
//     const uniqueTags = [...new Set(tagsArray)];
    
//     // Insert into database
//     const { data, error } = await supabase
//       .from('profiles')
//       .insert([{ 
//         name: name.trim(), 
//         skills: uniqueSkills,
//         location: location.trim().toLowerCase(),
//         description: description.trim(),
//         tags: uniqueTags,
//         created_at: new Date()
//       }])
//       .select();
      
//     if (error) {
//       console.error('Database error:', error);
//       return res.status(500).json({ 
//         success: false, 
//         error: 'Failed to save profile: ' + error.message 
//       });
//     }
    
//     res.json({ 
//       success: true, 
//       data: data[0]
//     });
    
//   } catch (error) {
//     console.error('Save profile error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: 'Server error: ' + error.message 
//     });
//   }
// });

// // =====================================================
// // IMPROVED SEARCH WITH FUZZY MATCHING
// // =====================================================
// app.get('/api/search', async (req, res) => {
//   res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
//   res.set('Pragma', 'no-cache');
//   res.set('Expires', '0');

//   try {
//     const { q, page = 1, limit = 30 } = req.query;
//     const offset = (page - 1) * limit;
    
//     if (!q || q.trim().length === 0) {
//       return res.json({ 
//         success: true, 
//         results: [],
//         total: 0
//       });
//     }

//     const query = q.trim().toLowerCase();
    
//     // Split search terms
//     const searchTerms = query
//       .split(/[\s,]+/)
//       .map(t => t.trim())
//       .filter(t => t.length >= 2);
    
//     if (searchTerms.length === 0) {
//       return res.json({ 
//         success: true, 
//         results: [],
//         total: 0
//       });
//     }

//     // Get all profiles (we'll score them in memory for better control)
//     const { data: profiles, error } = await supabase
//       .from('profiles')
//       .select('*')
//       .order('created_at', { ascending: false });

//     if (error) throw error;

//     // Score each profile
//     const scoredProfiles = profiles.map(profile => {
//       let score = 0;
//       const matchedTags = new Set();
      
//       const name = (profile.name || '').toLowerCase();
//       const location = (profile.location || '').toLowerCase();
//       const description = (profile.description || '').toLowerCase();
//       const skills = (profile.skills || []).map(s => s.toLowerCase());
//       const tags = (profile.tags || []).map(t => t.toLowerCase());
      
//       searchTerms.forEach(term => {
//         // Name match (highest priority)
//         if (name.includes(term)) {
//           score += 40;
//           matchedTags.add(name);
//         }
        
//         // Skills exact match
//         const matchedSkills = skills.filter(s => s === term || s.includes(term));
//         if (matchedSkills.length > 0) {
//           score += 30 * matchedSkills.length;
//           matchedSkills.forEach(s => matchedTags.add(s));
//         }
        
//         // Location match
//         if (location.includes(term)) {
//           score += 25;
//           matchedTags.add(location);
//         }
        
//         // Tags match
//         const matchedTagsList = tags.filter(t => t === term || t.includes(term));
//         if (matchedTagsList.length > 0) {
//           score += 20 * matchedTagsList.length;
//           matchedTagsList.forEach(t => matchedTags.add(t));
//         }
        
//         // Description match (lowest priority)
//         if (description.includes(term)) {
//           score += 10;
//         }
        
//         // Synonym boost
//         const synonyms = expandWithSynonyms(term);
//         synonyms.forEach(syn => {
//           if (skills.some(s => s.includes(syn))) score += 15;
//           if (tags.some(t => t.includes(syn))) score += 10;
//           if (description.includes(syn)) score += 5;
//         });
//       });
      
//       // Multi-term bonus
//       if (matchedTags.size > 1) {
//         score += (matchedTags.size - 1) * 10;
//       }
      
//       return {
//         ...profile,
//         matchScore: Math.min(100, score),
//         matchedTags: Array.from(matchedTags)
//       };
//     });

//     // Filter and sort
//     const results = scoredProfiles
//       .filter(p => p.matchScore > 0)
//       .sort((a, b) => b.matchScore - a.matchScore)
//       .slice(offset, offset + limit);

//     res.json({ 
//       success: true, 
//       results,
//       total: scoredProfiles.filter(p => p.matchScore > 0).length,
//       page: parseInt(page)
//     });
    
//   } catch (error) {
//     console.error('Search error:', error);
//     res.status(500).json({ 
//       success: false, 
//       error: 'Search failed: ' + error.message
//     });
//   }
// });

// // =====================================================
// // START SERVER
// // =====================================================
// const PORT = process.env.PORT || 3001;
// app.listen(PORT, () => {
//   console.log(`✅ Server running on port ${PORT}`);
// });

// process.on("unhandledRejection", (err) => {
//   console.error("Unhandled Rejection:", err);
//   process.exit(1);
// });

// module.exports = app;




/////////////////////
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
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
// CORS CONFIGURATION - UPDATE AFTER NETLIFY DEPLOYMENT
// =====================================================
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:8080',
  'https://your-site-name.netlify.app', // UPDATE THIS with your actual Netlify URL
  /\.netlify\.app$/ // Allow all Netlify preview URLs
];

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.some(allowed => {
      return typeof allowed === 'string' ? allowed === origin : allowed.test(origin);
    })) {
      callback(null, true);
    } else {
      console.log('Blocked by CORS:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files (for local testing)
app.use(express.static(path.join(__dirname, '../client')));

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
    
    // Clean and normalize
    const normalized = tag
      .trim()
      .toLowerCase()
      .replace(/[^\w\s-]/g, '') // Remove special chars except spaces and hyphens
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim();
    
    // Skip if empty, too short, or duplicate
    if (!normalized || normalized.length < 2 || seen.has(normalized)) return;
    
    seen.add(normalized);
    
    // Title case for display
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
    // Enhanced prompt with clear examples and constraints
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

    if (!response.ok) {
      throw new Error(`LLM request failed: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("Empty response from LLM");
    }

    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in response");
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    // Validate and process tags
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

    // Fallback: If LLM extracted less than 50% of obvious terms, use simple extraction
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

    // Normalize all tags
    result.roles = normalizeTags(result.roles);
    result.skills = normalizeTags(result.skills);
    result.locations = normalizeTags(result.locations);

    console.log('✅ Extracted tags:', result);
    return result;

  } catch (err) {
    console.error("❌ LLM extraction error:", err);
    
    // Full fallback: simple comma/newline split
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
    
    // Process arrays
    const skillsArray = Array.isArray(skills) 
      ? skills 
      : skills.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    
    const tagsArray = Array.isArray(tags) 
      ? tags 
      : tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
    
    // Remove duplicates
    const uniqueSkills = [...new Set(skillsArray)];
    const uniqueTags = [...new Set(tagsArray)];
    
    // Insert into database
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
    
    // Split search terms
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

    // Get all profiles
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Score each profile
    const scoredProfiles = profiles.map(profile => {
      let score = 0;
      const matchedTags = new Set();
      
      const name = (profile.name || '').toLowerCase();
      const location = (profile.location || '').toLowerCase();
      const description = (profile.description || '').toLowerCase();
      const skills = (profile.skills || []).map(s => s.toLowerCase());
      const tags = (profile.tags || []).map(t => t.toLowerCase());
      
      searchTerms.forEach(term => {
        // Name match (highest priority)
        if (name.includes(term)) {
          score += 40;
          matchedTags.add(name);
        }
        
        // Skills exact match
        const matchedSkills = skills.filter(s => s === term || s.includes(term));
        if (matchedSkills.length > 0) {
          score += 30 * matchedSkills.length;
          matchedSkills.forEach(s => matchedTags.add(s));
        }
        
        // Location match
        if (location.includes(term)) {
          score += 25;
          matchedTags.add(location);
        }
        
        // Tags match
        const matchedTagsList = tags.filter(t => t === term || t.includes(term));
        if (matchedTagsList.length > 0) {
          score += 20 * matchedTagsList.length;
          matchedTagsList.forEach(t => matchedTags.add(t));
        }
        
        // Description match
        if (description.includes(term)) {
          score += 10;
        }
        
        // Synonym boost
        const synonyms = expandWithSynonyms(term);
        synonyms.forEach(syn => {
          if (skills.some(s => s.includes(syn))) score += 15;
          if (tags.some(t => t.includes(syn))) score += 10;
          if (description.includes(syn)) score += 5;
        });
      });
      
      // Multi-term bonus
      if (matchedTags.size > 1) {
        score += (matchedTags.size - 1) * 10;
      }
      
      return {
        ...profile,
        matchScore: Math.min(100, score),
        matchedTags: Array.from(matchedTags)
      };
    });

    // Filter and sort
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

// Catch-all for frontend (local testing)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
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