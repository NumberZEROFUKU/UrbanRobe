function showNotification(message, isSuccess = true) {
    const notification = document.getElementById('notification');
    if (!notification) return;
    notification.textContent = message;
    notification.style.background = isSuccess ? '#28a745' : '#dc3545';
    notification.classList.add('show');
    setTimeout(() => notification.classList.remove('show'), 3000);
}

async function loadCartFromServer() {
    try {
        const token = localStorage.getItem('authToken');
        if (!token) {
            console.log('Нет токена, корзина не загружена');
            return [];
        }
        
        const response = await fetch(`${API_URL}/cart`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const cartData = await response.json();

        const mappedCart = cartData.map((item, index) => ({
            id: item.product_id,
            cart_item_id: index,
            name: item.name || 'Товар',
            price: item.price || 0,
            image: item.image_url || 'https://via.placeholder.com/100',
            size: item.size,
            color: item.color,
            quantity: item.quantity || 1
        }));
        
        window.cart = mappedCart;
        
        updateCartCounter();
        return mappedCart;
    } catch (error) {
        console.error('Ошибка загрузки корзины:', error);
        return [];
    }
}

async function updateCartCounter() {
    try {
        const token = localStorage.getItem('authToken');
        if (!token) {
            const counter = document.getElementById('cart-count');
            if (counter) counter.textContent = '0';
            return;
        }
        
        const response = await fetch(`${API_URL}/cart`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const cartData = await response.json();
            const totalItems = cartData.reduce((sum, item) => sum + (item.quantity || 1), 0);
            const cartCountSpan = document.getElementById('cart-count');
            if (cartCountSpan) cartCountSpan.textContent = totalItems;
        }
    } catch (error) {
        console.error('Ошибка обновления счётчика:', error);
    }
}

async function addToCart(product, size, color) {
    try {
        const token = localStorage.getItem('authToken');
        
        if (!token) {
            showNotification('Войдите в аккаунт, чтобы добавить товар в корзину', false);
            return false;
        }
        
        const productId = product.product_id || product.id;
        const productName = product.name;
        const productPrice = product.price;
        const productImage = product.image_url || product.image || '';
        
        if (!productName || !productPrice) {
            console.error('НЕТ НАЗВАНИЯ ИЛИ ЦЕНЫ ТОВАРА!');
            return false;
        }
        
        const requestData = {
            product_id: productId,
            name: productName,
            price: productPrice,
            image_url: productImage,
            size: size,
            color: color,
            quantity: 1
        };
        
        console.log('ОТПРАВЛЯЕМ НА СЕРВЕР:', requestData);
        
        const response = await fetch(`${API_URL}/cart`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Ошибка добавления');
        }
        
        showNotification(`${productName} добавлен в корзину`, true);
        await updateCartCounter();

        if (window.location.pathname.includes('basket.html') && typeof window.loadCart === 'function') {
            await window.loadCart();
        }
        
        return true;
    } catch (error) {
        console.error('Ошибка добавления в корзину:', error);
        showNotification('Ошибка добавления в корзину', false);
        return false;
    }
}

async function removeFromCart(cartItemId) {
    try {
        const token = localStorage.getItem('authToken');
        
        const response = await fetch(`${API_URL}/cart/${cartItemId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка удаления');
        
        showNotification('Товар удалён', true);
        await loadCartFromServer();
        if (window.location.pathname.includes('basket.html') && typeof window.renderBasket === 'function') {
            await window.loadCart();
        }
    } catch (error) {
        console.error('Ошибка удаления:', error);
        showNotification('Ошибка удаления товара', false);
    }
}

async function clearCart() {
    if (!confirm('Очистить корзину?')) return;
    
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch(`${API_URL}/cart`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка очистки');
        
        showNotification('Корзина очищена', true);
        await loadCartFromServer();
        if (window.location.pathname.includes('basket.html') && typeof window.loadCart === 'function') {
            await window.loadCart();
        }
    } catch (error) {
        console.error('Ошибка очистки:', error);
        showNotification('Ошибка очистки корзины', false);
    }
}

async function updateQuantity(cartItemId, newQuantity) {
    if (newQuantity <= 0) {
        await removeFromCart(cartItemId);
        return;
    }
    
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch(`${API_URL}/cart/${cartItemId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ quantity: newQuantity })
        });
        
        if (!response.ok) throw new Error('Ошибка обновления');
        
        await loadCartFromServer();
        if (window.location.pathname.includes('basket.html') && typeof window.loadCart === 'function') {
            await window.loadCart();
        }
    } catch (error) {
        console.error('Ошибка обновления:', error);
        showNotification('Ошибка обновления количества', false);
    }
}

document.addEventListener('DOMContentLoaded', async function() {
    await loadCartFromServer();
});

window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.clearCart = clearCart;
window.updateQuantity = updateQuantity;
window.loadCartFromServer = loadCartFromServer;
window.updateCartCounter = updateCartCounter;