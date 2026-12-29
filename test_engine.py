from recommender_engine import NetflixRecommender

print("Initializing engine...")
engine = NetflixRecommender()

print("\n--- TEST 1: TITLE INFO ---")
t_info = engine.get_title_info('The Dark Knight')
if t_info:
    print(f"Title: {t_info['Title']} | Director: {t_info['Director']} | Rating: {t_info['IMDb Score']}")

print("\n--- TEST 2: HYBRID RECOMMENDATIONS (The Dark Knight) ---")
recs = engine.get_hybrid_recommendations('The Dark Knight', top_k=5, alpha=0.6, beta=0.4)
if 'recommendations' in recs:
    for r in recs['recommendations']:
        print(f"#{r['rank']} {r['title']} [{r['type']}] - Score: {r['final_score']}% (Content: {r['content_score']}%, Collab: {r['collab_score']}%)")

print("\n--- TEST 3: SEARCH BY DIRECTOR (Christopher Nolan) ---")
d_res = engine.search_by_director('Christopher Nolan')
print(f"Director: {d_res['director_name']} - Total Directed: {d_res['total_directed_count']}")
for t in d_res['titles'][:4]:
    print(f" -> {t['Title']} (IMDb: {t['IMDb Score']})")

print("\n--- TEST 4: SEARCH BY GENRE (Sci-Fi) ---")
g_res = engine.search_by_genre('Sci-Fi', limit=4)
print(f"Genre: {g_res['genre']} - Total titles: {g_res['total_count']}")
for t in g_res['titles']:
    print(f" -> {t['Title']} (IMDb: {t['IMDb Score']})")

print("\nAll tests completed successfully!")
