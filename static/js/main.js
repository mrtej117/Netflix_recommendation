/**
 * Netflix Hybrid Recommendation System - Frontend Logic
 * Supports:
 * - Dynamic tab switching
 * - Hybrid recommendations with alpha/beta tuning
 * - Autocomplete for title and director searches
 * - Filmography lookups and genre discovery
 * - Top-rated catalogs & trailer modal previews
 */

document.addEventListener("DOMContentLoaded", () => {
    // --- Navigation Tabs ---
    const navButtons = document.querySelectorAll(".nav-btn");
    const tabPanes = document.querySelectorAll(".tab-pane");

    navButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const targetTab = btn.getAttribute("data-tab");
            navButtons.forEach(b => b.classList.remove("active"));
            tabPanes.forEach(p => p.classList.remove("active"));

            btn.classList.add("active");
            const targetEl = document.getElementById(targetTab);
            if (targetEl) targetEl.classList.add("active");

            // Lazy load top-rated when that tab is clicked
            if (targetTab === "tab-top-rated") {
                loadTopRatedContent();
            }
        });
    });

    // --- Tab 1: Hybrid Recommender Controls ---
    const alphaSlider = document.getElementById("alpha-slider");
    const betaSlider = document.getElementById("beta-slider");
    const alphaVal = document.getElementById("alpha-val");
    const betaVal = document.getElementById("beta-val");
    const recTitleInput = document.getElementById("rec-title-input");
    const recAutocomplete = document.getElementById("rec-autocomplete-list");
    const btnGetRec = document.getElementById("btn-get-rec");
    const topKSelect = document.getElementById("top-k-select");

    // Sliders sync
    if (alphaSlider && betaSlider) {
        alphaSlider.addEventListener("input", (e) => {
            const val = parseInt(e.target.value);
            alphaVal.textContent = val;
            betaSlider.value = 100 - val;
            betaVal.textContent = 100 - val;
            updateFormulaPill();
        });

        betaSlider.addEventListener("input", (e) => {
            const val = parseInt(e.target.value);
            betaVal.textContent = val;
            alphaSlider.value = 100 - val;
            alphaVal.textContent = 100 - val;
            updateFormulaPill();
        });
    }

    function updateFormulaPill() {
        const pill = document.getElementById("rec-formula-pill");
        if (pill) {
            const a = (parseInt(alphaSlider.value) / 100).toFixed(2);
            const b = (parseInt(betaSlider.value) / 100).toFixed(2);
            pill.textContent = `Final Score = (${a} × Content) + (${b} × Collaborative)`;
        }
    }

    // Autocomplete for Recommender input
    setupAutocomplete(recTitleInput, recAutocomplete, (selectedTitle) => {
        recTitleInput.value = selectedTitle;
        fetchRecommendations(selectedTitle);
    });

    // Quick pick chips
    document.querySelectorAll(".quick-picks .chip").forEach(chip => {
        chip.addEventListener("click", () => {
            const title = chip.getAttribute("data-title");
            recTitleInput.value = title;
            fetchRecommendations(title);
        });
    });

    btnGetRec.addEventListener("click", () => {
        const title = recTitleInput.value.trim();
        if (title) {
            fetchRecommendations(title);
        } else {
            alert("Please enter or select a movie/series title first.");
        }
    });

    async function fetchRecommendations(title) {
        const alpha = parseInt(alphaSlider.value) / 100;
        const beta = parseInt(betaSlider.value) / 100;
        const topK = topKSelect.value;

        btnGetRec.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Processing...`;
        btnGetRec.disabled = true;

        try {
            const res = await fetch(`/api/recommend?title=${encodeURIComponent(title)}&top_k=${topK}&alpha=${alpha}&beta=${beta}`);
            const data = await res.json();

            if (!res.ok || data.error) {
                alert(data.error || "Title not found in Netflix catalog.");
                return;
            }

            renderSelectedTitleDetails(data.target_title);
            renderRecommendationsGrid(data.recommendations, alpha, beta);
        } catch (err) {
            console.error("Error fetching recommendations:", err);
            alert("Unable to fetch recommendations. Please check server status.");
        } finally {
            btnGetRec.innerHTML = `<i class="fa-solid fa-bolt"></i> Get Recommendations`;
            btnGetRec.disabled = false;
        }
    }

    function renderSelectedTitleDetails(item) {
        const sec = document.getElementById("selected-title-section");
        sec.classList.remove("hidden");

        const posterEl = document.getElementById("selected-poster");
        posterEl.src = item.Poster || item.Image || "/static/img/poster-fallback.svg";
        posterEl.onerror = () => { posterEl.src = "/static/img/poster-fallback.svg"; };

        document.getElementById("selected-title-name").textContent = item.Title;
        document.getElementById("selected-type-badge").textContent = item['Series or Movie'] || 'Movie';
        document.getElementById("selected-year").textContent = (item['Release Date'] || '').substring(0, 4) || 'N/A';
        document.getElementById("selected-imdb").textContent = item['IMDb Score'] || 'N/A';
        document.getElementById("selected-gem").textContent = item['Hidden Gem Score'] || 'N/A';
        document.getElementById("selected-genre").textContent = item.Genre || 'Unknown';
        document.getElementById("selected-director").textContent = item.Director || 'Unknown';
        document.getElementById("selected-cast").textContent = item.Actors || 'Unknown';
        document.getElementById("selected-overview").textContent = item.Summary || 'No summary available.';

        // Links
        const netflixLink = document.getElementById("selected-netflix-link");
        if (item['Netflix Link']) {
            netflixLink.href = item['Netflix Link'];
            netflixLink.style.display = "inline-flex";
        } else {
            netflixLink.style.display = "none";
        }

        const imdbLink = document.getElementById("selected-imdb-link");
        if (item['IMDb Link']) {
            imdbLink.href = item['IMDb Link'];
            imdbLink.style.display = "inline-flex";
        } else {
            imdbLink.style.display = "none";
        }

        const trailerBtn = document.getElementById("selected-trailer-btn");
        if (item['TMDb Trailer']) {
            trailerBtn.style.display = "inline-flex";
            trailerBtn.onclick = () => openTrailerModal(item.Title, item['TMDb Trailer']);
        } else {
            trailerBtn.style.display = "none";
        }

        // Scroll smoothly to details
        sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function renderRecommendationsGrid(recs) {
        const container = document.getElementById("recommendations-container");
        const grid = document.getElementById("rec-cards-grid");
        grid.innerHTML = "";
        container.classList.remove("hidden");

        recs.forEach(r => {
            const card = document.createElement("div");
            card.className = "card";
            const posterSrc = r.poster || r.image || "/static/img/poster-fallback.svg";

            card.innerHTML = `
                <div class="card-poster-wrap">
                    <img src="${posterSrc}" alt="${escapeHtml(r.title)}" class="card-poster" onerror="this.src='/static/img/poster-fallback.svg'">
                    <span class="card-rank-badge">#${r.rank}</span>
                    <span class="card-score-badge">${r.final_score}% Match</span>
                </div>
                <div class="card-body">
                    <div>
                        <h4 class="card-title" title="${escapeHtml(r.title)}">${escapeHtml(r.title)}</h4>
                        <p class="card-genre">${escapeHtml(r.genre)}</p>
                    </div>
                    
                    <div class="score-breakdown-bar">
                        <div class="bar-content" style="width: ${r.content_score}%" title="Content: ${r.content_score}%"></div>
                        <div class="bar-collab" style="width: ${r.collab_score}%" title="Collaborative: ${r.collab_score}%"></div>
                    </div>
                    <div class="score-labels">
                        <span>Content: ${r.content_score}%</span>
                        <span>Collab: ${r.collab_score}%</span>
                    </div>

                    <div class="card-meta-row">
                        <span><i class="fa-solid fa-video"></i> ${escapeHtml(r.type)}</span>
                        <span class="card-rating"><i class="fa-solid fa-star"></i> ${r.rating}</span>
                    </div>
                </div>
            `;

            // Click card to pivot recommendation to that title
            card.addEventListener("click", () => {
                recTitleInput.value = r.title;
                fetchRecommendations(r.title);
            });

            grid.appendChild(card);
        });
    }

    // --- Tab 2: Search by Title ---
    const searchTitleInput = document.getElementById("search-title-input");
    const searchTitleDropdown = document.getElementById("search-title-dropdown");
    const btnSearchTitle = document.getElementById("btn-search-title");
    const titleSearchResults = document.getElementById("title-search-results");

    setupAutocomplete(searchTitleInput, searchTitleDropdown, (title) => {
        searchTitleInput.value = title;
        loadFullTitleDetails(title);
    });

    btnSearchTitle.addEventListener("click", () => {
        const title = searchTitleInput.value.trim();
        if (title) loadFullTitleDetails(title);
    });

    async function loadFullTitleDetails(title) {
        try {
            const res = await fetch(`/api/title/${encodeURIComponent(title)}`);
            const item = await res.json();
            if (!res.ok || item.error) {
                alert("Title not found.");
                return;
            }

            titleSearchResults.classList.remove("hidden");
            const posterSrc = item.Poster || item.Image || "/static/img/poster-fallback.svg";

            titleSearchResults.innerHTML = `
                <div class="poster-container">
                    <img src="${posterSrc}" alt="${escapeHtml(item.Title)}" class="hero-poster" onerror="this.src='/static/img/poster-fallback.svg'">
                    <button class="btn-primary" style="width: 100%; margin-top: 1rem;" id="btn-inspect-recommend">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> Get Recommendations
                    </button>
                </div>
                <div class="selected-info">
                    <div class="badge-row">
                        <span class="badge badge-type">${escapeHtml(item['Series or Movie'] || 'Movie')}</span>
                        <span class="badge badge-year">${(item['Release Date'] || '').substring(0,4)}</span>
                        <span class="badge badge-imdb"><i class="fa-solid fa-star"></i> ${item['IMDb Score']}/10 (${Number(item['IMDb Votes']).toLocaleString()} votes)</span>
                        <span class="badge badge-gem"><i class="fa-solid fa-gem"></i> ${item['Hidden Gem Score']} Gem</span>
                    </div>
                    <h2>${escapeHtml(item.Title)}</h2>
                    <p class="overview-text">${escapeHtml(item.Summary || 'No summary available.')}</p>

                    <table class="meta-table">
                        <tr><td>Genre:</td><td>${escapeHtml(item.Genre || 'Unknown')}</td></tr>
                        <tr><td>Director:</td><td>${escapeHtml(item.Director || 'Unknown')}</td></tr>
                        <tr><td>Writer:</td><td>${escapeHtml(item.Writer || 'Unknown')}</td></tr>
                        <tr><td>Actors:</td><td>${escapeHtml(item.Actors || 'Unknown')}</td></tr>
                        <tr><td>View Rating:</td><td>${escapeHtml(item['View Rating'] || 'Not Rated')}</td></tr>
                        <tr><td>Runtime:</td><td>${escapeHtml(item.Runtime || 'Unknown')}</td></tr>
                        <tr><td>Languages:</td><td>${escapeHtml(item.Languages || 'English')}</td></tr>
                        <tr><td>Country Availability:</td><td>${escapeHtml(item['Country Availability'] || 'Global')}</td></tr>
                        <tr><td>Rotten Tomatoes:</td><td>${item['Rotten Tomatoes Score'] ? item['Rotten Tomatoes Score'] + '%' : 'N/A'}</td></tr>
                        <tr><td>Metacritic:</td><td>${item['Metacritic Score'] ? item['Metacritic Score'] + '/100' : 'N/A'}</td></tr>
                        <tr><td>Awards:</td><td>${item['Awards Received']} won, ${item['Awards Nominated For']} nominations</td></tr>
                        <tr><td>Netflix Release:</td><td>${escapeHtml(item['Netflix Release Date'] || 'N/A')}</td></tr>
                        <tr><td>Tags:</td><td>${escapeHtml(item.Tags || 'None')}</td></tr>
                    </table>

                    <div class="action-buttons" style="margin-top: 1.5rem;">
                        ${item['Netflix Link'] ? `<a href="${item['Netflix Link']}" target="_blank" class="btn-netflix"><i class="fa-solid fa-play"></i> Watch on Netflix</a>` : ''}
                        ${item['IMDb Link'] ? `<a href="${item['IMDb Link']}" target="_blank" class="btn-secondary"><i class="fa-brands fa-imdb"></i> IMDb Page</a>` : ''}
                        ${item['TMDb Trailer'] ? `<button class="btn-trailer" onclick="openTrailerModal('${escapeHtml(item.Title)}', '${item['TMDb Trailer']}')"><i class="fa-solid fa-film"></i> Trailer</button>` : ''}
                    </div>
                </div>
            `;

            document.getElementById("btn-inspect-recommend").addEventListener("click", () => {
                // Switch to Recommender tab and run
                navButtons[0].click();
                recTitleInput.value = item.Title;
                fetchRecommendations(item.Title);
            });

            titleSearchResults.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (err) {
            console.error(err);
            alert("Error loading title details.");
        }
    }

    // --- Tab 3: Search by Director ---
    const searchDirectorInput = document.getElementById("search-director-input");
    const btnSearchDirector = document.getElementById("btn-search-director");
    const popularDirectorsWrap = document.getElementById("popular-directors-chips");
    const directorResultsContainer = document.getElementById("director-results-container");

    loadPopularDirectors();

    btnSearchDirector.addEventListener("click", () => {
        const name = searchDirectorInput.value.trim();
        if (name) fetchDirector(name);
    });

    searchDirectorInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            const name = searchDirectorInput.value.trim();
            if (name) fetchDirector(name);
        }
    });

    async function loadPopularDirectors() {
        try {
            const res = await fetch("/api/directors?limit=12");
            const data = await res.json();
            if (data.directors) {
                popularDirectorsWrap.innerHTML = `<span class="quick-label">Top Directors:</span>`;
                data.directors.forEach(d => {
                    const chip = document.createElement("button");
                    chip.className = "chip";
                    chip.textContent = `${d.name} (${d.count})`;
                    chip.addEventListener("click", () => {
                        searchDirectorInput.value = d.name;
                        fetchDirector(d.name);
                    });
                    popularDirectorsWrap.appendChild(chip);
                });
            }
        } catch (err) {
            console.error("Error loading directors:", err);
        }
    }

    async function fetchDirector(name) {
        try {
            btnSearchDirector.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Searching...`;
            const res = await fetch(`/api/search/director?name=${encodeURIComponent(name)}`);
            const data = await res.json();

            if (!res.ok || data.total_directed_count === 0) {
                alert(`No titles found directed by "${name}".`);
                return;
            }

            directorResultsContainer.classList.remove("hidden");
            document.getElementById("director-name-heading").textContent = data.director_name;
            document.getElementById("director-count-badge").textContent = data.total_directed_count;
            document.getElementById("director-avg-rating").textContent = data.average_rating;

            const grid = document.getElementById("director-titles-grid");
            grid.innerHTML = "";

            data.titles.forEach(t => {
                const card = createSimpleCard(t, () => {
                    navButtons[0].click();
                    recTitleInput.value = t.Title;
                    fetchRecommendations(t.Title);
                });
                grid.appendChild(card);
            });

            directorResultsContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (err) {
            console.error(err);
            alert("Error searching director.");
        } finally {
            btnSearchDirector.innerHTML = `<i class="fa-solid fa-clapperboard"></i> Find Director`;
        }
    }

    // --- Tab 4: Search by Genre ---
    const genrePillsList = document.getElementById("genre-pills-list");
    const genreTypeFilter = document.getElementById("genre-type-filter");
    const genreSortFilter = document.getElementById("genre-sort-filter");
    const btnApplyGenre = document.getElementById("btn-apply-genre");
    let currentGenre = "Action";

    loadGenresList();

    async function loadGenresList() {
        try {
            const res = await fetch("/api/genres");
            const data = await res.json();
            if (data.genres) {
                genrePillsList.innerHTML = "";
                data.genres.forEach((g, index) => {
                    const pill = document.createElement("button");
                    pill.className = `genre-pill ${index === 0 ? 'active' : ''}`;
                    pill.textContent = g;
                    pill.addEventListener("click", () => {
                        document.querySelectorAll(".genre-pill").forEach(p => p.classList.remove("active"));
                        pill.classList.add("active");
                        currentGenre = g;
                        fetchGenreTitles(currentGenre);
                    });
                    genrePillsList.appendChild(pill);
                });

                // Load initial genre
                if (data.genres.length > 0) {
                    currentGenre = data.genres[0];
                    fetchGenreTitles(currentGenre);
                }
            }
        } catch (err) {
            console.error("Error loading genres:", err);
        }
    }

    btnApplyGenre.addEventListener("click", () => {
        fetchGenreTitles(currentGenre);
    });

    async function fetchGenreTitles(genre) {
        const type = genreTypeFilter.value;
        const sort = genreSortFilter.value;

        try {
            const res = await fetch(`/api/search/genre?genre=${encodeURIComponent(genre)}&type=${type}&sort=${sort}&limit=24`);
            const data = await res.json();

            document.getElementById("genre-heading").textContent = `Top Titles in ${data.genre}`;
            document.getElementById("genre-count-pill").textContent = `${data.total_count} Titles Found`;

            const grid = document.getElementById("genre-titles-grid");
            grid.innerHTML = "";

            data.titles.forEach(t => {
                const card = createSimpleCard(t, () => {
                    navButtons[0].click();
                    recTitleInput.value = t.Title;
                    fetchRecommendations(t.Title);
                });
                grid.appendChild(card);
            });
        } catch (err) {
            console.error("Error loading genre titles:", err);
        }
    }

    // --- Tab 5: Top Rated Content ---
    let topRatedLoaded = false;
    const subTabButtons = document.querySelectorAll(".sub-tab-btn");
    const subTabPanes = document.querySelectorAll(".subtab-pane");

    subTabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const subId = btn.getAttribute("data-subtab");
            subTabButtons.forEach(b => b.classList.remove("active"));
            subTabPanes.forEach(p => p.classList.remove("active"));

            btn.classList.add("active");
            document.getElementById(subId).classList.add("active");
        });
    });

    async function loadTopRatedContent() {
        if (topRatedLoaded) return;
        try {
            const res = await fetch("/api/top-rated?limit=18");
            const data = await res.json();

            // Populate Movies
            const moviesGrid = document.getElementById("top-movies-grid");
            moviesGrid.innerHTML = "";
            data.top_movies.forEach((m, idx) => {
                const card = createSimpleCard(m, () => {
                    navButtons[0].click();
                    recTitleInput.value = m.Title;
                    fetchRecommendations(m.Title);
                }, `#${idx + 1}`);
                moviesGrid.appendChild(card);
            });

            // Populate Series
            const seriesGrid = document.getElementById("top-series-grid");
            seriesGrid.innerHTML = "";
            data.top_series.forEach((s, idx) => {
                const card = createSimpleCard(s, () => {
                    navButtons[0].click();
                    recTitleInput.value = s.Title;
                    fetchRecommendations(s.Title);
                }, `#${idx + 1}`);
                seriesGrid.appendChild(card);
            });

            // Populate Hidden Gems
            const gemsGrid = document.getElementById("hidden-gems-grid");
            gemsGrid.innerHTML = "";
            data.hidden_gems.forEach((g, idx) => {
                const card = createSimpleCard(g, () => {
                    navButtons[0].click();
                    recTitleInput.value = g.Title;
                    fetchRecommendations(g.Title);
                }, `Gem: ${g['Hidden Gem Score']}`);
                gemsGrid.appendChild(card);
            });

            topRatedLoaded = true;
        } catch (err) {
            console.error("Error loading top rated content:", err);
        }
    }

    // --- Card Creation Helper ---
    function createSimpleCard(item, onClick, badgeText = null) {
        const card = document.createElement("div");
        card.className = "card";
        const posterSrc = item.Poster || item.Image || "/static/img/poster-fallback.svg";
        const year = (item['Release Date'] || '').substring(0, 4);

        card.innerHTML = `
            <div class="card-poster-wrap">
                <img src="${posterSrc}" alt="${escapeHtml(item.Title)}" class="card-poster" onerror="this.src='/static/img/poster-fallback.svg'">
                ${badgeText ? `<span class="card-rank-badge">${badgeText}</span>` : ''}
                <span class="card-score-badge"><i class="fa-solid fa-star"></i> ${item['IMDb Score']}</span>
            </div>
            <div class="card-body">
                <div>
                    <h4 class="card-title" title="${escapeHtml(item.Title)}">${escapeHtml(item.Title)}</h4>
                    <p class="card-genre">${escapeHtml(item.Genre || 'Unknown')}</p>
                </div>
                <div class="card-meta-row">
                    <span>${escapeHtml(item['Series or Movie'] || 'Movie')} ${year ? '• ' + year : ''}</span>
                    <span style="color: var(--cyan);"><i class="fa-solid fa-wand-magic-sparkles"></i> Similar</span>
                </div>
            </div>
        `;

        card.addEventListener("click", onClick);
        return card;
    }

    // --- Autocomplete Helper ---
    function setupAutocomplete(inputEl, dropdownEl, onSelect) {
        let debounceTimer;

        inputEl.addEventListener("input", () => {
            clearTimeout(debounceTimer);
            const q = inputEl.value.trim();
            if (q.length < 2) {
                dropdownEl.classList.add("hidden");
                dropdownEl.innerHTML = "";
                return;
            }

            debounceTimer = setTimeout(async () => {
                try {
                    const res = await fetch(`/api/search/title?q=${encodeURIComponent(q)}&limit=6`);
                    const data = await res.json();
                    if (data.results && data.results.length > 0) {
                        dropdownEl.innerHTML = "";
                        data.results.forEach(r => {
                            const item = document.createElement("div");
                            item.className = "autocomplete-item";
                            const pSrc = r.poster || r.image || "/static/img/poster-fallback.svg";
                            item.innerHTML = `
                                <img src="${pSrc}" alt="" class="ac-poster" onerror="this.src='/static/img/poster-fallback.svg'">
                                <div class="ac-meta">
                                    <div class="ac-title">${escapeHtml(r.title)}</div>
                                    <div class="ac-sub">${escapeHtml(r.type)} • ${escapeHtml(r.genre)} • ⭐ ${r.rating}</div>
                                </div>
                            `;
                            item.addEventListener("click", () => {
                                dropdownEl.classList.add("hidden");
                                onSelect(r.title);
                            });
                            dropdownEl.appendChild(item);
                        });
                        dropdownEl.classList.remove("hidden");
                    } else {
                        dropdownEl.classList.add("hidden");
                    }
                } catch (e) {
                    console.error("Autocomplete error:", e);
                }
            }, 250);
        });

        // Hide when clicking outside
        document.addEventListener("click", (e) => {
            if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
                dropdownEl.classList.add("hidden");
            }
        });
    }

    // --- Trailer Modal ---
    const mediaModal = document.getElementById("media-modal");
    const modalCloseBtn = document.getElementById("modal-close-btn");
    const modalBodyContent = document.getElementById("modal-body-content");

    modalCloseBtn.addEventListener("click", closeModal);
    mediaModal.addEventListener("click", (e) => {
        if (e.target === mediaModal) closeModal();
    });

    function closeModal() {
        mediaModal.classList.add("hidden");
        modalBodyContent.innerHTML = "";
    }

    window.openTrailerModal = function(title, trailerUrl) {
        if (!trailerUrl) return;
        modalBodyContent.innerHTML = `
            <h3 style="font-family: 'Bebas Neue'; font-size: 2rem; margin-bottom: 1rem;">Trailer: ${escapeHtml(title)}</h3>
            <div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 8px;">
                <iframe src="${trailerUrl}" style="position: absolute; top:0; left: 0; width: 100%; height: 100%; border: 0;" allowfullscreen allow="autoplay"></iframe>
            </div>
            <div style="margin-top: 1rem; text-align: right;">
                <a href="${trailerUrl}" target="_blank" class="btn-secondary"><i class="fa-solid fa-arrow-up-right-from-square"></i> Open in New Tab</a>
            </div>
        `;
        mediaModal.classList.remove("hidden");
    };

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
});
