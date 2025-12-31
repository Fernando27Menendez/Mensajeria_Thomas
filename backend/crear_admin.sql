-- 1. Crear el usuario admin con la contraseña admin
CREATE USER admin WITH PASSWORD 'admin';

-- 2. Por si el usuario ya existía, le forzamos la contraseña admin
ALTER USER admin WITH PASSWORD 'admin';

-- 3. Le damos permisos de Superusuario para que no falle al crear tablas
ALTER USER admin WITH SUPERUSER;
ALTER USER admin CREATEDB;