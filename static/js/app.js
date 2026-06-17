// State Management
let appState = {
    releaseNotes: [], // Raw list from API
    filteredNotes: [],
    selectedNote: null, // Currently selected single update object
    selectedNoteMetadata: null, // { date, link }
    currentCategory: 'ALL',
    searchQuery: '',
    theme: 'dark'
};

// SVG Icons for Category Badges (Fallback helper if needed, but we use text tags mostly)
const CATEGORY_MAP = {
    'FEATURE': { label: 'Feature', class: 'feature' },
    'ANNOUNCEMENT': { label: 'Announcement', class: 'announcement' },
    'ISSUE': { label: 'Issue', class: 'issue' },
    'DEPRECATION': { label: 'Deprecation', class: 'deprecation' },
    'UPDATE': { label: 'Update', class: 'update' }
};

// DOM Elements
const elements = {
    themeToggle: document.getElementById('theme-toggle'),
    sunIcon: document.querySelector('.sun-icon'),
    moonIcon: document.querySelector('.moon-icon'),
    btnRefresh: document.getElementById('btn-refresh'),
    syncStatusText: document.querySelector('#sync-status .status-text'),
    syncStatusDot: document.querySelector('#sync-status .status-dot'),
    
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    filterPills: document.querySelectorAll('.filter-pill'),
    
    feedLoader: document.getElementById('feed-loader'),
    errorBanner: document.getElementById('error-banner'),
    errorText: document.getElementById('error-text'),
    btnRetry: document.getElementById('btn-retry'),
    warningBanner: document.getElementById('warning-banner'),
    warningText: document.getElementById('warning-text'),
    notesFeed: document.getElementById('notes-feed'),
    
    composerEmpty: document.getElementById('composer-empty-state'),
    composerForm: document.getElementById('composer-form'),
    previewCategoryBadge: document.getElementById('preview-category-badge'),
    previewDate: document.getElementById('preview-date'),
    previewSnippet: document.getElementById('preview-snippet'),
    
    tweetText: document.getElementById('tweet-text'),
    btnTweet: document.getElementById('btn-tweet'),
    charCounter: document.getElementById('char-counter'),
    charWarning: document.getElementById('char-warning'),
    progressRingFill: document.getElementById('progress-ring-fill'),
    
    btnShorten: document.getElementById('btn-utils-shorten'),
    btnHashtags: document.getElementById('btn-utils-hashtags'),
    btnReset: document.getElementById('btn-utils-reset')
};

// ----------------------------------------------------
// Initialization
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupEventListeners();
    fetchReleaseNotes(false);
});

// ----------------------------------------------------
// Theme Management
// ----------------------------------------------------
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
}

function setTheme(theme) {
    appState.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    
    if (theme === 'dark') {
        elements.sunIcon.style.display = 'block';
        elements.moonIcon.style.display = 'none';
    } else {
        elements.sunIcon.style.display = 'none';
        elements.moonIcon.style.display = 'block';
    }
}

function toggleTheme() {
    const nextTheme = appState.theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
}

// ----------------------------------------------------
// API Requests
// ----------------------------------------------------
async function fetchReleaseNotes(forceRefresh = false) {
    showLoader();
    setSyncingState(true);
    
    try {
        const url = `/api/release-notes${forceRefresh ? '?force_refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.status === 'error') {
            throw new Error(data.message || 'Unknown server error');
        }
        
        appState.releaseNotes = data.entries || [];
        
        // Update warnings if any (e.g. fallback to cache on error)
        if (data.warning) {
            elements.warningBanner.style.display = 'flex';
            elements.warningText.textContent = data.warning;
        } else {
            elements.warningBanner.style.display = 'none';
        }
        
        // Update sync status text
        const lastUpdatedDate = new Date(data.last_updated);
        const timeString = lastUpdatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        elements.syncStatusText.textContent = `Last synced: ${timeString}`;
        elements.syncStatusDot.className = 'status-dot';
        
        hideError();
        applyFiltersAndRender();
        
    } catch (err) {
        console.error('Error fetching release notes:', err);
        showError(err.message);
        elements.syncStatusText.textContent = 'Sync failed';
        elements.syncStatusDot.className = 'status-dot error';
    } finally {
        hideLoader();
        setSyncingState(false);
    }
}

function setSyncingState(isSyncing) {
    if (isSyncing) {
        elements.btnRefresh.classList.add('disabled');
        elements.btnRefresh.querySelector('.spinner-icon').classList.add('spinning');
        elements.syncStatusDot.className = 'status-dot loading';
        elements.syncStatusText.textContent = 'Syncing...';
    } else {
        elements.btnRefresh.classList.remove('disabled');
        elements.btnRefresh.querySelector('.spinner-icon').classList.remove('spinning');
    }
}

// ----------------------------------------------------
// UI Render and Filters
// ----------------------------------------------------
function showLoader() {
    elements.feedLoader.style.display = 'flex';
    elements.notesFeed.style.display = 'none';
    elements.errorBanner.style.display = 'none';
}

function hideLoader() {
    elements.feedLoader.style.display = 'none';
    elements.notesFeed.style.display = 'flex';
}

function showError(msg) {
    elements.errorBanner.style.display = 'flex';
    elements.errorText.textContent = msg;
    elements.notesFeed.style.display = 'none';
}

function hideError() {
    elements.errorBanner.style.display = 'none';
}

function applyFiltersAndRender() {
    const searchVal = appState.searchQuery.toLowerCase().trim();
    const catVal = appState.currentCategory;
    
    const renderedGroups = [];
    
    appState.releaseNotes.forEach(dayEntry => {
        // Filter the individual updates inside this entry
        const matchingUpdates = dayEntry.updates.filter(update => {
            // Category check
            const matchesCat = (catVal === 'ALL' || update.type.toUpperCase() === catVal);
            
            // Search text check
            const textMatch = !searchVal || 
                              update.text.toLowerCase().includes(searchVal) || 
                              update.type.toLowerCase().includes(searchVal) ||
                              dayEntry.date.toLowerCase().includes(searchVal);
                              
            return matchesCat && textMatch;
        });
        
        if (matchingUpdates.length > 0) {
            renderedGroups.push({
                date: dayEntry.date,
                link: dayEntry.link,
                updates: matchingUpdates
            });
        }
    });
    
    renderFeed(renderedGroups);
}

function renderFeed(groups) {
    elements.notesFeed.innerHTML = '';
    
    if (groups.length === 0) {
        elements.notesFeed.innerHTML = `
            <div class="feed-loader">
                <svg class="empty-icon" style="width:48px;height:48px;color:var(--text-muted);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <h3>No matching updates</h3>
                <p>Try adjusting your search criteria or selecting a different category.</p>
            </div>
        `;
        return;
    }
    
    groups.forEach((group, groupIndex) => {
        const groupEl = document.createElement('div');
        groupEl.className = 'date-group';
        
        const headerEl = document.createElement('h3');
        headerEl.className = 'date-header';
        headerEl.textContent = group.date;
        groupEl.appendChild(headerEl);
        
        group.updates.forEach((update, updateIndex) => {
            const cardEl = document.createElement('div');
            cardEl.className = 'update-card';
            
            // Check if this card was the active selection
            const isSelected = appState.selectedNote && 
                               appState.selectedNote.text === update.text && 
                               appState.selectedNoteMetadata.date === group.date;
                               
            if (isSelected) {
                cardEl.classList.add('selected');
            }
            
            const badgeMeta = CATEGORY_MAP[update.type.toUpperCase()] || { label: update.type, class: 'other' };
            
            cardEl.innerHTML = `
                <div class="update-card-header">
                    <span class="category-badge ${badgeMeta.class}">${badgeMeta.label}</span>
                    <span class="card-select-hint">
                        <svg class="x-icon" viewBox="0 0 24 24" fill="currentColor" style="width:12px;height:12px;">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        ${isSelected ? 'Selected' : 'Select to Tweet'}
                    </span>
                </div>
                <div class="update-body">${update.html}</div>
            `;
            
            // Click Handler
            cardEl.addEventListener('click', (e) => {
                // Ignore clicks on links inside the card body (let user visit the links)
                if (e.target.tagName === 'A') return;
                
                selectNote(update, { date: group.date, link: group.link });
                
                // Toggle active visuals locally
                document.querySelectorAll('.update-card').forEach(c => c.classList.remove('selected'));
                document.querySelectorAll('.card-select-hint').forEach(h => {
                    h.innerHTML = `
                        <svg class="x-icon" viewBox="0 0 24 24" fill="currentColor" style="width:12px;height:12px;">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg> Select to Tweet
                    `;
                });
                
                cardEl.classList.add('selected');
                cardEl.querySelector('.card-select-hint').innerHTML = `
                    <svg class="x-icon" viewBox="0 0 24 24" fill="currentColor" style="width:12px;height:12px;">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg> Selected
                `;
            });
            
            groupEl.appendChild(cardEl);
        });
        
        elements.notesFeed.appendChild(groupEl);
    });
}

// ----------------------------------------------------
// Note Selection & Tweet Composers
// ----------------------------------------------------
function selectNote(update, metadata) {
    appState.selectedNote = update;
    appState.selectedNoteMetadata = metadata;
    
    // Hide empty state, show composer form
    elements.composerEmpty.style.display = 'none';
    elements.composerForm.style.display = 'flex';
    
    // Update preview box
    const badgeMeta = CATEGORY_MAP[update.type.toUpperCase()] || { label: update.type, class: 'other' };
    elements.previewCategoryBadge.className = `category-badge ${badgeMeta.class}`;
    elements.previewCategoryBadge.textContent = badgeMeta.label;
    elements.previewDate.textContent = metadata.date;
    elements.previewSnippet.textContent = update.text;
    
    // Auto-draft tweet
    const draftText = draftTweetText(update, metadata);
    elements.tweetText.value = draftText;
    
    // Trigger length check
    handleTweetTextChange();
    
    // Scroll composer into view on mobile
    if (window.innerWidth <= 1024) {
        elements.composerForm.scrollIntoView({ behavior: 'smooth' });
    }
}

function draftTweetText(update, metadata) {
    const badgeMeta = CATEGORY_MAP[update.type.toUpperCase()] || { label: update.type, class: 'other' };
    let emoji = '🚀';
    if (update.type.toUpperCase() === 'FEATURE') emoji = '✨';
    else if (update.type.toUpperCase() === 'ANNOUNCEMENT') emoji = '📢';
    else if (update.type.toUpperCase() === 'ISSUE') emoji = '⚠️';
    else if (update.type.toUpperCase() === 'DEPRECATION') emoji = '🛑';
    
    // Default template: "BigQuery Update: [Category] ([Date]) \n\n [Summary]"
    // (Note: The URL link is appended at the end of the text area content or treated as secondary)
    return `BigQuery ${emoji} [${badgeMeta.label}] (${metadata.date}):\n${update.text}`;
}

function handleTweetTextChange() {
    const text = elements.tweetText.value;
    const link = appState.selectedNoteMetadata ? appState.selectedNoteMetadata.link : '';
    
    // Calculate character length.
    // Twitter/X shortens any URL to a t.co link (always 23 characters).
    // We add 1 character for the joining space/newline.
    let baseLength = text.length;
    let urlLength = link ? 24 : 0;
    let totalLength = baseLength + urlLength;
    
    elements.charCounter.textContent = `${totalLength} / 280`;
    
    // Update Progress Ring
    updateProgressRing(totalLength);
    
    // Warning and Button state
    if (totalLength > 280) {
        elements.charCounter.classList.add('error');
        elements.charWarning.style.display = 'block';
        elements.btnTweet.classList.add('disabled');
        elements.btnTweet.disabled = true;
    } else {
        elements.charCounter.classList.remove('error');
        elements.charWarning.style.display = 'none';
        elements.btnTweet.classList.remove('disabled');
        elements.btnTweet.disabled = false;
    }
}

function updateProgressRing(length) {
    const max = 280;
    const r = 12;
    const circumference = 2 * Math.PI * r; // ~75.39
    
    // Calculate offset
    let percent = Math.min(length / max, 1.0);
    let offset = circumference - (percent * circumference);
    
    elements.progressRingFill.style.strokeDashoffset = offset;
    
    // Color thresholds
    elements.progressRingFill.classList.remove('warning', 'error');
    if (length > max) {
        elements.progressRingFill.classList.add('error');
    } else if (length >= max - 30) { // yellow warning within 30 characters
        elements.progressRingFill.classList.add('warning');
    }
}

// ----------------------------------------------------
// Smart Tweet Utilities
// ----------------------------------------------------
function shortenTweetText() {
    if (!appState.selectedNote) return;
    
    const link = appState.selectedNoteMetadata.link;
    const date = appState.selectedNoteMetadata.date;
    const update = appState.selectedNote;
    const badgeMeta = CATEGORY_MAP[update.type.toUpperCase()] || { label: update.type, class: 'other' };
    
    let emoji = '🚀';
    if (update.type.toUpperCase() === 'FEATURE') emoji = '✨';
    else if (update.type.toUpperCase() === 'ANNOUNCEMENT') emoji = '📢';
    else if (update.type.toUpperCase() === 'ISSUE') emoji = '⚠️';
    else if (update.type.toUpperCase() === 'DEPRECATION') emoji = '🛑';

    const header = `BigQuery ${emoji} [${badgeMeta.label}] (${date}):\n`;
    const urlCost = link ? 24 : 0;
    
    // Max characters allowed for the update text body
    const maxBodyChars = 280 - header.length - urlCost - 4; // 4 characters for ellipsis suffix "..."
    
    if (update.text.length <= maxBodyChars) {
        // Already fits, nothing to do
        return;
    }
    
    // Let's truncate the body. Attempt to find the nearest sentence boundary.
    let truncatedBody = update.text.substring(0, maxBodyChars);
    
    // Find last full sentence end (period followed by space, or exclamation/question)
    const sentenceEnd = Math.max(
        truncatedBody.lastIndexOf('. '), 
        truncatedBody.lastIndexOf('? '), 
        truncatedBody.lastIndexOf('! ')
    );
    
    if (sentenceEnd > maxBodyChars * 0.5) {
        // If a sentence ends at least halfway, truncate at sentence boundary
        truncatedBody = truncatedBody.substring(0, sentenceEnd + 1);
    } else {
        // Otherwise, find the last word boundary
        const wordEnd = truncatedBody.lastIndexOf(' ');
        if (wordEnd > maxBodyChars * 0.6) {
            truncatedBody = truncatedBody.substring(0, wordEnd) + '...';
        } else {
            truncatedBody = truncatedBody.substring(0, maxBodyChars) + '...';
        }
    }
    
    elements.tweetText.value = `${header}${truncatedBody}`;
    handleTweetTextChange();
}

function addHashtags() {
    const text = elements.tweetText.value;
    const hashtags = "\n#BigQuery #GoogleCloud #GCP";
    
    // Don't add hashtags twice
    if (text.includes("#BigQuery")) return;
    
    elements.tweetText.value = text + hashtags;
    handleTweetTextChange();
}

function resetTweet() {
    if (!appState.selectedNote) return;
    const draftText = draftTweetText(appState.selectedNote, appState.selectedNoteMetadata);
    elements.tweetText.value = draftText;
    handleTweetTextChange();
}

function postTweet() {
    const text = elements.tweetText.value;
    const link = appState.selectedNoteMetadata ? appState.selectedNoteMetadata.link : '';
    
    // Combine text and official release note link
    const finalText = link ? `${text}\n${link}` : text;
    const encodedText = encodeURIComponent(finalText);
    
    // Open Twitter Web Intent URL
    const url = `https://twitter.com/intent/tweet?text=${encodedText}`;
    window.open(url, '_blank', 'width=600,height=400');
}

// ----------------------------------------------------
// Event Listeners
// ----------------------------------------------------
function setupEventListeners() {
    // Theme Toggle
    elements.themeToggle.addEventListener('click', toggleTheme);
    
    // Refresh Button
    elements.btnRefresh.addEventListener('click', () => {
        if (!elements.btnRefresh.classList.contains('disabled')) {
            fetchReleaseNotes(true);
        }
    });
    
    // Retry Button
    elements.btnRetry.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });
    
    // Search Box Inputs
    elements.searchInput.addEventListener('input', (e) => {
        appState.searchQuery = e.target.value;
        if (appState.searchQuery) {
            elements.searchClear.style.display = 'block';
        } else {
            elements.searchClear.style.display = 'none';
        }
        applyFiltersAndRender();
    });
    
    elements.searchClear.addEventListener('click', () => {
        elements.searchInput.value = '';
        appState.searchQuery = '';
        elements.searchClear.style.display = 'none';
        applyFiltersAndRender();
    });
    
    // Category Pills Filter Toggle
    elements.filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            elements.filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            
            appState.currentCategory = pill.getAttribute('data-category');
            applyFiltersAndRender();
        });
    });
    
    // Tweet composer input triggers
    elements.tweetText.addEventListener('input', handleTweetTextChange);
    
    // Tweet button trigger
    elements.btnTweet.addEventListener('click', () => {
        if (!elements.btnTweet.classList.contains('disabled')) {
            postTweet();
        }
    });
    
    // Composer Utility Buttons
    elements.btnShorten.addEventListener('click', shortenTweetText);
    elements.btnHashtags.addEventListener('click', addHashtags);
    elements.btnReset.addEventListener('click', resetTweet);
}
