/**
 * NOVA STOCK — Application Frontend (JavaScript ES6+)
 * Communique avec le backend Flask via le reverse proxy Nginx (/api/...)
 */

const API_BASE = "/api";

const CATEGORY_COLORS = {
    Audio: "#6366f1",
    Informatique: "#0ea5e9",
    "Éclairage": "#f59e0b",
    Mobilier: "#ec4899",
    Accessoires: "#8b5cf6",
    Autre: "#14b8a6",
};

const CATEGORY_ICONS = {
    Audio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`,
    Informatique: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
    "Éclairage": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>`,
    Mobilier: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 11V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v4"/><path d="M2 11h20v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5z"/><path d="M5 18v3M19 18v3"/></svg>`,
    Accessoires: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/></svg>`,
    Autre: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
};

const state = {
    products: [],
    stats: null,
    health: null,
    selectedCategory: "Toutes",
    search: "",
    status: "",
    sort: "newest",
    viewMode: "grid",
    editingProductId: null,
    deletingProductId: null,
};

// Helpers de formatage
const formatCurrency = (value) =>
    new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(value) || 0);

const escapeHtml = (str) =>
    String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const statusLabel = (status) => {
    if (status === "out_of_stock") return "Rupture";
    if (status === "low_stock") return "Stock faible";
    return "En stock";
};

// Notifications Toast
function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(20px)";
        toast.style.transition = "all 0.25s ease";
        setTimeout(() => toast.remove(), 260);
    }, 3200);
}

// Appels API REST
async function apiFetch(endpoint, options = {}) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload.error || `Erreur HTTP ${response.status}`);
    }
    return payload;
}

async function checkHealth() {
    const badge = document.getElementById("healthBadge");
    const text = document.getElementById("healthText");
    try {
        const data = await apiFetch("/health");
        state.health = data;
        badge.className = "health-pill healthy";
        text.textContent = `API & MySQL connectés (${data.db_host})`;
        renderHealthModal();
    } catch (err) {
        state.health = { status: "unhealthy", error: err.message };
        badge.className = "health-pill unhealthy";
        text.textContent = "Backend hors ligne";
        renderHealthModal();
    }
}

async function loadStats() {
    try {
        state.stats = await apiFetch("/stats");
        renderKpis();
        renderCategoryDistribution();
    } catch (err) {
        console.error("Erreur stats:", err);
    }
}

async function loadProducts() {
    const params = new URLSearchParams();
    if (state.search) params.set("search", state.search);
    if (state.selectedCategory && state.selectedCategory !== "Toutes") {
        params.set("category", state.selectedCategory);
    }
    if (state.status) params.set("status", state.status);
    if (state.sort) params.set("sort", state.sort);

    try {
        const query = params.toString() ? `?${params.toString()}` : "";
        state.products = await apiFetch(`/products${query}`);
        renderProducts();
    } catch (err) {
        showToast(`Impossible de charger les produits : ${err.message}`, "error");
    }
}

async function refreshAll() {
    await Promise.all([loadStats(), loadProducts(), checkHealth()]);
}

// Rendu des KPIs
function renderKpis() {
    const s = state.stats;
    if (!s) return;

    document.getElementById("kpiTotalProducts").textContent = s.total_products;
    document.getElementById("kpiCategoriesMeta").textContent = `${s.categories.length} catégorie(s) actives`;
    document.getElementById("kpiTotalUnits").textContent = s.total_units.toLocaleString("fr-FR");
    document.getElementById("kpiInStockMeta").textContent = `${s.in_stock} en niveau optimal`;
    document.getElementById("kpiTotalValue").textContent = formatCurrency(s.total_value);

    const alertCount = s.low_stock + s.out_of_stock;
    document.getElementById("kpiAlerts").textContent = alertCount;
    document.getElementById("kpiAlertsMeta").textContent = `${s.low_stock} faible(s) • ${s.out_of_stock} rupture(s)`;
}

// Rendu de la barre de répartition et des filtres de catégories
function renderCategoryDistribution() {
    const s = state.stats;
    const bar = document.getElementById("categoryBar");
    const chips = document.getElementById("categoryChips");
    if (!s) return;

    const total = s.total_products || 1;
    bar.innerHTML = s.categories
        .map((c) => {
            const pct = Math.max(4, (c.count / total) * 100);
            const color = CATEGORY_COLORS[c.category] || "#6366f1";
            return `<div class="dist-segment" style="width:${pct}%;background:${color}" title="${escapeHtml(c.category)} : ${c.count} produit(s) (${formatCurrency(c.value)})" data-cat="${escapeHtml(c.category)}"></div>`;
        })
        .join("");

    const allChips = [
        { category: "Toutes", count: s.total_products, color: "#94a3b8" },
        ...s.categories.map((c) => ({
            category: c.category,
            count: c.count,
            color: CATEGORY_COLORS[c.category] || "#6366f1",
        })),
    ];

    chips.innerHTML = allChips
        .map(
            (item) => `
            <button type="button" class="cat-chip ${state.selectedCategory === item.category ? "active" : ""}" data-cat="${escapeHtml(item.category)}">
                <span class="cat-dot" style="background:${item.color}"></span>
                <span>${escapeHtml(item.category)}</span>
                <span class="cat-count">${item.count}</span>
            </button>
        `
        )
        .join("");

    const onSelectCat = (el) => {
        const cat = el.dataset.cat;
        if (!cat) return;
        state.selectedCategory = state.selectedCategory === cat && cat !== "Toutes" ? "Toutes" : cat;
        renderCategoryDistribution();
        loadProducts();
    };

    chips.querySelectorAll(".cat-chip").forEach((btn) => btn.addEventListener("click", () => onSelectCat(btn)));
    bar.querySelectorAll(".dist-segment").forEach((seg) => seg.addEventListener("click", () => onSelectCat(seg)));
}

// Génération HTML d'une carte produit (utilisée dans la grille et dans l'aperçu temps réel)
function buildProductCardInner(p, isPreview = false) {
    const color = p.accent_color || CATEGORY_COLORS[p.category] || "#6366f1";
    const icon = CATEGORY_ICONS[p.category] || CATEGORY_ICONS.Autre;
    const ratio = p.min_stock > 0 ? Math.min(100, Math.round((p.stock / (p.min_stock * 3)) * 100)) : p.stock > 0 ? 100 : 0;
    const stockVal = (Number(p.price) || 0) * (Number(p.stock) || 0);

    return `
        <div class="card-accent-bar" style="--card-accent:${escapeHtml(color)}"></div>
        <div class="card-body">
            <div class="card-top">
                <div class="card-identity">
                    <span class="category-badge-icon" style="--card-accent:${escapeHtml(color)}">${icon}</span>
                    <div>
                        <div class="sku-tag">${escapeHtml(p.sku || "AUTO-SKU")}</div>
                        <div class="category-label" style="--card-accent:${escapeHtml(color)}">${escapeHtml(p.category)}</div>
                    </div>
                </div>
                <span class="status-badge ${p.status}">${statusLabel(p.status)}</span>
            </div>

            <h3 class="product-name">${escapeHtml(p.name || "Nom du produit")}</h3>
            <p class="product-supplier">Fournisseur : ${escapeHtml(p.supplier || "Studio Nova Supply")}</p>
            <p class="product-desc">${escapeHtml(p.description || "Aucune description renseignée pour cette référence.")}</p>

            <div class="price-row">
                <span class="product-price">${formatCurrency(p.price)}</span>
                <span class="stock-value-tag">Stock : ${formatCurrency(stockVal)}</span>
            </div>

            <div class="stock-control">
                <div class="stock-control-top">
                    <span class="stock-numbers"><strong>${p.stock}</strong> unités <span style="opacity:.65">(seuil ${p.min_stock})</span></span>
                    ${
                        isPreview
                            ? `<span class="sku-tag">Aperçu</span>`
                            : `<div class="stepper">
                                   <button type="button" class="step-btn" data-action="dec" data-id="${p.id}" ${p.stock <= 0 ? "disabled" : ""} title="Retirer 1 unité">−</button>
                                   <button type="button" class="step-btn" data-action="inc" data-id="${p.id}" title="Ajouter 1 unité">+</button>
                               </div>`
                    }
                </div>
                <div class="stock-meter">
                    <div class="stock-meter-fill ${p.status}" style="width:${p.stock === 0 ? 4 : Math.max(8, ratio)}%"></div>
                </div>
            </div>

            ${
                isPreview
                    ? ""
                    : `<div class="card-actions">
                           <button type="button" class="card-btn edit" data-action="edit" data-id="${p.id}">
                               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                               Modifier
                           </button>
                           <button type="button" class="card-btn delete" data-action="delete" data-id="${p.id}">
                               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                               Supprimer
                           </button>
                       </div>`
            }
        </div>
    `;
}

// Rendu des produits (Grille ou Tableau)
function renderProducts() {
    const container = document.getElementById("productsContainer");
    const emptyState = document.getElementById("emptyState");
    const summaryText = document.getElementById("catalogSummaryText");

    summaryText.textContent = `${state.products.length} produit(s) affiché(s) • Synchronisé avec MySQL 8.0`;

    if (state.products.length === 0) {
        container.innerHTML = "";
        emptyState.classList.remove("hidden");
        return;
    }

    emptyState.classList.add("hidden");

    if (state.viewMode === "grid") {
        container.className = "products-grid";
        container.innerHTML = state.products
            .map((p) => `<article class="product-card" data-product-id="${p.id}">${buildProductCardInner(p)}</article>`)
            .join("");
    } else {
        container.className = "products-grid";
        container.innerHTML = `
            <div class="products-table-wrapper">
                <table class="products-table">
                    <thead>
                        <tr>
                            <th>Produit</th>
                            <th>SKU</th>
                            <th>Catégorie</th>
                            <th>Prix</th>
                            <th>Stock</th>
                            <th>Statut</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${state.products
                            .map(
                                (p) => `
                            <tr>
                                <td>
                                    <div class="table-name-cell">
                                        <span class="table-color-dot" style="background:${escapeHtml(p.accent_color)}"></span>
                                        <div>
                                            <strong>${escapeHtml(p.name)}</strong>
                                            <div style="font-size:.76rem;color:var(--text-muted)">${escapeHtml(p.supplier)}</div>
                                        </div>
                                    </div>
                                </td>
                                <td><span class="sku-tag">${escapeHtml(p.sku)}</span></td>
                                <td>${escapeHtml(p.category)}</td>
                                <td><strong>${formatCurrency(p.price)}</strong></td>
                                <td>
                                    <div class="stepper">
                                        <button type="button" class="step-btn" data-action="dec" data-id="${p.id}" ${p.stock <= 0 ? "disabled" : ""}>−</button>
                                        <strong style="min-width:26px;text-align:center">${p.stock}</strong>
                                        <button type="button" class="step-btn" data-action="inc" data-id="${p.id}">+</button>
                                    </div>
                                </td>
                                <td><span class="status-badge ${p.status}">${statusLabel(p.status)}</span></td>
                                <td>
                                    <div class="table-actions">
                                        <button type="button" class="card-btn edit" data-action="edit" data-id="${p.id}">Modifier</button>
                                        <button type="button" class="card-btn delete" data-action="delete" data-id="${p.id}">Supprimer</button>
                                    </div>
                                </td>
                            </tr>`
                            )
                            .join("")}
                    </tbody>
                </table>
            </div>
        `;
    }

    bindProductActions();
}

function bindProductActions() {
    const container = document.getElementById("productsContainer");
    container.querySelectorAll("[data-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const id = Number(btn.dataset.id);
            const action = btn.dataset.action;
            const product = state.products.find((p) => p.id === id);
            if (!product) return;

            if (action === "edit") openProductModal(product);
            else if (action === "delete") openDeleteModal(product);
            else if (action === "inc") adjustStock(product, 1);
            else if (action === "dec") adjustStock(product, -1);
        });
    });
}

// Ajustement rapide du stock via PUT /api/products/:id
async function adjustStock(product, delta) {
    const newStock = Math.max(0, product.stock + delta);
    if (newStock === product.stock) return;
    try {
        await apiFetch(`/products/${product.id}`, {
            method: "PUT",
            body: JSON.stringify({ stock: newStock }),
        });
        showToast(`Stock de « ${product.name} » mis à jour : ${newStock} unités.`, "success");
        await Promise.all([loadStats(), loadProducts()]);
    } catch (err) {
        showToast(err.message, "error");
    }
}

// Modale Produit (Ajout & Modification) + Aperçu Temps Réel
function updateLivePreview() {
    const price = parseFloat(document.getElementById("inputPrice").value) || 0;
    const stock = parseInt(document.getElementById("inputStock").value, 10) || 0;
    const minStock = parseInt(document.getElementById("inputMinStock").value, 10) || 5;
    const status = stock === 0 ? "out_of_stock" : stock <= minStock ? "low_stock" : "in_stock";

    const previewData = {
        sku: document.getElementById("inputSku").value.trim().toUpperCase() || "NV-AUTO-2026",
        name: document.getElementById("inputName").value.trim() || "Nouveau produit créatif",
        category: document.getElementById("inputCategory").value,
        supplier: document.getElementById("inputSupplier").value.trim() || "Studio Nova Supply",
        description:
            document.getElementById("inputDescription").value.trim() ||
            "L'aperçu de votre carte produit s'actualise automatiquement pendant la saisie.",
        price,
        stock,
        min_stock: minStock,
        accent_color: document.getElementById("inputAccentColor").value,
        status,
    };

    document.getElementById("livePreviewCard").innerHTML = buildProductCardInner(previewData, true);
}

function selectColorSwatch(color) {
    document.getElementById("inputAccentColor").value = color;
    document.querySelectorAll("#colorSwatches .swatch").forEach((sw) => {
        sw.classList.toggle("active", sw.dataset.color === color);
    });
    updateLivePreview();
}

function openProductModal(product = null) {
    const modal = document.getElementById("productModal");
    const isEdit = Boolean(product);
    state.editingProductId = isEdit ? product.id : null;

    document.getElementById("modalTitle").textContent = isEdit ? "Modifier le produit" : "Ajouter un nouveau produit";
    document.getElementById("modalSubtitle").textContent = isEdit
        ? `Mise à jour de la référence #${product.id} via PUT /api/products/${product.id}`
        : "Création d'une référence via POST /api/products dans MySQL 8.0";
    document.getElementById("saveProductBtn").textContent = isEdit ? "Enregistrer les modifications" : "Créer le produit";

    document.getElementById("productId").value = isEdit ? product.id : "";
    document.getElementById("inputName").value = isEdit ? product.name : "";
    document.getElementById("inputSku").value = isEdit ? product.sku : "";
    document.getElementById("inputCategory").value = isEdit ? product.category : "Audio";
    document.getElementById("inputSupplier").value = isEdit ? product.supplier : "Studio Nova Supply";
    document.getElementById("inputPrice").value = isEdit ? product.price : "";
    document.getElementById("inputStock").value = isEdit ? product.stock : "10";
    document.getElementById("inputMinStock").value = isEdit ? product.min_stock : "5";
    document.getElementById("inputDescription").value = isEdit ? product.description : "";

    selectColorSwatch(isEdit ? product.accent_color : "#6366f1");
    modal.classList.remove("hidden");
    document.getElementById("inputName").focus();
}

function closeProductModal() {
    document.getElementById("productModal").classList.add("hidden");
    state.editingProductId = null;
}

async function handleProductSubmit(event) {
    event.preventDefault();
    const payload = {
        name: document.getElementById("inputName").value.trim(),
        sku: document.getElementById("inputSku").value.trim(),
        category: document.getElementById("inputCategory").value,
        supplier: document.getElementById("inputSupplier").value.trim(),
        price: parseFloat(document.getElementById("inputPrice").value),
        stock: parseInt(document.getElementById("inputStock").value, 10),
        min_stock: parseInt(document.getElementById("inputMinStock").value, 10) || 5,
        accent_color: document.getElementById("inputAccentColor").value,
        description: document.getElementById("inputDescription").value.trim(),
    };

    const btn = document.getElementById("saveProductBtn");
    btn.disabled = true;

    try {
        if (state.editingProductId) {
            const updated = await apiFetch(`/products/${state.editingProductId}`, {
                method: "PUT",
                body: JSON.stringify(payload),
            });
            showToast(`Produit « ${updated.name} » modifié avec succès.`, "success");
        } else {
            const created = await apiFetch("/products", {
                method: "POST",
                body: JSON.stringify(payload),
            });
            showToast(`Produit « ${created.name} » (${created.sku}) ajouté !`, "success");
        }
        closeProductModal();
        await refreshAll();
    } catch (err) {
        showToast(err.message, "error");
    } finally {
        btn.disabled = false;
    }
}

// Modale Suppression
function openDeleteModal(product) {
    state.deletingProductId = product.id;
    document.getElementById("deleteProductName").textContent = `${product.name} (${product.sku})`;
    document.getElementById("deleteModal").classList.remove("hidden");
}

function closeDeleteModal() {
    state.deletingProductId = null;
    document.getElementById("deleteModal").classList.add("hidden");
}

async function confirmDelete() {
    if (!state.deletingProductId) return;
    const btn = document.getElementById("confirmDeleteBtn");
    btn.disabled = true;
    try {
        const res = await apiFetch(`/products/${state.deletingProductId}`, { method: "DELETE" });
        showToast(res.message || "Produit supprimé.", "success");
        closeDeleteModal();
        await refreshAll();
    } catch (err) {
        showToast(err.message, "error");
    } finally {
        btn.disabled = false;
    }
}

// Modale Diagnostic Docker
function renderHealthModal() {
    const body = document.getElementById("healthDetailsBody");
    const h = state.health;
    if (!h) return;

    if (h.status === "healthy") {
        body.innerHTML = `
            <p style="margin-bottom:14px">La chaîne complète <strong>Frontend (Nginx) → Backend (Flask) → Base de données (MySQL 8.0)</strong> est opérationnelle.</p>
            <ul class="diag-list">
                <li><span>Statut global</span><strong style="color:var(--emerald)">Opérationnel (200 OK)</strong></li>
                <li><span>Service API</span><code>${escapeHtml(h.service)}</code></li>
                <li><span>Hôte MySQL (DB_HOST)</span><code>${escapeHtml(h.db_host)}</code></li>
                <li><span>Base de données</span><code>${escapeHtml(h.db_name)}</code></li>
                <li><span>Version MySQL</span><code>${escapeHtml(h.mysql_version)}</code></li>
                <li><span>Produits en base</span><strong>${h.product_count}</strong></li>
            </ul>
        `;
    } else {
        body.innerHTML = `
            <p style="color:var(--rose);margin-bottom:10px"><strong>Erreur de connexion au backend ou à MySQL</strong></p>
            <p><code>${escapeHtml(h.error || "Service indisponible")}</code></p>
        `;
    }
}

// Thème Sombre / Clair
function initTheme() {
    const saved = localStorage.getItem("novastock-theme") || "dark";
    applyTheme(saved);
}

function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("novastock-theme", theme);
    document.getElementById("themeIconSun").classList.toggle("hidden", theme === "light");
    document.getElementById("themeIconMoon").classList.toggle("hidden", theme === "dark");
}

// Initialisation des événements
function initEvents() {
    document.getElementById("openAddModalBtn").addEventListener("click", () => openProductModal(null));
    document.getElementById("closeProductModal").addEventListener("click", closeProductModal);
    document.getElementById("cancelProductModal").addEventListener("click", closeProductModal);
    document.getElementById("productForm").addEventListener("submit", handleProductSubmit);

    // Aperçu en direct sur chaque modification de champ
    ["inputName", "inputSku", "inputCategory", "inputSupplier", "inputPrice", "inputStock", "inputMinStock", "inputDescription"].forEach(
        (id) => document.getElementById(id).addEventListener("input", updateLivePreview)
    );

    document.querySelectorAll("#colorSwatches .swatch").forEach((sw) =>
        sw.addEventListener("click", () => selectColorSwatch(sw.dataset.color))
    );

    // Suppression
    document.getElementById("closeDeleteModal").addEventListener("click", closeDeleteModal);
    document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeleteModal);
    document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);

    // Diagnostic Docker
    const healthModal = document.getElementById("healthModal");
    document.getElementById("healthBadge").addEventListener("click", () => {
        checkHealth();
        healthModal.classList.remove("hidden");
    });
    document.getElementById("closeHealthModal").addEventListener("click", () => healthModal.classList.add("hidden"));
    document.getElementById("okHealthBtn").addEventListener("click", () => healthModal.classList.add("hidden"));
    document.getElementById("refreshHealthBtn").addEventListener("click", checkHealth);

    // Recherche avec debounce léger
    let searchTimer;
    document.getElementById("searchInput").addEventListener("input", (e) => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            state.search = e.target.value.trim();
            loadProducts();
        }, 200);
    });

    document.getElementById("statusFilter").addEventListener("change", (e) => {
        state.status = e.target.value;
        loadProducts();
    });

    document.getElementById("sortSelect").addEventListener("change", (e) => {
        state.sort = e.target.value;
        loadProducts();
    });

    // Carte KPI alertes cliquable
    document.getElementById("kpiAlertCard").addEventListener("click", () => {
        const nextStatus = state.status === "low_stock" ? "out_of_stock" : state.status === "out_of_stock" ? "" : "low_stock";
        state.status = nextStatus;
        document.getElementById("statusFilter").value = nextStatus;
        loadProducts();
    });

    // Changement de vue Grille / Tableau
    document.getElementById("gridViewBtn").addEventListener("click", () => {
        state.viewMode = "grid";
        document.getElementById("gridViewBtn").classList.add("active");
        document.getElementById("tableViewBtn").classList.remove("active");
        renderProducts();
    });

    document.getElementById("tableViewBtn").addEventListener("click", () => {
        state.viewMode = "table";
        document.getElementById("tableViewBtn").classList.add("active");
        document.getElementById("gridViewBtn").classList.remove("active");
        renderProducts();
    });

    // Réinitialisation des filtres
    document.getElementById("emptyResetBtn").addEventListener("click", () => {
        state.search = "";
        state.selectedCategory = "Toutes";
        state.status = "";
        document.getElementById("searchInput").value = "";
        document.getElementById("statusFilter").value = "";
        renderCategoryDistribution();
        loadProducts();
    });

    // Thème
    document.getElementById("themeToggle").addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "dark";
        applyTheme(current === "dark" ? "light" : "dark");
    });

    // Fermeture des modales via Escape ou clic sur le fond
    [document.getElementById("productModal"), document.getElementById("deleteModal"), healthModal].forEach((backdrop) => {
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) backdrop.classList.add("hidden");
        });
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeProductModal();
            closeDeleteModal();
            healthModal.classList.add("hidden");
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initEvents();
    refreshAll();
});
