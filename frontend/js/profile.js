let currentUser = null;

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

async function loadUserProfile() {
    const token = localStorage.getItem('authToken');
    
    if (!token) {
        document.getElementById('unauthorized').style.display = 'block';
        document.getElementById('authorized').style.display = 'none';
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/profile`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            if (response.status === 401) {
                localStorage.removeItem('authToken');
                localStorage.removeItem('user');
                document.getElementById('unauthorized').style.display = 'block';
                document.getElementById('authorized').style.display = 'none';
                return;
            }
            throw new Error('Ошибка загрузки профиля');
        }
        
        currentUser = await response.json();
        
        document.getElementById('unauthorized').style.display = 'none';
        document.getElementById('authorized').style.display = 'block';
        
        document.getElementById('profileName').textContent = currentUser.full_name || currentUser.email;
        document.getElementById('profileEmail').textContent = currentUser.email;
        document.getElementById('fullName').value = currentUser.full_name || '';
        document.getElementById('phone').value = currentUser.phone || '';
        document.getElementById('address').value = currentUser.address || '';
        
        await loadOrders();
        
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка загрузки профиля', false);
    }
}

async function loadOrders() {
    const token = localStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_URL}/orders`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Ошибка сервера:', errorText);
            throw new Error('Ошибка загрузки заказов');
        }
        
        const orders = await response.json();
        const ordersList = document.getElementById('ordersList');
        
        if (!ordersList) return;
        
        if (!orders || orders.length === 0) {
            ordersList.innerHTML = `
                <div style="text-align: center; padding: 40px; color: #666;">
                    <i class="fas fa-shopping-bag" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                    <p>У вас пока нет заказов</p>
                    <a href="catalog.html" class="submit-btn" style="display: inline-block; margin-top: 1rem;">Перейти в каталог</a>
                </div>
            `;
            return;
        }
        
        let html = '';
        for (const order of orders) {
            const date = new Date(order.created_at).toLocaleDateString('ru-RU');
            const statusText = order.status === 'paid' ? 'Оплачен' : (order.status === 'pending' ? 'В обработке' : order.status);
            
            let itemsHtml = '';
            if (order.items && order.items.length > 0) {
                for (const item of order.items) {
                    itemsHtml += `
                        <div style="display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #333;">
                            <span>${escapeHtml(item.product_name)} x ${item.quantity}</span>
                            <span>${(item.total_price || item.product_price * item.quantity).toLocaleString()} ₽</span>
                        </div>
                    `;
                }
            } else {
                itemsHtml = '<div style="color: #666; padding: 0.5rem 0;">Нет товаров</div>';
            }
            
            html += `
                <div class="order-card" style="background: #2a2a2a; border-radius: 15px; padding: 1.5rem; margin-bottom: 1rem; border-left: 4px solid #28a745;">
                    <div style="display: flex; justify-content: space-between; flex-wrap: wrap; margin-bottom: 1rem;">
                        <div>
                            <strong style="color: #bb86fc;">Заказ №${escapeHtml(order.order_number)}</strong>
                            <span style="color: #666; margin-left: 1rem;">от ${date}</span>
                        </div>
                        <div>
                            <span style="background: #28a74520; color: #28a745; padding: 4px 12px; border-radius: 20px; font-size: 0.8rem;">
                                ${escapeHtml(statusText)}
                            </span>
                        </div>
                    </div>
                    <div style="margin-bottom: 1rem;">
                        ${itemsHtml}
                    </div>
                    <div style="display: flex; justify-content: flex-end;">
                        <strong style="color: #bb86fc; font-size: 1.2rem;">${order.total_amount.toLocaleString()} ₽</strong>
                    </div>
                </div>
            `;
        }
        
        ordersList.innerHTML = html;
        
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
        const ordersList = document.getElementById('ordersList');
        if (ordersList) {
            ordersList.innerHTML = '<div style="text-align: center; padding: 40px; color: #dc3545;">❌ Ошибка загрузки заказов</div>';
        }
    }
}

function getStatusText(status) {
    const statuses = {
        'pending': 'Ожидает обработки',
        'paid': 'Оплачен',
        'shipped': 'Отправлен',
        'delivered': 'Доставлен',
        'cancelled': 'Отменен'
    };
    return statuses[status] || status;
}

function getStatusClass(status) {
    const colors = {
        'pending': '#ffc107',
        'paid': '#28a745',
        'shipped': '#17a2b8',
        'delivered': '#6c5ce7',
        'cancelled': '#dc3545'
    };
    return colors[status] || '#666';
}

function getDeliveryName(method) {
    const methods = {
        'courier': 'Курьером',
        'pickup': 'Самовывоз',
        'post': 'Почта России'
    };
    return methods[method] || method;
}

async function updateProfile(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('authToken');
    const fullName = document.getElementById('fullName').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const address = document.getElementById('address').value.trim();
    
    try {
        const response = await fetch(`${API_URL}/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ full_name: fullName, phone, address })
        });
        
        if (!response.ok) throw new Error('Ошибка обновления');
        
        showNotification('Профиль обновлен!', true);
        document.getElementById('profileName').textContent = fullName || currentUser.email;
        
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification('Ошибка обновления профиля', false);
    }
}

async function changePassword(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('authToken');
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    if (newPassword !== confirmPassword) {
        showNotification('Новые пароли не совпадают', false);
        return;
    }
    
    if (newPassword.length < 6) {
        showNotification('Пароль должен быть не менее 6 символов', false);
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/change-password`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ currentPassword, newPassword })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Ошибка смены пароля');
        }
        
        showNotification('Пароль успешно изменен!', true);
        document.getElementById('passwordForm').reset();
        
    } catch (error) {
        console.error('Ошибка:', error);
        showNotification(error.message, false);
    }
}

function showTab(tabName) {
    document.getElementById('ordersTab').style.display = 'none';
    document.getElementById('profileTab').style.display = 'none';
    document.getElementById('passwordTab').style.display = 'none';
    
    document.getElementById(`${tabName}Tab`).style.display = 'block';
    
    const buttons = document.querySelectorAll('.profile-menu-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    
    for (const btn of buttons) {
        if (btn.getAttribute('onclick') === `showTab('${tabName}')`) {
            btn.classList.add('active');
            break;
        }
    }
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

document.addEventListener('DOMContentLoaded', () => {
    loadUserProfile();
    
    const profileForm = document.getElementById('profileForm');
    if (profileForm) profileForm.addEventListener('submit', updateProfile);
    
    const passwordForm = document.getElementById('passwordForm');
    if (passwordForm) passwordForm.addEventListener('submit', changePassword);
});