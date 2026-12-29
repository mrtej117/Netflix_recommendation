"""
Flask Web Application for Netflix Hybrid Recommendation System
Provides REST API endpoints and web interface for:
- Hybrid Title Recommendations (Content-based + Collaborative Filtering)
- Search by Title with complete metadata
- Search by Director (count of directed titles + full filmography)
- Search by Genre (filter by type, sort by rating/popularity)
- Top Rated Content (Top Movies, Top Series, Hidden Gems)
"""

import os

from flask import Flask, render_template, request, jsonify
from recommender_engine import NetflixRecommender

app = Flask(__name__)

# Initialize recommendation engine singleton
print("Initializing Netflix Recommendation Engine...")
engine = NetflixRecommender()
print("Engine ready!")

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/title/<path:title>")
def get_title(title):
    item = engine.get_title_info(title)
    if not item:
        return jsonify({"error": f"Title '{title}' not found"}), 404
    return jsonify(item)

@app.route("/api/search/title")
def search_title():
    query = request.args.get("q", "").strip()
    limit = int(request.args.get("limit", 10))
    results = engine.search_titles(query, limit=limit)
    return jsonify({"query": query, "count": len(results), "results": results})

@app.route("/api/recommend")
def get_recommendations():
    title = request.args.get("title", "").strip()
    if not title:
        return jsonify({"error": "Missing 'title' parameter"}), 400
    
    top_k = int(request.args.get("top_k", 10))
    alpha = float(request.args.get("alpha", 0.6))
    beta = float(request.args.get("beta", 0.4))

    result = engine.get_hybrid_recommendations(title, top_k=top_k, alpha=alpha, beta=beta)
    if "error" in result:
        return jsonify(result), 404
    return jsonify(result)

@app.route("/api/search/director")
def search_director():
    name = request.args.get("name", "").strip()
    if not name:
        return jsonify({"error": "Missing 'name' parameter"}), 400
    res = engine.search_by_director(name)
    return jsonify(res)

@app.route("/api/directors")
def get_directors():
    limit = int(request.args.get("limit", 50))
    dirs = engine.get_directors_list(limit=limit)
    return jsonify({"directors": dirs})

@app.route("/api/genres")
def get_genres():
    return jsonify({"genres": engine.genres_list})

@app.route("/api/search/genre")
def search_genre():
    genre = request.args.get("genre", "").strip()
    if not genre:
        return jsonify({"error": "Missing 'genre' parameter"}), 400
    media_type = request.args.get("type", "all")
    sort_by = request.args.get("sort", "imdb")
    page = int(request.args.get("page", 1))
    limit = int(request.args.get("limit", 24))

    res = engine.search_by_genre(genre, media_type=media_type, sort_by=sort_by, page=page, limit=limit)
    return jsonify(res)

@app.route("/api/top-rated")
def get_top_rated():
    limit = int(request.args.get("limit", 12))
    content = engine.get_top_rated_content(limit=limit)
    return jsonify(content)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
