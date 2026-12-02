let cart = [];

async function loadCart() {
    try {
        const token = localStorage.getItem('authToken');
        
        if (!token) {
            renderEmptyBasket('Войдите в аккаунт, чтобы увидеть корзину');
            return;
        }
        
        const response = await fetch(`${API_URL}/cart`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const cartData = await response.json();
        
        cart = cartData.map((item, index) => ({
            id: item.product_id,
            cart_item_id: index,
            name: item.name || 'Товар',
            price: item.price || 0,
            image: item.image_url || 'https://via.placeholder.com/100?text=No+Image',
            size: item.size,
            color: item.color,
            quantity: item.quantity || 1
        }));
        
        renderBasket();
        updateCartCounter();
        
    } catch (error) {
        console.error('Ошибка:', error);
        renderEmptyBasket('Ошибка загрузки корзины');
    }
}

function renderEmptyBasket(message = 'Корзина пуста') {
    const container = document.getElementById('basket-container');
    if (!container) return;
    
    container.innerHTML = `
        <div class="empty-basket">
            <i class="fas fa-shopping-bag"></i>
            <h3>${message}</h3>
            <p>Добавьте товары из каталога, чтобы оформить заказ</p>
            <a href="catalog.html" class="continue-shopping">Перейти в каталог</a>
        </div>
    `;
}

function renderBasket() {
    const container = document.getElementById('basket-container');
    if (!container) return;
    
    if (!cart || cart.length === 0) {
        renderEmptyBasket();
        return;
    }
    
    let itemsHtml = '';
    let subtotal = 0;
    const deliveryCost = 350;
    const freeDeliveryThreshold = 5000;
    
    cart.forEach((item, index) => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;
        
        const imageUrl = item.image;
        
        itemsHtml += `
            <div class="basket-item" data-index="${index}">
                <img src="${imageUrl}" class="basket-item-img" onerror="this.src='https://via.placeholder.com/100?text=No+Image'">
                <div class="basket-item-info">
                    <h3>${escapeHtml(item.name)}</h3>
                    <div class="basket-item-price">${item.price.toLocaleString()} ₽</div>
                    <div class="basket-item-option">Размер: ${escapeHtml(item.size || '-')}</div>
                    ${item.color ? `<div class="basket-item-option">Цвет: ${escapeHtml(item.color)}</div>` : ''}
                </div>
                <div class="basket-item-quantity">
                    <button class="quantity-btn minus-btn" data-index="${index}">−</button>
                    <span class="quantity-value">${item.quantity}</span>
                    <button class="quantity-btn plus-btn" data-index="${index}">+</button>
                </div>
                <div class="basket-item-total">${itemTotal.toLocaleString()} ₽</div>
                <button class="basket-item-remove" data-index="${index}">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
        `;
    });
    
    const finalDeliveryCost = subtotal >= freeDeliveryThreshold ? 0 : deliveryCost;
    const total = subtotal + finalDeliveryCost;
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    container.innerHTML = `
        <div class="basket-header">
            <h1>Корзина</h1>
            <button class="clear-cart-btn" id="clearAllCart">Очистить корзину</button>
        </div>
        <div class="basket-grid">
            <div class="basket-items">
                ${itemsHtml}
            </div>
            <div class="basket-summary">
                <h3 class="summary-title">Сумма заказа</h3>
                <div class="summary-row">
                    <span>Товары (${totalItems} шт.)</span>
                    <span>${subtotal.toLocaleString()} ₽</span>
                </div>
                <div class="summary-row delivery">
                    <span>Доставка</span>
                    <span>${finalDeliveryCost === 0 ? 'Бесплатно' : finalDeliveryCost.toLocaleString() + ' ₽'}</span>
                </div>
                ${subtotal < freeDeliveryThreshold ? 
                    `<div class="summary-row" style="color: #28a745; font-size: 0.9rem;">
                        <span>До бесплатной доставки:</span>
                        <span>${(freeDeliveryThreshold - subtotal).toLocaleString()} ₽</span>
                    </div>` : ''
                }
                <div class="summary-row total">
                    <span>Итого:</span>
                    <span>${total.toLocaleString()} ₽</span>
                </div>
                <button class="checkout-btn-large" id="checkoutBtn">Оформить заказ</button>
                <a href="catalog.html" class="back-to-catalog">← Продолжить покупки</a>
            </div>
        </div>
    `;
    
    attachEvents();
}

function attachEvents() {
    document.querySelectorAll('.plus-btn').forEach(btn => {
        btn.onclick = async () => {
            const idx = parseInt(btn.dataset.index);
            const item = cart[idx];
            await updateQuantityOnServer(item.cart_item_id, item.quantity + 1);
        };
    });
    
    document.querySelectorAll('.minus-btn').forEach(btn => {
        btn.onclick = async () => {
            const idx = parseInt(btn.dataset.index);
            const item = cart[idx];
            if (item.quantity > 1) {
                await updateQuantityOnServer(item.cart_item_id, item.quantity - 1);
            } else {
                await removeFromServer(item.cart_item_id);
            }
        };
    });
    
    document.querySelectorAll('.basket-item-remove').forEach(btn => {
        btn.onclick = async () => {
            const idx = parseInt(btn.dataset.index);
            if (confirm('Удалить товар из корзины?')) {
                await removeFromServer(cart[idx].cart_item_id);
            }
        };
    });
    
    const clearBtn = document.getElementById('clearAllCart');
    if (clearBtn) {
        clearBtn.onclick = async () => {
            if (confirm('Очистить всю корзину?')) {
                await clearCartOnServer();
            }
        };
    }
    
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
        checkoutBtn.onclick = () => {
            if (cart.length === 0) {
                showNotification('Корзина пуста', false);
            } else {
                showPaymentModal();
            }
        };
    }
}

async function updateQuantityOnServer(cartItemId, newQuantity) {
    const token = localStorage.getItem('authToken');
    
    try {
        await fetch(`${API_URL}/cart/${cartItemId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ quantity: newQuantity })
        });
        await loadCart();
    } catch (error) {
        console.error('Ошибка обновления:', error);
        showNotification('Ошибка обновления количества', false);
    }
}

async function removeFromServer(cartItemId) {
    const token = localStorage.getItem('authToken');
    
    try {
        await fetch(`${API_URL}/cart/${cartItemId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        showNotification('Товар удалён', true);
        await loadCart();
    } catch (error) {
        console.error('Ошибка удаления:', error);
        showNotification('Ошибка удаления товара', false);
    }
}

async function clearCartOnServer() {
    const token = localStorage.getItem('authToken');
    
    try {
        await fetch(`${API_URL}/cart`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        showNotification('Корзина очищена', true);
        await loadCart();
    } catch (error) {
        console.error('Ошибка очистки:', error);
        showNotification('Ошибка очистки корзины', false);
    }
}

function showPaymentModal() {
    if (document.getElementById('payment-modal')) {
        document.getElementById('payment-modal').classList.add('active');
        updatePaymentSummary();
        return;
    }
    
    const modalHTML = `
        <div class="payment-modal-overlay" id="payment-modal">
            <div class="payment-modal-container">
                <div class="payment-modal-header">
                    <h2><i class="fas fa-credit-card"></i> Оформление заказа</h2>
                    <span class="payment-modal-close" id="payment-modal-close">&times;</span>
                </div>
                <div class="payment-modal-content">
                    <form id="payment-form" onsubmit="event.preventDefault(); processPayment();">
                        <div class="payment-form-section">
                            <h3><i class="fas fa-user"></i> Личные данные</h3>
                            <div class="payment-form-group">
                                <label>ФИО *</label>
                                <input type="text" id="fullName" required placeholder="Иванов Иван Иванович">
                            </div>
                            <div class="payment-form-group">
                                <label>Телефон *</label>
                                <input type="tel" id="phone" required placeholder="+7 (999) 123-45-67">
                            </div>
                            <div class="payment-form-group">
                                <label>Email *</label>
                                <input type="email" id="email" required placeholder="ivanov@example.com">
                            </div>
                            <div class="payment-form-group">
                                <label>Адрес доставки *</label>
                                <input type="text" id="address" required placeholder="г. Москва, ул. Тверская, д. 15">
                            </div>
                        </div>
                        
                        <div class="payment-form-section">
                            <h3><i class="fas fa-credit-card"></i> Данные карты</h3>
                            <div class="payment-form-group">
                                <label>Номер карты *</label>
                                <input type="text" id="cardNumber" required placeholder="1234 5678 9012 3456" maxlength="19">
                            </div>
                            <div class="payment-form-row">
                                <div class="payment-form-group">
                                    <label>Срок действия *</label>
                                    <input type="text" id="cardExpiry" required placeholder="ММ/ГГ" maxlength="5">
                                </div>
                                <div class="payment-form-group">
                                    <label>CVV *</label>
                                    <input type="text" id="cardCvv" required placeholder="123" maxlength="3">
                                </div>
                            </div>
                            <div class="payment-form-group">
                                <label>Владелец карты *</label>
                                <input type="text" id="cardHolder" required placeholder="IVANOV IVAN">
                            </div>
                        </div>
                        
                        <div class="payment-form-section">
                            <h3><i class="fas fa-truck"></i> Способ доставки</h3>
                            <div class="payment-radio-group">
                                <label class="payment-radio">
                                    <input type="radio" name="delivery" value="courier" checked>
                                    <span class="payment-radio-label">
                                        <strong>Курьером</strong>
                                        <small>от 350 ₽, 1-3 дня</small>
                                    </span>
                                </label>
                                <label class="payment-radio">
                                    <input type="radio" name="delivery" value="pickup">
                                    <span class="payment-radio-label">
                                        <strong>Самовывоз</strong>
                                        <small>бесплатно</small>
                                    </span>
                                </label>
                                <label class="payment-radio">
                                    <input type="radio" name="delivery" value="post">
                                    <span class="payment-radio-label">
                                        <strong>Почта России</strong>
                                        <small>от 300 ₽, 5-14 дней</small>
                                    </span>
                                </label>
                            </div>
                        </div>
                        
                        <div class="payment-summary">
                            <h4>Ваш заказ:</h4>
                            <div id="payment-order-summary"></div>
                            <div class="payment-total-row">
                                <span>Итого:</span>
                                <span class="payment-total-amount" id="payment-total">0 ₽</span>
                            </div>
                        </div>
                        
                        <div class="payment-agreement">
                            <label class="payment-checkbox">
                                <input type="checkbox" id="agreeTerms" required>
                                <span>Я согласен с условиями обработки персональных данных</span>
                            </label>
                        </div>
                        
                        <div class="payment-form-actions">
                            <button type="button" class="payment-back-btn" id="payment-back-btn">Назад</button>
                            <button type="submit" class="payment-submit-btn">Оплатить</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    updatePaymentSummary();
    
    const modal = document.getElementById('payment-modal');
    modal.classList.add('active');
    
    document.getElementById('payment-modal-close').onclick = () => modal.classList.remove('active');
    document.getElementById('payment-back-btn').onclick = () => modal.classList.remove('active');
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('active'); };
    
    setupPaymentFormatters();
}

function updatePaymentSummary() {
    const summaryDiv = document.getElementById('payment-order-summary');
    const totalSpan = document.getElementById('payment-total');
    if (!summaryDiv || !totalSpan) return;
    
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const deliveryCost = 350;
    const total = subtotal + deliveryCost;
    
    let itemsHTML = '';
    cart.forEach(item => {
        itemsHTML += `
            <div class="payment-order-item">
                <span>${escapeHtml(item.name)} x ${item.quantity}</span>
                <span>${(item.price * item.quantity).toLocaleString()} ₽</span>
            </div>
        `;
    });
    itemsHTML += `<div class="payment-order-item delivery-item"><span>Доставка</span><span>${deliveryCost} ₽</span></div>`;
    
    summaryDiv.innerHTML = itemsHTML;
    totalSpan.textContent = `${total.toLocaleString()} ₽`;
}

function setupPaymentFormatters() {
    const cardNumber = document.getElementById('cardNumber');
    const cardExpiry = document.getElementById('cardExpiry');
    
    if (cardNumber) {
        cardNumber.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\s/g, '').replace(/\D/g, '');
            if (value.length > 16) value = value.slice(0, 16);
            let formatted = '';
            for (let i = 0; i < value.length; i++) {
                if (i > 0 && i % 4 === 0) formatted += ' ';
                formatted += value[i];
            }
            e.target.value = formatted;
        });
    }
    
    if (cardExpiry) {
        cardExpiry.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 4) value = value.slice(0, 4);
            if (value.length >= 2) value = value.slice(0, 2) + '/' + value.slice(2);
            e.target.value = value;
        });
    }
}

function processPayment() {
    const fullName = document.getElementById('fullName')?.value;
    const phone = document.getElementById('phone')?.value;
    const email = document.getElementById('email')?.value;
    const address = document.getElementById('address')?.value;
    const agreeTerms = document.getElementById('agreeTerms')?.checked;
    
    if (!fullName || !phone || !email || !address) {
        showNotification('Заполните все поля', false);
        return;
    }
    if (!agreeTerms) {
        showNotification('Подтвердите согласие на обработку данных', false);
        return;
    }
    
    document.getElementById('payment-modal').classList.remove('active');
    
    showReceiptModal({
        order_number: 'URB-' + Date.now(),
        total_amount: cart.reduce((s, i) => s + (i.price * i.quantity), 0) + 350,
        customer_name: fullName,
        customer_phone: phone,
        customer_email: email,
        customer_address: address,
        items: cart
    });
    
    clearCartOnServer();
}

function showReceiptModal(orderData) {
    if (document.getElementById('receipt-modal')) {
        document.getElementById('receipt-modal').classList.add('active');
        fillReceiptContent(orderData);
        return;
    }
    
    const modalHTML = `
        <div class="receipt-modal-overlay" id="receipt-modal">
            <div class="receipt-modal-container">
                <div class="receipt-modal-header">
                    <h2><i class="fas fa-receipt"></i> Квитанция об оплате</h2>
                    <span class="receipt-modal-close" id="receipt-modal-close">&times;</span>
                </div>
                <div class="receipt-modal-content" id="receipt-content"></div>
                <div class="receipt-modal-footer">
                    <button class="receipt-print-btn" id="receipt-print-btn"><i class="fas fa-print"></i> Распечатать</button>
                    <button class="receipt-close-btn" id="receipt-close-btn"><i class="fas fa-check"></i> Закрыть</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    fillReceiptContent(orderData);
    
    const modal = document.getElementById('receipt-modal');
    modal.classList.add('active');
    
    document.getElementById('receipt-modal-close').onclick = () => modal.classList.remove('active');
    document.getElementById('receipt-close-btn').onclick = () => modal.classList.remove('active');
    document.getElementById('receipt-print-btn').onclick = () => window.print();
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('active'); };
}

function fillReceiptContent(orderData) {
    const container = document.getElementById('receipt-content');
    if (!container) return;
    
    let itemsHTML = '';
    orderData.items.forEach(item => {
        itemsHTML += `<tr><td>${escapeHtml(item.name)}</td><td>${item.quantity}</td><td>${item.price} ₽</td><td>${item.price * item.quantity} ₽</td></tr>`;
    });
    
    container.innerHTML = `
        <div class="receipt">
            <div class="receipt-header"><div class="receipt-logo"><h2>urban<span>ROBE</span></h2></div><div class="receipt-title">ЧЕК ОБ ОПЛАТЕ</div></div>
            <div class="receipt-info">
                <div class="receipt-info-row"><span>Номер заказа:</span><strong>${orderData.order_number}</strong></div>
                <div class="receipt-info-row"><span>Дата:</span><strong>${new Date().toLocaleString('ru-RU')}</strong></div>
                <div class="receipt-info-row"><span>Статус:</span><strong class="receipt-status-paid">Оплачено</strong></div>
            </div>
            <div class="receipt-divider"></div>
            <div class="receipt-customer">
                <h4>Покупатель:</h4>
                <p><strong>${escapeHtml(orderData.customer_name)}</strong></p>
                <p>${escapeHtml(orderData.customer_email)}</p>
                <p>${escapeHtml(orderData.customer_phone)}</p>
                <p>${escapeHtml(orderData.customer_address)}</p>
            </div>
            <div class="receipt-divider"></div>
            <div class="receipt-items">
                <h4>Состав заказа:</h4>
                <table class="receipt-items-table"><thead><tr><th>Наименование</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${itemsHTML}</tbody></table>
            </div>
            <div class="receipt-divider"></div>
            <div class="receipt-summary"><div class="receipt-summary-row receipt-total"><span>ИТОГО:</span><span>${orderData.total_amount} ₽</span></div></div>
            <div class="receipt-divider"></div>
            <div class="receipt-footer"><p>Спасибо за покупку в urbanROBE!</p></div>
        </div>
    `;
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, (m) => m === '&' ? '&amp;' : (m === '<' ? '&lt;' : '&gt;'));
}

function showNotification(message, isSuccess) {
    const notification = document.getElementById('notification');
    if (notification) {
        notification.textContent = message;
        notification.style.background = isSuccess ? '#28a745' : '#dc3545';
        notification.classList.add('show');
        setTimeout(() => notification.classList.remove('show'), 3000);
    }
}

async function updateCartCounter() {
    const token = localStorage.getItem('authToken');
    if (!token) return;
    try {
        const response = await fetch(`${API_URL}/cart`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (response.ok) {
            const data = await response.json();
            const total = data.reduce((s, i) => s + (i.quantity || 1), 0);
            const counter = document.getElementById('cart-count');
            if (counter) counter.textContent = total;
        }
    } catch (error) { console.error(error); }
}

document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('basket.html')) loadCart();
});