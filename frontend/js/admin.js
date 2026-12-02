// admin.js - Полная версия с загрузкой изображений

let editingProductId = null;
let selectedSizes = new Set();
let selectedColors = [];


function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showNotification(message, isSuccess = true) {
    const notification = document.getElementById('notification');
    if (!notification) return;
    
    notification.textContent = message;
    notification.style.background = isSuccess ? '#28a745' : '#dc3545';
    notification.classList.add('show');
    setTimeout(() => notification.classList.remove('show'), 3000);
}

async function checkAdminPassword() {
    const email = document.getElementById('adminEmail').value;
    const password = document.getElementById('adminPassword').value;
    
    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (!response.ok) throw new Error(data.error);
        
        localStorage.setItem('authToken', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        if (data.user.role !== 'admin') {
            showNotification('Доступ запрещен. Требуются права администратора.', false);
            return;
        }
        
        document.getElementById('loginModal').style.display = 'none';
        document.getElementById('adminContent').style.display = 'block';
        
        await loadProductsForAdmin();
        showNotification('Добро пожаловать в админ-панель!', true);
    } catch (error) {
        document.getElementById('loginError').style.display = 'block';
        console.error('Ошибка входа:', error);
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    document.getElementById('loginModal').style.display = 'flex';
    document.getElementById('adminContent').style.display = 'none';
    document.getElementById('adminPassword').value = '';
    document.getElementById('loginError').style.display = 'none';
}

async function loadProductsForAdmin() {
    try {
        const token = localStorage.getItem('authToken');
        
        if (!token) {
            showNotification('Требуется авторизация', false);
            return;
        }
        
        const response = await fetch(`${API_URL}/products`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const data = await response.json();

        let products = [];
        if (data.items && Array.isArray(data.items)) {
            products = data.items;
        } else if (Array.isArray(data)) {
            products = data;
        } else {
            console.error('Неизвестный формат данных:', data);
            products = [];
        }
        
        renderProductsList(products);
    } catch (error) {
        console.error('Ошибка:', error);
        const container = document.getElementById('productsList');
        if (container) {
            container.innerHTML = '<p style="color: #dc3545; text-align: center;">⚠️ Ошибка загрузки товаров. Убедитесь, что бэкенд запущен.</p>';
        }
    }
}

function renderProductsList(products) {
    const container = document.getElementById('productsList');

    if (!products || !Array.isArray(products) || products.length === 0) {
        container.innerHTML = '<p style="color: #666; text-align: center;">Товаров пока нет</p>';
        return;
    }
    
    let html = '';
    products.forEach(product => {
        const safeName = escapeHtml(product.name);
        const safeCategory = escapeHtml(product.category_name || 'Без категории');
        
        html += `
            <div class="product-item" data-id="${product.product_id}">
                <div class="product-header">
                    <span class="product-name">${safeName}</span>
                    <span class="product-price">${product.price} ₽</span>
                </div>
                <div class="product-category">${safeCategory}</div>
                <div class="product-actions">
                    <button class="edit-btn" onclick="editProduct(${product.product_id})">
                        <i class="fas fa-edit"></i> Редактировать
                    </button>
                    <button class="delete-btn" onclick="deleteProduct(${product.product_id})">
                        <i class="fas fa-trash"></i> Удалить
                    </button>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

function getColorCode(colorName) {
    const colorMap = {
        'Черный': '#000000',
        'Белый': '#FFFFFF',
        'Синий': '#0000FF',
        'Красный': '#FF0000',
        'Зеленый': '#008000',
        'Желтый': '#FFFF00',
        'Розовый': '#FFC0CB',
        'Серый': '#808080'
    };
    return colorMap[colorName] || '#9c27b0';
}

async function saveProduct() {
    let name = document.getElementById('productName').value.trim();
    const category = document.getElementById('productCategory').value;
    let description = document.getElementById('productDescription').value.trim();
    const price = parseInt(document.getElementById('productPrice').value);
    const imageFile = document.getElementById('productImage').files[0];
    
    name = escapeHtml(name);
    description = escapeHtml(description);
    
    if (!name || !description || !price || !imageFile) {
        showNotification('Заполните все обязательные поля и выберите изображение!', false);
        return;
    }
    
    if (selectedSizes.size === 0) {
        showNotification('Выберите хотя бы один размер!', false);
        return;
    }
    
    try {
        showNotification('📤 Загрузка изображения...', true);
        
        const formData = new FormData();
        formData.append('image', imageFile);
        
        const token = localStorage.getItem('authToken');
        const uploadResponse = await fetch(`${API_URL}/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        if (!uploadResponse.ok) throw new Error('Ошибка загрузки изображения');
        
        const uploadData = await uploadResponse.json();
        const imageUrl = uploadData.imageUrl;
        
        showNotification('📦 Сохранение товара...', true);
        
        const productData = {
            product_id: editingProductId || undefined,
            name: name,
            category: category,
            description: description,
            price: price,
            image: imageUrl,
            sizes: Array.from(selectedSizes),
            colors: selectedColors.map(c => c.name),
            inStock: true
        };
        
        const response = await fetch(`${API_URL}/products`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(productData)
        });
        
        if (!response.ok) throw new Error('Ошибка сохранения');
        
        showNotification(editingProductId ? '✅ Товар обновлен!' : '✅ Товар добавлен!', true);
        resetForm();
        await loadProductsForAdmin();
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification(error.message || '❌ Ошибка сохранения товара', false);
    }
}

async function deleteProduct(productId) {
    if (!confirm('Вы уверены, что хотите удалить этот товар?')) return;
    
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch(`${API_URL}/products/${productId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка удаления');
        
        showNotification('🗑️ Товар удален', true);
        await loadProductsForAdmin();
        
        if (editingProductId === productId) {
            resetForm();
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('❌ Ошибка удаления товара', false);
    }
}

async function editProduct(productId) {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch(`${API_URL}/products/${productId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        const product = await response.json();

        document.getElementById('productName').value = product.name;
        document.getElementById('productCategory').value = product.category_name || 'Футболки';
        document.getElementById('productDescription').value = product.description;
        document.getElementById('productPrice').value = product.price;

        const preview = document.getElementById('imagePreview');
        if (preview && product.image_url) {
            preview.style.backgroundImage = `url('${product.image_url}')`;
            preview.style.backgroundSize = 'cover';
        }
        
        editingProductId = product.product_id;
        document.querySelector('.save-btn').innerHTML = '<i class="fas fa-sync-alt"></i> Обновить товар';
        
        showNotification(`Редактирование: ${product.name}`, true);
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка загрузки товара для редактирования', false);
    }
}

function resetForm() {
    document.getElementById('productName').value = '';
    document.getElementById('productDescription').value = '';
    document.getElementById('productPrice').value = '';

    const fileInput = document.getElementById('productImage');
    if (fileInput) fileInput.value = '';
    
    const preview = document.getElementById('imagePreview');
    if (preview) preview.style.backgroundImage = 'none';
    
    selectedSizes.clear();
    document.querySelectorAll('.size-tag').forEach(tag => {
        tag.classList.remove('selected');
    });
    
    selectedColors = [];
    renderColors();
    
    editingProductId = null;
    const saveBtn = document.querySelector('.save-btn');
    if (saveBtn) saveBtn.innerHTML = '<i class="fas fa-save"></i> Сохранить товар';
}

function addCustomSize() {
    const customSize = document.getElementById('customSize').value.trim();
    if (!customSize) return;
    
    const sizesContainer = document.getElementById('sizesContainer');
    const newSize = document.createElement('div');
    newSize.className = 'size-tag selected';
    newSize.dataset.size = customSize;
    newSize.innerHTML = `${escapeHtml(customSize)} <i class="fas fa-times" onclick="removeCustomSize(this)"></i>`;
    
    sizesContainer.appendChild(newSize);
    selectedSizes.add(customSize);
    document.getElementById('customSize').value = '';
    
    newSize.addEventListener('click', function(e) {
        if (e.target.tagName !== 'I') {
            const size = this.dataset.size;
            if (selectedSizes.has(size)) {
                selectedSizes.delete(size);
                this.classList.remove('selected');
            } else {
                selectedSizes.add(size);
                this.classList.add('selected');
            }
        }
    });
    
    showNotification(`Размер ${customSize} добавлен`, true);
}

function removeCustomSize(element) {
    const sizeTag = element.parentElement;
    const size = sizeTag.dataset.size;
    selectedSizes.delete(size);
    sizeTag.remove();
}

// ============= ЦВЕТА =============
function addColor() {
    const colorPicker = document.getElementById('colorPicker');
    const colorName = document.getElementById('colorName').value.trim();
    
    if (!colorName) {
        showNotification('Введите название цвета', false);
        return;
    }
    
    selectedColors.push({ name: colorName, code: colorPicker.value });
    renderColors();
    document.getElementById('colorName').value = '';
    showNotification(`Цвет ${escapeHtml(colorName)} добавлен`, true);
}

function renderColors() {
    const container = document.getElementById('colorsContainer');
    if (!container) return;
    container.innerHTML = '';
    
    selectedColors.forEach((color, index) => {
        const safeName = escapeHtml(color.name);
        const colorTag = document.createElement('div');
        colorTag.className = 'color-tag selected';
        colorTag.innerHTML = `
            <span style="background-color: ${color.code}; width: 20px; height: 20px; border-radius: 50%; display: inline-block;"></span>
            ${safeName}
            <i class="fas fa-times" onclick="removeColor(${index})"></i>
        `;
        container.appendChild(colorTag);
    });
}

function removeColor(index) {
    selectedColors.splice(index, 1);
    renderColors();
}

function previewImage() {
    const fileInput = document.getElementById('productImage');
    const preview = document.getElementById('imagePreview');
    
    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.style.backgroundImage = `url('${e.target.result}')`;
            preview.style.backgroundSize = 'cover';
            preview.style.backgroundPosition = 'center';
        };
        reader.readAsDataURL(fileInput.files[0]);
    } else {
        preview.style.backgroundImage = 'none';
    }
}

document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.size-tag').forEach(tag => {
        tag.addEventListener('click', function() {
            const size = this.dataset.size;
            if (selectedSizes.has(size)) {
                selectedSizes.delete(size);
                this.classList.remove('selected');
            } else {
                selectedSizes.add(size);
                this.classList.add('selected');
            }
        });
    });

    const fileInput = document.getElementById('productImage');
    if (fileInput) {
        fileInput.addEventListener('change', previewImage);
    }
    
    const token = localStorage.getItem('authToken');
    if (token) {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user.role === 'admin') {
            document.getElementById('loginModal').style.display = 'none';
            document.getElementById('adminContent').style.display = 'block';
            loadProductsForAdmin();
        }
    }
});