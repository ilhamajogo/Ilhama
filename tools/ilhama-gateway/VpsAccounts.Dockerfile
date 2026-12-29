FROM php:8.3-cli
RUN docker-php-ext-install pdo_mysql
WORKDIR /app
COPY vps-accounts.php /app/router.php
RUN php -l /app/router.php && chmod 0644 /app/router.php
USER 33:33
ENTRYPOINT ["php","-d","display_errors=0","-d","log_errors=1","-d","session.save_path=/tmp","-d","post_max_size=16K","-d","upload_max_filesize=1K","-d","max_execution_time=15","-S","0.0.0.0:8080","/app/router.php"]
