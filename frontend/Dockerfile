# Используем официальный образ Nginx
FROM nginx:alpine

# Копируем все файлы фронтенда
COPY . /usr/share/nginx/html

# Копируем конфиг Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Открываем порт
EXPOSE 80

# Запускаем Nginx
CMD ["nginx", "-g", "daemon off;"]