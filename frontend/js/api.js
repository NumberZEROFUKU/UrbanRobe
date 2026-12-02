function getAuthToken() {
    return localStorage.getItem('authToken');
}

function setAuthToken(token) {
    if (token) {
        localStorage.setItem('authToken', token);
    } else {
        localStorage.removeItem('authToken');
    }
}

async function apiRequest(endpoint, options = {}) {
    const url = `${API_URL}${endpoint}`;
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    const token = getAuthToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    const config = {
        ...options,
        headers
    };
    
    try {
        const response = await fetch(url, config);
        
        if (response.status === 401) {
            setAuthToken(null);
            if (window.location.pathname !== '/login.html') {
                window.location.href = '/login.html';
            }
            throw new Error('Сессия истекла');
        }
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Ошибка запроса');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

const productsAPI = {
    getAll: (filters = {}) => {
        const params = new URLSearchParams(filters).toString();
        return apiRequest(`/products${params ? '?' + params : ''}`);
    },
    
    getById: (id) => apiRequest(`/products/${id}`),
    
    save: (productData) => apiRequest('/products', {
        method: 'POST',
        body: JSON.stringify(productData)
    }),
    
    delete: (id) => apiRequest(`/products/${id}`, {
        method: 'DELETE'
    })
};

const cartAPI = {
    get: () => apiRequest('/cart'),
    
    add: (productId, size, color, quantity = 1) => apiRequest('/cart', {
        method: 'POST',
        body: JSON.stringify({ product_id: productId, size, color, quantity })
    }),
    
    update: (cartItemId, quantity) => apiRequest(`/cart/${cartItemId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity })
    }),
    
    remove: (cartItemId) => apiRequest(`/cart/${cartItemId}`, {
        method: 'DELETE'
    }),
    
    clear: () => apiRequest('/cart', {
        method: 'DELETE'
    })
};

const ordersAPI = {
    create: (orderData) => apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify(orderData)
    })
};

const authAPI = {
    login: (email, password) => apiRequest('/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
    }),
    
    register: (userData) => apiRequest('/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    })
};