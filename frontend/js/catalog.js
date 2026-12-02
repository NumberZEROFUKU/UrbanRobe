let products = [];
let currentPage = 1;
let totalPages = 1;
const ITEMS_PER_PAGE = 12;

let currentFilter = {
    category: 'all',
    minPrice: '',
    maxPrice: '',
    search: '',
    sort: 'default'
};

function showNotification(message, isSuccess = true) {
    const notification = document.getElementById('notification');
    if (!notification) return;
    
    notification.textContent = message;
    notification.style.background = isSuccess ? '#28a745' : '#dc3545';
    notification.classList.add('show');
    setTimeout(() => {
        notification.classList.remove('show');
    }, 2000);
}

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function loadProducts(page = 1) {
    try {
        currentPage = page;
        
        const filters = {};
        if (currentFilter.category !== 'all') filters.category = currentFilter.category;
        if (currentFilter.minPrice) filters.minPrice = currentFilter.minPrice;
        if (currentFilter.maxPrice) filters.maxPrice = currentFilter.maxPrice;
        if (currentFilter.search) filters.search = currentFilter.search;
        
        filters.page = page;
        filters.limit = ITEMS_PER_PAGE;
        
        const params = new URLSearchParams(filters).toString();
        const url = `${API_URL}/products${params ? '?' + params : ''}`;
        
        const response = await fetch(url);
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const data = await response.json();
        
        if (data.pagination) {
            products = data.items || [];
            totalPages = data.pagination.totalPages || 1;
        } else {
            products = Array.isArray(data) ? data : [];
            totalPages = 1;
        }
        
        applySorting();
        renderProducts();
        
        if (totalPages > 1) {
            renderPagination();
        }
        
        return products;
    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
        showNotification('Ошибка загрузки каталога', false);
        
        const productListEl = document.getElementById('product-list');
        if (productListEl) {
            productListEl.innerHTML = `
                <div style="text-align:center; width:100%; padding:60px 20px;">
                    <i class="fas fa-exclamation-triangle" style="font-size:3rem; color:#dc3545;"></i>
                    <h3 style="color:#e0e0e0;">Ошибка загрузки каталога</h3>
                    <p style="color:#9e9e9e;">Убедитесь, что бэкенд запущен на порту 3000</p>
                    <button onclick="location.reload()" style="background:#9c27b0; color:white; border:none; padding:10px 30px; border-radius:30px;">Обновить</button>
                </div>
            `;
        }
        
        return [];
    }
}

async function fetchProductById(id) {
    try {
        const response = await fetch(`${API_URL}/products/${id}`);
        if (!response.ok) throw new Error('Товар не найден');
        return await response.json();
    } catch (error) {
        console.error('Ошибка загрузки товара:', error);
        showNotification('Ошибка загрузки товара', false);
        return null;
    }
}

function applySorting() {
    if (currentFilter.sort === 'price-asc') {
        products.sort((a, b) => a.price - b.price);
    } else if (currentFilter.sort === 'price-desc') {
        products.sort((a, b) => b.price - a.price);
    } else if (currentFilter.sort === 'name-asc') {
        products.sort((a, b) => a.name.localeCompare(b.name));
    }
}

function renderProducts() {
    const productListEl = document.getElementById('product-list');
    if (!productListEl) return;
    
    if (products.length === 0) {
        productListEl.innerHTML = `
            <div style="text-align:center; width:100%; padding:60px 20px; background: #1a1a1a; border-radius:20px; grid-column:1/-1;">
                <i class="fas fa-search" style="font-size:3rem; color:#9c27b0; margin-bottom:1rem;"></i>
                <h3 style="color:#e0e0e0; margin-bottom:1rem;">Товары не найдены</h3>
                <p style="color:#9e9e9e; margin-bottom:2rem;">Попробуйте изменить параметры поиска</p>
                <button onclick="resetFilters()" style="background:#9c27b0; color:white; border:none; padding:10px 30px; border-radius:30px; cursor:pointer; font-weight:600;">Сбросить фильтры</button>
            </div>
        `;
        return;
    }
    
    let html = '';
    products.forEach(prod => {
        const inStockClass = prod.in_stock ? '' : 'out-of-stock';
        const safeName = escapeHtml(prod.name);
        const safeDescription = escapeHtml(prod.description.substring(0, 80));
        const safeCategory = escapeHtml(prod.category_name || 'Без категории');
        
        html += `
            <div class="product-card ${inStockClass}" data-id="${prod.product_id}" onclick="openProductModal(${prod.product_id})">
                <div class="product-image" style="background-image: url('${prod.image_url}'); background-size: cover; background-position: center;">
                    <span class="product-category">${safeCategory}</span>
                    ${!prod.in_stock ? '<span class="out-of-stock-badge">Нет в наличии</span>' : ''}
                </div>
                <div class="product-info">
                    <div class="product-title">${safeName}</div>
                    <div class="product-description">${safeDescription}...</div>
                    <div class="product-meta">
                        ${prod.colors && prod.colors.length > 0 ? `
                            <span class="product-meta-item">
                                <i class="fas fa-palette"></i> ${prod.colors.length} цвета
                            </span>
                        ` : ''}
                        ${prod.sizes && prod.sizes.length > 0 ? `
                            <span class="product-meta-item">
                                <i class="fas fa-ruler"></i> ${prod.sizes.length} размеров
                            </span>
                        ` : ''}
                    </div>
                    <div class="product-price-row">
                        <span class="product-price">${prod.price.toLocaleString()} ₽</span>
                        <button class="add-to-cart" onclick="event.stopPropagation(); openProductModal(${prod.product_id})" ${!prod.in_stock ? 'disabled' : ''}>
                            <i class="fas fa-shopping-cart"></i> В корзину
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    
    productListEl.innerHTML = html;
}

function renderPagination() {
    // Удаляем старую пагинацию
    const oldPagination = document.querySelector('.pagination-container');
    if (oldPagination) {
        oldPagination.remove();
    }
    
    if (totalPages <= 1) return;
    
    let paginationHtml = `
        <div class="pagination-container">
            <div class="pagination">
                <button class="pagination-btn prev" onclick="goToPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                    <i class="fas fa-chevron-left"></i> Назад
                </button>
                <div class="pagination-pages">
    `;

    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    
    if (endPage - startPage + 1 < maxVisible) {
        startPage = Math.max(1, endPage - maxVisible + 1);
    }
    
    if (startPage > 1) {
        paginationHtml += `<button class="pagination-page" onclick="goToPage(1)">1</button>`;
        if (startPage > 2) paginationHtml += `<span class="pagination-dots">...</span>`;
    }
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHtml += `
            <button class="pagination-page ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">
                ${i}
            </button>
        `;
    }
    
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) paginationHtml += `<span class="pagination-dots">...</span>`;
        paginationHtml += `<button class="pagination-page" onclick="goToPage(${totalPages})">${totalPages}</button>`;
    }
    
    paginationHtml += `
                </div>
                <button class="pagination-btn next" onclick="goToPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
                    Вперед <i class="fas fa-chevron-right"></i>
                </button>
            </div>
        </div>
    `;
    
    const productListEl = document.getElementById('product-list');
    if (productListEl) {
        productListEl.insertAdjacentHTML('afterend', paginationHtml);
    }
}

function goToPage(page) {
    if (page < 1 || page > totalPages) return;
    loadProducts(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}


function setupFilters() {
    const searchInput = document.getElementById('search-input');
    const categoryFilter = document.getElementById('category-filter');
    const priceMin = document.getElementById('price-min');
    const priceMax = document.getElementById('price-max');
    const applyFilterBtn = document.getElementById('apply-filter');
    const sortSelect = document.getElementById('sort');

    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentFilter.search = e.target.value;
                loadProducts(1);
            }, 300);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === '/' && document.activeElement !== searchInput) {
                e.preventDefault();
                searchInput.focus();
            }
        });
    }

    if (categoryFilter) {
        categoryFilter.addEventListener('change', (e) => {
            const selectedCategory = e.target.value;
            console.log('Выбрана категория:', selectedCategory);
            currentFilter.category = selectedCategory;
            loadProducts(1);
        });
    }

    if (applyFilterBtn) {
        applyFilterBtn.addEventListener('click', () => {
            if (priceMin) currentFilter.minPrice = priceMin.value;
            if (priceMax) currentFilter.maxPrice = priceMax.value;
            loadProducts(1);
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener('change', (e) => {
            currentFilter.sort = e.target.value;
            loadProducts(currentPage);
        });
    }
}

function resetFilters() {
    const categoryFilter = document.getElementById('category-filter');
    const priceMin = document.getElementById('price-min');
    const priceMax = document.getElementById('price-max');
    const searchInput = document.getElementById('search-input');
    const sortSelect = document.getElementById('sort');
    
    if (categoryFilter) categoryFilter.value = 'all';
    if (priceMin) priceMin.value = '';
    if (priceMax) priceMax.value = '';
    if (searchInput) searchInput.value = '';
    if (sortSelect) sortSelect.value = 'default';
    
    currentFilter = {
        category: 'all',
        minPrice: '',
        maxPrice: '',
        search: '',
        sort: 'default'
    };
    
    loadProducts(1);
    showNotification('Фильтры сброшены', true);
}

async function addToCart(product, size, color) {
    try {
        const token = localStorage.getItem('authToken');
        
        if (!token) {
            showNotification('Войдите в аккаунт', false);
            return false;
        }
        
        const productId = product.product_id || product.id;
        const productName = product.name;
        const productPrice = product.price;
        const productImage = product.image_url || product.image || '';
        
        console.log('ОТПРАВЛЯЕМ НА СЕРВЕР ПОЛНОСТЬЮ:', {
            product_id: productId,
            name: productName,
            price: productPrice,
            image_url: productImage,  
            size: size,
            color: color,
            quantity: 1
        });
        
        const response = await fetch(`${API_URL}/cart`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                product_id: productId,
                name: productName,
                price: productPrice,
                image_url: productImage,  
                size: size,
                color: color,
                quantity: 1
            })
        });
        
        if (!response.ok) throw new Error('Ошибка добавления');
        
        showNotification(`${productName} добавлен в корзину`, true);
        await updateCartCounter();
        
        return true;
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка добавления в корзину', false);
        return false;
    }
}

async function updateCartCounter() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch(`${API_URL}/cart`, {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
            const cart = await response.json();
            const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
            const cartCountSpan = document.getElementById('cart-count');
            if (cartCountSpan) cartCountSpan.textContent = totalItems;
        }
    } catch (error) {
        console.error('Ошибка обновления счетчика:', error);
    }
}

function createModal() {
    if (document.getElementById('product-modal')) return;
    
    const modalHTML = `
        <div class="modal-overlay" id="product-modal">
            <div class="modal-container">
                <span class="modal-close" id="modal-close">&times;</span>
                <div class="modal-content" id="modal-content"></div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    const modal = document.getElementById('product-modal');
    const closeBtn = document.getElementById('modal-close');
    
    closeBtn.addEventListener('click', () => {
        modal.classList.remove('active');
    });
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('active');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            modal.classList.remove('active');
        }
    });
}

async function openProductModal(productId) {
    const product = await fetchProductById(productId);
    if (!product) return;
    
    const modal = document.getElementById('product-modal');
    if (!modal) {
        createModal();
        setTimeout(() => fillModalAndShow(product), 50);
    } else {
        fillModalAndShow(product);
    }
}

function fillModalAndShow(product) {
    const modalContent = document.getElementById('modal-content');
    if (!modalContent) return;
    
    let currentSize = null;
    let currentColor = null;
    
    const safeName = escapeHtml(product.name);
    const safeDescription = escapeHtml(product.description);
    const safeCategory = escapeHtml(product.category_name || 'Без категории');
    
    const colorsHTML = product.colors && product.colors.length ? 
        product.colors.map(color => `<div class="color-option" data-color="${escapeHtml(color)}">${escapeHtml(color)}</div>`).join('') : 
        '<div class="color-option disabled">Нет в наличии</div>';
    
    const sizesHTML = product.sizes && product.sizes.length ? 
        product.sizes.map(size => `<div class="size-option" data-size="${escapeHtml(String(size))}">${escapeHtml(String(size))}</div>`).join('') : 
        '<div class="size-option disabled">Нет</div>';
    
    modalContent.innerHTML = `
        <div class="modal-image" style="background-image: url('${product.image_url}'); background-size: cover; background-position: center;"></div>
        <div class="modal-details">
            <div>
                <span class="modal-category">${safeCategory}</span>
                <h2 class="modal-title">${safeName}</h2>
                <div class="modal-price">${product.price.toLocaleString()} ₽</div>
                <p class="modal-description">${safeDescription}</p>
            </div>
            
            <div class="modal-colors">
                <h4>Цвет:</h4>
                <div class="color-options" id="color-options">
                    ${colorsHTML}
                </div>
            </div>
            
            <div class="modal-sizes">
                <h4>Размер:</h4>
                <div class="sizes-grid" id="sizes-grid">
                    ${sizesHTML}
                </div>
            </div>
            
            <button class="modal-add-to-cart" id="modal-add-to-cart" ${!product.in_stock ? 'disabled' : ''}>
                <i class="fas fa-shopping-cart"></i> 
                ${product.in_stock ? 'Добавить в корзину' : 'Нет в наличии'}
            </button>
        </div>
    `;

    document.querySelectorAll('.color-option').forEach(option => {
        if (!option.classList.contains('disabled')) {
            option.addEventListener('click', () => {
                document.querySelectorAll('.color-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
                currentColor = option.dataset.color;
            });
        }
    });

    document.querySelectorAll('.size-option').forEach(option => {
        if (!option.classList.contains('disabled')) {
            option.addEventListener('click', () => {
                document.querySelectorAll('.size-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
                currentSize = option.dataset.size;
            });
        }
    });

    const addToCartBtn = document.getElementById('modal-add-to-cart');
        if (addToCartBtn && product.in_stock) {
        addToCartBtn.onclick = async () => {
            if (!currentSize) {
                showNotification('Пожалуйста, выберите размер', false);
                return;
            }

            console.log('=== ПЕРЕД ДОБАВЛЕНИЕМ ===');
            console.log('Товар:', product);
            console.log('Размер:', currentSize);
            console.log('Цвет:', currentColor);
            
            await addToCart(product, currentSize, currentColor);
            document.getElementById('product-modal').classList.remove('active');
        };
    }
    
    document.getElementById('product-modal').classList.add('active');
}

document.addEventListener('DOMContentLoaded', async function() {
    const productListEl = document.getElementById('product-list');
    if (!productListEl) return;
    
    createModal();
    setupFilters();
    await loadProducts(1);
    await updateCartCounter();
    
    // Делаем функции глобальными
    window.openProductModal = openProductModal;
    window.resetFilters = resetFilters;
    window.goToPage = goToPage;
});