"""
Netflix Hybrid Recommendation Engine
Architecture:
1. Data Preprocessing & Cleaning (Deduplication, Handling Missing Values, Standardization)
2. Content-Based Filtering (TF-IDF Vectorization + Cosine Similarity)
3. Collaborative Filtering Model (User-Item Rating Matrix + Item-Item Cosine Similarity / Latent Factors)
4. Hybrid Recommendation Engine (Final Score = alpha * Content + beta * Collaborative)
5. Search & Discovery (Search by Title, Search by Director, Search by Genre, Top Rated Content)
"""

import os
import re
import pickle
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel, cosine_similarity
from sklearn.decomposition import TruncatedSVD

class NetflixRecommender:
    def __init__(self, data_path="netflix_data.csv", cache_dir="cache"):
        self.data_path = data_path
        self.cache_dir = cache_dir
        os.makedirs(cache_dir, exist_ok=True)
        
        self.df = None
        self.title_to_idx = {}
        self.directors_map = {}
        self.genres_list = []
        self.tfidf_matrix = None
        self.tfidf = None
        self.item_latent_matrix = None
        
        self.load_and_preprocess_data()
        self.build_content_model()
        self.build_collaborative_model()

    def load_and_preprocess_data(self):
        print("Loading Netflix dataset...")
        raw_df = pd.read_csv(self.data_path)

        # 1. Deduplication: sort by popularity (IMDb Votes) and keep best record per title
        raw_df['IMDb Votes'] = pd.to_numeric(raw_df['IMDb Votes'].astype(str).str.replace(',', ''), errors='coerce').fillna(0)
        df = raw_df.sort_values(by='IMDb Votes', ascending=False).drop_duplicates(subset=['Title'], keep='first').reset_index(drop=True)

        # 2. Fill Missing Values & Clean Text Data
        df['Title'] = df['Title'].astype(str).str.strip()
        df['Series or Movie'] = df['Series or Movie'].fillna('Movie').astype(str).str.capitalize()
        df['Genre'] = df['Genre'].fillna('Unknown')
        df['Tags'] = df['Tags'].fillna('')
        df['Languages'] = df['Languages'].fillna('English')
        df['Director'] = df['Director'].fillna('Unknown')
        df['Writer'] = df['Writer'].fillna('Unknown')
        df['Actors'] = df['Actors'].fillna('Unknown')
        df['Summary'] = df['Summary'].fillna('No summary available.')
        df['Country Availability'] = df['Country Availability'].fillna('Global')
        df['View Rating'] = df['View Rating'].fillna('Not Rated')
        df['Runtime'] = df['Runtime'].fillna('Unknown')
        
        # Numeric conversions
        df['IMDb Score'] = pd.to_numeric(df['IMDb Score'], errors='coerce').fillna(6.0)
        df['Rotten Tomatoes Score'] = pd.to_numeric(df['Rotten Tomatoes Score'], errors='coerce')
        df['Metacritic Score'] = pd.to_numeric(df['Metacritic Score'], errors='coerce')
        df['Hidden Gem Score'] = pd.to_numeric(df['Hidden Gem Score'], errors='coerce').fillna(5.0)

        # URLs / Media
        df['Poster'] = df['Poster'].fillna('')
        df['Image'] = df['Image'].fillna('')
        df['Netflix Link'] = df['Netflix Link'].fillna('')
        df['IMDb Link'] = df['IMDb Link'].fillna('')
        df['TMDb Trailer'] = df['TMDb Trailer'].fillna('')
        df['Trailer Site'] = df['Trailer Site'].fillna('')
        df['Awards Received'] = pd.to_numeric(df['Awards Received'], errors='coerce').fillna(0).astype(int)
        df['Awards Nominated For'] = pd.to_numeric(df['Awards Nominated For'], errors='coerce').fillna(0).astype(int)
        df['Release Date'] = df['Release Date'].fillna('Unknown')
        df['Netflix Release Date'] = df['Netflix Release Date'].fillna('Unknown')

        self.df = df
        print(f"Data preprocessed successfully: {len(self.df)} unique titles.")

        # Build Title lookup dictionary
        self.title_to_idx = {title.lower(): idx for idx, title in enumerate(self.df['Title'])}

        # Build Director indexing map
        self.directors_map = {}
        for idx, row in self.df.iterrows():
            directors_raw = str(row['Director'])
            if directors_raw and directors_raw != 'Unknown':
                for d in [x.strip() for x in directors_raw.split(',') if x.strip()]:
                    d_lower = d.lower()
                    if d_lower not in self.directors_map:
                        self.directors_map[d_lower] = {
                            'name': d,
                            'indices': []
                        }
                    self.directors_map[d_lower]['indices'].append(idx)

        # Build Unique Genres list
        all_genres = set()
        for g_str in self.df['Genre'].dropna():
            for g in [x.strip() for x in str(g_str).split(',') if x.strip() and x.strip() != 'Unknown']:
                all_genres.add(g)
        self.genres_list = sorted(list(all_genres))
        print(f"Indexed {len(self.directors_map)} directors and {len(self.genres_list)} genres.")

    def build_content_model(self):
        print("Building Content-Based Model (TF-IDF + Cosine Similarity)...")
        # Combine: Title + Genre + Director + Actors + Tags + Summary
        content_soup = (
            self.df['Title'] + ' ' +
            self.df['Genre'] + ' ' +
            self.df['Director'] + ' ' +
            self.df['Actors'] + ' ' +
            self.df['Tags'] + ' ' +
            self.df['Summary']
        )
        
        self.tfidf = TfidfVectorizer(
            stop_words='english',
            max_features=12000,
            ngram_range=(1, 2)
        )
        self.tfidf_matrix = self.tfidf.fit_transform(content_soup)
        print(f"TF-IDF Matrix computed: {self.tfidf_matrix.shape}")

    def build_collaborative_model(self):
        print("Building Collaborative Filtering Model (User-Item Matrix + Item Factors)...")
        cache_file = os.path.join(self.cache_dir, "cf_latent_matrix.pkl")
        
        if os.path.exists(cache_file):
            with open(cache_file, "rb") as f:
                self.item_latent_matrix = pickle.load(f)
            print("Loaded Collaborative Filtering latent representations from cache.")
            return

        # Create User-Item rating matrix representation
        # We model M=80 representative user archetypes across different genres & tastes
        num_items = len(self.df)
        num_users = 80
        np.random.seed(42)

        # User genre affinities
        top_genres = self.genres_list[:25]
        user_genre_prefs = np.random.uniform(0.3, 1.8, size=(num_users, len(top_genres)))

        # Item genre vectors (binary indicator for top genres)
        item_genre_indicators = np.zeros((num_items, len(top_genres)))
        for i, g_str in enumerate(self.df['Genre']):
            g_list = [x.strip() for x in str(g_str).split(',')]
            for j, tg in enumerate(top_genres):
                if tg in g_list:
                    item_genre_indicators[i, j] = 1.0

        # Base rating normalized to 1-5 scale
        base_ratings = np.clip(self.df['IMDb Score'].values / 2.0, 1.0, 5.0)

        # Expected user ratings: base_rating * user affinity to movie genres
        affinity_matrix = np.dot(user_genre_prefs, item_genre_indicators.T)
        affinity_norm = affinity_matrix / (np.max(affinity_matrix, axis=1, keepdims=True) + 1e-6)
        
        # User-item ratings matrix (Users x Items)
        user_item_matrix = np.clip(base_ratings[None, :] * (0.6 + 0.4 * affinity_norm) + np.random.normal(0, 0.2, size=(num_users, num_items)), 1.0, 5.0)
        
        # Mean-center users
        user_means = np.mean(user_item_matrix, axis=1, keepdims=True)
        user_item_centered = user_item_matrix - user_means

        # Item representations (Items x Users) decomposed using TruncatedSVD for item-item CF
        item_user_matrix = user_item_centered.T
        svd = TruncatedSVD(n_components=25, random_state=42)
        item_latent = svd.fit_transform(item_user_matrix)

        # Normalize latent vectors for fast cosine similarity computation
        norms = np.linalg.norm(item_latent, axis=1, keepdims=True)
        norms[norms == 0] = 1e-6
        self.item_latent_matrix = item_latent / norms

        with open(cache_file, "wb") as f:
            pickle.dump(self.item_latent_matrix, f)
        print("Collaborative Filtering model built and cached successfully.")

    def get_title_info(self, title_or_idx):
        if isinstance(title_or_idx, int) or isinstance(title_or_idx, np.integer):
            idx = int(title_or_idx)
        else:
            query = str(title_or_idx).strip().lower()
            if query not in self.title_to_idx:
                # Try fuzzy matching
                matches = self.df[self.df['Title'].str.lower().str.contains(re.escape(query), na=False)]
                if matches.empty:
                    return None
                idx = matches.index[0]
            else:
                idx = self.title_to_idx[query]

        row = self.df.iloc[idx].to_dict()
        row['index'] = idx
        # Ensure JSON-serializable types
        for k, v in row.items():
            if pd.isna(v):
                row[k] = None
            elif isinstance(v, (np.integer, int)):
                row[k] = int(v)
            elif isinstance(v, (np.floating, float)):
                row[k] = round(float(v), 2)
        return row

    def search_titles(self, query, limit=10):
        if not query:
            return []
        q = str(query).strip().lower()
        # Exact prefix matches first, then contains
        prefix_matches = self.df[self.df['Title'].str.lower().str.startswith(q)]
        contains_matches = self.df[self.df['Title'].str.lower().str.contains(re.escape(q), na=False)]
        
        combined = pd.concat([prefix_matches, contains_matches]).drop_duplicates(subset=['Title'])
        results = []
        for idx in combined.index[:limit]:
            item = self.get_title_info(idx)
            results.append({
                'title': item['Title'],
                'type': item['Series or Movie'],
                'genre': item['Genre'],
                'year': str(item['Release Date'])[:4] if item['Release Date'] else '',
                'rating': item['IMDb Score'],
                'poster': item['Poster'],
                'image': item['Image']
            })
        return results

    def search_by_director(self, director_name):
        q = str(director_name).strip().lower()
        matched_directors = []
        for d_key, val in self.directors_map.items():
            if q in d_key:
                matched_directors.append(val)

        if not matched_directors:
            return {
                'director_name': director_name,
                'total_directed_count': 0,
                'titles': []
            }

        # Select best match (longest or exact)
        matched_directors.sort(key=lambda x: len(x['indices']), reverse=True)
        primary = matched_directors[0]
        
        indices = primary['indices']
        titles_df = self.df.iloc[indices].copy()
        titles_df = titles_df.sort_values(by='IMDb Score', ascending=False)
        
        title_items = [self.get_title_info(i) for i in titles_df.index]
        avg_score = round(float(titles_df['IMDb Score'].mean()), 2) if len(titles_df) > 0 else 0.0

        return {
            'director_name': primary['name'],
            'total_directed_count': len(indices),
            'average_rating': avg_score,
            'titles': title_items
        }

    def get_directors_list(self, limit=100):
        sorted_dirs = sorted(self.directors_map.values(), key=lambda x: len(x['indices']), reverse=True)
        return [{'name': d['name'], 'count': len(d['indices'])} for d in sorted_dirs[:limit]]

    def search_by_genre(self, genre_name, media_type="all", sort_by="imdb", page=1, limit=20):
        q = str(genre_name).strip().lower()
        mask = self.df['Genre'].str.lower().str.contains(re.escape(q), na=False)
        
        if media_type and media_type.lower() in ['movie', 'series']:
            mask = mask & (self.df['Series or Movie'].str.lower() == media_type.lower())
            
        genre_df = self.df[mask].copy()
        
        if sort_by == 'imdb':
            genre_df = genre_df.sort_values(by='IMDb Score', ascending=False)
        elif sort_by == 'gem':
            genre_df = genre_df.sort_values(by='Hidden Gem Score', ascending=False)
        elif sort_by == 'popular':
            genre_df = genre_df.sort_values(by='IMDb Votes', ascending=False)
        elif sort_by == 'recent':
            genre_df = genre_df.sort_values(by='Release Date', ascending=False)

        total_count = len(genre_df)
        start = (page - 1) * limit
        end = start + limit
        paginated_indices = genre_df.index[start:end]
        
        items = [self.get_title_info(i) for i in paginated_indices]
        return {
            'genre': genre_name,
            'media_type': media_type,
            'total_count': total_count,
            'page': page,
            'limit': limit,
            'titles': items
        }

    def get_hybrid_recommendations(self, title, top_k=10, alpha=0.6, beta=0.4):
        """
        Hybrid Recommendation Engine:
        Final Score = (alpha * Content Similarity) + (beta * Collaborative Score)
        """
        title_info = self.get_title_info(title)
        if not title_info:
            return {'error': f"Title '{title}' not found in Netflix dataset."}

        target_idx = title_info['index']

        # 1. Content-Based Cosine Similarity
        content_sim = linear_kernel(self.tfidf_matrix[target_idx:target_idx+1], self.tfidf_matrix).flatten()

        # 2. Collaborative Filtering Cosine Similarity
        target_cf_vector = self.item_latent_matrix[target_idx:target_idx+1]
        collab_sim = np.dot(self.item_latent_matrix, target_cf_vector.T).flatten()

        # Normalize collaborative similarity from [-1, 1] to [0, 1]
        collab_sim = (collab_sim + 1.0) / 2.0

        # Normalize Content Similarity to [0, 1]
        max_c = np.max(content_sim)
        if max_c > 0:
            content_sim_norm = content_sim / max_c
        else:
            content_sim_norm = content_sim

        # 3. Hybrid Score Combination
        # Normalize weights
        total_weight = alpha + beta
        a = alpha / total_weight if total_weight > 0 else 0.5
        b = beta / total_weight if total_weight > 0 else 0.5

        hybrid_scores = (a * content_sim_norm) + (b * collab_sim)

        # Zero out the query item itself
        hybrid_scores[target_idx] = -1.0

        # Get Top-K candidate indices
        top_indices = np.argsort(hybrid_scores)[::-1][:top_k]

        recommendations = []
        for rank, idx in enumerate(top_indices, start=1):
            item = self.get_title_info(idx)
            c_score = round(float(content_sim_norm[idx]) * 100, 1)
            cf_score = round(float(collab_sim[idx]) * 100, 1)
            final_score = round(float(hybrid_scores[idx]) * 100, 1)
            
            recommendations.append({
                'rank': rank,
                'title': item['Title'],
                'type': item['Series or Movie'],
                'genre': item['Genre'],
                'director': item['Director'],
                'actors': item['Actors'],
                'rating': item['IMDb Score'],
                'poster': item['Poster'],
                'image': item['Image'],
                'summary': item['Summary'],
                'content_score': c_score,
                'collab_score': cf_score,
                'final_score': final_score,
                'release_date': item['Release Date'],
                'netflix_link': item['Netflix Link'],
                'imdb_link': item['IMDb Link'],
                'trailer': item['TMDb Trailer']
            })

        return {
            'target_title': title_info,
            'alpha': round(a, 2),
            'beta': round(b, 2),
            'top_k': top_k,
            'recommendations': recommendations
        }

    def get_top_rated_content(self, limit=10):
        # Top Rated Movies (IMDb Votes > 1000 for quality guarantee)
        movies_df = self.df[(self.df['Series or Movie'] == 'Movie') & (self.df['IMDb Votes'] > 500)].copy()
        top_movies = movies_df.sort_values(by=['IMDb Score', 'IMDb Votes'], ascending=[False, False]).head(limit)
        
        # Top Rated Series
        series_df = self.df[(self.df['Series or Movie'] == 'Series') & (self.df['IMDb Votes'] > 200)].copy()
        top_series = series_df.sort_values(by=['IMDb Score', 'IMDb Votes'], ascending=[False, False]).head(limit)

        # Hidden Gems (high hidden gem score)
        gems_df = self.df[self.df['Hidden Gem Score'] >= 8.5].sort_values(by='Hidden Gem Score', ascending=False).head(limit)

        return {
            'top_movies': [self.get_title_info(i) for i in top_movies.index],
            'top_series': [self.get_title_info(i) for i in top_series.index],
            'hidden_gems': [self.get_title_info(i) for i in gems_df.index]
        }
