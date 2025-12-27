// // Wrap everything in an IIFE to prevent global scope pollution
// (function() {
//   // Search state management
//   let searchController = null;
//   const SEARCH_DEBOUNCE = 200; // ms
// /*************************************************************
//  * MATCHMAKING APP ENGINE
//  * - Server-side Tag Extraction
//  * - Multi-keyword ranked search
//  * - Optional Vector Search via Supabase RPC (pgvector)
//  * - Weighted scoring with semantic + keyword signals
//  *************************************************************/

// /* ==================== CONFIGURATION ==================== */

// // Initialize Supabase client
// const supabase = window.supabase || supabase.createClient(
//     'https://wydxflkgghhtthjwvtwg.supabase.co',
//     'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind5ZHhmbGtnZ2hodHRoand2dHdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUzNDMwNDMsImV4cCI6MjA4MDkxOTA0M30.zNR-pdspSi0gzUeLi1D9TK-BrOKS4ancIK4fajUl34Q'
// );
// window.supabase = supabase; // Make it available globally if needed

// // Feature flags
// const USE_VECTOR_SEARCH = true;     // set false if you haven't created match_profiles yet
// const MAX_RESULTS = 30;

// /* ==================== DOM ELEMENTS ==================== */

// const profileForm = document.getElementById("profileForm");
// const searchBtn = document.getElementById("searchBtn");
// const searchQuery = document.getElementById("searchQuery");
// const searchResults = document.getElementById("searchResults");
// const extractTagsBtn = document.getElementById("extractTagsBtn");
// const tagsContainer = document.getElementById("tagsContainer");
// const generatedTagsSection = document.getElementById("generatedTags");

// let currentTags = [];

// /* ==================== INITIALIZE APP ==================== */

// document.addEventListener("DOMContentLoaded", () => {
//   console.log("🚀 Initializing app...");
//   setupEventListeners();
//   console.log("✅ App initialized");
// });

// /* ==================== EVENT LISTENERS ==================== */

// // Debounce function to limit how often a function is called
// function debounce(func, wait) {
//   let timeout;
//   return function executedFunction(...args) {
//     const later = () => {
//       clearTimeout(timeout);
//       func(...args);
//     };
//     clearTimeout(timeout);
//     timeout = setTimeout(later, wait);
//   };
// }

// function setupEventListeners() {
//   // Tag extraction
//   extractTagsBtn?.addEventListener("click", async () => {
//     const descEl = document.getElementById("description");
//     const description = descEl?.value.trim();
//     if (!description) {
//       showNotification("Please enter a description first", "error");
//       return;
//     }
//     await extractAndDisplayTags(description);
//   });

//   // Save profile
//   profileForm?.addEventListener("submit", saveProfile);

//   // Debounced search function
//   const debouncedSearch = debounce((signal) => handleSearch(signal), SEARCH_DEBOUNCE);
  
//   // Search on input (real-time)
//   searchQuery?.addEventListener('input', (e) => {
//     const query = e.target.value.trim();
    
//     // Cancel any in-flight requests
//     if (searchController) {
//       searchController.abort();
//     }
//     searchController = new AbortController();
    
//     if (query.length > 0) {
//       // Show immediate loading state
//       showLoadingState(query);
//       // Start debounced search with the controller's signal
//       debouncedSearch(searchController.signal);
//     } else {
//       if (searchResults) searchResults.innerHTML = '';
//     }
//   });

//   // Handle search button click
//   searchBtn?.addEventListener("click", () => {
//     const query = searchQuery?.value.trim();
//     if (query) {
//       if (searchController) {
//         searchController.abort();
//       }
//       searchController = new AbortController();
//       showLoadingState(query);
//       handleSearch(searchController.signal);
//     }
//   });
  
//   // Handle Enter key
//   searchQuery?.addEventListener("keypress", (e) => {
//     if (e.key === "Enter") {
//       const query = searchQuery?.value.trim();
//       if (query) {
//         if (searchController) {
//           searchController.abort();
//         }
//         searchController = new AbortController();
//         showLoadingState(query);
//         handleSearch(searchController.signal);
//       }
//     }
//   });
// }

// /* ============================================================
//    TAG EXTRACTION (AI ONLY — NO FALLBACK)
//    ============================================================ */

// async function generateTagsWithServer(description) {
//   try {
//     console.log('Sending request to server with description:', description);
//     const response = await fetch('/api/generate-tags', {
//       method: 'POST',
//       headers: {
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify({ text: description })
//     });

//     console.log('Received response status:', response.status);
    
//     // First, check if the response is JSON
//     const contentType = response.headers.get('content-type');
//     if (!contentType || !contentType.includes('application/json')) {
//       const text = await response.text();
//       console.error('Non-JSON response received:', text.substring(0, 200)); // Log first 200 chars
//       throw new Error('Server returned an invalid response. Please try again.');
//     }

//     const result = await response.json();
//     console.log('Parsed response:', result);

//     if (!response.ok) {
//       throw new Error(result.error || `Server error: ${response.status}`);
//     }

//     // Handle both response formats
//     const tags = {
//       roles: Array.isArray(result.roles) ? result.roles : [],
//       skills: Array.isArray(result.skills) ? result.skills : [],
//       locations: Array.isArray(result.locations) ? result.locations : []
//     };

//     console.log('Processed tags:', tags);
//     return tags;

//   } catch (error) {
//     console.error('Tag generation failed:', error);
//     // If we have a response with an error message, use that
//     if (error.response) {
//       const errorData = await error.response.json().catch(() => ({}));
//       error.message = errorData.error || error.message;
//     }
//     throw error;
//   }
// }

// async function extractAndDisplayTags(description) {
//   const button = extractTagsBtn;
//   const originalText = button?.textContent;

//   try {
//     if (button) {
//       button.disabled = true;
//       button.textContent = "🤖 Extracting tags...";
//       button.classList.add("opacity-75", "cursor-not-allowed");
//     }

//     console.log('Starting tag extraction...');
//     const { roles, skills, locations } = await generateTagsWithServer(description);
//     const allTags = [...roles, ...skills, ...locations];

//     console.log('All tags after combination:', allTags);

//     if (allTags.length === 0) {
//       console.log('No tags were generated');
//       throw new Error("We couldn't extract any professional terms. Please try with a more detailed description.");
//     }

//     currentTags = allTags;
//     displayGeneratedTags(allTags);
    
//     console.log('Displaying tags:', { roles, skills, locations });
//     showNotification(`✨ Extracted ${allTags.length} professional terms`, "success");

//   } catch (err) {
//     console.error("Tag extraction failed:", err);
//     showNotification(
//       err.message || "Failed to extract tags. Please try again with a different description.",
//       "error"
//     );
//   } finally {
//     if (button) {
//       button.disabled = false;
//       button.textContent = originalText;
//       button.classList.remove("opacity-75", "cursor-not-allowed");
//     }
//   }
// }

// /* ============================================================
//    DISPLAY TAGS
//    ============================================================ */

// function displayGeneratedTags(tags) {
//   if (!tagsContainer) {
//     console.error('tagsContainer not found');
//     return;
//   }

//   tagsContainer.innerHTML = "";

//   if (!Array.isArray(tags) || tags.length === 0) {
//     console.warn('No tags to display');
//     return;
//   }

//   tags.forEach((tag, index) => {
//     const div = document.createElement("div");
//     div.className = "inline-flex items-center bg-blue-100 text-blue-800 text-sm px-3 py-1 rounded-full mr-2 mb-2";
//     div.innerHTML = `
//       <span>${escapeHtml(tag)}</span>
//       <button
//         type="button"
//         onclick="removeTag(${index})"
//         class="ml-2 text-blue-600 hover:text-blue-800 font-bold"
//       >
//         ×
//       </button>
//     `;
//     tagsContainer.appendChild(div);
//   });

//   if (generatedTagsSection) {
//     generatedTagsSection.classList.remove("hidden");
//   }
// }

// /* ============================================================
//    REMOVE TAG
//    ============================================================ */

// window.removeTag = function(index) {
//   if (!Array.isArray(currentTags) || index < 0 || index >= currentTags.length) {
//     console.error('Invalid tag index or currentTags is not an array');
//     return;
//   }

//   currentTags.splice(index, 1);
//   displayGeneratedTags(currentTags);

//   if ((!currentTags || currentTags.length === 0) && generatedTagsSection) {
//     generatedTagsSection.classList.add("hidden");
//   }
// };

// /* ============================================================
//    SAVE PROFILE
//    ============================================================ */

// async function saveProfile(e) {
//   e.preventDefault();

//   const saveButton = profileForm?.querySelector('button[type="submit"]');
//   const originalText = saveButton?.textContent;

//   try {
//     if (saveButton) {
//       saveButton.disabled = true;
//       saveButton.textContent = "💾 Saving...";
//       saveButton.classList.add("opacity-75", "cursor-not-allowed");
//     }

//     const formData = new FormData(profileForm);
//     const name = (formData.get("name") || "").trim();
//     const skillsRaw = (formData.get("skills") || "").trim();
//     const location = (formData.get("location") || "").trim();
//     const description = (formData.get("description") || "").trim();

//     if (!name || !skillsRaw || !location || !description) {
//       throw new Error("Please fill in all fields");
//     }

//     if (!currentTags.length) {
//       throw new Error('Please extract tags first by clicking "Extract Tags"');
//     }

//     const skills = skillsRaw
//       .split(",")
//       .map(s => s.trim().toLowerCase())
//       .filter(Boolean);

//     const tags = currentTags
//       .map(t => t.toLowerCase())
//       .filter(Boolean)
//       .filter((t, i, arr) => arr.indexOf(t) === i);

//     // Send data to server
//     const response = await fetch('/api/save-profile', {
//       method: 'POST',
//       headers: {
//         'Content-Type': 'application/json',
//       },
//       body: JSON.stringify({
//         name,
//         skills,
//         location: location.toLowerCase(),
//         description,
//         tags
//       })
//     });

//     const result = await response.json();

//     if (!response.ok) {
//       throw new Error(result.error || 'Failed to save profile');
//     }

//     console.log("Profile saved:", result.data);
//     showNotification("✅ Profile saved successfully!", "success");

//     profileForm.reset();
//     currentTags = [];
//     tagsContainer.innerHTML = "";
//     if (generatedTagsSection) {
//       generatedTagsSection.classList.add("hidden");
//     }

//   } catch (err) {
//     console.error("Error saving profile:", err);
//     showNotification("Error: " + err.message, "error");
//   } finally {
//     if (saveButton) {
//       saveButton.disabled = false;
//       saveButton.textContent = originalText;
//       saveButton.classList.remove("opacity-75", "cursor-not-allowed");
//     }
//   }
// }

// // Close the IIFE
// })();

// /* ============================================================
//    MULTI-KEYWORD + VECTOR SEARCH
//    ============================================================ */

// // Parse "react developer chennai" → ["react","developer","chennai"]
// function parseSearchQuery(query) {
//   const raw = query.toLowerCase().trim();
//   const tokens = raw
//     .split(/\s+/)
//     .map(w => w.trim())
//     .filter(Boolean);
//   return { raw, tokens };
// }

// // Show loading state with a specific ID for updates
// function showLoadingState(query) {
//   if (!searchResults) return;
  
//   const loadingId = `loading-${Date.now()}`;
//   searchResults.innerHTML = `
//     <div id="${loadingId}" class="flex items-center justify-center py-4">
//       <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mr-2"></div>
//       <span class="text-blue-600">Searching for "${escapeHtml(query)}"...</span>
//     </div>
//   `;
//   return loadingId;
// }

// async function handleSearch(signal) {
//   const query = searchQuery?.value.trim();
//   if (!query) {
//     if (searchResults) {
//       searchResults.innerHTML = '<p class="text-gray-500">Please enter a search term</p>';
//     }
//     return;
//   }

//   // Show loading state
//   const loadingId = showLoadingState(query);
  
//   // Update search button state
//   const searchBtn = document.getElementById('searchBtn');
//   const originalBtnContent = searchBtn?.innerHTML;
//   if (searchBtn) {
//     searchBtn.disabled = true;
//     searchBtn.innerHTML = '<span class="animate-spin">⏳</span>';
//   }

//   try {
//     // Use the backend API for searching with signal for cancellation
//     const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
//       signal,
//       headers: {
//         'Cache-Control': 'no-cache',
//         'Pragma': 'no-cache'
//       }
//     });
    
//     if (!response.ok) {
//       const errorData = await response.json().catch(() => ({}));
//       throw new Error(errorData.error || 'Failed to perform search');
//     }
    
//     const data = await response.json();
    
//     // Only update if this is still the current query
//     if (searchQuery?.value.trim() === query && searchResults) {
//       if (data.results && data.results.length > 0) {
//         displaySearchResults(data.results, query);
//       } else {
//         searchResults.innerHTML = `
//           <div class="text-center py-8">
//             <p class="text-gray-500">No results found for "${escapeHtml(query)}"</p>
//             <p class="text-sm text-gray-400 mt-2">Try different keywords or check your spelling</p>
//           </div>
//         `;
//       }
//     }
//   } catch (error) {
//     // Ignore aborted requests
//     if (error.name === 'AbortError') {
//       return;
//     }
    
//     console.error("Search error:", error);
//     if (searchResults) {
//       const loadingEl = document.getElementById(loadingId);
//       if (loadingEl) {
//         loadingEl.innerHTML = `
//           <div class="text-red-500">
//             <p>Search failed: ${escapeHtml(error.message || 'Unknown error')}</p>
//             <p class="text-sm text-gray-500 mt-1">Please try again in a moment</p>
//           </div>
//         `;
//       }
//     }
//   } finally {
//     // Restore search button state
//     if (searchBtn) {
//       searchBtn.disabled = false;
//       searchBtn.innerHTML = originalBtnContent || '🔍';
//     }
//   }
// }

// /* ---------- Vector Search via Supabase RPC (optional) ---------- */
// /*
//   You need a Postgres function something like:

//   create or replace function match_profiles(
//     query_text text,
//     match_threshold float,
//     match_count int
//   )
//   returns table(
//     id uuid,
//     name text,
//     skills text[],
//     location text,
//     description text,
//     tags text[],
//     created_at timestamptz,
//     similarity float
//   )
//   language sql as $$
//     -- use pgvector + embeddings to compute similarity and return top matches
//   $$;

// */

// async function vectorSearchProfiles(rawQuery, tokens) {
//   try {
//     const { data, error } = await supabase.rpc("match_profiles", {
//       query_text: rawQuery,
//       match_threshold: 0.2,
//       match_count: MAX_RESULTS
//     });

//     if (error) {
//       console.warn("Vector search RPC error:", error);
//       return [];
//     }

//     if (!data || !data.length) return [];

//     // data should contain a "similarity" field from pgvector
//     return data.map(profile => {
//       const { weightedScore, matchedTags } = scoreProfile(profile, tokens, profile.similarity);
//       return { ...profile, matchScore: weightedScore, matchedTags };
//     }).filter(p => p.matchScore > 0)
//       .sort((a, b) => b.matchScore - a.matchScore);
//   } catch (err) {
//     console.warn("Vector search failed:", err);
//     return [];
//   }
// }

// /* ---------- Keyword-only search (no embeddings) ---------- */

// async function keywordSearchProfiles(tokens) {
//   const { data: profiles, error } = await supabase
//     .from("profiles")
//     .select("*")
//     .order("created_at", { ascending: false });

//   if (error) {
//     console.error("Supabase select error:", error);
//     throw error;
//   }

//   return profiles
//     .map(profile => {
//       const { weightedScore, matchedTags } = scoreProfile(profile, tokens, null);
//       return { ...profile, matchScore: weightedScore, matchedTags };
//     })
//     .filter(p => p.matchScore > 0)
//     .sort((a, b) => b.matchScore - a.matchScore)
//     .slice(0, MAX_RESULTS);
// }

// /* ---------- Weighted scoring (semantic + keyword) ---------- */

// function scoreProfile(profile, tokens, similarity) {
//   let score = 0;
//   const matchedTags = new Set();

//   // Normalize all data
//   const tags = (profile.tags || []).map(t => (t || "").toLowerCase().trim()).filter(Boolean);
//   const skills = (profile.skills || []).map(s => (s || "").toLowerCase().trim()).filter(Boolean);
//   const name = (profile.name || "").toLowerCase().trim();
//   const location = (profile.location || "").toLowerCase().trim();
//   const desc = (profile.description || "").toLowerCase().trim();

//   // 1) Semantic similarity weight (0–1 → 0–40)
//   if (typeof similarity === "number") {
//     score += similarity * 40;
//   }

//   // 2) For each token, add keyword-based scores
//   for (const term of tokens) {
//     const lowerTerm = term.toLowerCase().trim();
//     if (!lowerTerm) continue;

//     let termMatched = false;

//     // 1. Name matches (highest priority - 40 points)
//     if (name.includes(lowerTerm)) {
//       score += 40;
//       termMatched = true;
//     }

//     // 2. Skills matches (high priority - 30 points)
//     const matchedSkills = skills.filter(s => s.includes(lowerTerm));
//     if (matchedSkills.length > 0) {
//       score += 30;
//       termMatched = true;
//       // Add all matched skills to matchedTags
//       matchedSkills.forEach(skill => matchedTags.add(skill));
//     }

//     // 3. Location matches (medium priority - 20 points)
//     if (location.includes(lowerTerm)) {
//       score += 20;
//       termMatched = true;
//       // Add location to matchedTags if it's in the tags array
//       if (tags.includes(location)) {
//         matchedTags.add(location);
//       }
//     }

//     // 4. Tag matches (low priority - 15 points for exact, 10 for partial)
//     for (const tag of tags) {
//       if (tag === lowerTerm) {
//         score += 15;
//         matchedTags.add(tag);
//         termMatched = true;
//       } else if (tag.includes(lowerTerm)) {
//         score += 10;
//         matchedTags.add(tag);
//         termMatched = true;
//       }
//     }

//     // 5. Description matches (lowest priority - 5 points)
//     if (desc.includes(lowerTerm)) {
//       score += 5;
//       termMatched = true;
//     }

//     // If term didn't match anything, don't give it any points
//     if (!termMatched) {
//       score = Math.max(0, score - 5); // Small penalty for no match
//     }
//   }

//   // Bonus for multiple matched tags (5 points per additional tag after first)
//   const tagBonus = Math.max(0, matchedTags.size - 1) * 5;
//   score += tagBonus;

//   // Ensure score doesn't exceed 100%
//   const finalScore = Math.min(100, Math.max(0, score));

//   // Convert Set to array and filter out any empty strings
//   const matchedTagsArray = Array.from(matchedTags).filter(tag => tag && tag.trim() !== '');

//   return { 
//     weightedScore: finalScore, 
//     matchedTags: matchedTagsArray 
//   };
// }

// /* ==================== DISPLAY SEARCH RESULTS ==================== */

// function displaySearchResults(profiles, searchTerm) {
//   if (!searchResults) return;

//   if (!profiles.length) {
//     searchResults.innerHTML = `
//       <div class="text-center py-8">
//         <p class="text-gray-500 text-lg">No profiles found for "${escapeHtml(searchTerm)}"</p>
//         <p class="text-gray-400 text-sm mt-2">Try different skills, roles, or locations</p>
//       </div>
//     `;
//     return;
//   }

//   searchResults.innerHTML = `
//     <div class="mb-4">
//       <p class="text-sm text-gray-600 font-semibold">
//         Found ${profiles.length} matching profile${profiles.length !== 1 ? 's' : ''}
//       </p>
//     </div>
//     <div class="space-y-4">
//       ${profiles.map(profile => `
//         <div class="bg-white p-6 rounded-lg shadow-md border-2 border-gray-200 hover:border-blue-300 hover:shadow-lg transition-all">
//           <div class="flex justify-between items-start mb-3">
//             <div>
//               <h3 class="text-xl font-bold text-gray-900">${escapeHtml(profile.name)}</h3>
//               <p class="text-sm text-gray-500">${escapeHtml(profile.location)}</p>
//             </div>
//             ${typeof profile.matchScore !== 'undefined' ? `
//               <div class="bg-blue-100 text-blue-800 text-sm font-semibold px-3 py-1 rounded-full">
//                 Match: ${Math.round(profile.matchScore)}%
//               </div>
//             ` : ''}
//           </div>

//           ${Array.isArray(profile.skills) ? `
//             <p class="text-blue-600 font-medium mb-2">
//               💼 ${escapeHtml(profile.skills.join(", "))}
//             </p>
//           ` : ""}

//           <p class="text-gray-700 mb-3">${escapeHtml(profile.description)}</p>

//           ${profile.tags?.length ? `
//             <div class="mt-3">
//               <p class="text-xs text-gray-500 font-semibold mb-2">
//                 🏷️ Tags (${profile.matchedTags?.length || 0} matched):
//               </p>
//               <div class="flex flex-wrap gap-2">
//                 ${profile.tags.map(tag => {
//                   const isMatched = profile.matchedTags?.includes(tag.toLowerCase());
//                   return `
//                     <span class="${isMatched
//                       ? "bg-blue-600 text-white font-bold shadow-md"
//                       : "bg-gray-100 text-gray-700"
//                     } text-xs px-3 py-1 rounded-full">
//                       ${escapeHtml(tag)}${isMatched ? " ✓" : ""}
//                     </span>
//                   `;
//                 }).join("")}
//               </div>
//             </div>
//           ` : ""}
//         </div>
//       `).join("")}
//     </div>
//   `;
// }

// /* ==================== UTILITIES ==================== */

// function showNotification(message, type = "info") {
//   const existing = document.querySelector(".notification");
//   if (existing) existing.remove();

//   const div = document.createElement("div");
//   div.className = `notification fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${
//     type === "success" ? "bg-green-500" :
//     type === "error" ? "bg-red-500" :
//     "bg-blue-500"
//   } text-white font-semibold`;

//   div.textContent = message;
//   document.body.appendChild(div);
//   setTimeout(() => div.remove(), 4000);
// }

// function escapeHtml(text) {
//   const div = document.createElement("div");
//   div.textContent = text || "";
//   return div.innerHTML;
// }

// console.log("✅ app.js loaded");


// // Wrap everything in an IIFE to prevent global scope pollution
// (function() {
//   // Search state management
//   let searchController = null;
//   const SEARCH_DEBOUNCE = 300; // ms

//   /* ==================== CONFIGURATION ==================== */
  
//   // Initialize Supabase client
//   const supabase = window.supabase || supabase.createClient(
//     'https://wydxflkgghhtthjwvtwg.supabase.co',
//     'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind5ZHhmbGtnZ2hodHRoand2dHdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUzNDMwNDMsImV4cCI6MjA4MDkxOTA0M30.zNR-pdspSi0gzUeLi1D9TK-BrOKS4ancIK4fajUl34Q'
//   );
//   window.supabase = supabase;

//   /* ==================== DOM ELEMENTS ==================== */
  
//   const profileForm = document.getElementById("profileForm");
//   const searchBtn = document.getElementById("searchBtn");
//   const searchQuery = document.getElementById("searchQuery");
//   const searchResults = document.getElementById("searchResults");
//   const extractTagsBtn = document.getElementById("extractTagsBtn");
//   const tagsContainer = document.getElementById("tagsContainer");
//   const generatedTagsSection = document.getElementById("generatedTags");

//   let currentTags = [];

//   /* ==================== INITIALIZE APP ==================== */
  
//   document.addEventListener("DOMContentLoaded", () => {
//     console.log("🚀 Initializing app...");
//     setupEventListeners();
//     console.log("✅ App initialized");
//   });

//   /* ==================== EVENT LISTENERS ==================== */
  
//   function debounce(func, wait) {
//     let timeout;
//     return function executedFunction(...args) {
//       const later = () => {
//         clearTimeout(timeout);
//         func(...args);
//       };
//       clearTimeout(timeout);
//       timeout = setTimeout(later, wait);
//     };
//   }

//   function setupEventListeners() {
//     // Tag extraction
//     extractTagsBtn?.addEventListener("click", async () => {
//       const descEl = document.getElementById("description");
//       const description = descEl?.value.trim();
//       if (!description) {
//         showNotification("⚠️ Please enter a description first", "error");
//         return;
//       }
      
//       if (description.length < 10) {
//         showNotification("⚠️ Description is too short. Please add more details.", "error");
//         return;
//       }
      
//       await extractAndDisplayTags(description);
//     });

//     // Save profile
//     profileForm?.addEventListener("submit", saveProfile);

//     // Debounced search
//     const debouncedSearch = debounce((signal) => handleSearch(signal), SEARCH_DEBOUNCE);
    
//     // Real-time search on input
//     searchQuery?.addEventListener('input', (e) => {
//       const query = e.target.value.trim();
      
//       if (searchController) {
//         searchController.abort();
//       }
//       searchController = new AbortController();
      
//       if (query.length > 0) {
//         showLoadingState(query);
//         debouncedSearch(searchController.signal);
//       } else {
//         if (searchResults) searchResults.innerHTML = '';
//       }
//     });

//     // Search button click
//     searchBtn?.addEventListener("click", () => {
//       const query = searchQuery?.value.trim();
//       if (query) {
//         if (searchController) {
//           searchController.abort();
//         }
//         searchController = new AbortController();
//         showLoadingState(query);
//         handleSearch(searchController.signal);
//       }
//     });
    
//     // Enter key
//     searchQuery?.addEventListener("keypress", (e) => {
//       if (e.key === "Enter") {
//         const query = searchQuery?.value.trim();
//         if (query) {
//           if (searchController) {
//             searchController.abort();
//           }
//           searchController = new AbortController();
//           showLoadingState(query);
//           handleSearch(searchController.signal);
//         }
//       }
//     });
//   }

//   /* ============================================================
//      IMPROVED TAG EXTRACTION
//      ============================================================ */

//   async function extractAndDisplayTags(description) {
//     const button = extractTagsBtn;
//     const originalText = button?.textContent;

//     try {
//       if (button) {
//         button.disabled = true;
//         button.textContent = "🤖 Extracting tags...";
//         button.classList.add("opacity-75", "cursor-not-allowed");
//       }

//       console.log('🔍 Starting tag extraction...');
//       console.log('📝 Description length:', description.length);
      
//       const response = await fetch('/api/generate-tags', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ text: description })
//       });

//       console.log('📡 Response status:', response.status);
      
//       const contentType = response.headers.get('content-type');
//       if (!contentType || !contentType.includes('application/json')) {
//         const text = await response.text();
//         console.error('❌ Non-JSON response:', text.substring(0, 200));
//         throw new Error('Server returned an invalid response');
//       }

//       const result = await response.json();
//       console.log('✅ Server response:', result);

//       if (!response.ok) {
//         throw new Error(result.error || `Server error: ${response.status}`);
//       }

//       // Extract tags from categorized response
//       const roles = Array.isArray(result.roles) ? result.roles : [];
//       const skills = Array.isArray(result.skills) ? result.skills : [];
//       const locations = Array.isArray(result.locations) ? result.locations : [];
      
//       // Combine all tags with category prefixes for better UX
//       const allTags = [
//         ...roles.map(r => ({ text: r, category: 'role' })),
//         ...skills.map(s => ({ text: s, category: 'skill' })),
//         ...locations.map(l => ({ text: l, category: 'location' }))
//       ];

//       console.log('🏷️ Total extracted tags:', allTags.length);
//       console.log('   Roles:', roles.length, 'Skills:', skills.length, 'Locations:', locations.length);

//       if (allTags.length === 0) {
//         throw new Error("No tags could be extracted. Please try with a more detailed description.");
//       }

//       currentTags = allTags;
//       displayGeneratedTags(allTags);
      
//       showNotification(`✨ Extracted ${allTags.length} tags (${roles.length} roles, ${skills.length} skills, ${locations.length} locations)`, "success");

//     } catch (err) {
//       console.error("❌ Tag extraction failed:", err);
//       showNotification(err.message || "Failed to extract tags. Please try again.", "error");
//     } finally {
//       if (button) {
//         button.disabled = false;
//         button.textContent = originalText;
//         button.classList.remove("opacity-75", "cursor-not-allowed");
//       }
//     }
//   }

//   /* ============================================================
//      DISPLAY TAGS WITH CATEGORIES
//      ============================================================ */

//   function displayGeneratedTags(tags) {
//     if (!tagsContainer) {
//       console.error('❌ tagsContainer not found');
//       return;
//     }

//     tagsContainer.innerHTML = "";

//     if (!Array.isArray(tags) || tags.length === 0) {
//       console.warn('⚠️ No tags to display');
//       return;
//     }

//     // Category colors
//     const categoryColors = {
//       role: 'bg-purple-100 text-purple-800 border-purple-300',
//       skill: 'bg-blue-100 text-blue-800 border-blue-300',
//       location: 'bg-green-100 text-green-800 border-green-300'
//     };

//     const categoryIcons = {
//       role: '👤',
//       skill: '💼',
//       location: '📍'
//     };

//     tags.forEach((tag, index) => {
//       const tagText = typeof tag === 'string' ? tag : tag.text;
//       const category = typeof tag === 'object' ? tag.category : 'skill';
//       const colorClass = categoryColors[category] || categoryColors.skill;
//       const icon = categoryIcons[category] || categoryIcons.skill;

//       const div = document.createElement("div");
//       div.className = `inline-flex items-center ${colorClass} text-sm px-3 py-1.5 rounded-full mr-2 mb-2 border-2 transition-all hover:shadow-md`;
//       div.innerHTML = `
//         <span class="mr-1">${icon}</span>
//         <span class="font-medium">${escapeHtml(tagText)}</span>
//         <button
//           type="button"
//           onclick="window.removeTag(${index})"
//           class="ml-2 text-current hover:text-red-600 font-bold text-lg leading-none"
//           title="Remove tag"
//         >
//           ×
//         </button>
//       `;
//       tagsContainer.appendChild(div);
//     });

//     if (generatedTagsSection) {
//       generatedTagsSection.classList.remove("hidden");
//     }
//   }

//   /* ============================================================
//      REMOVE TAG
//      ============================================================ */

//   window.removeTag = function(index) {
//     if (!Array.isArray(currentTags) || index < 0 || index >= currentTags.length) {
//       console.error('❌ Invalid tag index');
//       return;
//     }

//     const removedTag = currentTags[index];
//     const tagText = typeof removedTag === 'string' ? removedTag : removedTag.text;
    
//     currentTags.splice(index, 1);
//     displayGeneratedTags(currentTags);

//     showNotification(`🗑️ Removed "${tagText}"`, "info");

//     if (currentTags.length === 0 && generatedTagsSection) {
//       generatedTagsSection.classList.add("hidden");
//     }
//   };

//   /* ============================================================
//      SAVE PROFILE
//      ============================================================ */

//   async function saveProfile(e) {
//     e.preventDefault();

//     const saveButton = profileForm?.querySelector('button[type="submit"]');
//     const originalText = saveButton?.textContent;

//     try {
//       if (saveButton) {
//         saveButton.disabled = true;
//         saveButton.textContent = "💾 Saving...";
//         saveButton.classList.add("opacity-75", "cursor-not-allowed");
//       }

//       const formData = new FormData(profileForm);
//       const name = (formData.get("name") || "").trim();
//       const skillsRaw = (formData.get("skills") || "").trim();
//       const location = (formData.get("location") || "").trim();
//       const description = (formData.get("description") || "").trim();

//       // Validation
//       if (!name || !skillsRaw || !location || !description) {
//         throw new Error("⚠️ Please fill in all fields");
//       }

//       if (!currentTags.length) {
//         throw new Error('⚠️ Please extract tags first by clicking "Extract Tags"');
//       }

//       // Process skills
//       const skills = skillsRaw
//         .split(",")
//         .map(s => s.trim().toLowerCase())
//         .filter(Boolean)
//         .filter((s, i, arr) => arr.indexOf(s) === i); // Deduplicate

//       // Extract tag text only
//       const tags = currentTags
//         .map(t => typeof t === 'string' ? t : t.text)
//         .map(t => t.toLowerCase())
//         .filter(Boolean)
//         .filter((t, i, arr) => arr.indexOf(t) === i); // Deduplicate

//       console.log('💾 Saving profile:', { name, skills: skills.length, location, tags: tags.length });

//       // Send to server
//       const response = await fetch('/api/save-profile', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           name,
//           skills,
//           location: location.toLowerCase(),
//           description,
//           tags
//         })
//       });

//       const result = await response.json();

//       if (!response.ok) {
//         throw new Error(result.error || 'Failed to save profile');
//       }

//       console.log("✅ Profile saved:", result.data);
//       showNotification("✅ Profile saved successfully!", "success");

//       // Reset form
//       profileForm.reset();
//       currentTags = [];
//       tagsContainer.innerHTML = "";
//       if (generatedTagsSection) {
//         generatedTagsSection.classList.add("hidden");
//       }

//     } catch (err) {
//       console.error("❌ Save error:", err);
//       showNotification(err.message || "Failed to save profile", "error");
//     } finally {
//       if (saveButton) {
//         saveButton.disabled = false;
//         saveButton.textContent = originalText;
//         saveButton.classList.remove("opacity-75", "cursor-not-allowed");
//       }
//     }
//   }

//   /* ============================================================
//      IMPROVED SEARCH
//      ============================================================ */

//   function showLoadingState(query) {
//     if (!searchResults) return;
    
//     searchResults.innerHTML = `
//       <div class="flex items-center justify-center py-8">
//         <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mr-3"></div>
//         <span class="text-blue-600 font-medium">Searching for "${escapeHtml(query)}"...</span>
//       </div>
//     `;
//   }

//   async function handleSearch(signal) {
//     const query = searchQuery?.value.trim();
//     if (!query) {
//       if (searchResults) {
//         searchResults.innerHTML = '<p class="text-gray-500 text-center py-8">Enter a search term to find profiles</p>';
//       }
//       return;
//     }

//     showLoadingState(query);
    
//     const searchBtn = document.getElementById('searchBtn');
//     const originalBtnContent = searchBtn?.innerHTML;
//     if (searchBtn) {
//       searchBtn.disabled = true;
//       searchBtn.innerHTML = '<span class="animate-spin">⏳</span>';
//     }

//     try {
//       const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
//         signal,
//         headers: {
//           'Cache-Control': 'no-cache',
//           'Pragma': 'no-cache'
//         }
//       });
      
//       if (!response.ok) {
//         const errorData = await response.json().catch(() => ({}));
//         throw new Error(errorData.error || 'Search failed');
//       }
      
//       const data = await response.json();
      
//       // Only update if still current query
//       if (searchQuery?.value.trim() === query && searchResults) {
//         if (data.results && data.results.length > 0) {
//           displaySearchResults(data.results, query);
//         } else {
//           searchResults.innerHTML = `
//             <div class="text-center py-12">
//               <div class="text-6xl mb-4">🔍</div>
//               <p class="text-gray-600 text-lg mb-2">No profiles found for "${escapeHtml(query)}"</p>
//               <p class="text-sm text-gray-400">Try different keywords like skills, roles, or locations</p>
//             </div>
//           `;
//         }
//       }
//     } catch (error) {
//       if (error.name === 'AbortError') return;
      
//       console.error("❌ Search error:", error);
//       if (searchResults) {
//         searchResults.innerHTML = `
//           <div class="text-center py-8">
//             <div class="text-red-500 mb-2">
//               <p class="font-semibold">Search failed</p>
//               <p class="text-sm">${escapeHtml(error.message || 'Unknown error')}</p>
//             </div>
//             <button 
//               onclick="location.reload()" 
//               class="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
//             >
//               Retry
//             </button>
//           </div>
//         `;
//       }
//     } finally {
//       if (searchBtn) {
//         searchBtn.disabled = false;
//         searchBtn.innerHTML = originalBtnContent || '🔍';
//       }
//     }
//   }

//   /* ============================================================
//      DISPLAY SEARCH RESULTS
//      ============================================================ */

//   function displaySearchResults(profiles, searchTerm) {
//     if (!searchResults) return;

//     if (!profiles.length) {
//       searchResults.innerHTML = `
//         <div class="text-center py-12">
//           <div class="text-6xl mb-4">😕</div>
//           <p class="text-gray-500 text-lg">No profiles found for "${escapeHtml(searchTerm)}"</p>
//           <p class="text-gray-400 text-sm mt-2">Try different skills, roles, or locations</p>
//         </div>
//       `;
//       return;
//     }

//     searchResults.innerHTML = `
//       <div class="mb-6 flex justify-between items-center">
//         <p class="text-sm text-gray-600 font-semibold">
//           Found ${profiles.length} matching profile${profiles.length !== 1 ? 's' : ''}
//         </p>
//         <p class="text-xs text-gray-500">
//           Sorted by relevance
//         </p>
//       </div>
//       <div class="space-y-4">
//         ${profiles.map(profile => {
//           const matchScore = typeof profile.matchScore !== 'undefined' ? Math.round(profile.matchScore) : 0;
//           const scoreColor = matchScore >= 70 ? 'bg-green-100 text-green-800' : 
//                            matchScore >= 40 ? 'bg-blue-100 text-blue-800' : 
//                            'bg-gray-100 text-gray-800';
          
//           return `
//             <div class="bg-white p-6 rounded-lg shadow-md border-2 border-gray-200 hover:border-blue-400 hover:shadow-xl transition-all duration-200">
//               <div class="flex justify-between items-start mb-4">
//                 <div class="flex-1">
//                   <h3 class="text-xl font-bold text-gray-900 mb-1">${escapeHtml(profile.name)}</h3>
//                   <p class="text-sm text-gray-500 flex items-center">
//                     <span class="mr-1">📍</span>
//                     ${escapeHtml(profile.location)}
//                   </p>
//                 </div>
//                 ${matchScore > 0 ? `
//                   <div class="${scoreColor} text-sm font-bold px-4 py-2 rounded-full border-2">
//                     ${matchScore}% Match
//                   </div>
//                 ` : ''}
//               </div>

//               ${Array.isArray(profile.skills) && profile.skills.length > 0 ? `
//                 <div class="mb-3">
//                   <p class="text-blue-600 font-semibold flex items-center">
//                     <span class="mr-2">💼</span>
//                     ${escapeHtml(profile.skills.join(" • "))}
//                   </p>
//                 </div>
//               ` : ""}

//               <p class="text-gray-700 mb-4 leading-relaxed">${escapeHtml(profile.description)}</p>

//               ${profile.tags?.length ? `
//                 <div class="mt-4 pt-4 border-t border-gray-200">
//                   <p class="text-xs text-gray-500 font-semibold mb-2 flex items-center">
//                     <span class="mr-1">🏷️</span>
//                     Tags 
//                     ${profile.matchedTags?.length ? `(${profile.matchedTags.length} matched)` : ''}
//                   </p>
//                   <div class="flex flex-wrap gap-2">
//                     ${profile.tags.map(tag => {
//                       const isMatched = profile.matchedTags?.some(mt => 
//                         mt.toLowerCase() === tag.toLowerCase()
//                       );
//                       return `
//                         <span class="${isMatched
//                           ? "bg-blue-600 text-white font-bold shadow-md scale-105"
//                           : "bg-gray-100 text-gray-700"
//                         } text-xs px-3 py-1.5 rounded-full transition-all">
//                           ${escapeHtml(tag)}${isMatched ? " ✓" : ""}
//                         </span>
//                       `;
//                     }).join("")}
//                   </div>
//                 </div>
//               ` : ""}
//             </div>
//           `;
//         }).join("")}
//       </div>
//     `;
//   }

//   /* ============================================================
//      UTILITIES
//      ============================================================ */

//   function showNotification(message, type = "info") {
//     const existing = document.querySelector(".notification");
//     if (existing) existing.remove();

//     const colors = {
//       success: "bg-green-500",
//       error: "bg-red-500",
//       info: "bg-blue-500",
//       warning: "bg-yellow-500"
//     };

//     const div = document.createElement("div");
//     div.className = `notification fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${colors[type] || colors.info} text-white font-semibold animate-slide-in`;

//     div.textContent = message;
//     document.body.appendChild(div);
    
//     setTimeout(() => {
//       div.classList.add('animate-slide-out');
//       setTimeout(() => div.remove(), 300);
//     }, 4000);
//   }

//   function escapeHtml(text) {
//     const div = document.createElement("div");
//     div.textContent = text || "";
//     return div.innerHTML;
//   }

//   console.log("✅ app.js loaded successfully");

// })();


/////////////////////////////////
// =====================================================
// CONFIGURATION - UPDATE AFTER DEPLOYING TO RENDER
// =====================================================
const API_BASE_URL = window.location.hostname === 'localhost' 
  ? 'http://localhost:3002' 
  : 'https://your-backend-url.onrender.com'; // ← REPLACE with your Render URL after deployment

// Initialize Supabase (optional - mainly using backend API)
const supabaseUrl = 'https://wydxflkgghhtthjwvtwg.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind5ZHhmbGtnZ2hodHRoand2dHdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUzNDMwNDMsImV4cCI6MjA4MDkxOTA0M30.zNR-pdspSi0gzUeLi1D9TK-BrOKS4ancIK4fajUl34Q';
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// =====================================================
// STATE MANAGEMENT
// =====================================================
let extractedTags = {
    roles: [],
    skills: [],
    locations: []
};

// =====================================================
// DOM ELEMENTS
// =====================================================
const profileForm = document.getElementById('profileForm');
const extractTagsBtn = document.getElementById('extractTagsBtn');
const searchBtn = document.getElementById('searchBtn');
const searchQuery = document.getElementById('searchQuery');
const searchResults = document.getElementById('searchResults');
const generatedTagsSection = document.getElementById('generatedTags');
const tagsContainer = document.getElementById('tagsContainer');

// =====================================================
// EXTRACT TAGS USING AI
// =====================================================
extractTagsBtn.addEventListener('click', async () => {
    const description = document.getElementById('description').value.trim();
    
    // Validation
    if (!description) {
        showNotification('⚠️ Please enter a professional description first', 'warning');
        return;
    }

    if (description.length < 20) {
        showNotification('⚠️ Please provide a more detailed description (at least 20 characters)', 'warning');
        return;
    }

    // UI feedback
    extractTagsBtn.disabled = true;
    extractTagsBtn.innerHTML = '<span class="animate-spin inline-block mr-2">⏳</span> Extracting Tags...';

    try {
        const response = await fetch(`${API_BASE_URL}/api/generate-tags`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ text: description })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to extract tags');
        }

        if (data.success) {
            extractedTags = {
                roles: data.roles || [],
                skills: data.skills || [],
                locations: data.locations || []
            };

            displayExtractedTags();
            showNotification(`✅ Successfully extracted ${data.total} tags!`, 'success');
        } else {
            throw new Error(data.error || 'Tag extraction failed');
        }

    } catch (error) {
        console.error('❌ Tag extraction error:', error);
        
        // Check if it's a network error
        if (error.message.includes('fetch')) {
            showNotification('❌ Cannot connect to server. Please check if backend is running.', 'error');
        } else {
            showNotification('❌ ' + error.message, 'error');
        }
    } finally {
        extractTagsBtn.disabled = false;
        extractTagsBtn.innerHTML = '<span class="mr-2">✨</span> Extract Tags from Description (AI)';
    }
});

// =====================================================
// DISPLAY EXTRACTED TAGS
// =====================================================
function displayExtractedTags() {
    generatedTagsSection.classList.remove('hidden');
    tagsContainer.innerHTML = '';

    const allTags = [
        ...extractedTags.roles.map(t => ({ text: t, type: 'role' })),
        ...extractedTags.skills.map(t => ({ text: t, type: 'skill' })),
        ...extractedTags.locations.map(t => ({ text: t, type: 'location' }))
    ];

    if (allTags.length === 0) {
        tagsContainer.innerHTML = '<p class="text-gray-500 text-sm">No tags extracted. Try a more detailed description.</p>';
        return;
    }

    allTags.forEach(tag => {
        const colors = {
            role: 'bg-purple-100 text-purple-700 border-purple-200',
            skill: 'bg-blue-100 text-blue-700 border-blue-200',
            location: 'bg-green-100 text-green-700 border-green-200'
        };

        const emoji = {
            role: '👤',
            skill: '💻',
            location: '📍'
        };

        const tagEl = document.createElement('span');
        tagEl.className = `tag inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border-2 ${colors[tag.type]}`;
        tagEl.innerHTML = `${emoji[tag.type]} ${tag.text}`;
        tagsContainer.appendChild(tagEl);
    });
}

// =====================================================
// SAVE PROFILE
// =====================================================
profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = {
        name: document.getElementById('name').value.trim(),
        skills: document.getElementById('skills').value.trim(),
        location: document.getElementById('location').value.trim(),
        description: document.getElementById('description').value.trim(),
        tags: [
            ...extractedTags.roles,
            ...extractedTags.skills,
            ...extractedTags.locations
        ]
    };

    // Validation
    if (!formData.name || !formData.skills || !formData.location || !formData.description) {
        showNotification('⚠️ Please fill in all required fields', 'warning');
        return;
    }

    const submitBtn = profileForm.querySelector('button[type="submit"]');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="animate-spin inline-block mr-2">⏳</span> Saving...';

    try {
        const response = await fetch(`${API_BASE_URL}/api/save-profile`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to save profile');
        }

        if (data.success) {
            showNotification('✅ Profile saved successfully!', 'success');
            
            // Reset form
            profileForm.reset();
            generatedTagsSection.classList.add('hidden');
            extractedTags = { roles: [], skills: [], locations: [] };
            
            // Optional: Trigger a search to show the new profile
            if (searchQuery.value) {
                performSearch();
            }
        } else {
            throw new Error(data.error || 'Save failed');
        }

    } catch (error) {
        console.error('❌ Save error:', error);
        
        if (error.message.includes('fetch')) {
            showNotification('❌ Cannot connect to server. Please check if backend is running.', 'error');
        } else {
            showNotification('❌ ' + error.message, 'error');
        }
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

// =====================================================
// SEARCH PROFILES
// =====================================================
async function performSearch() {
    const query = searchQuery.value.trim();
    
    if (!query) {
        searchResults.innerHTML = `
            <div class="text-center py-12">
                <div class="inline-block p-4 bg-white rounded-full shadow-lg mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                </div>
                <h3 class="text-lg font-medium text-gray-700">Find the perfect match</h3>
                <p class="text-gray-500">Search for professionals by skills, location, or name</p>
            </div>
        `;
        return;
    }

    searchResults.innerHTML = `
        <div class="text-center py-12">
            <div class="animate-spin inline-block w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mb-4"></div>
            <p class="text-gray-600">Searching for professionals...</p>
        </div>
    `;

    try {
        const response = await fetch(`${API_BASE_URL}/api/search?q=${encodeURIComponent(query)}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Search failed');
        }

        if (data.success) {
            displaySearchResults(data.results, data.total);
        } else {
            throw new Error(data.error || 'Search failed');
        }

    } catch (error) {
        console.error('❌ Search error:', error);
        
        let errorMessage = error.message;
        if (error.message.includes('fetch')) {
            errorMessage = 'Cannot connect to server. Please check if backend is running.';
        }
        
        searchResults.innerHTML = `
            <div class="text-center py-12">
                <div class="text-red-500 text-5xl mb-4">⚠️</div>
                <h3 class="text-lg font-medium text-gray-700 mb-2">Search Error</h3>
                <p class="text-gray-500">${escapeHtml(errorMessage)}</p>
                <button 
                    onclick="performSearch()" 
                    class="mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                    Try Again
                </button>
            </div>
        `;
    }
}

// =====================================================
// DISPLAY SEARCH RESULTS
// =====================================================
function displaySearchResults(results, total) {
    if (!results || results.length === 0) {
        searchResults.innerHTML = `
            <div class="text-center py-12">
                <div class="text-gray-400 text-5xl mb-4">🔍</div>
                <h3 class="text-lg font-medium text-gray-700 mb-2">No Results Found</h3>
                <p class="text-gray-500">Try different search terms or check spelling</p>
            </div>
        `;
        return;
    }

    searchResults.innerHTML = `
        <div class="mb-4 text-sm text-gray-600">
            Found <strong>${total}</strong> matching profile${total !== 1 ? 's' : ''}
        </div>
    `;

    results.forEach(profile => {
        const matchScore = profile.matchScore || 0;
        const matchedTags = profile.matchedTags || [];
        
        const profileCard = document.createElement('div');
        profileCard.className = 'card rounded-xl p-6 mb-4 fade-in';
        
        profileCard.innerHTML = `
            <div class="flex justify-between items-start mb-3">
                <div>
                    <h3 class="text-xl font-bold text-gray-800 mb-1">${escapeHtml(profile.name)}</h3>
                    <p class="text-sm text-gray-500 flex items-center">
                        <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                        </svg>
                        ${escapeHtml(profile.location)}
                    </p>
                </div>
                <div class="flex flex-col items-end">
                    <span class="px-3 py-1 bg-gradient-to-r from-green-400 to-blue-500 text-white rounded-full text-sm font-bold">
                        ${matchScore}% Match
                    </span>
                    ${matchedTags.length > 0 ? `<span class="text-xs text-gray-500 mt-1">${matchedTags.length} matching tags</span>` : ''}
                </div>
            </div>
            
            <p class="text-gray-600 mb-4">${escapeHtml(profile.description)}</p>
            
            <div class="mb-3">
                <h4 class="text-sm font-semibold text-gray-700 mb-2">Skills:</h4>
                <div class="flex flex-wrap gap-2">
                    ${(profile.skills || []).map(skill => 
                        `<span class="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm border border-blue-200">${escapeHtml(skill)}</span>`
                    ).join('')}
                </div>
            </div>
            
            ${(profile.tags && profile.tags.length > 0) ? `
                <div>
                    <h4 class="text-sm font-semibold text-gray-700 mb-2">Tags:</h4>
                    <div class="flex flex-wrap gap-2">
                        ${profile.tags.map(tag => 
                            `<span class="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">#${escapeHtml(tag)}</span>`
                        ).join('')}
                    </div>
                </div>
            ` : ''}
        `;
        
        searchResults.appendChild(profileCard);
    });
}

// =====================================================
// EVENT LISTENERS
// =====================================================
searchBtn.addEventListener('click', performSearch);

searchQuery.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        performSearch();
    }
});

// Auto-search as user types (debounced)
let searchTimeout;
searchQuery.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        if (e.target.value.trim().length >= 2) {
            performSearch();
        }
    }, 500); // Wait 500ms after user stops typing
});

// =====================================================
// UTILITY FUNCTIONS
// =====================================================
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message, type = 'info') {
    const colors = {
        success: 'bg-green-500',
        error: 'bg-red-500',
        warning: 'bg-yellow-500',
        info: 'bg-blue-500'
    };

    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 ${colors[type]} text-white px-6 py-4 rounded-lg shadow-lg z-50 fade-in max-w-md`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateY(-20px)';
        notification.style.transition = 'all 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 4000);
}

// =====================================================
// INITIALIZATION
// =====================================================
console.log('🚀 =============================================');
console.log('✅ Matchmaking App Initialized');
console.log('📍 API Base URL:', API_BASE_URL);
console.log('🌐 Environment:', window.location.hostname === 'localhost' ? 'Development' : 'Production');
console.log('📊 Supabase:', supabaseUrl ? '✅ Configured' : '❌ Not configured');
console.log('🚀 =============================================');

// Check backend connection on load
if (window.location.hostname !== 'localhost') {
    fetch(`${API_BASE_URL}/`)
        .then(response => response.json())
        .then(data => {
            console.log('✅ Backend connection:', data);
        })
        .catch(error => {
            console.error('❌ Backend connection failed:', error);
            showNotification('⚠️ Backend server is not responding. Some features may not work.', 'warning');
        });
}