# Netflix Hybrid Recommendation System

A production-ready Netflix Recommendation Web Application built with **Flask (Python)**, **Scikit-learn**, and a modern **HTML5 / CSS3 / JavaScript** Netflix-style user interface.

Based on the architecture diagram combining **Cosine Similarity (Content-Based Filtering)** and **Collaborative Filtering Model (Item-Item / User-Item matrix)**.

---

## Architecture Overview

```
                                  [DATA SOURCES]
                          ┌───────────────────────────────┐
                          │   Netflix Catalog (15,480)    │
                          │   Ratings & Interaction Data  │
                          └───────────────┬───────────────┘
                                          │
                     ┌────────────────────┴────────────────────┐
                     ▼                                         ▼
         [CONTENT-BASED FILTERING]                [COLLABORATIVE FILTERING]
       - Soup: Title + Genre + Director        - User-Item Rating Matrix
         + Actors + Tags + Summary             - Mean Centering + TruncatedSVD
       - TF-IDF Vectorization (12,000 feat.)   - Latent Embeddings
       - Cosine Similarity                     - Cosine Similarity
                     │                                         │
                     └────────────────────┬────────────────────┘
                                          │
                                          ▼
                         [HYBRID RECOMMENDATION ENGINE]
               Final Score = (α × Content Sim) + (β × Collab Sim)
                             (Default: α=0.6, β=0.4)
                                          │
                                          ▼
                          [RESPONSIVE NETFLIX WEB APP]
                    (Flask REST APIs + Modern Netflix UI)
```

---

## Features

1. **Hybrid Recommendations**:
   - Select or search any movie or TV series.
   - Adjust $\alpha$ (Content-based) and $\beta$ (Collaborative) weights in real time with sliders.
   - Select Top-K count (5, 10, 15, 20).
   - View visual match percentage with a progress breakdown of Content vs Collaborative contribution.
   - Click any recommended card to pivot recommendations.

2. **Search by Title**:
   - Instant autocomplete search.
   - Displays all 29 metadata fields: Genre, Tags, Languages, Country, Runtime, Director, Writer, Cast, View Rating, IMDb Score & Votes, Rotten Tomatoes, Metacritic, Hidden Gem Score, Awards, Box Office, Netflix Links, and TMDb Trailers.

3. **Search by Director**:
   - Enter or choose top directors (Christopher Nolan, Steven Spielberg, Quentin Tarantino, etc.).
   - Displays the **total count of titles directed** on Netflix.
   - Lists the complete filmography sorted by IMDb rating.

4. **Explore by Genre**:
   - 28 dynamic genre buttons (Drama, Comedy, Action, Sci-Fi, Thriller, Crime, etc.).
   - Filter by media type (All / Movies Only / Series Only).
   - Sort by IMDb rating, Hidden Gem score, popularity, or newest release.

5. **Top Rated Content**:
   - Curated leaderboards: Top Rated Movies, Top Rated Series, and Hidden Gems.

6. **Interactive Media Previews**:
   - In-app TMDb / YouTube video trailer popup.
   - Direct launch links to Netflix and IMDb.

---

## How to Run the Application

```bash
# 1. Navigate to the project directory
cd "C:\Users\mrtej\Desktop\netflix_111111"

# 2. Run the Flask server
python app.py
```

Open your browser and navigate to:
**`http://127.0.0.1:5000`**

---

## Contributor

- Sai Tej
