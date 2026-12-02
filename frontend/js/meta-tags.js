const SITE_NAME = 'urbanROBE';
const SITE_URL = 'https://urbanrobe.com';
const DEFAULT_IMAGE = 'https://urbanrobe.com/images/logo.jpg';

const pageMeta = {
    'index.html': {
        title: 'urbanROBE - Современная уличная мода',
        description: 'Стильная одежда для повседневной жизни. Футболки, джинсы, куртки, худи и аксессуары. Бесплатная доставка от 5000₽.',
        keywords: 'одежда, уличная мода, футболки, джинсы, куртки, худи, интернет-магазин'
    },
    'catalog.html': {
        title: 'Каталог одежды - urbanROBE',
        description: 'Большой выбор стильной одежды. Футболки, джинсы, куртки, худи и аксессуары. Новые коллекции каждую неделю.',
        keywords: 'каталог одежды, купить одежду, интернет-магазин одежды'
    },
    'basket.html': {
        title: 'Корзина - urbanROBE',
        description: 'Ваша корзина покупок. Оформите заказ быстро и удобно.',
        keywords: 'корзина, покупки, оформление заказа'
    },
    'contacts.html': {
        title: 'Контакты - urbanROBE',
        description: 'Свяжитесь с нами. Телефоны, email, адрес магазина.',
        keywords: 'контакты, поддержка, помощь, обратная связь'
    },
    'admin.html': {
        title: 'Админ-панель - urbanROBE',
        description: 'Управление магазином: товары, заказы, пользователи.',
        keywords: 'админ, управление, товары, заказы'
    }
};

function updateMetaTags(page, customData = {}) {
    const meta = pageMeta[page] || pageMeta['index.html'];
    
    const title = customData.title || meta.title;
    document.title = title;
    
    setMetaTag('description', customData.description || meta.description);
    setMetaTag('keywords', customData.keywords || meta.keywords);
    setMetaTag('viewport', 'width=device-width, initial-scale=1.0');
    setMetaTag('robots', 'index, follow');
}

function setMetaTag(name, content) {
    if (!content) return;
    
    let meta = document.querySelector(`meta[name="${name}"]`);
    if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', name);
        document.head.appendChild(meta);
    }
    meta.setAttribute('content', content);
}

function updateProductMeta(product) {
    if (!product) return;
    
    const title = `${product.name} - купить в urbanROBE`;
    const description = `${product.description.substring(0, 160)}. Цена: ${product.price} ₽.`;
    
    updateMetaTags('catalog.html', {
        title: title,
        description: description,
        keywords: `${product.name}, ${product.category_name}, купить`
    });
}

function initSEO() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    updateMetaTags(currentPage);
}

document.addEventListener('DOMContentLoaded', initSEO);

window.updateProductMeta = updateProductMeta;