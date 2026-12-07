"""
NOVA STOCK — Backend API REST (Python / Flask + MySQL 8.0)
Communication avec le conteneur base de données via le réseau Docker Compose (DB_HOST=db).
"""

import os
import random
import string
from datetime import datetime, timezone
from decimal import Decimal

import pymysql
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# Configuration MySQL via variables d'environnement Docker Compose
DB_CONFIG = {
    "host": os.environ.get("DB_HOST", "db"),
    "port": int(os.environ.get("DB_PORT", "3306")),
    "user": os.environ.get("DB_USER", "appuser"),
    "password": os.environ.get("DB_PASSWORD", "apppassword"),
    "database": os.environ.get("DB_NAME", "products_db"),
    "charset": "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit": True,
    "connect_timeout": 5,
}

CATEGORY_COLORS = {
    "Audio": "#6366f1",
    "Informatique": "#0ea5e9",
    "Éclairage": "#f59e0b",
    "Mobilier": "#ec4899",
    "Accessoires": "#8b5cf6",
    "Autre": "#14b8a6",
}


def get_db_connection():
    """Ouvre une connexion MySQL vers le conteneur 'db'."""
    return pymysql.connect(**DB_CONFIG)


def serialize_product(row):
    """Normalise les types MySQL (Decimal, datetime) pour la sérialisation JSON."""
    if not row:
        return None
    price = float(row["price"]) if isinstance(row["price"], Decimal) else float(row["price"] or 0)
    stock = int(row["stock"])
    min_stock = int(row["min_stock"])

    if stock == 0:
        status = "out_of_stock"
    elif stock <= min_stock:
        status = "low_stock"
    else:
        status = "in_stock"

    return {
        "id": row["id"],
        "sku": row["sku"],
        "name": row["name"],
        "category": row["category"],
        "description": row["description"] or "",
        "price": round(price, 2),
        "stock": stock,
        "min_stock": min_stock,
        "supplier": row["supplier"] or "Studio Nova Supply",
        "accent_color": row["accent_color"] or CATEGORY_COLORS.get(row["category"], "#6366f1"),
        "stock_value": round(price * stock, 2),
        "status": status,
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None,
        "updated_at": row["updated_at"].isoformat() if row.get("updated_at") else None,
    }


def generate_sku(category):
    """Génère un code SKU lisible si non fourni."""
    prefix = "".join(ch for ch in category.upper() if ch.isalpha())[:3] or "PRD"
    suffix = "".join(random.choices(string.digits, k=4))
    return f"NV-{prefix}-{suffix}"


# =============================================================================
# Routes API REST
# =============================================================================

@app.route("/api/health", methods=["GET"])
def health_check():
    """Vérifie la santé de l'API Flask et la connectivité réelle vers MySQL (DB_HOST=db)."""
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT VERSION() AS mysql_version, DATABASE() AS current_db")
            db_info = cursor.fetchone()
            cursor.execute("SELECT COUNT(*) AS total FROM products")
            count_info = cursor.fetchone()
        conn.close()
        return jsonify({
            "status": "healthy",
            "service": "backend-flask",
            "db_host": DB_CONFIG["host"],
            "db_name": db_info["current_db"],
            "mysql_version": db_info["mysql_version"],
            "product_count": count_info["total"],
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }), 200
    except Exception as exc:
        return jsonify({
            "status": "unhealthy",
            "service": "backend-flask",
            "db_host": DB_CONFIG["host"],
            "error": str(exc),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }), 503


@app.route("/api/stats", methods=["GET"])
def get_stats():
    """Retourne les indicateurs analytiques temps réel de l'inventaire."""
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COUNT(*) AS total_products,
                    COALESCE(SUM(stock), 0) AS total_units,
                    COALESCE(SUM(price * stock), 0) AS total_value,
                    COALESCE(SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END), 0) AS out_of_stock,
                    COALESCE(SUM(CASE WHEN stock > 0 AND stock <= min_stock THEN 1 ELSE 0 END), 0) AS low_stock,
                    COALESCE(SUM(CASE WHEN stock > min_stock THEN 1 ELSE 0 END), 0) AS in_stock
                FROM products
            """)
            summary = cursor.fetchone()

            cursor.execute("""
                SELECT category, COUNT(*) AS count, COALESCE(SUM(stock), 0) AS units,
                       COALESCE(SUM(price * stock), 0) AS value
                FROM products
                GROUP BY category
                ORDER BY count DESC, category ASC
            """)
            categories = cursor.fetchall()
        conn.close()

        return jsonify({
            "total_products": int(summary["total_products"]),
            "total_units": int(summary["total_units"]),
            "total_value": round(float(summary["total_value"]), 2),
            "out_of_stock": int(summary["out_of_stock"]),
            "low_stock": int(summary["low_stock"]),
            "in_stock": int(summary["in_stock"]),
            "categories": [
                {
                    "category": c["category"],
                    "count": int(c["count"]),
                    "units": int(c["units"]),
                    "value": round(float(c["value"]), 2),
                }
                for c in categories
            ],
        }), 200
    except Exception as exc:
        return jsonify({"error": f"Erreur base de données : {exc}"}), 500


@app.route("/api/products", methods=["GET"])
def list_products():
    """GET /api/products — Liste les produits avec recherche, filtres et tri."""
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    status = request.args.get("status", "").strip()
    sort = request.args.get("sort", "newest").strip()

    query = "SELECT * FROM products WHERE 1=1"
    params = []

    if search:
        query += " AND (name LIKE %s OR sku LIKE %s OR description LIKE %s OR supplier LIKE %s)"
        like_term = f"%{search}%"
        params.extend([like_term, like_term, like_term, like_term])

    if category and category != "Toutes":
        query += " AND category = %s"
        params.append(category)

    if status == "out_of_stock":
        query += " AND stock = 0"
    elif status == "low_stock":
        query += " AND stock > 0 AND stock <= min_stock"
    elif status == "in_stock":
        query += " AND stock > min_stock"

    sort_map = {
        "newest": "id DESC",
        "oldest": "id ASC",
        "price_asc": "price ASC",
        "price_desc": "price DESC",
        "stock_asc": "stock ASC",
        "stock_desc": "stock DESC",
        "name_asc": "name ASC",
    }
    order_clause = sort_map.get(sort, "id DESC")
    query += f" ORDER BY {order_clause}"

    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            rows = cursor.fetchall()
        conn.close()
        return jsonify([serialize_product(r) for r in rows]), 200
    except Exception as exc:
        return jsonify({"error": f"Erreur lors de la lecture des produits : {exc}"}), 500


@app.route("/api/products/<int:product_id>", methods=["GET"])
def get_product(product_id):
    """GET /api/products/<id> — Récupère un produit par son identifiant."""
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM products WHERE id = %s", (product_id,))
            row = cursor.fetchone()
        conn.close()
        if not row:
            return jsonify({"error": "Produit introuvable."}), 404
        return jsonify(serialize_product(row)), 200
    except Exception as exc:
        return jsonify({"error": f"Erreur base de données : {exc}"}), 500


@app.route("/api/products", methods=["POST"])
def create_product():
    """POST /api/products — Ajoute un nouveau produit dans MySQL."""
    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    category = (data.get("category") or "Autre").strip()
    sku = (data.get("sku") or "").strip().upper() or generate_sku(category)
    description = (data.get("description") or "").strip()
    supplier = (data.get("supplier") or "Studio Nova Supply").strip()
    accent_color = (data.get("accent_color") or CATEGORY_COLORS.get(category, "#6366f1")).strip()

    if not name:
        return jsonify({"error": "Le nom du produit est obligatoire."}), 400

    try:
        price = float(data.get("price", 0))
        stock = int(data.get("stock", 0))
        min_stock = int(data.get("min_stock", 5))
    except (ValueError, TypeError):
        return jsonify({"error": "Prix, stock et seuil d'alerte doivent être numériques."}), 400

    if price < 0 or stock < 0 or min_stock < 0:
        return jsonify({"error": "Les valeurs de prix et de stock doivent être positives."}), 400

    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO products (sku, name, category, description, price, stock, min_stock, supplier, accent_color)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (sku, name, category, description, price, stock, min_stock, supplier, accent_color),
            )
            new_id = cursor.lastrowid
            cursor.execute("SELECT * FROM products WHERE id = %s", (new_id,))
            created = cursor.fetchone()
        conn.close()
        return jsonify(serialize_product(created)), 201
    except pymysql.err.IntegrityError:
        return jsonify({"error": f"Le code SKU '{sku}' existe déjà."}), 409
    except Exception as exc:
        return jsonify({"error": f"Erreur lors de la création : {exc}"}), 500


@app.route("/api/products/<int:product_id>", methods=["PUT"])
def update_product(product_id):
    """PUT /api/products/<id> — Modifie un produit existant (complet ou partiel)."""
    data = request.get_json(silent=True) or {}

    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM products WHERE id = %s", (product_id,))
            existing = cursor.fetchone()
            if not existing:
                conn.close()
                return jsonify({"error": "Produit introuvable."}), 404

            sku = (data.get("sku", existing["sku"]) or "").strip().upper()
            name = (data.get("name", existing["name"]) or "").strip()
            category = (data.get("category", existing["category"]) or "Autre").strip()
            description = (data.get("description", existing["description"]) or "").strip()
            supplier = (data.get("supplier", existing["supplier"]) or "Studio Nova Supply").strip()
            accent_color = (
                data.get("accent_color", existing["accent_color"])
                or CATEGORY_COLORS.get(category, "#6366f1")
            ).strip()

            if not name:
                conn.close()
                return jsonify({"error": "Le nom du produit ne peut pas être vide."}), 400

            try:
                price = float(data.get("price", existing["price"]))
                stock = int(data.get("stock", existing["stock"]))
                min_stock = int(data.get("min_stock", existing["min_stock"]))
            except (ValueError, TypeError):
                conn.close()
                return jsonify({"error": "Prix, stock et seuil doivent être numériques."}), 400

            if price < 0 or stock < 0 or min_stock < 0:
                conn.close()
                return jsonify({"error": "Prix et stock ne peuvent pas être négatifs."}), 400

            cursor.execute(
                """
                UPDATE products
                SET sku = %s, name = %s, category = %s, description = %s,
                    price = %s, stock = %s, min_stock = %s, supplier = %s, accent_color = %s
                WHERE id = %s
                """,
                (sku, name, category, description, price, stock, min_stock, supplier, accent_color, product_id),
            )
            cursor.execute("SELECT * FROM products WHERE id = %s", (product_id,))
            updated = cursor.fetchone()
        conn.close()
        return jsonify(serialize_product(updated)), 200
    except pymysql.err.IntegrityError:
        return jsonify({"error": "Ce code SKU est déjà utilisé par un autre produit."}), 409
    except Exception as exc:
        return jsonify({"error": f"Erreur lors de la modification : {exc}"}), 500


@app.route("/api/products/<int:product_id>", methods=["DELETE"])
def delete_product(product_id):
    """DELETE /api/products/<id> — Supprime un produit de MySQL."""
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM products WHERE id = %s", (product_id,))
            existing = cursor.fetchone()
            if not existing:
                conn.close()
                return jsonify({"error": "Produit introuvable."}), 404

            cursor.execute("DELETE FROM products WHERE id = %s", (product_id,))
        conn.close()
        return jsonify({
            "message": f"Produit '{existing['name']}' supprimé avec succès.",
            "deleted": serialize_product(existing),
        }), 200
    except Exception as exc:
        return jsonify({"error": f"Erreur lors de la suppression : {exc}"}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
