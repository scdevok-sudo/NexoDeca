# Mi perfil (autogestión)

Ruta `/perfil`, todos los roles. Se entra desde el avatar; el Gerente además lo tiene en Administración.

- **Datos** (nombre, DNI, puesto, área): solo lectura, vienen del legajo (`my_profile`, 0051). Los carga Personal.
- **Foto**: subida o sacada con la cámara, se recorta a 3:4 y se guarda en `fotos/<personnel_id>.jpg` (bucket privado).
  Es la de la credencial de los cursos (la generación de la credencial todavía no existe).
- **Contraseña**: mismo formulario que `/cambiar-password`, que queda para el primer ingreso y la recuperación.
- **Firma guardada**: la de `user_signatures` (0050), la misma que usan las auditorías.

Sin legajo vinculado no hay DNI, puesto, área ni foto.
